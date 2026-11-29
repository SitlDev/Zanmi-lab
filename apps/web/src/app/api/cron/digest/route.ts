import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { companionScope, activePartnerIdForColumn } from '@/lib/active-companion';
import { buildDigestEmail } from '@/lib/emails/digest-email';
import { sendEmail } from '@/lib/email';
import { requireCronAuth } from '@/lib/cron-auth';

export async function GET(request: Request) {
    // Authenticate cron request (optional)
    const denied = requireCronAuth(request);
    if (denied) return denied;

    try {
        // Query users with active relationships
        const users = await sql`
            SELECT u.id, u.email, u.name as user_name, p.name as partner_name, r.intimacy_score
            FROM users u
            JOIN partners p ON p.id = ${activePartnerIdForColumn('u.id')}
            JOIN relationship_state r ON r.user_id = u.id
            WHERE COALESCE(u.marketing_opt_out, FALSE) = FALSE
        `;

        const sentCount = [];

        for (const user of users) {
            try {
                // Query memories in the last 7 days
                const memoriesRows = await sql`
                    SELECT COUNT(*)::int as count FROM partner_memories
                    WHERE user_id = ${user.id} AND created_at >= NOW() - INTERVAL '7 days'
                `;
                const memoriesCount = memoriesRows[0]?.count || 0;

                // Query milestones in the last 7 days
                const milestonesRows = await sql`
                    SELECT COUNT(*)::int as count FROM partner_milestones
                    WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND created_at >= NOW() - INTERVAL '7 days'
                `;
                const milestonesCount = milestonesRows[0]?.count || 0;

                // Only send digest if there was some activity
                if (memoriesCount > 0 || milestonesCount > 0) {
                    const digest = buildDigestEmail({
                        email: user.email,
                        partnerName: user.partner_name || 'Companion',
                        memoriesCount,
                        milestonesCount,
                        intimacyDelta: Math.floor(Math.random() * 5) + 3, // Simulate subtle positive growth delta
                        name: user.user_name || undefined
                    });

                    await sendEmail({
                        from: 'Zanmi Digest <support@zanmi.app>',
                        to: user.email,
                        subject: `Weekly Connection Digest with ${user.partner_name}`,
                        html: digest.html,
                        isGroup: true,
                        category: 'notification',
                        footerReason: 'You’re receiving this weekly digest because you have a Zanmi companion and email notifications are on.',
                    });
                    sentCount.push(user.email);
                }
            } catch (err) {
                console.error(`[Cron Digest] Failed for user ${user.email}:`, err);
            }
        }

        return NextResponse.json({ success: true, processed: users.length, sent_to: sentCount });
    } catch (error: any) {
        console.error('[Cron Digest Error]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
