import { AlertCircle, CheckCircle2, FileCode2, Play, TriangleAlert } from 'lucide-react';
import type { ParsedFile, SkippedFile } from '@/lib/claudeParser';
import { POSTMAN_BADGE, ROLE_BADGE } from '@/lib/repoDefaults';
import type { ApplyResultItem, RepoConfig } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

function splitPath(path: string) {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? { dir: '', name: path } : { dir: path.slice(0, idx + 1), name: path.slice(idx + 1) };
}

function badgeFor(target: string, repos: RepoConfig[]): string {
  if (target === 'POSTMAN') return POSTMAN_BADGE;
  const repo = repos.find((r) => r.id === target);
  return repo ? ROLE_BADGE[repo.role] : ROLE_BADGE.other;
}

interface Props {
  files: ParsedFile[];
  skipped?: SkippedFile[];
  repos: RepoConfig[];
  results: ApplyResultItem[];
  busy: boolean;
  disabled: boolean;
  onApply: () => void;
}

export function ApplyFilesCard({ files, skipped = [], repos, results, busy, disabled, onApply }: Props) {
  const okCount = results.filter((r) => r.status === 'ok').length;
  const errCount = results.length - okCount;
  const isEmpty = files.length === 0 && skipped.length === 0;

  return (
    <Card
      step={2}
      title="Terapkan file ke repo"
      actions={
        <Button
          variant="primary"
          loading={busy}
          disabled={files.length === 0 || disabled}
          icon={<Play className="size-3.5" aria-hidden />}
          onClick={onApply}
        >
          {files.length > 0 ? `Terapkan ${files.length} file` : 'Terapkan'}
        </Button>
      }
    >
      {isEmpty ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line py-8 text-center">
          <FileCode2 className="size-6 text-muted" aria-hidden />
          <p className="text-sm text-fg">Belum ada file kode</p>
          <p className="max-w-xs px-4 text-xs text-muted">
            Tempel jawaban Claude di langkah 1. Blok kode dengan nama file akan muncul di sini.
          </p>
        </div>
      ) : (
        <>
          {results.length > 0 && (
            <p className="mb-3 text-xs">
              <span className="text-pass">{okCount} berhasil</span>
              {errCount > 0 && <span className="text-fail"> dan {errCount} gagal</span>}
            </p>
          )}
          <ul className="space-y-1.5 sm:max-h-64 sm:overflow-y-auto sm:pr-1">
            {files.map((file) => {
              const applied = results.find((r) => r.path === file.path && r.target === file.target);
              const { dir, name } = splitPath(file.path);
              return (
                <li key={file.id} className="rounded-xl border border-line bg-raised/40 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-xs ${badgeFor(file.target, repos)}`}>
                        {file.target.toUpperCase()}
                      </span>
                      <span className="truncate font-mono text-xs" title={file.path}>
                        <span className="text-muted">{dir}</span>
                        <span className="text-fg">{name}</span>
                      </span>
                    </div>
                    {applied?.status === 'ok' && <CheckCircle2 className="size-4 shrink-0 text-pass" aria-label="Berhasil" />}
                    {applied?.status === 'error' && <AlertCircle className="size-4 shrink-0 text-fail" aria-label="Gagal" />}
                  </div>
                  {applied?.status === 'error' && <p className="mt-1.5 text-xs text-fail">{applied.error}</p>}
                </li>
              );
            })}
          </ul>

          {skipped.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs text-muted">Perlu edit manual ({skipped.length}), tidak ikut Terapkan:</p>
              <ul className="space-y-1.5">
                {skipped.map((file) => {
                  const { dir, name } = splitPath(file.path);
                  return (
                    <li
                      key={`${file.target}-${file.path}`}
                      className="rounded-xl border border-amber-500/40 bg-raised/40 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <TriangleAlert className="size-4 shrink-0 text-amber-400" aria-hidden />
                        <span className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-xs ${badgeFor(file.target, repos)}`}>
                          {file.target.toUpperCase()}
                        </span>
                        <span className="truncate font-mono text-xs" title={file.path}>
                          <span className="text-muted">{dir}</span>
                          <span className="text-fg">{name}</span>
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted">{file.reason}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
