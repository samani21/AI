// Murni (tanpa fs): tipe dan konstanta bersama halaman Editor dan POST /api/editor.
import type { ApiResponse } from './types';

/** Kunci sessionStorage token editor, terpisah dari token login bot. */
export const EDITOR_STORAGE_KEY = 'bot-editor-token';

export type EditorNodeKind = 'dir' | 'file';

export interface EditorNode {
    name: string;
    /** Path relatif akar repo, memakai "/". */
    path: string;
    kind: EditorNodeKind;
    children?: EditorNode[];
}

export interface EditorResponse extends ApiResponse {
    /** True bila login editor salah atau sesi editor tidak valid: client kembali ke form login editor. */
    editorLocked?: boolean;
    /** True bila berkas berubah di disk sejak dibuka. */
    conflict?: boolean;
    token?: string;
    expiresAt?: number;
    repoId?: string;
    tree?: EditorNode[];
    truncated?: boolean;
    path?: string;
    content?: string;
    mtimeMs?: number;
    size?: number;
}
