import { chromium } from 'playwright';
import type { ConsoleMessage, Page, Request as PwRequest } from 'playwright';
import { readBotConfig } from '@/lib/config';
import { pickScenario } from '@/lib/feScenarios';
import { fail, ok } from '@/lib/response';

const CDP_ENDPOINT = process.env.CHROME_CDP_ENDPOINT ?? 'http://127.0.0.1:9222';

async function openPage(origin: string): Promise<Page> {
  // Sambung ke Chrome utama yang sudah terbuka (jangan di-close agar sesi tidak tertutup).
  const browser = await chromium.connectOverCDP(CDP_ENDPOINT);
  const context = browser.contexts()[0] ?? (await browser.newContext());
  const page = context.pages().find((p) => p.url().startsWith(origin)) ?? (await context.newPage());
  await page.bringToFront();
  return page;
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

export async function POST(req: Request) {
  try {
    const { testTitle, testStepText } = (await req.json()) as { testTitle: string; testStepText: string };
    const config = await readBotConfig();

    if (!config.features.chrome) {
      return fail('Fitur uji Chrome belum diaktifkan (Pengaturan).', 400, {
        passed: false,
        log: 'Fitur uji Chrome belum diaktifkan di Pengaturan.',
      });
    }
    const targetUrl = config.feUrl;
    if (!targetUrl) {
      return fail('URL halaman uji belum diisi.', 400, {
        passed: false,
        log: 'Isi "URL dev / halaman uji" pada repo frontend di Pengaturan.',
      });
    }

    const page = await openPage(new URL(targetUrl).origin);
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
      await loadTarget(page, targetUrl);
      await ensureAdminToken(page, config.tokenStorageKey, config.tokenAdmin);

      const logs: string[] = [`Menggunakan tab aktif: ${page.url()}`];
      const scenario = pickScenario(testTitle, testStepText);
      const passed = await scenario.run({ page, logs, apiRequests, consoleErrors });

      if (consoleErrors.length > 0) logs.push(`Detail Console Error: ${consoleErrors.join(' | ')}`);
      return ok({ passed, log: logs.join('\n') });
    } finally {
      page.off('console', onConsole);
      page.off('request', onRequest);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Chrome';
    const hint = msg.includes('ECONNREFUSED')
      ? '\n\nPastikan Chrome dibuka lewat Buka-Chrome-Bot.bat (--remote-debugging-port=9222)'
      : '';
    return fail(msg, 500, { passed: false, log: `${msg}${hint}` });
  }
}