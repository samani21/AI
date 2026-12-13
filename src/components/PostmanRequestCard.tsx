import { Paperclip, Play, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { PostmanField, PostmanFieldKind, PostmanHeader, PostmanRequestInfo, PostmanStep } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { PostmanHeadersEditor } from './PostmanHeadersEditor';
import { PostmanStepView } from './PostmanStepView';

const INPUT_BASE =
    'rounded-lg border border-line bg-ink/60 px-2.5 py-2 font-mono text-xs text-fg placeholder:text-muted focus:border-sun focus:ring-4 focus:ring-sun/20 focus:outline-none sm:py-1.5';
const INPUT = `w-full ${INPUT_BASE}`;

const URL_PREFIX_RE = /^(\{\{\s*([A-Za-z_][\w.-]*)\s*\}\})([\s\S]*)$/;

/** Method yang bisa dipilih (sama dengan form request baru). */
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
/** Method yang punya body yang bisa diedit. */
const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH']);

/**
 * Pisahkan awalan variabel di URL (mis. "{{base_url}}") dari sisanya.
 * Awalan dikunci karena nilainya diatur di env; sisanya (path dan query) yang diubah.
 */
export function splitUrl(url: string): { prefix: string; prefixKey: string | null; rest: string } {
    const match = URL_PREFIX_RE.exec(url);
    if (!match) return { prefix: '', prefixKey: null, rest: url };
    return { prefix: match[1] ?? '', prefixKey: match[2] ?? null, rest: match[3] ?? '' };
}

/** Variabel {{...}} yang dipakai endpoint, beserta nilainya di env yang aktif. */
export interface UsedVar {
    key: string;
    value: string;
    secret: boolean;
    placeholder: string;
}

interface Props {
    request: PostmanRequestInfo;
    /** Method yang sedang diedit; sama dengan method di collection bila belum diubah. */
    method: string;
    /** URL yang sedang diedit (termasuk {{variabel}}). */
    url: string;
    fields: PostmanField[];
    raw: string;
    headers: PostmanHeader[];
    edited: boolean;
    step?: PostmanStep;
    busyAction: string | null;
    playing: boolean;
    saving: boolean;
    envLabel: string;
    production: boolean;
    /** True bila env punya perubahan yang belum tersimpan (ikut disimpan lewat tombol Simpan). */
    envDirty: boolean;
    resolvedUrl: string;
    usedVars: UsedVar[];
    onMethod: (value: string) => void;
    onUrl: (value: string) => void;
    onVar: (key: string, value: string) => void;
    onRaw: (value: string) => void;
    onPatchField: (index: number, patch: Partial<PostmanField>) => void;
    onAddField: (kind: PostmanFieldKind) => void;
    onRemoveField: (index: number) => void;
    onPatchHeader: (index: number, patch: Partial<PostmanHeader>) => void;
    onAddHeader: (header?: PostmanHeader) => void;
    onRemoveHeader: (index: number) => void;
    onUpload: (index: number, file: File) => void;
    onReset: () => void;
    onPlay: () => void;
    onSave: () => void;
}

interface RowProps {
    field: PostmanField;
    index: number;
    allowFile: boolean;
    uploading: boolean;
    onPatch: (index: number, patch: Partial<PostmanField>) => void;
    onRemove: (index: number) => void;
    onUpload: (index: number, file: File) => void;
}

/** Di HP satu field jadi kartu kecil dua baris; mulai sm kembali satu baris lima kolom. */
function FieldRow({ field, index, allowFile, uploading, onPatch, onRemove, onUpload }: RowProps) {
    const missingFile = field.kind === 'file' && field.needsUpload && !field.filePath;

    return (
        <li className="flex flex-col gap-2 rounded-xl border border-line bg-ink/30 p-2.5 sm:grid sm:grid-cols-[auto_1fr_auto_2fr_auto] sm:items-center sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
            <div className="flex items-center gap-2 sm:contents">
                <input
                    type="checkbox"
                    checked={field.enabled}
                    className="size-4 shrink-0 accent-[var(--color-sun)]"
                    aria-label={`Aktifkan field ${field.key || index + 1}`}
                    onChange={(e) => onPatch(index, { enabled: e.target.checked })}
                />
                <input
                    className={`min-w-0 flex-1 ${INPUT_BASE}`}
                    value={field.key}
                    placeholder="nama field"
                    aria-label="Nama field"
                    onChange={(e) => onPatch(index, { key: e.target.value })}
                />
                <button
                    type="button"
                    aria-label="Hapus field"
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fail sm:order-last sm:size-7"
                    onClick={() => onRemove(index)}
                >
                    <Trash2 className="size-4" aria-hidden />
                </button>
            </div>

            <div className="flex items-center gap-2 sm:contents">
                {allowFile ? (
                    <select
                        className={`shrink-0 ${INPUT_BASE}`}
                        value={field.kind}
                        aria-label="Jenis field"
                        onChange={(e) => onPatch(index, { kind: e.target.value === 'file' ? 'file' : 'text' })}
                    >
                        <option value="text">Teks</option>
                        <option value="file">File</option>
                    </select>
                ) : (
                    <span className="shrink-0 text-xs text-muted">Teks</span>
                )}

                {field.kind === 'file' ? (
                    <label
                        className={`flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-xs focus-within:border-sun sm:min-h-0 ${
                            missingFile ? 'border-fail/60 text-fail' : 'border-line text-muted hover:text-fg'
                        }`}
                    >
                        <Paperclip className="size-3.5 shrink-0" aria-hidden />
                        <span className="truncate">
                            {uploading ? 'Mengunggah...' : field.fileName || 'Pilih file'}
                            {missingFile && field.fileName ? ' (tidak terbaca, unggah ulang)' : ''}
                        </span>
                        <input
                            type="file"
                            className="sr-only"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) onUpload(index, file);
                                e.target.value = '';
                            }}
                        />
                    </label>
                ) : (
                    <input
                        className={`min-w-0 flex-1 ${INPUT_BASE}`}
                        value={field.value}
                        placeholder="nilai"
                        aria-label="Nilai field"
                        onChange={(e) => onPatch(index, { value: e.target.value })}
                    />
                )}
            </div>
        </li>
    );
}

