'use server';

// Public, read-only config for UI shown to every signed-in user.
// Returns only what the banner displays; admin config getters stay admin-only.
export async function getTemporaryPremiumBannerStatus(): Promise<{ enabled: boolean; expires_at: string | null }> {
    try {
        const { readTemporaryPremiumConfig } = await import('@/lib/system-settings');
        const cfg = await readTemporaryPremiumConfig();
        return { enabled: !!cfg?.enabled, expires_at: cfg?.expires_at ?? null };
    } catch {
        return { enabled: false, expires_at: null };
    }
}
