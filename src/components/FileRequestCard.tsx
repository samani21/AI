import { FileText, Trash2 } from 'lucide-react';
import type { FileRequest, RequestSource } from '@/lib/fileRequest';
import { ROLE_TEXT } from '@/lib/repoDefaults';
import type { RepoConfig } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field, TextArea } from './ui/Field';

interface Props {
    text: string;
    repos: RepoConfig[];
    repoId: string;
    request: FileRequest;
    busy: boolean;
    onText: (value: string) => void;
    onRepo: (id: string) => void;
    onRead: () => void;
    onClear: () => void;
}

const SOURCE_LABEL: Record<RequestSource, string> = {
    blok: 'dari blok minta-berkas',
    'belum-ada': 'dari baris "belum ada"',
    baris: 'dari baris berisi satu path',
    kosong: 'belum ada path yang dikenali',
};

export function FileRequestCard({ text, repos, repoId, request, busy, onText, onRepo, onRead, onClear }: Props) {
    const count = request.paths.length;

    return (
        <Card step={1} title="Daftar berkas dari AI">
            <div className="space-y-4">
                <div>
                    <p className="mb-1.5 text-sm font-medium text-fg">Repo</p>
                    <div role="radiogroup" aria-label="Repo" className="flex flex-wrap gap-2">
                        {repos.map((r) => {
                            const selected = r.id === repoId;
                            return (
                                <button
                                    key={r.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    title={r.path}
                                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                                        selected ? 'border-sun/60 bg-sun/10' : 'border-line text-muted hover:text-fg'
                                    }`}
                                    onClick={() => onRepo(r.id)}
                                >
                                    <span className={selected ? ROLE_TEXT[r.role] : ''}>{r.id}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <Field
                    label="Jawaban AI atau daftar path"
                    htmlFor="salin-text"
                    hint="Tempel jawaban AI (blok minta-berkas atau baris belum ada), atau ketik satu path per baris."
                >
                    <TextArea
                        id="salin-text"
                        rows={10}
                        value={text}
                        placeholder={'- src/app/page.tsx\n- src/lib/types.ts'}
                        onChange={(e) => onText(e.target.value)}
                    />
                </Field>

                <p className="text-xs text-muted" role="status">
                    {count > 0 ? `${count} path dikenali, ${SOURCE_LABEL[request.source]}.` : SOURCE_LABEL.kosong + '.'}
                    {request.overflow > 0 && ` ${request.overflow} path dibuang karena melebihi batas.`}
                </p>
                {request.rejected.length > 0 && (
                    <p className="text-xs text-rose-400">Ditolak (path tidak valid): {request.rejected.join(', ')}</p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="primary"
                        size="md"
                        loading={busy}
                        disabled={count === 0 || !repoId}
                        icon={<FileText className="size-4" aria-hidden />}
                        onClick={onRead}
                    >
                        Baca berkas
                    </Button>
                    <Button
                        variant="ghost"
                        size="md"
                        disabled={busy || (text === '' && count === 0)}
                        icon={<Trash2 className="size-4" aria-hidden />}
                        onClick={onClear}
                    >
                        Bersihkan
                    </Button>
                </div>
            </div>
        </Card>
    );
}
