/**
 * Client side of switching companions. The app's stores hold one companion and some hydrate with
 * "keep the old value if the new one is empty" fallbacks, so a clean switch clears the companion-scoped
 * caches and reloads; useNeuralSync then hydrates everything for the new active companion.
 */
export const COMPANION_CACHE_KEYS = ['zanmi-chat-cache', 'zanmi-companion-identity', 'zanmi-onboarding-storage'];

export function clearCompanionCaches(storage: Pick<Storage, 'removeItem'> | null = typeof window !== 'undefined' ? window.localStorage : null) {
    if (!storage) return;
    for (const key of COMPANION_CACHE_KEYS) {
        try { storage.removeItem(key); } catch { /* storage blocked: reload still re-hydrates from the server */ }
    }
}

export function reloadIntoChat() {
    clearCompanionCaches();
    window.location.href = '/app/chat';
}
