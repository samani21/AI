export interface BotConfig {
    repoBe: string;
    repoFe: string;
    baseUrl: string;
    tokenAdmin: string;
    tokenPlayer: string;
    feUrl: string;
}

export type TestMode = 'BE_TYPECHECK' | 'BE_SEED' | 'BE_POSTMAN' | 'FE_CHECK';
export type TestSide = 'BE' | 'FE';

export interface ApplyResultItem {
    path: string;
    target: string;
    fullPath?: string;
    status: 'ok' | 'error';
    error?: string;
}

export interface PostmanTestResult {
    itemName: string;
    assertion: string;
    passed: boolean;
    error?: string;
}

export interface PostmanSummary {
    totalAssertions: number;
    failedAssertions: number;
    details: PostmanTestResult[];
}

export interface AuditHit {
    file: string;
    line: number;
    text: string;
}

export interface AuditRuleResult {
    id: string;
    label: string;
    passed: boolean;
    hits: AuditHit[];
}

// ---- Bentuk respons API (dipakai client) ----
export interface ApiResponse {
    success: boolean;
    message?: string;
}
export interface ConfigResponse extends ApiResponse {
    data?: BotConfig;
}
export interface ApplyResponse extends ApiResponse {
    results?: ApplyResultItem[];
}
export interface RunnerResponse extends ApiResponse {
    log?: string;
    postman?: PostmanSummary;
}
export interface AuditResponse extends ApiResponse {
    summary?: AuditRuleResult[];
}
export interface BrowserTestResponse extends ApiResponse {
    passed: boolean;
    log: string;
}
