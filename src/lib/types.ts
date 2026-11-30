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

// ---- Editor Postman ----
export type PostmanBodyMode = 'formdata' | 'urlencoded' | 'raw';
export type PostmanFieldKind = 'text' | 'file';

export interface PostmanField {
  key: string;
  kind: PostmanFieldKind;
  /** Isi untuk field teks. */
  value: string;
  /** Path relatif repo BE untuk file yang diunggah lewat bot ('' bila belum). */
  filePath: string;
  /** Nama file untuk tampilan. */
  fileName: string;
  enabled: boolean;
  /** True bila file bawaan collection tidak bisa dibaca di komputer ini. */
  needsUpload: boolean;
}

export interface PostmanRequestInfo {
  /** Indeks bertingkat di collection, mis. "3/1/2". */
  key: string;
  folder: string;
  name: string;
  method: string;
  url: string;
  /** True untuk POST/PUT/PATCH (body bisa diedit). */
  editable: boolean;
  mode: PostmanBodyMode;
  fields: PostmanField[];
  raw: string;
}

export interface PostmanOverride {
  key: string;
  mode: PostmanBodyMode;
  fields: PostmanField[];
  raw: string;
}

/** Variabel env Postman yang disimpan bot (postman-env.json). */
export interface PostmanEnvVar {
  key: string;
  value: string;
  secret: boolean;
  enabled: boolean;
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
export interface PostmanLoadResponse extends ApiResponse {
  requests?: PostmanRequestInfo[];
}
export interface PostmanUploadResponse extends ApiResponse {
  filePath?: string;
  fileName?: string;
}
export interface PostmanEnvResponse extends ApiResponse {
  variables?: PostmanEnvVar[];
}