export function PostmanRequestCard({
    request,
    method,
    url,
    fields,
    raw,
    headers,
    edited,
    step,
    busyAction,
    playing,
    saving,
    envLabel,
    production,
    envDirty,
    resolvedUrl,
    usedVars,
    onMethod,
    onUrl,
    onVar,
    onRaw,
    onPatchField,
    onAddField,
    onRemoveField,
    onPatchHeader,
    onAddHeader,
    onRemoveHeader,
    onUpload,
    onReset,
    onPlay,
    onSave,
}: Props) {
    const allowFile = request.mode === 'formdata';
    const busy = busyAction !== null;
    const { prefix, rest } = splitUrl(url);
    const bodyEditable = BODY_METHODS.has(method);
    const methodOptions = METHODS.includes(method) ? METHODS : [method, ...METHODS];
    const methodChanged = method !== request.method;

    const actions = (
        <div className="flex flex-wrap items-center gap-2">
            {edited && <span className="rounded-md border border-sun/60 px-1.5 text-[10px] text-sun">diubah</span>}
            <Button
                disabled={busy || (!edited && !envDirty)}
                loading={saving}
                icon={<Save className="size-3.5" aria-hidden />}
                onClick={onSave}
            >
                Simpan
            </Button>
            <Button
                variant="primary"
                disabled={busy}
                loading={playing}
                icon={<Play className="size-3.5" aria-hidden />}
                onClick={onPlay}
            >
                Jalankan
            </Button>
        </div>
    );

    return (
        <Card title={`${method} ${request.name}`} actions={actions}>
            <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    {request.folder && <span className="min-w-0 truncate">{request.folder}</span>}
                    <span
                        className={`rounded-md border px-1.5 text-[10px] ${production ? 'border-fail/60 text-fail' : 'border-line text-muted'}`}
                    >
                        env {envLabel}
                    </span>
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="postman-url" className="block text-xs font-semibold text-fg">
                        Method dan URL endpoint
                    </label>
                    <div className="flex items-stretch gap-2">
                        <select
                            className={`shrink-0 ${INPUT_BASE}`}
                            value={method}
                            aria-label="Method request"
                            onChange={(e) => onMethod(e.target.value)}
                        >
                            {methodOptions.map((m) => (
                                <option key={m} value={m}>
                                    {m}
                                </option>
                            ))}
                        </select>
                        <div className="flex min-w-0 flex-1 items-stretch">
                            {prefix !== '' && (
                                <span
                                    title={`${prefix} diatur di env ${envLabel}`}
                                    className="flex max-w-[45%] shrink-0 items-center truncate rounded-l-lg border border-r-0 border-line bg-raised px-2.5 font-mono text-xs text-muted"
                                >
                                    {prefix}
                                </span>
                            )}
                            <input
                                id="postman-url"
                                className={`min-w-0 flex-1 ${INPUT_BASE} ${prefix !== '' ? 'rounded-l-none' : ''}`}
                                value={rest}
                                spellCheck={false}
                                autoComplete="off"
                                placeholder="/api/v1/..."
                                onChange={(e) => onUrl(`${prefix}${e.target.value}`)}
                            />
                        </div>
                    </div>
                    {methodChanged && (
                        <p className="text-[11px] text-muted">
                            Method diubah dari {request.method} ke {method}. Ikut tersimpan lewat tombol Simpan dan dipakai saat
                            Jalankan.
                        </p>
                    )}
                    {prefix !== '' && (
                        <p className="text-[11px] text-muted">
                            {prefix} diatur di Env {envLabel} (panel di atas), bukan di sini. Yang diubah di sini path dan
                            query-nya.
                        </p>
                    )}
                    {resolvedUrl !== url && (
                        <div className="font-mono text-[11px] break-all text-fg">{resolvedUrl}</div>
                    )}
                </div>

                {usedVars.length > 0 && (
                    <div className="space-y-2">
                        <div className="text-xs font-semibold text-fg">Variabel di endpoint ini</div>
                        <ul className="space-y-3 sm:space-y-2">
                            {usedVars.map((v) => (
                                <li
                                    key={v.key}
                                    className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[minmax(6rem,1fr)_3fr] sm:gap-2"
                                >
                                    <label htmlFor={`postman-var-${v.key}`} className="truncate font-mono text-[11px] text-muted">
                                        {v.key}
                                    </label>
                                    <input
                                        id={`postman-var-${v.key}`}
                                        className={v.secret ? `${INPUT} [-webkit-text-security:disc]` : INPUT}
                                        type="text"
                                        value={v.value}
                                        placeholder={v.placeholder}
                                        autoComplete="off"
                                        onChange={(e) => onVar(v.key, e.target.value)}
                                    />
                                </li>
                            ))}
                        </ul>
                        <p className="text-[11px] text-muted">
                            Nilai ini milik env {envLabel}, bukan bagian collection. Ikut tersimpan lewat tombol Simpan.
                        </p>
                    </div>
                )}

                <div className="space-y-2">
                    <div className="text-xs font-semibold text-fg">Header</div>
                    <PostmanHeadersEditor
                        headers={headers}
                        onPatch={onPatchHeader}
                        onAdd={onAddHeader}
                        onRemove={onRemoveHeader}
                        hint="Header level request saja. Header turunan dari collection atau folder tidak tampil di sini. Pasang token menambah Authorization: Bearer {{token}}; Lepas token hanya mematikan centangnya."
                    />
                </div>

                <div className="space-y-2">
                    <div className="text-xs font-semibold text-fg">Isian</div>
                    {!bodyEditable ? (
                        <p className="text-xs text-muted">Request {method} tidak punya body yang bisa diedit.</p>
                    ) : request.mode === 'raw' ? (
                        <textarea
                            className={`${INPUT} min-h-32`}
                            value={raw}
                            aria-label="Body raw"
                            spellCheck={false}
                            onChange={(e) => onRaw(e.target.value)}
                        />
                    ) : (
                        <>
                            {fields.length === 0 && <p className="text-xs text-muted">Belum ada field body.</p>}
                            <ul className="space-y-2">
                                {fields.map((field, index) => (
                                    <FieldRow
                                        key={index}
                                        field={field}
                                        index={index}
                                        allowFile={allowFile}
                                        uploading={busyAction === `UPLOAD_${request.key}_${index}`}
                                        onPatch={onPatchField}
                                        onRemove={onRemoveField}
                                        onUpload={onUpload}
                                    />
                                ))}
                            </ul>
                            <div className="flex flex-wrap gap-2">
                                <Button icon={<Plus className="size-3.5" aria-hidden />} onClick={() => onAddField('text')}>
                                    Field teks
                                </Button>
                                {allowFile && (
                                    <Button icon={<Plus className="size-3.5" aria-hidden />} onClick={() => onAddField('file')}>
                                        Field file
                                    </Button>
                                )}
                            </div>
                        </>
                    )}
                </div>

                {edited && (
                    <Button icon={<RotateCcw className="size-3.5" aria-hidden />} onClick={onReset}>
                        Kembalikan ke isi collection
                    </Button>
                )}

                {step && (
                    <div className="space-y-2">
                        <div className="text-xs font-semibold text-fg">Hasil terakhir</div>
                        <PostmanStepView step={step} />
                    </div>
                )}
            </div>
        </Card>
    );
}
