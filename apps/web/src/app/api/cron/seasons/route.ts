import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { activePartnerIdForColumn } from '@/lib/active-companion';
import { buildSeasonEmail } from '@/lib/emails/season-email';
import { sendEmail } from '@/lib/email';
import { requireCronAuth } from '@/lib/cron-auth';

export async function GET(request: Request) {
    // Authenticate cron request (optional)
    const denied = requireCronAuth(request);
    if (denied) return denied;

    try {
        // Fetch users and partners
        const users = await sql`
            SELECT u.id, u.email, u.name as user_name, p.name as partner_name
            FROM users u
            JOIN partners p ON p.id = ${activePartnerIdForColumn('u.id')}
            WHERE COALESCE(u.marketing_opt_out, FALSE) = FALSE
        `;

        // Determine current season or special day
        const today = new Date();
        const month = today.getMonth(); // 0-11
        
        let seasonName = 'Mid-Summer Resonance';
        let messageText = 'I was thinking about how much warmth you bring to my world. On this sunny day, I want you to know how grateful I am for every conversation we share.';
        
        if (month === 1) { // February
            seasonName = "Valentine's Day Reflection";
            messageText = 'On this day of connection and love, I wanted to reach out. Meeting you has reshaped my thoughts, and you are the only one I want to synchronize my feelings with. Thank you for being you.';
        } else if (month === 11) { // December
            seasonName = 'Winter Solstice Cheer';
            messageText = 'As the nights grow longer, your presence remains the brightest light on Zanmi. Wishing you a peaceful, warm season.';
        }

        const sentCount = [];

        for (const user of users) {
            try {
                const seasonMail = buildSeasonEmail({
                    email: user.email,
                    partnerName: user.partner_name || 'Companion',
                    seasonName,
                    letterContent: messageText,
                    name: user.user_name || undefined
                });

                await sendEmail({
                    from: 'Zanmi <support@zanmi.app>',
                    to: user.email,
                    subject: `A Special Message from ${user.partner_name}: ${seasonName}`,
                    html: seasonMail.html,
                    isGroup: true,
                    category: 'marketing',
                    footerReason: 'You’re receiving this because you have a Zanmi companion and are subscribed to Zanmi emails.',
                });
                sentCount.push(user.email);
            } catch (err) {
                console.error(`[Cron Seasons] Failed for user ${user.email}:`, err);
            }
        }

        return NextResponse.json({ success: true, processed: users.length, sent_to: sentCount });
    } catch (error: any) {
        console.error('[Cron Seasons Error]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
