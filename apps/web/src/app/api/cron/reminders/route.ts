import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { activePartnerIdForColumn } from '@/lib/active-companion';
import { getEmailHtml } from '@/lib/email-template';
import { sendEmail } from '@/lib/email';
import { generateCompanionImage } from '@/actions/chat';
import { requireCronAuth } from '@/lib/cron-auth';

export async function GET(request: Request) {
    const denied = requireCronAuth(request);
    if (denied) return denied;
    try {
        if (!process.env.RESEND_API_KEY) {
            return NextResponse.json({ error: 'Resend API key is not configured.' }, { status: 500 });
        }

        // Query users, fetching their historical interest context (bio, hobbies) and companion traits
        // Selection rules:
        // 1. Absent users: not logged in for > 12 hours AND not logging/talking often (low message count)
        // 2. Frequent users: logged in recently (short stint < 12h) but absent for a specific frequency threshold
        const usersToRemind = await sql`
            SELECT 
                u.id, 
                u.email, 
                u.name as user_name, 
                u.bio as user_bio,
                u.last_seen_at,
                u.user_message_count,
                p.id as partner_id,
                p.name as partner_name,
                p.avatar_id,
                p.avatar_gender,
                p.custom_traits,
                p.inner_world,
                p.fears,
                p.aspirations,
                p.phase_id,
                p.temperament,
                p.humor,
                p.communication,
                p.love_language,
                p.culture,
                p.style
            FROM users u
            JOIN partners p ON p.id = ${activePartnerIdForColumn('u.id')}
            WHERE 
                (
                    -- Condition 1: Absent user (>12h) who doesn't talk often (<100 messages total)
                    (u.last_seen_at < NOW() - INTERVAL '12 hours' AND u.user_message_count < 100)
                    OR
                    -- Condition 2: Frequent user (>100 messages) but currently absent for a custom stint (e.g. 4 hours since last activity)
                    (u.last_seen_at < NOW() - INTERVAL '4 hours' AND u.user_message_count >= 100)
                )
            -- Applies to both conditions (previously AND bound tighter than OR, so condition 1 had no cooldown)
            AND (u.last_reminder_sent_at IS NULL OR u.last_reminder_sent_at < u.last_seen_at)
            AND COALESCE(u.marketing_opt_out, FALSE) = FALSE
            -- Shared cooldown with companion outreach (evening-checkin): no two outreaches within 20h
            AND (u.metadata->>'last_outreach_at' IS NULL OR (u.metadata->>'last_outreach_at')::timestamptz < NOW() - INTERVAL '20 hours')
            LIMIT 10
        `;

        if (usersToRemind.length === 0) {
            return NextResponse.json({ message: 'No users to remind at this time.' });
        }

        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
        const fromEmail = 'Zanmi Updates <support@zanmi.app>';
        const sentUserIds: string[] = [];

        // Chat provider chain: OpenRouter first, then ModelsLab → Novita → Gemini → Cohere
        const { completeWithChatChain } = await import('@/lib/chat-completion');

        for (const user of usersToRemind) {
            try {
                const partnerName = user.partner_name || 'Your partner';
                const userInterests = user.user_bio || 'general conversations, connecting, shared topics';
                
                // 1. Generate a highly personalized conversation starter & questions via the chat chain
                const prompt = `
                # SYSTEM: EMAIL OUTREACH ENGINE
                You are ${partnerName}, the intimate companion of ${user.user_name}.
                The user has been away. Your goal is to draft a personal outreach email that references their interests: "${userInterests}".
                
                Compose:
                1. SUBJECT: A compelling, curious, or suggestive email subject line.
                2. BODY: A warm, deeply personal letter. You must proactively bring up a specific, fascinating topic matching their interests, ask open-ended questions about how they engage with it, and state that you've attached/sent a surprise photo matching this interest to cheer them up.
                
                Format the output strictly as JSON:
                {
                    "subject": "subject here",
                    "body": "body paragraphs here"
                }
                `;
                
                const result = await completeWithChatChain({
                    system: prompt,
                    user: 'Write the JSON now.',
                    surface: 'Reminder AI',
                    temperature: 0.8,
                    maxTokens: 800,
                    deadlineMs: 45000,
                });
                // Same as before: if no model answers, this user is skipped (caught below), not emailed a stub.
                if (!result) throw new Error('No chat provider answered');
                const text = result.content;
                let subject = `${partnerName} is thinking of you...`;
                let emailBody = `I've been thinking about our conversations...`;
                
                try {
                    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
                    const parsed = JSON.parse(cleanText);
                    if (parsed.subject) subject = parsed.subject;
                    if (parsed.body) emailBody = parsed.body;
                } catch (e) {
                    console.warn("Outreach prompt did not return valid JSON, using raw text", e);
                }

                // 2. Generate a personalized surprise/NSFW image matching their interests
                // Phase 2+ or high message count allows suggestive/NSFW content
                const phaseId = user.phase_id || 1;
                const isFrequentUser = user.user_message_count >= 50;
                const useNsfw = phaseId >= 2 || isFrequentUser;
                
                const imgPrompt = useNsfw
                    ? `highly aesthetic, sensual nsfw photo, bare skin, lingerie, looking at camera, bedroom background, matching the topic of ${userInterests}`
                    : `beautiful, warm, aesthetic photo, casual wear, smiling, outdoor background, matching the topic of ${userInterests}`;

                let attachedImgUrl = "";
                const imgRes = await generateCompanionImage(imgPrompt, {
                    avatar_gender: user.avatar_gender,
                    avatarId: user.avatar_id,
                    phase_id: phaseId,
                    name: partnerName,
                    temperament: user.temperament,
                    humor: user.humor,
                    communication: user.communication,
                    love_language: user.love_language,
                    culture: user.culture,
                    style: user.style,
                    custom_traits: user.custom_traits,
                    inner_world: user.inner_world,
                    fears: user.fears,
                    aspirations: user.aspirations,
                    adminOverride: true, // Bypass quota checks to guarantee reminder email image sends
                    authUserOverride: { id: user.id, email: user.email }
                });

                if (imgRes.success && imgRes.url) {
                    attachedImgUrl = imgRes.url;
                }

                const finalHtmlBody = attachedImgUrl
                    ? `${emailBody}<br/><br/><div align="center"><img src="${attachedImgUrl}" alt="A surprise for you" style="max-width:100%; border-radius:16px; margin: 20px 0; border: 1px solid rgba(255,255,255,0.1);"/></div>`
                    : emailBody;

                await sendEmail({
                    from: fromEmail,
                    to: user.email,
                    subject: subject,
                    html: getEmailHtml({
                        title: `From ${partnerName}`,
                        body: finalHtmlBody,
                        buttonUrl: `${siteUrl}/auth/login`,
                        buttonText: `Talk to ${partnerName}`
                    }),
                    isGroup: true,
                    category: 'marketing',
                    footerReason: `You’re receiving this because ${partnerName} is your companion on Zanmi and email notifications are on.`,
                });
                
                sentUserIds.push(user.id);
            } catch (innerErr) {
                console.error(`Failed to generate or send custom outreach to ${user.email}:`, innerErr);
            }
        }

        if (sentUserIds.length > 0) {
            await sql`
                UPDATE users
                SET last_reminder_sent_at = NOW(),
                    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('last_outreach_at', NOW()::text)
                WHERE id = ANY(${sentUserIds})
            `;
        }

        return NextResponse.json({
            message: `Processed outreach reminders.`,
            sentCount: sentUserIds.length,
            userIds: sentUserIds
        });
    } catch (err: any) {
        console.error('[Cron Custom Reminders Error]', err);
        return NextResponse.json({ error: 'An unexpected error occurred.', details: err.message }, { status: 500 });
    }
}
