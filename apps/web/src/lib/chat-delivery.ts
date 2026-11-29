/**
 * Chat photo delivery helpers (client side, pure so they can be unit tested).
 *
 * Live test, Nov 18 2026: one "selfie at a coffee shop" message produced two identical chat
 * completions (same 15-message history, 1.6s apart) and two full photo generations. The first
 * photo was finished and saved server-side at ~26s, but the UI kept "loading..." until the
 * second generation finished at ~80s.
 */

/** Same text sent again within this window is treated as an accidental double send (Enter + click, double tap). */
export const DUPLICATE_SEND_WINDOW_MS = 4_000;

export interface LastSend {
    content: string;
    at: number;
}

export function isDuplicateSend(last: LastSend | null | undefined, content: string, now: number, windowMs = DUPLICATE_SEND_WINDOW_MS): boolean {
    if (!last) return false;
    const a = (last.content || '').trim();
    const b = (content || '').trim();
    if (!a || !b || a !== b) return false;
    return now - last.at >= 0 && now - last.at < windowMs;
}

interface MessageLike {
    id: string;
    metadata?: { dbId?: string | null; [key: string]: any } | null;
}

/**
 * Which bubble a finished photo belongs to. The bubble is created with a local timestamp id,
 * but a history sync can swap it for the database copy (id = DB uuid). Matching only on the
 * local id dropped the finished photo and left the spinner up.
 */
export function findImageTargetId(messages: MessageLike[], localId: string, dbId?: string | null): string | null {
    const byLocal = messages.find((m) => m.id === localId);
    if (byLocal) return byLocal.id;
    if (dbId) {
        const byDb = messages.find((m) => m.id === dbId || m.metadata?.dbId === dbId);
        if (byDb) return byDb.id;
    }
    return null;
}

/**
 * History sync merge: when the database already has the photo, the local "still generating"
 * flag must not win, or the bubble shows "loading..." over a finished photo.
 */
export function mergeImageMetadata<T extends Record<string, any>>(dbMeta: T, localMeta: T): T {
    const merged: Record<string, any> = { ...dbMeta, ...localMeta };
    const img = dbMeta?.imageUrl || localMeta?.imageUrl;
    if (img) {
        merged.imageUrl = img;
        merged.isGeneratingImage = false;
        if (dbMeta?.imageUrl) delete merged.imageError;
    }
    return merged as T;
}
