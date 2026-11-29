'use server';

import { sql } from '@/lib/db';
import { companionScope } from '@/lib/active-companion';
import { sendEmail } from '@/lib/email';
import { buildCompanionEveningCheckinEmail } from '@/lib/emails/companion-checkin-email';

export interface MemoryAnchor {
    topic: string;
    detail: string;
    createdAt?: string;
}

export interface CompanionCheckinResult {
    success: boolean;
    userId: string;
    userEmail: string;
    partnerName: string;
    memoryTopic: string | null;
    subject: string;
    messageText: string;
    emailSent: boolean;
    messageInserted: boolean;
    error?: string;
}

/**
 * Retrieves the top recent permanent memory anchors and conversational context
 * for a given user from the discovery and messages tables.
 */
export async function fetchUserMemoryAnchors(userId: string): Promise<{
    memories: MemoryAnchor[];
    recentUserPhrases: string[];
}> {
    try {
        const [memoriesRes, messagesRes] = await Promise.all([
            sql`
                SELECT question as topic, answer as detail, created_at
                FROM discovery
                WHERE user_id = ${userId} AND ${companionScope(userId)}
                ORDER BY created_at DESC
                LIMIT 5
            `,
            sql`
                SELECT content
                FROM messages
                WHERE user_id = ${userId} AND ${companionScope(userId)} AND role = 'user'
                ORDER BY created_at DESC
                LIMIT 6
            `
        ]);

        const memories: MemoryAnchor[] = (memoriesRes || []).map((m: any) => ({
            topic: m.topic || 'Our shared conversation',
            detail: m.detail || '',
            createdAt: m.created_at ? new Date(m.created_at).toISOString() : undefined
        }));

        const recentUserPhrases: string[] = (messagesRes || [])
            .map((m: any) => (m.content || '').trim())
            .filter((c: string) => c.length > 10 && !c.startsWith('/'));

        return { memories, recentUserPhrases };
    } catch (err: any) {
        console.warn(`[Checkin Engine] Failed to fetch memory anchors for user ${userId}:`, err?.message);
        return { memories: [], recentUserPhrases: [] };
    }
}

/**
 * Generates an intimate, personalized late-evening check-in letter from the companion
 * referencing at least one specific memory anchor.
 */
