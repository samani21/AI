'use client';

import { useCallback, useEffect, useState } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import type {
  DbConnection,
  DbConnectionInput,
  DbConnectionsResponse,
  DbSchema,
  DbSchemaResponse,
} from '@/lib/types';

const API = '/api/database';

export function useDatabases(tabId: string) {
  const [connections, setConnections] = useState<DbConnection[]>([]);
  const [activeId, setActiveId] = useState('');
  const [ready, setReady] = useState(false);
  const [schemas, setSchemas] = useState<Record<string, DbSchema>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const loadSchema = useCallback(
    async (id: string) => {
      setLoadingId(id);
      setErrors((prev) => ({ ...prev, [id]: '' }));
      try {
        const data = await postJson<DbSchemaResponse>(API, { action: 'schema', tabId, id });
        if (data.success && data.schema) {
          const schema = data.schema;
          setSchemas((prev) => ({ ...prev, [id]: schema }));
        } else {
          setErrors((prev) => ({ ...prev, [id]: data.message ?? 'Gagal membaca struktur database.' }));
        }
      } catch (err: unknown) {
        setErrors((prev) => ({ ...prev, [id]: errorMessage(err, 'Gagal membaca struktur database.') }));
      } finally {
        setLoadingId((current) => (current === id ? '' : current));
      }
    },
    [tabId],
  );

  useEffect(() => {
    let cancelled = false;
    postJson<DbConnectionsResponse>(API, { action: 'list', tabId })
      .then((data) => {
        if (cancelled) return;
        const list = data.connections ?? [];
        setConnections(list);
        setReady(true);
        if (!data.success) setMessage(data.message ?? 'Gagal memuat daftar database.');
        const first = list[0];
        if (first) {
          setActiveId(first.id);
          void loadSchema(first.id);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setMessage(errorMessage(err, 'Gagal memuat daftar database.'));
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [tabId, loadSchema]);

  /** Pindah tab; struktur dibaca sekali lalu disimpan sampai "Muat ulang". */
  const select = (id: string) => {
    setActiveId(id);
    if (!schemas[id] && loadingId !== id) void loadSchema(id);
  };

  /** Mengembalikan true bila tersimpan. */
  const save = async (input: DbConnectionInput): Promise<boolean> => {
    setBusy(true);
    try {
      const data = await postJson<DbConnectionsResponse>(API, { action: 'save', tabId, connection: input });
      if (!data.success) {
        setMessage(data.message ?? 'Gagal menyimpan koneksi.');
        return false;
      }
      setConnections(data.connections ?? []);
      const saved = data.connection;
      if (saved) {
        setActiveId(saved.id);
        // Koneksi berubah: buang struktur lama supaya tidak menampilkan data database sebelumnya.
        setSchemas((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== saved.id)));
        void loadSchema(saved.id);
      }
      setMessage('Tersimpan.');
      return true;
    } catch (err: unknown) {
      setMessage(errorMessage(err, 'Gagal menyimpan koneksi.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    try {
      const data = await postJson<DbConnectionsResponse>(API, { action: 'delete', tabId, id });
      if (!data.success) {
        setMessage(data.message ?? 'Gagal menghapus koneksi.');
        return;
      }
      const list = data.connections ?? [];
      setConnections(list);
      setMessage('Koneksi dihapus.');
      if (activeId === id) {
        const next = list[0]?.id ?? '';
        setActiveId(next);
        if (next && !schemas[next]) void loadSchema(next);
      }
    } catch (err: unknown) {
      setMessage(errorMessage(err, 'Gagal menghapus koneksi.'));
    } finally {
      setBusy(false);
    }
  };

  return {
    connections,
    activeId,
    ready,
    schemas,
    errors,
    loadingId,
    busy,
    message,
    select,
    save,
    remove,
    reload: loadSchema,
  };
}
