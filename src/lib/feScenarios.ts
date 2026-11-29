import type { Page } from 'playwright';

export interface ScenarioContext {
    page: Page;
    logs: string[];
    apiRequests: string[]; // array dimutasi in-place oleh listener di route
    consoleErrors: string[];
}

export interface Scenario {
    id: string;
    matches: (text: string) => boolean;
    run: (ctx: ScenarioContext) => Promise<boolean>;
}

const includesAny = (text: string, keywords: string[]) => keywords.some((k) => text.includes(k));
const clearRequests = (ctx: ScenarioContext) => {
    ctx.apiRequests.length = 0;
};

const contractScenario: Scenario = {
    id: 'kontrak-awal',
    matches: (t) => includesAny(t, ['kontrak awal', 'd6']),
    async run({ page, logs, apiRequests, consoleErrors }) {
        const h1Count = await page.locator('h1').count();
        const h1Text = h1Count > 0 ? await page.locator('h1').first().innerText() : '';
        logs.push(`Jumlah H1: ${h1Count} ("${h1Text}")`);
        logs.push(`API dipanggil: ${apiRequests.join(', ')}`);
        logs.push(`Console error: ${consoleErrors.length}`);
        return h1Count === 1 && consoleErrors.length === 0;
    },
};

const filterScenario: Scenario = {
    id: 'filter',
    matches: (t) => t.includes('filter'),
    async run(ctx) {
        const { page, logs, apiRequests, consoleErrors } = ctx;
        for (const [label, pattern] of [
            ['Aktif', /^Aktif/i],
            ['Nonaktif', /^Nonaktif/i],
        ] as const) {
            clearRequests(ctx);
            const btn = page.getByRole('button', { name: pattern });
            if ((await btn.count()) > 0) {
                await btn.first().click();
                await page.waitForTimeout(800);
                logs.push(`Klik ${label} -> Request: ${apiRequests.join(', ')}`);
            }
        }
        return consoleErrors.length === 0;
    },
};

const searchScenario: Scenario = {
    id: 'pencarian',
    matches: (t) => t.includes('pencarian'),
    async run(ctx) {
        const { page, logs, apiRequests } = ctx;
        const input = page.locator('input[type="search"], input[placeholder*="Cari"]').first();
        if ((await input.count()) === 0) {
            logs.push('Kolom pencarian tidak ditemukan di halaman.');
            return false;
        }
        clearRequests(ctx);
        await input.fill('uji');
        await page.waitForTimeout(200);
        const beforeDebounce = apiRequests.length;
        await page.waitForTimeout(600);
        const afterDebounce = apiRequests.filter((r) => r.includes('search=uji')).length;
        logs.push(`Request sebelum 500ms: ${beforeDebounce}, setelah 500ms (search=uji): ${afterDebounce}`);
        return beforeDebounce === 0 && afterDebounce >= 1;
    },
};

const paginationScenario: Scenario = {
    id: 'paginasi',
    matches: (t) => includesAny(t, ['paginasi', 'angka filter']),
    async run(ctx) {
        const { page, logs, apiRequests, consoleErrors } = ctx;
        clearRequests(ctx);
        const nextBtn = page.getByRole('button', { name: /Berikutnya|Next|2/i }).last();
        if ((await nextBtn.count()) > 0 && (await nextBtn.isEnabled())) {
            await nextBtn.click();
            await page.waitForTimeout(800);
            logs.push(`Klik halaman 2 -> Request: ${apiRequests.join(', ')}`);
        } else {
            logs.push('Tombol halaman berikutnya tidak aktif (data <= 10).');
        }
        return consoleErrors.length === 0;
    },
};

const mobileScenario: Scenario = {
    id: 'mobile-375',
    matches: (t) => includesAny(t, ['375px', 'd3']),
    async run({ page, logs, consoleErrors }) {
        try {
            await page.setViewportSize({ width: 375, height: 812 });
            await page.waitForTimeout(600);
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
            );
            logs.push(`Viewport 375px horizontal overflow: ${overflow ? 'ADA (GAGAL)' : 'TIDAK ADA (AMAN)'}`);
            return !overflow && consoleErrors.length === 0;
        } finally {
            await page.setViewportSize({ width: 1280, height: 800 });
        }
    },
};

const defaultScenario: Scenario = {
    id: 'default',
    matches: () => true,
    async run({ page, logs, apiRequests, consoleErrors }) {
        await page.waitForTimeout(1500);
        logs.push(`Halaman termuat. API: ${apiRequests.join(', ')}`);
        logs.push(`Console error: ${consoleErrors.length}`);
        return consoleErrors.length === 0;
    },
};

// Urutan penting: yang pertama cocok dipakai; default harus terakhir.
const SCENARIOS: Scenario[] = [
    contractScenario,
    filterScenario,
    searchScenario,
    paginationScenario,
    mobileScenario,
    defaultScenario,
];

export function pickScenario(testTitle: string, testStepText: string): Scenario {
    const text = `${testTitle} ${testStepText}`.toLowerCase();
    return SCENARIOS.find((s) => s.matches(text)) ?? defaultScenario;
}
