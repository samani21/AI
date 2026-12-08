// Khusus server: semua tab project disimpan di bot-projects.json.
// bot-config.json tetap ditulis sebagai cermin tab aktif, jadi kode lain yang membaca config tidak berubah.
import { randomBytes } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { sanitizeConfig } from './configSanitize';
import { DEFAULT_CONFIG } from './defaultConfig';
import { migrateLegacy, withDerivedFields } from './repoDefaults';
import type { BotConfig, ProjectTab, RepoConfig } from './types';

const CONFIG_PATH = path.join(process.cwd(), 'bot-config.json');
const PROJECTS_PATH = path.join(process.cwd(), 'bot-projects.json');
const MAX_TABS = 12;
const MAIN_TAB_ID = 'p-main';
const NEW_TAB_NAME = 'Project baru';
const TAB_ID_REGEX = /^p-[a-z0-9]{1,16}$/;

type PersistedConfig = ReturnType<typeof toPersisted>;

interface StoredProject {
    id: string;
    config: PersistedConfig;
}

interface Store {
    activeId: string;
    projects: StoredProject[];
}

export interface ProjectsSnapshot {
    config: BotConfig;
    tabs: ProjectTab[];
    activeTabId: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

/** Hanya field asli yang disimpan; field turunan dihitung ulang saat dibaca. */
function toPersisted(config: BotConfig) {
    return {
        setupDone: config.setupDone,
        project: config.project,
        repos: config.repos,
        features: config.features,
        tokenAdmin: config.tokenAdmin,
        tokenPlayer: config.tokenPlayer,
        tokenStorageKey: config.tokenStorageKey,
    };
}

/** bot-config.json lama (termasuk format repoBe/repoFe) jadi tab pertama. */
async function readLegacyConfig(): Promise<BotConfig> {
    try {
        const raw: unknown = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf-8'));
        if (!isRecord(raw)) return withDerivedFields({ ...DEFAULT_CONFIG });
        const source = Array.isArray(raw.repos) ? raw : { ...raw, ...migrateLegacy(raw) };
        return sanitizeConfig(source, DEFAULT_CONFIG);
    } catch {
        return withDerivedFields({ ...DEFAULT_CONFIG });
    }
}

async function loadStore(): Promise<Store> {
    try {
        const raw: unknown = JSON.parse(await fs.readFile(PROJECTS_PATH, 'utf-8'));
        if (isRecord(raw) && Array.isArray(raw.projects)) {
            const projects: StoredProject[] = [];
            for (const item of raw.projects.slice(0, MAX_TABS)) {
                if (!isRecord(item) || typeof item.id !== 'string' || !TAB_ID_REGEX.test(item.id)) continue;
                const id = item.id;
                if (projects.some((p) => p.id === id)) continue;
                projects.push({ id, config: toPersisted(sanitizeConfig(item.config, DEFAULT_CONFIG)) });
            }
            if (projects.length > 0) {
                const active = projects.find((p) => p.id === raw.activeId) ?? projects[0];
                return { activeId: active.id, projects };
            }
        }
    } catch {
        /* file belum ada atau rusak: mulai dari config lama */
    }
    return {
        activeId: MAIN_TAB_ID,
        projects: [{ id: MAIN_TAB_ID, config: toPersisted(await readLegacyConfig()) }],
    };
}

async function writeStore(store: Store): Promise<void> {
    await fs.writeFile(PROJECTS_PATH, JSON.stringify(store, null, 2), 'utf-8');
    const active = activeOf(store);
    await fs.writeFile(CONFIG_PATH, JSON.stringify(active.config, null, 2), 'utf-8');
}

const activeOf = (store: Store): StoredProject =>
    store.projects.find((p) => p.id === store.activeId) ?? store.projects[0];

function findProject(store: Store, id: string): StoredProject {
    const project = store.projects.find((p) => p.id === id);
    if (!project) throw new Error('Tab tidak ditemukan');
    return project;
}

function snapshot(store: Store): ProjectsSnapshot {
    const active = activeOf(store);
    return {
        config: sanitizeConfig(active.config, DEFAULT_CONFIG),
        tabs: store.projects.map((p) => ({ id: p.id, name: p.config.project || NEW_TAB_NAME })),
        activeTabId: active.id,
    };
}

function newTabId(taken: string[]): string {
    let id = `p-${randomBytes(4).toString('hex')}`;
    while (taken.includes(id)) id = `p-${randomBytes(4).toString('hex')}`;
    return id;
}

// ---- Config tab aktif (dipakai semua route lama) ----

export async function readBotConfig(): Promise<BotConfig> {
    return snapshot(await loadStore()).config;
}

export async function readProjects(): Promise<ProjectsSnapshot> {
    return snapshot(await loadStore());
}

/** Repo di semua tab project; repo tab aktif didahulukan supaya menang bila id repo sama. */
export async function readAllRepos(): Promise<RepoConfig[]> {
    const store = await loadStore();
    const active = activeOf(store);
    const ordered = [active, ...store.projects.filter((p) => p.id !== active.id)];
    return ordered.flatMap((p) => sanitizeConfig(p.config, DEFAULT_CONFIG).repos);
}

/**
 * Simpan config ke tab aktif. `expectedTabId` (opsional) mencegah menimpa project yang salah
 * bila tab aktif sudah berpindah (mis. dari jendela browser lain).
 */
export async function updateActiveProject(input: unknown, expectedTabId?: string): Promise<ProjectsSnapshot> {
    const store = await loadStore();
    const active = activeOf(store);
    if (expectedTabId !== undefined && expectedTabId !== active.id) {
        throw new Error('Tab aktif sudah berpindah. Muat ulang halaman lalu coba lagi.');
    }
    const updated = sanitizeConfig(input, sanitizeConfig(active.config, DEFAULT_CONFIG));
    active.config = toPersisted(updated);
    await writeStore(store);
    return snapshot(store);
}

export async function updateBotConfig(input: unknown): Promise<BotConfig> {
    return (await updateActiveProject(input)).config;
}

// ---- Operasi tab ----

export async function createProject(): Promise<ProjectsSnapshot> {
    const store = await loadStore();
    if (store.projects.length >= MAX_TABS) throw new Error(`Maksimal ${MAX_TABS} tab`);
    const id = newTabId(store.projects.map((p) => p.id));
    store.projects.push({ id, config: toPersisted(withDerivedFields({ ...DEFAULT_CONFIG })) });
    store.activeId = id;
    await writeStore(store);
    return snapshot(store);
}

export async function activateProject(id: string): Promise<ProjectsSnapshot> {
    const store = await loadStore();
    store.activeId = findProject(store, id).id;
    await writeStore(store);
    return snapshot(store);
}

export async function renameProject(id: string, name: string): Promise<ProjectsSnapshot> {
    const clean = name.trim().slice(0, 80);
    if (!clean) throw new Error('Nama tab tidak boleh kosong');
    const store = await loadStore();
    const project = findProject(store, id);
    project.config = { ...project.config, project: clean };
    await writeStore(store);
    return snapshot(store);
}

export async function closeProject(id: string): Promise<ProjectsSnapshot> {
    const store = await loadStore();
    const index = store.projects.findIndex((p) => p.id === id);
    if (index < 0) throw new Error('Tab tidak ditemukan');
    if (store.projects.length <= 1) throw new Error('Tab terakhir tidak bisa ditutup');
    store.projects.splice(index, 1);
    if (store.activeId === id) store.activeId = store.projects[Math.max(0, index - 1)].id;
    await writeStore(store);
    return snapshot(store);
}
