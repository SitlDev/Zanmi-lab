import { updateUserProfile } from '@/actions/relationship';
import { UserProfileData } from '@/lib/user-profile';

export async function saveUserProfile(profile: UserProfileData): Promise<{ 
    success: boolean; 
    canonical_reference_url?: string | null; 
    metadata?: any; 
    error?: string;
}> {
    // 1. Primary path: Dedicated REST endpoint (immune to Next.js Server Action hash mismatches and deployment skew)
    try {
        const res = await fetch('/api/user/profile', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(profile),
        });

        if (res.ok) {
            const data = await res.json();
            if (data.success) {
                return data;
            }
            if (data.error) {
                return { success: false, error: data.error };
            }
        }
    } catch (apiErr) {
        console.warn('[saveUserProfile] REST API route attempt encountered error, trying Server Action fallback:', apiErr);
    }

    // 2. Secondary fallback: Server Action
    try {
        const actionRes = await updateUserProfile(profile);
        return actionRes;
    } catch (actionErr: any) {
        const msg = actionErr?.message || String(actionErr);
        console.error('[saveUserProfile] Server Action fallback also failed:', msg);
        if (msg.includes('Server Action') || msg.includes('was not found') || msg.includes('failed-to-find-server-action')) {
            return {
                success: false,
                error: "Network sync pending. Please refresh the page to sync your profile updates."
            };
        }
        return {
            success: false,
            error: msg || "Failed to update profile."
        };
    }
}

export async function regenerateReferenceAvatarClient(traits?: any): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
        const res = await fetch('/api/user/regenerate-reference', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(traits || {}),
        });

        if (res.ok) {
            const data = await res.json();
            return data;
        } else {
            const data = await res.json().catch(() => ({}));
            return { success: false, error: data.error || `Server returned ${res.status}` };
        }
    } catch (e: any) {
        console.error('[regenerateReferenceAvatarClient] API error:', e);
        return { success: false, error: e.message || 'Network error' };
    }
}
