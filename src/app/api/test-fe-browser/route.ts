import { chromium } from 'playwright';
import type { Browser, ConsoleMessage, Page, Request as PwRequest } from 'playwright';
import { cleanBaseUrl, isLocalBaseUrl } from '@/lib/baseUrl';
import { parseBrowserPlan } from '@/lib/browserSteps';
import { readBotConfig } from '@/lib/config';
import { runBrowserSteps } from '@/lib/feStepRunner';
import { pickScenario } from '@/lib/feScenarios';
import { fail, ok } from '@/lib/response';

const CDP_ENDPOINT = process.env.CHROME_CDP_ENDPOINT ?? 'http://127.0.0.1:9222';
const VIEWPORT = { width: 1280, height: 800 };
const SLOW_MO_MS = 250;

/** Chrome yang dibuka bot disimpan di globalThis supaya bertahan antar request dan hot reload. */
type BotGlobal = typeof globalThis & { __botTestBrowser?: Browser };
const store = globalThis as BotGlobal;

interface OpenedPage {
  page: Page;
  note: string;
}

async function tryConnectCdp(): Promise<Browser | null> {
  try {
    return await chromium.connectOverCDP(CDP_ENDPOINT);
  } catch {
    return null;
  }
}

async function launchVisibleChrome(): Promise<Browser> {
  const browser = await chromium.launch({ channel: 'chrome', headless: false, slowMo: SLOW_MO_MS });
  browser.on('disconnected', () => {
    if (store.__botTestBrowser === browser) store.__botTestBrowser = undefined;
  });
  store.__botTestBrowser = browser;
  return browser;
}

async function openPage(origin: string): Promise<OpenedPage> {
  // 1) Chrome utama yang sudah terbuka (jangan di-close agar sesi tidak tertutup).
  const cdp = await tryConnectCdp();
  if (cdp) {
    const context = cdp.contexts()[0] ?? (await cdp.newContext());
    const page = context.pages().find((p) => p.url().startsWith(origin)) ?? (await context.newPage());
    await page.bringToFront();
    return { page, note: 'Menggunakan Chrome yang sudah terbuka' };
  }

  // 2) Chrome yang pernah dibuka bot; 3) buka jendela Chrome baru yang terlihat.
  const existing = store.__botTestBrowser;
  const reused = existing !== undefined && existing.isConnected();
  const browser = reused ? existing : await launchVisibleChrome();
  const context = browser.contexts()[0] ?? (await browser.newContext({ viewport: VIEWPORT }));
  const page = context.pages().find((p) => p.url().startsWith(origin)) ?? (await context.newPage());
  await page.bringToFront();
  return { page, note: reused ? 'Menggunakan Chrome yang dibuka bot sebelumnya' : 'Chrome baru dibuka oleh bot' };
}

async function loadTarget(page: Page, targetUrl: string) {
  if (page.url() !== targetUrl) {
    await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 25000 });
  } else {
    await page.reload({ waitUntil: 'networkidle', timeout: 25000 });
  }
}

async function ensureAdminToken(page: Page, storageKey: string, token: string) {
  if (!storageKey || !token) return;
  const hasToken = await page.evaluate((key) => Boolean(localStorage.getItem(key)), storageKey);
  if (hasToken) return;
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [storageKey, token]);
  await page.reload({ waitUntil: 'networkidle' });
}

interface BrowserTestBody {
  testTitle: string;
  testStepText: string;
  /** Id repo yang diuji; dipakai untuk memilih URL dev. Kosong = URL FE bawaan. */
  repoId?: string;
  /** Alamat dasar dari isian Orkestrator. Bila ada, menggantikan URL dev repo; hanya localhost atau 127.0.0.1. */
  baseUrl?: string;
}

export async function POST(req: Request) {
  try {
    const { testTitle, testStepText, repoId, baseUrl } = (await req.json()) as BrowserTestBody;
    const config = await readBotConfig();

    if (!config.features.chrome) {
      return fail('Fitur uji Chrome belum diaktifkan (Pengaturan).', 400, {
        passed: false,
        log: 'Fitur uji Chrome belum diaktifkan di Pengaturan.',
      });
    }
    const repo = repoId ? config.repos.find((r) => r.id === repoId) : undefined;
    let targetUrl = repo?.devUrl || config.feUrl;

    const override = typeof baseUrl === 'string' ? baseUrl.trim() : '';
    if (override) {
      const clean = cleanBaseUrl(override);
      if (!clean || !isLocalBaseUrl(clean)) {
        return fail('Alamat dasar uji tidak valid.', 400, {
          passed: false,
          log: 'Alamat dasar uji harus berupa http atau https ke localhost atau 127.0.0.1, mis. localhost:3000.',
        });
      }
      targetUrl = clean;
    }

    if (!targetUrl) {
      return fail('URL halaman uji belum diisi.', 400, {
        passed: false,
        log: 'Isi "URL dev / halaman uji" pada repo frontend di Pengaturan, atau ketik Alamat dasar uji di Orkestrator.',
      });
    }

    const plan = parseBrowserPlan(testStepText);
    if (plan && plan.errors.length > 0) {
      const log = `Langkah Chrome tidak bisa dijalankan:\n${plan.errors.map((e) => `- ${e}`).join('\n')}`;
      return fail('Langkah Chrome tidak valid.', 400, { passed: false, log });
    }

    const targetOrigin = new URL(targetUrl).origin;
    const { page, note } = await openPage(targetOrigin);
    const consoleErrors: string[] = [];
    const apiRequests: string[] = [];

    const onConsole = (msg: ConsoleMessage) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    };
    const onRequest = (request: PwRequest) => {
      const url = request.url();
      if (url.includes('/api/')) {
        apiRequests.push(`${request.method()} ${url.replace(/^https?:\/\/[^/]+/, '')}`);
      }
    };

    page.on('console', onConsole);
    page.on('request', onRequest);

    try {
      const afterOpen = async (p: Page) => {
        if (new URL(p.url()).origin === targetOrigin) {
          await ensureAdminToken(p, config.tokenStorageKey, config.tokenAdmin);
        }
      };

      if (plan) {
        const logs: string[] = [`${note}: ${targetUrl}`];
        if (plan.steps[0]?.step.kind !== 'open') {
          await loadTarget(page, targetUrl);
          await afterOpen(page);
        }
        const passed = await runBrowserSteps(
          { page, baseUrl: targetUrl, logs, apiRequests, consoleErrors, afterOpen },
          plan.steps,
        );
        logs.push(`Halaman terakhir: ${page.url()}`);
        return ok({ passed, log: logs.join('\n') });
      }

      await loadTarget(page, targetUrl);
      await ensureAdminToken(page, config.tokenStorageKey, config.tokenAdmin);

      const logs: string[] = [`${note}: ${page.url()}`];
      const scenario = pickScenario(testTitle, testStepText);
      const passed = await scenario.run({ page, logs, apiRequests, consoleErrors });

      if (consoleErrors.length > 0) logs.push(`Detail Console Error: ${consoleErrors.join(' | ')}`);
      return ok({ passed, log: logs.join('\n') });
    } finally {
      page.off('console', onConsole);
      page.off('request', onRequest);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal membuka Chrome';
    const hint = /chrome|executable|channel/i.test(msg)
      ? '\n\nPastikan Google Chrome terpasang di komputer ini, atau buka Chrome lewat Buka-Chrome-Bot.bat (--remote-debugging-port=9222).'
      : '';
    return fail(msg, 500, { passed: false, log: `${msg}${hint}` });
  }
}