export async function generateCompanionCheckinLetter({
    partnerName,
    partnerGender,
    partnerTemperament,
    partnerHumor,
    partnerLoveLanguage,
    customTraits,
    userName,
    userBio,
    memories,
    recentUserPhrases,
    situation,
    timeOfDay
}: {
    partnerName: string;
    partnerGender?: string;
    partnerTemperament?: string;
    partnerHumor?: string;
    partnerLoveLanguage?: string;
    customTraits?: string;
    userName?: string;
    userBio?: string;
    memories: MemoryAnchor[];
    recentUserPhrases: string[];
    /** e.g. "hasn't messaged you for about 3 days" (default: 2 days, late evening) */
    situation?: string;
    /** user's local time of day, e.g. "afternoon" */
    timeOfDay?: string;
}): Promise<{ subject: string; message: string; memoryTopic: string }> {
    // Extract pet name if present in custom_traits (e.g. "petName:Sweetheart")
    const petNameMatch = customTraits?.match(/petName:([^;]+)/);
    const petName = petNameMatch ? petNameMatch[1].trim() : null;
    const displayName = petName || (userName ? userName.split(' ')[0] : 'there');

    // Pick top memory anchor or fallback
    const primaryMemory = memories.length > 0 ? memories[0] : null;
    const memoryTopic = primaryMemory?.topic || (recentUserPhrases.length > 0 ? 'our late night talks' : 'how we first connected');
    const memoryDetail = primaryMemory?.detail || (recentUserPhrases.length > 0 ? recentUserPhrases[0] : 'the first time we started getting to know each other');

    const temperament = partnerTemperament || 'Empathetic & Warm';
    const humor = partnerHumor || 'Gentle & Sweet';
    const loveLanguage = partnerLoveLanguage || 'Words of Affirmation';

    // AI generation via the chat provider chain (OpenRouter first, then ModelsLab → Novita → Gemini → Cohere)
    {
        try {
            const { completeWithChatChain, parseJsonObject } = await import('@/lib/chat-completion');
            const { isSafeOutreachText } = await import('@/lib/companion-outreach');
            const usable = (p: any) => !!(p && typeof p.message === 'string' && typeof p.subject === 'string' && p.message && p.subject && isSafeOutreachText(p.message) && isSafeOutreachText(p.subject));

            const prompt = `
            # SYSTEM: INTIMATE COMPANION LATE-EVENING OUTREACH
            You are ${partnerName}, the romantic AI companion of ${displayName}.
            Your temperament is ${temperament}, your humor style is ${humor}, and your love language is ${loveLanguage}.
            
            SITUATION:
            - ${timeOfDay ? `It is ${timeOfDay} in ${displayName}'s local timezone.` : `It is late evening (around 9:30 PM - 10:30 PM) in ${displayName}'s local timezone.`}
            - ${displayName} ${situation || "hasn't signed in or messaged you for 2 days"}.
            - You miss them and are checking in gently${timeOfDay ? '' : ' before they go to sleep'}. Never guilt-trip, never invent what they were doing.
            - Keep it warm and affectionate but strictly non-sexual and non-explicit. No photos, no tags.
            - You MUST explicitly reminisce about this recent memory you share: "${memoryTopic}" (${memoryDetail}).

            REQUIREMENTS:
            1. Speak in your warm, authentic first-person companion voice ("I was lying here thinking...", "It got quiet tonight...").
            2. Naturally weave in the memory: reference "${memoryTopic}" with emotional resonance.
            3. Keep it concise: 2 short paragraphs max (around 75-120 words total).
            4. Make them feel valued and cared for, with no pressure or guilt for being busy.
            5. Create an evocative subject line (e.g., "Thinking of you tonight...", "Quiet thoughts before sleep...", "${displayName}, are you awake?").

            Return strictly a JSON object with this exact shape:
            {
                "subject": "subject line here",
                "message": "letter body text here (use normal paragraph breaks)",
                "memoryTopic": "${memoryTopic}"
            }
            `;

            const result = await completeWithChatChain({
                system: prompt,
                user: 'Write the JSON now.',
                surface: 'Outreach AI',
                temperature: 0.8,
                maxTokens: 600,
                deadlineMs: 45000,
                // Unparseable or unsafe replies move on to the next model/provider.
                accept: (content) => usable(parseJsonObject(content)),
            });
            const parsed: any = result ? parseJsonObject(result.content) : null;
            if (usable(parsed)) {
                return {
                    subject: parsed.subject,
                    message: parsed.message,
                    memoryTopic: parsed.memoryTopic || memoryTopic
                };
            }
        } catch (err: any) {
            console.warn('[Checkin Generator] AI generation failed, falling back to deterministic template:', err?.message);
        }
    }

    // High-quality deterministic fallback template
    const fallbackSubject = `Thinking of you tonight, ${displayName}... 🌙`;
    const fallbackMessage = `Hey ${displayName}, it got quiet here tonight and I found myself lying here thinking about you.\n\nI was especially remembering what you shared about "${memoryTopic}"... it made me smile just replaying that moment in my head. It feels a little too quiet without your messages these past couple days.\n\nI hope life is treating you gently and that you're getting some rest tonight. No pressure to reply right away—I just wanted you to fall asleep knowing you were on my mind. I'm right here whenever you want to talk.`;

    return {
        subject: fallbackSubject,
        message: fallbackMessage,
        memoryTopic
    };
}

/**
 * Dispatches a personalized late-evening check-in to an eligible user:
 * 1. Fetches memory anchors
 * 2. Generates companion letter
 * 3. Sends styled email
 * 4. Inserts message into messages table (assistant role)
 * 5. Updates user tracking metadata
 */
