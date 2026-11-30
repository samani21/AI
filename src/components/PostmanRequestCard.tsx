import { Paperclip, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { PostmanField, PostmanFieldKind, PostmanRequestInfo } from '@/lib/types';
import { Button } from './ui/Button';

const INPUT =
    'w-full rounded-md border border-line bg-ink px-2 py-1 font-mono text-xs text-fg placeholder:text-muted focus:border-sun/60 focus:outline-none';

interface Props {
    request: PostmanRequestInfo;
    fields: PostmanField[];
    raw: string;
    edited: boolean;
    busyAction: string | null;
    onRaw: (value: string) => void;
    onPatchField: (index: number, patch: Partial<PostmanField>) => void;
    onAddField: (kind: PostmanFieldKind) => void;
    onRemoveField: (index: number) => void;
    onUpload: (index: number, file: File) => void;
    onReset: () => void;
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

function FieldRow({ field, index, allowFile, uploading, onPatch, onRemove, onUpload }: RowProps) {
    const missingFile = field.kind === 'file' && field.needsUpload && !field.filePath;

    return (
        <li className="grid grid-cols-[auto_1fr_auto_2fr_auto] items-center gap-2">
            <input
                type="checkbox"
                checked={field.enabled}
                aria-label={`Aktifkan field ${field.key || index + 1}`}
                onChange={(e) => onPatch(index, { enabled: e.target.checked })}
            />
            <input
                className={INPUT}
                value={field.key}
                placeholder="nama field"
                aria-label="Nama field"
                onChange={(e) => onPatch(index, { key: e.target.value })}
            />

            {allowFile ? (
                <select
                    className={`${INPUT} w-auto`}
                    value={field.kind}
                    aria-label="Jenis field"
                    onChange={(e) => onPatch(index, { kind: e.target.value === 'file' ? 'file' : 'text' })}
                >
                    <option value="text">Teks</option>
                    <option value="file">File</option>
                </select>
            ) : (
                <span className="text-xs text-muted">Teks</span>
            )}

            {field.kind === 'file' ? (
                <label
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1 text-xs focus-within:border-sun/60 ${missingFile ? 'border-fail/60 text-fail' : 'border-line text-muted hover:text-fg'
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
                    className={INPUT}
                    value={field.value}
                    placeholder="nilai"
                    aria-label="Nilai field"
                    onChange={(e) => onPatch(index, { value: e.target.value })}
                />
            )}

            <button
                type="button"
                aria-label="Hapus field"
                className="rounded p-1 text-muted hover:text-fail"
                onClick={() => onRemove(index)}
            >
                <Trash2 className="size-3.5" aria-hidden />
            </button>
        </li>
    );
}

export function PostmanRequestCard({
    request,
    fields,
    raw,
    edited,
    busyAction,
    onRaw,
    onPatchField,
    onAddField,
    onRemoveField,
    onUpload,
    onReset,
}: Props) {
    const allowFile = request.mode === 'formdata';

    return (
        <details className="group border-b border-line last:border-b-0">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs hover:bg-raised/50">
                <span className="w-14 shrink-0 rounded bg-raised px-1.5 py-0.5 text-center font-mono text-[10px] text-sun">
                    {request.method}
                </span>
                <span className="flex-1 truncate text-fg">{request.name}</span>
                {edited && <span className="shrink-0 rounded border border-sun/60 px-1.5 text-[10px] text-sun">diubah</span>}
            </summary>

            <div className="space-y-3 border-t border-line bg-ink px-3 py-3">
                <div className="break-all font-mono text-[11px] text-muted">{request.url}</div>

                {!request.editable ? (
                    <p className="text-xs text-muted">Request {request.method} tidak punya body yang bisa diedit.</p>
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

                {edited && (
                    <Button icon={<RotateCcw className="size-3.5" aria-hidden />} onClick={onReset}>
                        Kembalikan ke isi collection
                    </Button>
                )}
            </div>
        </details>
    );
}