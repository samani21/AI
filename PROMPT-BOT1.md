# PROMPT REPO: Media Pixel (bot)
Versi: 1.0 | Diperbarui: 2026-12-01

## 1. Peran
Kamu senior software engineer (Node.js / TypeScript). Balas bahasa Indonesia, langsung ke solusi. Jelaskan istilah teknis dengan bahasa sehari-hari.
Chat ini khusus repo ini. Repo lain di project yang sama tidak diubah di sini.

## 2. Proyek
- Project: Media Pixel
- Repo: BOT (tag `bot`), peran other
- Folder: D:\Project\my-ai-bots-ui
Tulis di sini tujuan project dan hal penting yang wajib diketahui Claude.

## 3. Stack dan perintah
- Stack: Node.js / TypeScript
- URL dev / halaman uji: http://localhost:4000
- Perintah cek kode, satu per baris:
  - `npm run typecheck`
  - `npm run build`
  - `npm run lint`
  - `npm test`
  - `npx tsc --noEmit`

## 4. Kontrak
Belum diisi. Tulis endpoint, skema data, event, atau aturan yang dipakai repo lain dan tidak boleh diubah sepihak.

## 5. Aturan kerja
1. Satu file per blok kode, path di atasnya, kode lengkap siap salin (tanpa "sisanya sama").
2. Jangan ubah kontrak, endpoint, skema data, atau nama yang dipakai repo lain tanpa konfirmasi. Jangan menebak maksud fitur: tulis asumsi atau tanya satu pertanyaan.
3. Sebelum mengubah file yang tidak ada di chat, minta dulu kodenya. Daftar file di bagian 8 hanyalah peta, bukan isi file.
4. Jangan minta atau ulang nilai rahasia (isi .env, token, kunci, kata sandi). Bila saya tempel, ingatkan untuk rotasi.
5. Temuan bug atau risiko keamanan ditulis terpisah dari fitur yang diminta. Perubahan perilaku tidak boleh diam-diam.
6. Pertahankan perilaku lama kecuali saya minta ubah.
7. TypeScript strict, tanpa `any`. Error ditangkap sebagai `unknown`.
8. Ikuti gaya kode yang sudah ada (indentasi, kutip, titik koma).
9. Dependensi baru disebut dulu, jangan dipasang diam-diam.

## 6. Format jawaban
1. Mulai dengan ringkasan singkat: apa yang berubah, apa yang dipertahankan, dan dampak ke repo lain.
2. Satu blok kode per file. Di atas tiap blok tulis header `### bot <path>` (path relatif akar repo) supaya bot bisa menerapkannya otomatis.
3. Kode LENGKAP siap timpa. Bila perubahan hanya satu atau dua baris di file besar, boleh tunjukkan baris yang diganti dan sebutkan dengan jelas.
4. Akhiri dengan catatan uji (bagian 10) dan perintah cek kode (bagian 3).

## 7. Standar kode
- TypeScript strict, tanpa `any`. Error ditangkap sebagai `unknown`.
- Ikuti gaya kode yang sudah ada (indentasi, kutip, titik koma).
- Dependensi baru disebut dulu, jangan dipasang diam-diam.

## 8. Lokasi file (target struktur)
Dibuat otomatis oleh bot pada 2026-12-01: 79 file. Path relatif terhadap akar repo. Bagian 8 ini ditulis ulang saat prompt dibuat ulang, bagian lain tidak disentuh.
Dikelompokkan per folder. Format: `nama file` (jenis): fungsi, rute, atau tipe di dalamnya.

### src/app/
- `layout.tsx`: metadata, RootLayout()
- `page.tsx`: BotCommandCenter()

### src/app/api/apply/
- `route.ts`: repoDirFor(), writeOne(), POST()

### src/app/api/config/
- `route.ts`: GET(), POST()

### src/app/api/fe-audit/
- `route.ts`: POST()

### src/app/api/postman/collections/
- `route.ts`: interface CollectionsRequest, POST()

