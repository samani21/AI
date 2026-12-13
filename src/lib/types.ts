// ---- Konfigurasi project ----
export type RepoRole = 'backend' | 'frontend' | 'other';

export type RepoStack = 'node' | 'laravel' | 'php' | 'other';
export interface RepoConfig {
  /** Tag pendek huruf kecil, dipakai di jawaban Claude (mis. "### api src/x.ts"). */
  id: string;
  name: string;
  /** Path absolut folder repo. */
  path: string;
  role: RepoRole;
  /** Jenis stack repo; menentukan saran perintah cek, aturan audit, dan isi prompt repo. */
  stack: RepoStack;
  /** Akhiran "/" = awalan folder; tanpa "/" = file persis. Dipakai mendeteksi target file. */
  prefixes: string[];
  /** Perintah cek kode (typecheck, lint, dst), dijalankan berurutan di folder repo. */
  checkCommands: string[];
  /** URL dev / halaman uji (backend: URL API, frontend: halaman yang dibuka Chrome). */
  devUrl: string;
  /** Nama file .md untuk catatan uji di akar repo ('' = tidak dicatat). */
  testLogFile: string;
  /** Id aturan audit (lihat lib/auditRules.ts) yang aktif untuk repo ini. */
  auditRules: string[];
  /** File fokus (relatif akar repo, mis. "app/Http/Controllers/AuthController.php"); '' = tidak ada. */
  focusFile: string;
  /** Nama file prompt repo di akar repo (berawalan PROMPT, berakhiran .md); '' = tidak dibuat. */
  promptFile: string;
}

export interface FeatureFlags {
  postman: boolean;
  chrome: boolean;
}

export interface BotConfig {
  setupDone: boolean;
  project: string;
  repos: RepoConfig[];
  features: FeatureFlags;
  tokenAdmin: string;
  tokenPlayer: string;
  /** Key localStorage tempat token admin disimpan oleh FE ('' = jangan suntik token). */
  tokenStorageKey: string;
  // ---- Turunan dari repos (kompatibilitas Postman; jangan diedit langsung) ----
  repoBe: string;
  repoFe: string;
  baseUrl: string;
  feUrl: string;
}

export interface RepoScan {
  /** Isi tingkat atas folder, folder berakhiran "/". */
  entries: string[];
  /** Sub-folder di dalam src/ (kosong bila tidak ada src/). */
  srcEntries: string[];
  suggestedPrefixes: string[];
  suggestedRole: RepoRole;
  suggestedCommands: string[];
  suggestedName: string;
  /** Akar repo yang ditemukan (bisa berbeda dari path yang diketik bila yang diketik file atau subfolder). */
  repoRoot: string;
  /** File yang diketik, relatif akar repo ('' bila yang diketik folder). */
  focusFile: string;
  stack: RepoStack;
  suggestedAuditRules: string[];
}

export type TestMode = 'CHECK' | 'SEED' | 'POSTMAN';
/** Id repo. */
export type TestSide = string;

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

/** Hasil satu request di ringkasan Newman (tanpa isi respons). */
export interface PostmanRequestResult {
  name: string;
  method: string;
  status: number | null;
  passed: boolean;
}

