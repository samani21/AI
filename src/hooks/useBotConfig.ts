'use client';

import { useEffect, useState } from 'react';
import { getJson, postJson } from '@/lib/client';
import { DEFAULT_CONFIG } from '@/lib/defaultConfig';
import type { BotConfig, ConfigResponse, ProjectTab } from '@/lib/types';

export function useBotConfig() {
    const [config, setConfig] = useState<BotConfig>(DEFAULT_CONFIG);
    const [tabs, setTabs] = useState<ProjectTab[]>([]);
    const [activeTabId, setActiveTabId] = useState('');
    const [loaded, setLoaded] = useState(false);
    const [saving, setSaving] = useState(false);
    const [tabBusy, setTabBusy] = useState(false);

    /** Config, daftar tab, dan tab aktif diperbarui bersamaan supaya tampilan konsisten. */
    const apply = (res: ConfigResponse) => {
        if (res.data) setConfig(res.data);
        if (res.tabs) setTabs(res.tabs);
        if (res.activeTabId !== undefined) setActiveTabId(res.activeTabId);
    };

    useEffect(() => {
        getJson<ConfigResponse>('/api/config')
            .then((res) => {
                if (res.success && res.data) apply(res);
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
            const res = await postJson<ConfigResponse>('/api/config', {
                ...(next ?? config),
                tabId: activeTabId || undefined,
            });
            if (res.success && res.data) apply(res);
            return res.success;
        } catch {
            return false;
        } finally {
            setSaving(false);
        }
    };

    const tabAction = async (body: Record<string, string>): Promise<boolean> => {
        setTabBusy(true);
        try {
            const res = await postJson<ConfigResponse>('/api/projects', body);
            if (res.success) apply(res);
            return res.success;
        } catch {
            return false;
        } finally {
            setTabBusy(false);
        }
    };

    const addTab = () => tabAction({ action: 'create' });
    const switchTab = (id: string) =>
        id === activeTabId ? Promise.resolve(true) : tabAction({ action: 'activate', id });
    const renameTab = (id: string, name: string) => tabAction({ action: 'rename', id, name });
    const closeTab = (id: string) => tabAction({ action: 'close', id });

    return {
        config,
        setConfig,
        loaded,
        saving,
        save,
        tabs,
        activeTabId,
        tabBusy,
        addTab,
        switchTab,
        renameTab,
        closeTab,
    };
}
