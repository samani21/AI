'use client';

import { useEffect, useState } from 'react';
import { getJson, postJson } from '@/lib/client';
import { DEFAULT_CONFIG } from '@/lib/defaultConfig';
import type { BotConfig, ConfigResponse } from '@/lib/types';

export function useBotConfig() {
    const [config, setConfig] = useState<BotConfig>(DEFAULT_CONFIG);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        getJson<ConfigResponse>('/api/config')
            .then((res) => {
                if (res.success && res.data) setConfig(res.data);
            })
            .catch(() => {
                /* pakai default */
            });
    }, []);

    /** Mengembalikan true jika berhasil disimpan. */
    const save = async (): Promise<boolean> => {
        setSaving(true);
        try {
            const res = await postJson<ConfigResponse>('/api/config', config);
            return res.success;
        } catch {
            return false;
        } finally {
            setSaving(false);
        }
    };

    return { config, setConfig, saving, save };
}