export interface PostmanSummary {
  totalAssertions: number;
  failedAssertions: number;
  details: PostmanTestResult[];
  /** Jumlah request yang dijalankan (kosong pada respons lama). */
  totalRequests?: number;
  /** Request yang gagal terkirim, error script, atau punya assertion gagal. */
  failedRequests?: number;
  /** Daftar request untuk tampilan ringkas. */
  requests?: PostmanRequestResult[];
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

/** Satu header request. Nilai boleh memakai {{variabel}}, mis. "Bearer {{token}}". */
export interface PostmanHeader {
  key: string;
  value: string;
  enabled: boolean;
}

/** Satu folder di collection (termasuk yang masih kosong). */
export interface PostmanFolderInfo {
  /** Indeks bertingkat folder, mis. "2/0". */
  key: string;
  name: string;
  /** Nama berjenjang dipisah " / " (sama bentuknya dengan PostmanRequestInfo.folder). */
  path: string;
}

export interface PostmanRequestInfo {
  /** Indeks bertingkat di collection, mis. "3/1/2". */
  key: string;
  /** Indeks folder induk ("" bila request ada di akar collection). */
  folderKey: string;
  folder: string;
  name: string;
  method: string;
  url: string;
  /** True untuk POST/PUT/PATCH (body bisa diedit). */
  editable: boolean;
  mode: PostmanBodyMode;
  fields: PostmanField[];
  raw: string;
  /** Header level request (header turunan dari collection atau folder tidak ikut). */
  headers: PostmanHeader[];
}

export interface PostmanOverride {
  key: string;
  mode: PostmanBodyMode;
  fields: PostmanField[];
  raw: string;
  /** URL baru endpoint (termasuk {{variabel}}). Kosong = URL di collection tidak diubah. */
  url?: string;
  /** Daftar header baru (menggantikan seluruh header request). Tidak dikirim = header tidak diubah. */
  headers?: PostmanHeader[];
  /** Method baru: GET, POST, PUT, PATCH, atau DELETE. Tidak dikirim = method di collection tidak diubah. */
  method?: string;
}

/** Variabel env Postman yang disimpan bot (postman-env/<idTab>.json). */
export interface PostmanEnvVar {
  key: string;
  value: string;
  secret: boolean;
  enabled: boolean;
}

/** Env Postman per tab project. Production tidak memakai nilai bawaan Pengaturan. */
export type PostmanEnvName = 'local' | 'production';

// ---- Login Postman ----
/** Satu isian login: nama field di body request dan variabel env yang menyimpan nilainya. */
export interface PostmanLoginInput {
  field: string;
  envVar: string;
}

/** Pemetaan satu nilai di respons login (mis. "data.access_token") ke variabel env (mis. "token"). */
export interface PostmanLoginMap {
  path: string;
  envVar: string;
}

/**
 * Satu akun login: nama tombol dan variabel env tempat email dan password akun itu disimpan (nilainya tidak ikut).
 * Bila `requestKey` terisi, akun memakai request login sendiri (di collection yang sama dengan login bawaan).
 * Akun tanpa `requestKey` memakai request dan field bawaan di PostmanLoginConfig.
 * `maps` berlaku untuk semua akun: bila terisi, nilai respons login akun ini disimpan ke variabel env di sini
 * (mis. token_customer); bila kosong atau tidak ada, dipakai pemetaan bawaan.
 */
export interface PostmanLoginAccount {
  /** Nama tombol, mis. "Login si A". Unik dalam satu pengaturan. */
  name: string;
  /** Variabel env email atau username ('' bila login tidak memakai identitas). */
  identityVar: string;
  passwordVar: string;
  /** Request login khusus akun ini (indeks bertingkat). Kosong atau tidak ada = pakai request bawaan. */
  requestKey?: string;
  /** Nama request khusus; dicocokkan sebelum dikirim, seperti request login bawaan. */
  requestName?: string;
  /** Nama field identitas di body request khusus ('' = request itu tanpa identitas). Hanya berlaku bila requestKey terisi. */
  identityField?: string;
  /** Nama field password di body request khusus. Hanya berlaku bila requestKey terisi. */
  passwordField?: string;
  /** Pemetaan respons ke env khusus akun ini. Kosong atau tidak ada = pakai pemetaan bawaan. Berlaku untuk semua akun. */
  maps?: PostmanLoginMap[];
}

export interface PostmanLoginConfig {
  /** Collection tempat request login berada (key request hanya berlaku di collection ini). */
  postmanRelPath: string;
  requestKey: string;
  requestName: string;
  /** Email atau username. field kosong = login tidak memakai identitas. envVar = milik akun pertama yang memakai request bawaan. */
  identity: PostmanLoginInput;
  /** envVar = milik akun pertama yang memakai request bawaan. */
  password: PostmanLoginInput;
  /** Pemetaan bawaan; dipakai akun yang tidak punya pemetaan sendiri. */
  maps: PostmanLoginMap[];
  /** Daftar akun, satu tombol per akun. Kosong atau tidak ada = satu tombol memakai identity dan password di atas. */
  accounts?: PostmanLoginAccount[];
}

/** Nilai env yang wajib terisi sebelum login bisa jalan. */
export interface PostmanLoginNeed {
  kind: 'identity' | 'password';
  envVar: string;
}

// ---- Hasil Play (respons per request) ----
export interface PostmanKV {
  key: string;
  value: string;
}

export interface PostmanStepAssertion {
  name: string;
  passed: boolean;
  error?: string;
}

export interface PostmanStep {
  /** Key request di collection (sama dengan PostmanRequestInfo.key). */
  key: string;
  name: string;
  method: string;
  url: string;
  requestHeaders: PostmanKV[];
  requestBody: string;
  status: number | null;
  statusText: string;
  timeMs: number | null;
  sizeBytes: number | null;
  responseHeaders: PostmanKV[];
  responseBody: string;
  bodyTruncated: boolean;
  assertions: PostmanStepAssertion[];
  /** Error script di luar pm.test (mis. pm.response.json() pada respons bukan JSON). */
  scriptErrors: string[];
  /** Variabel {{...}} yang tidak terisi, atau token kosong. */
  unresolved: string[];
  /** Error kirim request (mis. ECONNREFUSED). */
  error?: string;
  passed: boolean;
}

export interface PostmanPlayResult {
  summary: PostmanSummary;
  steps: PostmanStep[];
  /** Nama variabel yang diperbarui script lalu disimpan ke env. */
  changedVars: string[];
}

// ---- Bentuk respons API (dipakai client) ----
export interface ApiResponse {
  success: boolean;
  message?: string;
}
/** Satu tab project di bilah tab. */
export interface ProjectTab {
  id: string;
  name: string;
}
export interface ConfigResponse extends ApiResponse {
  data?: BotConfig;
  tabs?: ProjectTab[];
  activeTabId?: string;
}
export interface ScanRepoResponse extends ApiResponse {
  scan?: RepoScan;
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
  /** Semua folder di collection, termasuk yang kosong. */
  folders?: PostmanFolderInfo[];
}
export interface PostmanUploadResponse extends ApiResponse {
  filePath?: string;
  fileName?: string;
}
export interface PostmanEnvResponse extends ApiResponse {
  variables?: PostmanEnvVar[];
  envName?: PostmanEnvName;
}
export interface PostmanRunResponse extends ApiResponse {
  play?: PostmanPlayResult;
}
export interface PostmanCollectionsResponse extends ApiResponse {
  collections?: string[];
  filePath?: string;
}
export interface PostmanLoginResponse extends ApiResponse {
  /** Pengaturan login tersimpan (null bila belum ada). */
  config?: PostmanLoginConfig | null;
  /** True bila login berhasil dan nilai respons sudah ditulis ke env. */
  loggedIn?: boolean;
  /** Isian env yang masih kosong dan wajib diisi dulu. */
  needs?: PostmanLoginNeed[];
  status?: number | null;
  /** Isi respons login (untuk contoh respons atau saat login gagal). */
  responseBody?: string;
  /** Variabel env yang ditulis oleh login. */
  applied?: string[];
  /** Path respons yang tidak ditemukan. */
  missing?: string[];
}

// ---- Database (struktur tabel MySQL) ----
/** Koneksi database yang dikirim ke client; kata sandi tidak pernah ikut. */
export interface DbConnection {
  id: string;
  /** Nama tab. */
  name: string;
  host: string;
  port: number;
  user: string;
  database: string;
  /** Path absolut mysql.exe. */
  mysqlPath: string;
  hasPassword: boolean;
}

/** Isian form koneksi. `password` kosong = pertahankan yang tersimpan, kecuali `clearPassword`. */
export interface DbConnectionInput {
  /** Kosong untuk koneksi baru. */
  id?: string;
  name: string;
  host: string;
  port: number;
  user: string;
  database: string;
  mysqlPath: string;
  password?: string;
  clearPassword?: boolean;
}

export interface DbColumn {
  name: string;
  type: string;
  nullable: boolean;
  hasDefault: boolean;
  defaultValue: string;
  /** PRI, UNI, MUL, atau kosong (dari information_schema). */
  key: string;
  extra: string;
  comment: string;
}

export interface DbIndex {
  name: string;
  unique: boolean;
  columns: string[];
}

export interface DbForeignKey {
  name: string;
  /** Tabel pemilik FK. */
  table: string;
  columns: string[];
  /** Tabel tujuan; berawalan "skema." bila di database lain. */
  refTable: string;
  refColumns: string[];
  onUpdate: string;
  onDelete: string;
}

export interface DbTable {
  name: string;
  /** BASE TABLE atau VIEW. */
  type: string;
  /** Perkiraan jumlah baris dari information_schema. */
  rows: number;
  columns: DbColumn[];
  indexes: DbIndex[];
  /** Relasi keluar: FK milik tabel ini. */
  foreignKeys: DbForeignKey[];
  /** Relasi masuk: FK tabel lain yang menunjuk ke tabel ini. */
  referencedBy: DbForeignKey[];
}

export interface DbSchema {
  database: string;
  tables: DbTable[];
}

export interface DbConnectionsResponse extends ApiResponse {
  connections?: DbConnection[];
  connection?: DbConnection;
}
export interface DbSchemaResponse extends ApiResponse {
  schema?: DbSchema;
}

// ---- Pemindaian simbol dan prompt per repo ----
export interface RepoFileSymbols {
  path: string;
  /** Mis. "class AuthController" atau "rute". */
  summary: string;
  symbols: string[];
  focus?: boolean;
}

export interface RepoSymbolScan {
  files: RepoFileSymbols[];
  totalFiles: number;
  truncated: boolean;
}

export interface RepoPromptResponse extends ApiResponse {
  filePath?: string;
  mode?: 'created' | 'updated';
  written?: boolean;
  fileCount?: number;
  truncated?: boolean;
  preview?: string;
}
