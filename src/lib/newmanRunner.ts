import path from 'path';
import newman from 'newman';
import type { PostmanKV, PostmanRequestResult, PostmanStep, PostmanSummary, PostmanTestResult } from './types';

export interface NewmanOutcome {
    summary: PostmanSummary;
    steps: PostmanStep[];
    /** Nilai akhir variabel collection (kosong bila tidak terbaca dari Newman). */
    variables: Record<string, string>;
}

const MAX_STEPS = 200;
const BODY_LIMIT_FEW = 20000;
const BODY_LIMIT_MANY = 4000;
const REQUEST_TIMEOUT_MS = 60000;
const SENSITIVE_HEADER = /^(authorization|proxy-authorization|cookie|set-cookie|x-callback-signature)$/i;
const MASK = '(disembunyikan)';

interface ParamLike {
    key?: string;
    value?: unknown;
    type?: string;
    src?: unknown;
    disabled?: boolean;
}
interface ListLike<T> {
    all?: () => T[];
}
interface BodyLike {
    mode?: string;
    raw?: string;
    urlencoded?: ListLike<ParamLike>;
    formdata?: ListLike<ParamLike>;
}
interface RawExecution {
    item?: { id?: string; name?: string };
    request?: {
        method?: string;
        url?: { toString: () => string };
        headers?: ListLike<ParamLike>;
        body?: BodyLike;
    };
    response?: {
        code?: number;
        status?: string;
        responseTime?: number;
        responseSize?: number;
        headers?: ListLike<ParamLike>;
        text?: () => string;
    };
    assertions?: { assertion: string; skipped?: boolean; error?: { message?: string } | null }[];
    requestError?: { message?: string } | null;
}
interface RawFailure {
    error?: { message?: string };
    at?: string;
    source?: { id?: string };
}

const list = <T>(l?: ListLike<T>): T[] => l?.all?.() ?? [];

const toKV = (headers?: ListLike<ParamLike>): PostmanKV[] =>
    list(headers)
        .filter((h) => !h.disabled && h.key)
        .map((h) => ({
            key: String(h.key),
            value: SENSITIVE_HEADER.test(String(h.key)) ? MASK : String(h.value ?? ''),
        }));

function bodyText(body?: BodyLike): string {
    if (!body) return '';
    if (body.mode === 'raw') return body.raw ?? '';
    if (body.mode === 'urlencoded') {
        return list(body.urlencoded)
            .filter((p) => !p.disabled)
            .map((p) => `${p.key ?? ''}=${String(p.value ?? '')}`)
            .join('&');
    }
    if (body.mode === 'formdata') {
        return list(body.formdata)
            .filter((p) => !p.disabled)
            .map((p) =>
                p.type === 'file'
                    ? `${p.key ?? ''}=@${path.basename(String(p.src ?? '').replace(/\\/g, '/'))}`
                    : `${p.key ?? ''}=${String(p.value ?? '')}`,
            )
            .join('\n');
    }
    return '';
}

function findUnresolved(req: RawExecution['request'], body: string): string[] {
    const found = new Set<string>();
    const scan = (text: string) => {
        for (const m of text.match(/\{\{[^{}]+\}\}/g) ?? []) found.add(m);
    };
    scan(req?.url?.toString() ?? '');
    scan(body);
    for (const h of list(req?.headers)) {
        const value = String(h.value ?? '');
        scan(value);
        if (/^authorization$/i.test(String(h.key ?? '')) && /^bearer\s*$/i.test(value.trim())) {
            found.add('Authorization: token kosong');
        }
    }
    return [...found];
}

function prettify(text: string): string {
    const t = text.trim();
    if (!t.startsWith('{') && !t.startsWith('[')) return text;
    try {
        return JSON.stringify(JSON.parse(t), null, 2);
    } catch {
        return text;
    }
}

function readText(res: RawExecution['response']): string {
    try {
        return res?.text?.() ?? '';
    } catch {
        return '';
    }
}

