"use server";

import { getAuthUser } from '@/lib/session';
import { getReferralSummary, type ReferralSummary } from '@/lib/referrals';

export async function getMyReferralSummary(): Promise<{ success: true; summary: ReferralSummary } | { success: false; error: string }> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Unauthorized' };
    try {
        return { success: true, summary: await getReferralSummary(user.id) };
    } catch (err: any) {
        console.error('[Referral] summary failed:', err?.message);
        return { success: false, error: 'Could not load your invite link right now.' };
    }
}
