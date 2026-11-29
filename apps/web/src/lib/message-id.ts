/** Message ids: persisted rows are UUIDs; the client also uses temporary Date.now() ids. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
    return typeof value === 'string' && UUID_RE.test(value);
}

/** Prefer a UUID message id; otherwise use metadata.dbId if it is a UUID. */
export function resolvePersistedMessageId(messageId: string, dbId?: unknown): string | null {
    if (isUuid(messageId)) return messageId;
    if (isUuid(dbId)) return dbId;
    return null;
}

/** If the id is still temporary, poll briefly for the saved UUID before giving up. */
export async function waitForPersistedMessageId(
    messageId: string,
    getDbId: () => unknown,
    opts?: { attempts?: number; intervalMs?: number },
): Promise<string | null> {
    const immediate = resolvePersistedMessageId(messageId, getDbId());
    if (immediate) return immediate;

    const attempts = opts?.attempts ?? 8;
    const intervalMs = opts?.intervalMs ?? 250;
    for (let i = 0; i < attempts; i++) {
        await new Promise((r) => setTimeout(r, intervalMs));
        const resolved = resolvePersistedMessageId(messageId, getDbId());
        if (resolved) return resolved;
    }
    return null;
}