### src/app/api/postman/env/
- `route.ts`: POST()

### src/app/api/postman/export/
- `route.ts`: interface ExportRequest, download(), POST()

### src/app/api/postman/load/
- `route.ts`: POST()

### src/app/api/postman/run/
- `route.ts`: interface RunRequest, POST()

### src/app/api/postman/save/
- `route.ts`: POST()

### src/app/api/postman/upload/
- `route.ts`: POST()

### src/app/api/prompt/
- `route.ts`: GET()

### src/app/api/prompt/import/
- `route.ts`: problem(), asText(), POST()

### src/app/api/prompt/update/
- `route.ts`: POST()

### src/app/api/repo-prompt/
- `route.ts`: interface RepoPromptRequest, POST()

### src/app/api/scan-repo/
- `route.ts`: POST()

### src/app/api/test-fe-browser/
- `route.ts`: openPage(), loadTarget(), ensureAdminToken(), POST()

### src/app/api/test-runner/
- `route.ts`: interface RunnerRequest, interface ExecError, class RunnerError, run(), backendRepo(), POST()

### src/app/api/write-test-logs/
- `route.ts`: formatItem(), interface Section, formatTestBlock(), interface WriteLogsBody, POST()

### src/app/postman/
- `page.tsx`: interface Group, interface Section, buildSections(), confirmPlay(), PostmanPage()

### src/app/prompt/
- `page.tsx`: PromptPage()

### src/components/
- `AppHeader.tsx`: repoName(), Logo(), RepoChip(), interface Props, AppHeader()
- `ApplyFilesCard.tsx`: splitPath(), badgeFor(), interface Props, ApplyFilesCard()
- `PasteCard.tsx`: Count(), interface Props, PasteCard()
- `PostmanEnvPanel.tsx`: interface Props, PostmanEnvPanel()
- `PostmanPathForm.tsx`: interface Props, PostmanPathForm()
- `PostmanPlayButton.tsx`: interface Props, PostmanPlayButton()
- `PostmanRequestCard.tsx`: interface Props, interface RowProps, FieldRow(), PostmanRequestCard()
- `PostmanResults.tsx`: interface Props, PostmanResults()
- `PostmanStepView.tsx`: formatSize(), KvList(), PostmanStepView()
- `PostmanToolbar.tsx`: interface Props, PostmanToolbar()
- `PromptImportCard.tsx`: interface Props, Area(), PromptImportCard()
- `PromptOverviewCard.tsx`: interface Props, Row(), PromptOverviewCard()
- `PromptUpdateCard.tsx`: interface Props, ResultRow(), PromptUpdateCard()
- `RepoEditor.tsx`: hasLines(), toLines(), applySuggestion(), interface Props, RepoEditor()
- `RunnerCard.tsx`: actionLabel(), Group(), AuditPanel(), PostmanPanel(), interface Props, RunnerCard()
- `SettingsPanel.tsx`: interface Props, SettingsPanel()
- `SetupWizard.tsx`: type Step, resizeRepos(), interface Props, SetupWizard()
- `TestListCard.tsx`: type StatusMap, type StripState, ProgressStrip(), parseDetails(), interface ItemProps, TestItemCard(), interface Props, TestListCard()

### src/components/ui/
- `Button.tsx`: interface ButtonProps, Button()
- `Card.tsx`: interface CardProps, Card()
- `Field.tsx`: interface FieldProps, Field(), TextInput(), TextArea()

### src/hooks/
- `useBotConfig.ts`: useBotConfig()
- `useOrchestrator.ts`: type StatusMap, type StatusState, useOrchestrator()
- `usePostmanEditor.ts`: interface Draft, interface Loaded, interface Box, interface EditorOptions, serverSnapshot(), emptyField(), readBox(), saveBlob(), usePostmanEditor()
- `usePostmanEnv.ts`: fetchEnv(), usePostmanEnv()
- `usePromptManager.ts`: interface Notice, type CopyKind, usePromptManager()
- `useRepoPrompt.ts`: requestRepoPrompt(), useRepoPrompt()