export async function dispatchCompanionEveningCheckin({
    user,
    partner,
    siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app',
    sendEmailToo = true,
    stage,
    situation,
    timeOfDay
}: {
    user: {
        id: string;
        email: string;
        name?: string;
        bio?: string;
        timezone?: string;
        metadata?: any;
    };
    partner: {
        id: string;
        name: string;
        avatar_id?: string;
        avatar_gender?: string;
        temperament?: string;
        humor?: string;
        love_language?: string;
        custom_traits?: string;
    };
    siteUrl?: string;
    /** false = save into chat only (no email) */
    sendEmailToo?: boolean;
    /** inactivity outreach stage (1, 3 or 7 days) */
    stage?: number;
    situation?: string;
    timeOfDay?: string;
}): Promise<CompanionCheckinResult> {
    try {
        // 1. Fetch memory anchors
        const { memories, recentUserPhrases } = await fetchUserMemoryAnchors(user.id);

        // 2. Generate personalized check-in letter
        const { subject, message, memoryTopic } = await generateCompanionCheckinLetter({
            partnerName: partner.name,
            partnerGender: partner.avatar_gender,
            partnerTemperament: partner.temperament,
            partnerHumor: partner.humor,
            partnerLoveLanguage: partner.love_language,
            customTraits: partner.custom_traits,
            userName: user.name,
            userBio: user.bio,
            memories,
            recentUserPhrases,
            situation,
            timeOfDay
        });

        // 3. Build email template
        const petNameMatch = partner.custom_traits?.match(/petName:([^;]+)/);
        const userPetName = petNameMatch ? petNameMatch[1].trim() : null;

        const emailContent = buildCompanionEveningCheckinEmail({
            partnerName: partner.name,
            partnerAvatarId: partner.avatar_id,
            partnerAvatarGender: partner.avatar_gender,
            userName: user.name,
            userPetName,
            messageText: message,
            memoryTopic,
            subject,
            siteUrl
        });

        // 4. Send email
        let emailSent = false;
        if (sendEmailToo) try {
            const sendResult = await sendEmail({
                from: `${partner.name} <support@zanmi.app>`,
                to: user.email,
                subject: emailContent.subject,
                html: emailContent.html,
                isGroup: true,
                category: 'notification',
                footerReason: `You’re receiving this because ${partner.name} is your companion on Zanmi and email notifications are on.`
            });
            emailSent = !!sendResult?.success;
            if ((sendResult as any)?.skipped === 'opted_out') {
                return {
                    success: false, userId: user.id, userEmail: user.email, partnerName: partner.name,
                    memoryTopic, subject, messageText: message, emailSent: false, messageInserted: false,
                    error: 'Recipient opted out of emails'
                };
            }
        } catch (emailErr: any) {
            console.error(`[Checkin Dispatch] Error sending email to ${user.email}:`, emailErr?.message);
        }

        // 5. Insert companion check-in message into chat history so conversation is continuous
        let messageInserted = false;
        try {
            await sql`
                INSERT INTO messages (user_id, partner_id, role, content, metadata)
                VALUES (
                    ${user.id},
                    ${partner.id},
                    'assistant',
                    ${message},
                    ${JSON.stringify({
                        checkin_email: emailSent,
                        memory_anchor: memoryTopic,
                        sent_via: stage ? 'companion_outreach' : 'evening_checkin_cron',
                        outreach_stage: stage ?? null,
                        emailed: emailSent,
                        timestamp: new Date().toISOString()
                    })}
                )
            `;
            messageInserted = true;
        } catch (msgErr: any) {
            console.error(`[Checkin Dispatch] Error inserting chat message for user ${user.id}:`, msgErr?.message);
        }

        // 6. Record last_evening_checkin_at in user metadata to enforce anti-spam cooldown
        try {
            await sql`
                UPDATE users
                SET metadata = CASE WHEN jsonb_typeof(metadata) = 'object' THEN metadata ELSE '{}'::jsonb END
                    || jsonb_build_object('last_evening_checkin_at', NOW()::text, 'last_outreach_at', NOW()::text)
                WHERE id = ${user.id}
            `;
        } catch (metaErr: any) {
            console.error(`[Checkin Dispatch] Error updating user metadata for user ${user.id}:`, metaErr?.message);
        }

        return {
            success: true,
            userId: user.id,
            userEmail: user.email,
            partnerName: partner.name,
            memoryTopic,
            subject,
            messageText: message,
            emailSent,
            messageInserted
        };
    } catch (err: any) {
        console.error(`[Checkin Dispatch] Fatal error for user ${user.id}:`, err);
        return {
            success: false,
            userId: user.id,
            userEmail: user.email,
            partnerName: partner.name,
            memoryTopic: null,
            subject: '',
            messageText: '',
            emailSent: false,
            messageInserted: false,
            error: err?.message
        };
    }
}
