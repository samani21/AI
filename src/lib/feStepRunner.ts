// Server: menjalankan langkah browser hasil parseBrowserPlan pada halaman Playwright.
import type { Page } from 'playwright';
import type { BrowserStep, PlannedStep } from './browserSteps';

export interface StepRunContext {
    page: Page;
    /** URL dev repo yang diuji; dipakai untuk menyelesaikan "buka /path". */
    baseUrl: string;
    logs: string[];
    /** Diisi listener di route; hanya request yang alamatnya memuat /api/. */
    apiRequests: string[];
    consoleErrors: string[];
    /** Dipanggil setelah tiap "buka" (mis. menyuntik token admin). */
    afterOpen: (page: Page) => Promise<void>;
}

const STEP_TIMEOUT_MS = 10000;
const LOGIN_TIMEOUT_MS = 180000;
const QUIET_TIMEOUT_MS = 3000;
const LOGIN_PATH = /\/(?:login|masuk|signin|sign-in|auth)(?:\/|$)/i;

function resolveUrl(target: string, baseUrl: string): string {
    if (target.startsWith('/')) return new URL(target, baseUrl).toString();
    return /^https?:\/\//i.test(target) ? target : `http://${target}`;
}

async function settle(page: Page): Promise<void> {
    await page.waitForLoadState('networkidle', { timeout: QUIET_TIMEOUT_MS }).catch(() => undefined);
}

async function waitForLogin(ctx: StepRunContext, until: string | null): Promise<void> {
    const { page, logs } = ctx;
    if (until === null && !LOGIN_PATH.test(new URL(page.url()).pathname)) {
        logs.push('Halaman bukan halaman login, dianggap sudah login.');
        return;
    }
    logs.push('Menunggu kamu login manual di jendela Chrome (maksimal 3 menit)...');
    if (until === null) {
        await page.waitForURL((u) => !LOGIN_PATH.test(u.pathname), { timeout: LOGIN_TIMEOUT_MS });
    } else if (until.startsWith('/')) {
        await page.waitForURL((u) => u.pathname.includes(until), { timeout: LOGIN_TIMEOUT_MS });
    } else {
        await page.getByText(until).first().waitFor({ state: 'visible', timeout: LOGIN_TIMEOUT_MS });
    }
    await settle(page);
}

async function waitForRequest(ctx: StepRunContext, part: string): Promise<void> {
    for (let i = 0; i < 10; i++) {
        if (ctx.apiRequests.some((r) => r.includes(part))) return;
        await ctx.page.waitForTimeout(500);
    }
    throw new Error(`Tidak ada request API yang memuat "${part}". Terlihat: ${ctx.apiRequests.join(', ') || '(kosong)'}`);
}

async function runStep(ctx: StepRunContext, step: BrowserStep): Promise<void> {
    const { page } = ctx;
    switch (step.kind) {
        case 'open':
            await page.goto(resolveUrl(step.target, ctx.baseUrl), { waitUntil: 'load', timeout: 25000 });
            await settle(page);
            await ctx.afterOpen(page);
            return;
        case 'wait-login':
            await waitForLogin(ctx, step.until);
            return;
        case 'click': {
            const target = page
                .getByRole('button', { name: step.text })
                .or(page.getByRole('link', { name: step.text }))
                .or(page.getByText(step.text));
            await target.first().click({ timeout: STEP_TIMEOUT_MS });
            await settle(page);
            return;
        }
        case 'fill': {
            const field = page
                .getByLabel(step.label)
                .or(page.getByPlaceholder(step.label))
                .or(page.locator(`[name="${step.label}"]`));
            await field.first().fill(step.value, { timeout: STEP_TIMEOUT_MS });
            return;
        }
        case 'press':
            await page.keyboard.press(step.key);
            await settle(page);
            return;
        case 'wait':
            await page.waitForTimeout(step.seconds * 1000);
            return;
        case 'see-text':
            await page.getByText(step.text).first().waitFor({ state: 'visible', timeout: STEP_TIMEOUT_MS });
            return;
        case 'no-text': {
            await page.waitForTimeout(500);
            if (await page.getByText(step.text).first().isVisible()) {
                throw new Error(`Teks "${step.text}" masih tampil di halaman.`);
            }
            return;
        }
        case 'see-url':
            await page.waitForURL((u) => u.href.includes(step.part), { timeout: STEP_TIMEOUT_MS });
            return;
        case 'see-request':
            await waitForRequest(ctx, step.part);
            return;
        case 'no-console-error':
            if (ctx.consoleErrors.length > 0) {
                throw new Error(`Ada ${ctx.consoleErrors.length} console error: ${ctx.consoleErrors[0]}`);
            }
            return;
    }
}

/** Jalankan berurutan; berhenti di langkah pertama yang gagal. True bila semua langkah berhasil. */
export async function runBrowserSteps(ctx: StepRunContext, planned: PlannedStep[]): Promise<boolean> {
    for (let i = 0; i < planned.length; i++) {
        const { label, step } = planned[i];
        try {
            await runStep(ctx, step);
            ctx.logs.push(`[LULUS] ${i + 1}. ${label}`);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message.split('\n')[0] : 'Langkah gagal';
            ctx.logs.push(`[GAGAL] ${i + 1}. ${label}: ${message}`);
            const rest = planned.length - i - 1;
            if (rest > 0) ctx.logs.push(`${rest} langkah berikutnya dilewati.`);
            return false;
        }
    }
    return true;
}
