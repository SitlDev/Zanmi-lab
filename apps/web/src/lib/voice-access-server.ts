/**
 * Server-side voice-call access. The client gate (lib/voice-access.ts) only decides which button to show;
 * the call endpoints must check again, or anyone can call them directly. Same rule as the client:
 * the plan's voice_calls feature gate, any paid plan, or an admin.
 */
import { sql } from '@/lib/db';
import { isFreePlan } from '@/lib/upgrade';
import { getFeatureGatesForPlan } from '@/actions/abundance';

export async function userHasVoiceAccess(userId: string): Promise<boolean> {
    try {
        const rows = await sql`SELECT plan_id, is_admin FROM users WHERE id = ${userId} LIMIT 1`;
        const u = rows[0];
        if (!u) return false;
        if (u.is_admin || !isFreePlan(u.plan_id)) return true;
        const gates = await getFeatureGatesForPlan(u.plan_id ?? null);
        return !!gates.voice_calls;
    } catch (e: any) {
        console.error('[voice-access] check failed (denying):', e?.message);
        return false;
    }
}