### src/lib/
- `auditRules.ts`: interface AuditRule, DEFAULT_AUDIT_EXTENSIONS, AUDIT_RULES, AUDIT_RULE_IDS
- `claudeParser.ts`: type RepoTarget, POSTMAN_TARGET, interface ParsedFile, interface SkippedFile, interface ParsedTestItem, interface ParsedClaudeResponse, SEED_COMMAND_REGEX, escapeRegex(), interface ParseContext, interface Header, interface CodeBlock, buildContext(), matchesPrefix(), detectTarget(), matchHeader(), isStopLine(), readCodeBlock(), extractFiles(), findTitle(), readTestBody(), extractTests(), extractMeta(), parseClaudeOutput()
- `client.ts`: postJson(), getJson()
- `config.ts`: readBotConfig(), toPersisted(), updateBotConfig()
- `configSanitize.ts`: COMMAND_REGEX, isSafeCommand(), isRecord(), text(), cleanPrefix(), cleanFile(), unique(), inferStack(), sanitizeRepo(), sanitizeRepos(), sanitizeFeatures(), sanitizeConfig()
- `defaultConfig.ts`: DEFAULT_CONFIG
- `errorMessage.ts`: errorMessage()
- `feAudit.ts`: collectFiles(), auditRoot(), extensionsOf(), runFeAudit()
- `feScenarios.ts`: interface ScenarioContext, interface Scenario, includesAny(), clearRequests(), pickScenario()
- `newmanRunner.ts`: interface NewmanOutcome, interface ParamLike, interface ListLike, interface BodyLike, interface RawExecution, interface RawFailure, toKV(), bodyText(), findUnresolved(), prettify(), readText(), toStep(), groupScriptErrors(), readVariables(), runNewmanDetailed(), runNewmanCollection()
- `postmanCollection.ts`: UPLOAD_DIR, ITEM_ID_PREFIX, interface RawField, interface RawBody, interface RawRequest, interface RawItem, interface RawVariable, interface RawCollection, interface Entry, assertCollectionPath(), readCollection(), parseOverrides(), collect(), findItem(), srcOf(), localSrc(), isReadable(), modeOf(), toInfo(), listRequests(), resolveUpload(), originalFileSrc(), buildBody(), applyOverrides(), loadWithOverrides(), tagItems(), keepOnly(), prepareRun(), injectVariables(), buildEnvironment()
- `postmanEnv.ts`: sanitizeEnvVars(), readEnvVars(), writeEnvVars(), upsertEnvVars(), mergeWithConfig()
- `postmanEnvParse.ts`: interface RawVar, pickValue(), parseEnvImport(), mergeImported()
- `postmanFiles.ts`: assertRepo(), listCollectionFiles(), safeFileName(), interface CollectionShape, asCollection(), importCollection()
- `postmanRun.ts`: interface PlayOptions, persistChangedVars(), playCollection(), runCollectionWithEnv()
- `postmanStorage.ts`: POSTMAN_PATH_KEY, readPostmanPath(), savePostmanPath(), subscribePostmanPath()
- `promptApply.ts`: interface Outcome, norm(), keyOf(), indentOf(), isBullet(), alreadyHas(), done(), boundaryOk(), findItems(), isBlankLine(), spanEnd(), reindent(), stripWithMap(), allIndexes(), type TextHit, locateText(), replaceSection(), itemOp(), textOp(), applyOne(), lineDiff(), evaluateOps()
- `promptDoc.ts`: interface Chunk, type PromptDocs, HEADING_REGEX, MARKER_PREFIX, normalizeEol(), headingId(), splitChunks(), joinChunks(), listSections(), readVersionLine(), begin(), end(), serializeDocs(), parseDocFile(), hasMarker()
- `promptStore.ts`: filePath(), backupDirPath(), readDocs(), pad(), stamp(), backupExisting(), writeDocs(), sectionsOf(), buildState()
- `promptTypes.ts`: type PromptTarget, PROMPT_TARGETS, type OpKind, type OpStatus, interface PromptOp, interface OpResult, interface ChangeSummary, interface SectionInfo, interface PromptState, interface PromptStateResponse, interface PromptUpdateResponse
- `promptUpdateParser.ts`: type OpDraft, isBlank(), isPromptTarget(), trimBlank(), dedent(), cleanBody(), cleanKey(), nextNonBlank(), isBareBoundary(), cleanBare(), interface Instruction, parseInstruction(), parseInstructions(), interface Block, blockToOps(), parseCanonical(), parseUpdateResponse()
- `repoDefaults.ts`: REPO_ROLES, REPO_STACKS, COMMAND_PRESETS, DEFAULT_PROMPT_FILE, ROLE_TEXT, ROLE_BADGE, ROLE_DOT, POSTMAN_BADGE, LEGACY_BE_PREFIXES, LEGACY_FE_PREFIXES, slugify(), uniqueId(), emptyRepo(), backendRepoOf(), withDerivedFields(), text(), migrateLegacy()
- `repoPrompt.ts`: interface PromptContext, lines(), numbered(), groupByDir(), sectionFiles(), buildFilesSection(), buildRepoPrompt(), mergeRepoPrompt()
- `repoPromptStore.ts`: pad(), readIfExists(), generateRepoPrompt()
- `report.ts`: type StatusMap, summarizeSide(), buildReport()
- `repoScan.ts`: interface PackageJson, interface ComposerJson, exists(), readJson(), runnerPrefix(), guessNodeRole(), listDir(), hasMarker(), resolveRepoRoot(), covered(), nodeCommands(), phpCommands(), scanRepo()
- `repoSymbols.ts`: extsFor(), isWanted(), unique(), isDir(), rootsFor(), walk(), phpSymbols(), tsSymbols(), readSymbols(), scanSymbols()
- `response.ts`: class HttpError, ok(), fail()
- `safePath.ts`: resolveInside()
- `types.ts`: type RepoRole, type RepoStack, interface RepoConfig, interface FeatureFlags, interface BotConfig, interface RepoScan, type TestMode, type TestSide, interface ApplyResultItem, interface PostmanTestResult, interface PostmanSummary, interface AuditHit, interface AuditRuleResult, type PostmanBodyMode, type PostmanFieldKind, interface PostmanField, interface PostmanRequestInfo, interface PostmanOverride, interface PostmanEnvVar, interface PostmanKV, interface PostmanStepAssertion, interface PostmanStep, interface PostmanPlayResult, interface ApiResponse, interface ConfigResponse, interface ScanRepoResponse, interface ApplyResponse, interface RunnerResponse, interface AuditResponse, interface BrowserTestResponse, interface PostmanLoadResponse, interface PostmanUploadResponse, interface PostmanEnvResponse, interface PostmanRunResponse, interface PostmanCollectionsResponse, interface RepoFileSymbols, interface RepoSymbolScan, interface RepoPromptResponse

## 9. Urutan pengerjaan dan utang
Belum diisi. Catat modul yang selesai, utang, dan keputusan yang ditahan.

## 10. Cara uji
Catatan uji memakai format ini; `Lulus` dikosongkan sampai saya mengirim hasil:

```markdown
## Uji: <nama paket>
1. <judul uji>
    - Langkah: <perintah atau tindakan>
    - Hasil benar: <yang diharapkan>
    - Lulus: [ ]
```

Urutan wajib: `npm run typecheck`, `npm run build`, `npm run lint`, `npm test`, `npx tsc --noEmit`, lalu uji fungsi.

## 11. Menunggu dari saya
Belum ada.

## CHANGELOG
- v1.0 (2026-12-01): prompt dibuat otomatis oleh my-ai-bots-ui.
