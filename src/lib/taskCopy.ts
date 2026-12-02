import type { TaskItem } from './taskTypes';

const FENCE = '`'.repeat(3);

/** Satu kolom dibuat aman untuk format baris: tanda `|` jadi `/`, baris baru jadi spasi. */
const cell = (value: string): string => value.replace(/\|/g, '/').replace(/\s*[\r\n]+\s*/g, ' ').trim();

/** Satu tugas menjadi `- judul | prioritas | deskripsi | catatan`; kolom kosong di ujung dibuang. */
export function taskLine(task: TaskItem): string {
    const cols = [cell(task.title), task.priority, cell(task.description), cell(task.note)];
    while (cols.length > 2 && cols[cols.length - 1] === '') cols.pop();
    return `- ${cols.join(' | ')}`;
}

/** Banyak tugas menjadi satu blok berlabel `tugas`, bisa ditempel balik ke halaman Tugas. */
export function tasksBlock(tasks: TaskItem[]): string {
    return [`${FENCE}tugas`, ...tasks.map(taskLine), FENCE].join('\n');
}
