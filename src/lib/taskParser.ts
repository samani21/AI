// Murni (tanpa fs): membaca teks tempelan menjadi daftar tugas dan menggabungkannya tanpa duplikat.
import {
    isTaskPriority,
    MAX_DESCRIPTION,
    MAX_NOTE,
    MAX_TASKS,
    MAX_TITLE,
    type TaskDraft,
    type TaskItem,
} from './taskTypes';

const BLOCK_LABEL = 'tugas';
const FENCE_REGEX = /^\s*(`{3,}|~{3,})\s*([^\s`~]*)\s*$/;
const ITEM_REGEX = /^\s*(?:[-*]\s+|\d+[.)]\s+)(?:\[[ xX]?\]\s*)?(.+?)\s*$/;

interface OpenFence {
    mark: string;
    length: number;
    labeled: boolean;
}

/**
 * Baris yang dibaca sebagai kandidat tugas. Urutan prioritas:
 * 1) isi blok berlabel `tugas`, 2) baris di luar pagar kode, 3) isi pagar kode apa pun (cadangan).
 */
function candidateLines(text: string): string[] {
    const labeled: string[] = [];
    const outside: string[] = [];
    const inside: string[] = [];
    let fence: OpenFence | null = null;
    let sawLabeled = false;

    for (const line of text.split(/\r?\n/)) {
        const m = line.match(FENCE_REGEX);
        if (fence === null) {
            if (m) {
                const isLabeled = m[2].toLowerCase() === BLOCK_LABEL;
                fence = { mark: m[1][0], length: m[1].length, labeled: isLabeled };
                if (isLabeled) sawLabeled = true;
            } else {
                outside.push(line);
            }
            continue;
        }
        if (m && m[2] === '' && m[1][0] === fence.mark && m[1].length >= fence.length) {
            fence = null;
            continue;
        }
        inside.push(line);
        if (fence.labeled) labeled.push(line);
    }

    if (sawLabeled) return labeled;
    return outside.some((l) => ITEM_REGEX.test(l)) ? outside : inside;
}

/**
 * Bentuk satu baris: `- judul | prioritas | deskripsi | catatan`.
 * Prioritas, deskripsi, dan catatan boleh dihilangkan. Kolom setelah deskripsi dianggap catatan.
 */
function parseLine(line: string): TaskDraft | null {
    const m = line.match(ITEM_REGEX);
    if (!m) return null;

    const parts = m[1].split('|').map((p) => p.trim());
    const title = (parts.shift() ?? '').slice(0, MAX_TITLE);
    if (!title) return null;

    let priority: TaskDraft['priority'] = 'sedang';
    if (parts.length > 0) {
        const first = parts[0].toLowerCase().replace(/^prioritas\s*:\s*/, '');
        if (isTaskPriority(first)) {
            priority = first;
            parts.shift();
        } else if (parts[0] === '') {
            parts.shift();
        }
    }
    const description = (parts.shift() ?? '').slice(0, MAX_DESCRIPTION);
    const note = parts.join(' | ').trim().slice(0, MAX_NOTE);
    return { title, description, note, priority };
}

export function parseTasks(text: string): TaskDraft[] {
    const drafts: TaskDraft[] = [];
    for (const line of candidateLines(text)) {
        const draft = parseLine(line);
        if (draft) drafts.push(draft);
    }
    return drafts;
}

/** Judul yang sudah ada (huruf besar atau kecil tidak dibedakan) dan kelebihan batas dilewati. */
export function addDrafts(
    existing: TaskItem[],
    drafts: TaskDraft[],
    now: string,
    makeId: () => string,
): { tasks: TaskItem[]; added: number; skipped: number } {
    const titles = new Set(existing.map((t) => t.title.toLowerCase()));
    const ids = new Set(existing.map((t) => t.id));
    const tasks = [...existing];
    let added = 0;
    let skipped = 0;

    for (const draft of drafts) {
        const key = draft.title.toLowerCase();
        if (titles.has(key) || tasks.length >= MAX_TASKS) {
            skipped++;
            continue;
        }
        let id = makeId();
        while (ids.has(id)) id = makeId();
        titles.add(key);
        ids.add(id);
        tasks.push({
            id,
            title: draft.title,
            description: draft.description,
            note: draft.note,
            status: 'belum',
            priority: draft.priority,
            createdAt: now,
        });
        added++;
    }
    return { tasks, added, skipped };
}