function toStep(exec: RawExecution, limit: number, scriptErrors: string[]): PostmanStep {
    const res = exec.response;
    const req = exec.request;
    const assertions = (exec.assertions ?? []).map((a) => ({
        name: a.assertion,
        passed: !a.error,
        error: a.error?.message,
    }));
    const rawBody = bodyText(req?.body);
    const respText = prettify(readText(res));
    const error = exec.requestError?.message;

    return {
        key: exec.item?.id ?? '',
        name: exec.item?.name || 'Request',
        method: (req?.method ?? 'GET').toUpperCase(),
        url: req?.url?.toString() ?? '',
        requestHeaders: toKV(req?.headers),
        requestBody: rawBody.length > limit ? rawBody.slice(0, limit) : rawBody,
        status: res?.code ?? null,
        statusText: res?.status ?? '',
        timeMs: res?.responseTime ?? null,
        sizeBytes: res?.responseSize ?? null,
        responseHeaders: toKV(res?.headers),
        responseBody: respText.length > limit ? respText.slice(0, limit) : respText,
        bodyTruncated: respText.length > limit,
        assertions,
        scriptErrors,
        unresolved: findUnresolved(req, rawBody),
        error,
        passed: !error && scriptErrors.length === 0 && assertions.every((a) => a.passed),
    };
}

function groupScriptErrors(failures: RawFailure[]): Map<string, string[]> {
    const map = new Map<string, string[]>();
    for (const f of failures) {
        // Kegagalan assertion dan request sudah tercatat di step.
        if (f.at === 'assertion' || f.at === 'request') continue;
        const id = f.source?.id ?? '';
        const msg = `${f.at ?? 'script'}: ${f.error?.message ?? 'error tidak diketahui'}`;
        map.set(id, [...(map.get(id) ?? []), msg]);
    }
    return map;
}

function readVariables(summary: unknown): Record<string, string> {
    const out: Record<string, string> = {};
    try {
        const vars = (summary as { collection?: { variables?: { toObject?: () => Record<string, unknown> } } })
            .collection?.variables;
        const raw = vars?.toObject?.() ?? {};
        for (const [key, value] of Object.entries(raw)) {
            if (typeof value === 'string') out[key] = value;
            else if (typeof value === 'number' || typeof value === 'boolean') out[key] = String(value);
        }
    } catch {
        // Variabel tidak terbaca: Play tetap jalan, hanya env tidak diperbarui.
    }
    return out;
}

export function runNewmanDetailed(
    collectionPath: string,
    envVars: { key: string; value: string }[],
): Promise<NewmanOutcome> {
    return new Promise((resolve, reject) => {
        newman.run(
            { collection: collectionPath, envVar: envVars, reporters: [], timeoutRequest: REQUEST_TIMEOUT_MS },
            (err, summary) => {
                if (err) return reject(err);

                const executions = summary.run.executions as unknown as RawExecution[];
                const failures = (summary.run.failures ?? []) as unknown as RawFailure[];
                const scriptErrors = groupScriptErrors(failures);
                const limit = executions.length <= 3 ? BODY_LIMIT_FEW : BODY_LIMIT_MANY;

                const steps = executions.map((exec) => toStep(exec, limit, scriptErrors.get(exec.item?.id ?? '') ?? []));

                const details: PostmanTestResult[] = steps.flatMap((step) => [
                    ...step.assertions.map((a) => ({
                        itemName: step.name,
                        assertion: a.name,
                        passed: a.passed,
                        error: a.error,
                    })),
                    ...(step.error
                        ? [{ itemName: step.name, assertion: 'Request gagal terkirim', passed: false, error: step.error }]
                        : []),
                    ...step.scriptErrors.map((e) => ({
                        itemName: step.name,
                        assertion: 'Error script',
                        passed: false,
                        error: e,
                    })),
                ]);

                // Collection tanpa pm.test tetap punya hasil: request terkirim atau tidak.
                const requests: PostmanRequestResult[] = steps.slice(0, MAX_STEPS).map((step) => ({
                    name: step.name,
                    method: step.method,
                    status: step.status,
                    passed: step.passed,
                }));

                resolve({
                    summary: {
                        totalAssertions: summary.run.stats.assertions?.total ?? 0,
                        failedAssertions: summary.run.stats.assertions?.failed ?? 0,
                        details,
                        totalRequests: steps.length,
                        failedRequests: steps.filter((step) => !step.passed).length,
                        requests,
                    },
                    steps: steps.slice(0, MAX_STEPS),
                    variables: readVariables(summary),
                });
            },
        );
    });
}

export async function runNewmanCollection(
    collectionPath: string,
    envVars: { key: string; value: string }[],
): Promise<PostmanSummary> {
    return (await runNewmanDetailed(collectionPath, envVars)).summary;
}
