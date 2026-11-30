'use client';

import { useEffect, useState } from 'react';
import { getJson, postJson } from '@/lib/client';
import { DEFAULT_CONFIG } from '@/lib/defaultConfig';
import type { BotConfig, ConfigResponse } from '@/lib/types';

export function useBotConfig() {
    const [config, setConfig] = useState<BotConfig>(DEFAULT_CONFIG);
    const [loaded, setLoaded] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        getJson<ConfigResponse>('/api/config')
            .then((res) => {
                if (res.success && res.data) setConfig(res.data);
            })
            .catch(() => {
                /* pakai default */
            })
            .finally(() => setLoaded(true));
    }, []);

    /** Mengembalikan true jika berhasil disimpan. `next` dipakai wizard agar tidak menunggu setState. */
    const save = async (next?: BotConfig): Promise<boolean> => {
        setSaving(true);
        try {
            const res = await postJson<ConfigResponse>('/api/config', next ?? config);
            if (res.success && res.data) setConfig(res.data);
            return res.success;
        } catch {
            return false;
        } finally {
            setSaving(false);
        }
    };

    return { config, setConfig, loaded, saving, save };
}