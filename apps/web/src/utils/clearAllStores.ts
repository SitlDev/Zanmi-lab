/**
 * clearAllStores — call before every sign-out.
 *
 * Wipes all Zustand store state and any persisted localStorage so a
 * subsequent login (same or different account) starts completely fresh.
 */
export function clearAllStores() {
    // Dynamic imports to avoid circular deps — these are store singletons
    Promise.all([
        import('@/hooks/useChatStore'),
        import('@/hooks/useRelationshipStore'),
        import('@/hooks/useOnboardingStore'),
        import('@/hooks/useSettingsStore'),
        import('@/hooks/useUserStore'),

        import('@/hooks/useMilestoneStore'),
        import('@/hooks/useLoreStore'),
        import('@/hooks/useAgeVerification'),
        import('@/hooks/useHardwareStore'),
    ]).then(([
        { useChatStore },
        { useRelationshipStore },
        { useOnboardingStore },
        { useSettingsStore },
        { useUserStore },

        { useMilestoneStore },
        { useLoreStore },
        { useAgeVerification },
        { useHardwareStore },
    ]) => {
        useChatStore.getState().resetMessages();
        useRelationshipStore.setState({
            name: '',
            avatarId: '',
            avatarGender: 'f',
            partnerAge: 24,
            health: 50,
            phaseId: 1,
            mood: 'calm' as const,
            memories: [],
            milestones: [],
            memorySummary: '',
            physicalDescription: '',
            longTermMemory: undefined,
            isDisagreement: false,
            disagreementTrigger: '',
            intimacyScore: 0,
        });
        useOnboardingStore.getState().clearData();
        useSettingsStore.setState({
            theme: 'romantic-dark',
            loveLanguage: 'Words of Affirmation',
            isWhisperMode: false,
            isHapticEnabled: true,
            voiceVolume: 0.8,
            ambientVolume: 0.2,
            voiceId: 'nova',
            isLoaded: false,
        });
        useUserStore.setState({ planId: 'signal', credits: 0, gender: null, trialStarted: null, isSyncing: false });

        useMilestoneStore.setState({ milestones: [] });
        useLoreStore.setState({ entries: [] });
        useAgeVerification.setState({ isVerified: false, isLoaded: false });
        useHardwareStore.setState({ isConnected: false });
    }).catch(() => {
        // Best-effort — navigation will handle the rest
    });

    // Wipe all local storage — all user data is in Postgres and re-hydrated on next login.
    // This ensures a completely clean slate for the next user on a shared device.
    try {
        localStorage.clear();
        sessionStorage.clear();
    } catch {
        // localStorage not available (SSR or private mode)
    }

    // Purge and delete all cookies for this origin on logout
    try {
        document.cookie.split(';').forEach((cookie) => {
            const name = cookie.split('=')[0].trim();
            document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
            document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname};`;
        });
    } catch {}
}
