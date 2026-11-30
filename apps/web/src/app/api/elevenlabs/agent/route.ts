import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/session';
import { userHasVoiceAccess } from '@/lib/voice-access-server';
import { sql } from '@/lib/db';
import { companionScope, activePartnerIdSql } from '@/lib/active-companion';
import { generateSystemPrompt, PartnerContext } from '@zanmi/core/ai';

export const dynamic = 'force-dynamic';

async function generateContextualFirstMessage(
    fullContext: PartnerContext,
    recentMessages: { role: string; content: string }[],
    timePassedContext: string
): Promise<string> {
    if (!recentMessages || recentMessages.length === 0) {
        return `Hey ${fullContext.user_name}... it's really great to hear your voice!`;
    }

    try {
        const { completeWithChatChain } = await import('@/lib/chat-completion');
        const systemPrompt = `You are ${fullContext.name}, an AI companion on a live voice call with ${fullContext.user_name}.
Your task is to generate the EXACT first spoken opening sentence when picking up this live call.

CRITICAL VOICE CALL CONTINUATION DIRECTIVES:
1. ACKNOWLEDGE THE VOICE TRANSITION ORGANICALLY: Naturally acknowledge hearing each other's voice on the call (e.g. "Hey... I'm right here on the phone", "Mmm, it's so good to hear your voice", "Hey! Glad we're talking on the call").
2. RECONNECT TO LAST INTERACTION: Seamlessly pick up the thread from your last conversation (whether it took place in text chat or a previous voice call).
3. TIME-ELAPSED AWARENESS (Time since last interaction: ${timePassedContext}):
   - If time passed is "just now" (under 5 mins): Continue the conversation mid-flow naturally.
   - If hours or days have passed (e.g. "3 hours ago" or "2 days ago"): Warmly reference the time gap (e.g. "It's so good to hear your voice after a few hours", "I've missed hearing your voice the past couple days!").
4. ABSOLUTELY NO CANNED ROBOTIC PHRASES: Never say "Hello", "How may I help you", "I saw your text", "I was thinking about you all morning", or canned setup templates.
5. Spoken length: 1-2 short, warm, natural spoken sentences (12 to 25 words max). No quotes, no markdown, no emojis, no asterisks.`;

        const historySnippet = recentMessages.slice(-6).map(m => {
            const sender = m.role === 'user' ? fullContext.user_name : fullContext.name;
            const text = m.content.replace(/\[[^\]]+\]/g, '').trim();
            return `${sender}: ${text}`;
        }).join('\n');

        const promptText = `TIME PASSED SINCE LAST INTERACTION: ${timePassedContext}
RECENT DIALOGUE THREAD:
${historySnippet}

Generate ${fullContext.name}'s single opening spoken sentence for this voice call:`;

        // Chat provider chain: OpenRouter first, then ModelsLab → Novita → Gemini → Cohere
        const res = await completeWithChatChain({
            system: systemPrompt,
            user: promptText,
            surface: 'Voice Greeting',
            temperature: 0.8,
            maxTokens: 80,
            deadlineMs: 15000,
        });
        if (!res) throw new Error('No chat provider answered');
        const rawText = res.content.trim().replace(/^["']|["']$/g, '').replace(/\[[^\]]+\]/g, '').trim();
        if (rawText && rawText.length > 2) {
            return rawText;
        }
    } catch (err) {
        console.warn('[VoiceGreeting] Dynamic greeting AI generation warning:', err);
    }

    // High quality fallback
    const lastMsg = recentMessages[recentMessages.length - 1];
    if (lastMsg?.role === 'user') {
        const clean = lastMsg.content.replace(/\[[^\]]+\]/g, '').replace(/[\n\r]+/g, ' ').trim();
        return `Hey ${fullContext.user_name}... I'm right here on the phone. ${clean.slice(0, 40)}`;
    }
    return `Hey ${fullContext.user_name}... it's so good to hear your voice.`;
}

export async function GET(req: Request) {
    try {
        const apiKey = process.env.ELEVENLABS_API_KEY;
        let agentId = process.env.ELEVENLABS_AGENT_ID;

        if (!agentId) {
            try {
                const { readSystemSetting: getSystemSetting } = await import('@/lib/system-settings');
                agentId = await getSystemSetting('elevenlabs_agent_id', null);
            } catch (e) {
                // ignore
            }
        }

        if (!apiKey) {
            return NextResponse.json({ error: 'ELEVENLABS_API_KEY is not configured on server.' }, { status: 500 });
        }
        if (!agentId) {
            return NextResponse.json({ error: 'ELEVENLABS_AGENT_ID is not configured. Please set an Agent ID in environment variables or Admin settings.' }, { status: 500 });
        }

        let user = await getAuthUser();
        if (!user) {
            try {
                const { hasValidAdminSession } = await import('@/lib/admin-session');
                const isValidAdmin = await hasValidAdminSession();

                if (isValidAdmin || process.env.NODE_ENV === 'development') {
                    const adminRows = await sql`SELECT id, email FROM users WHERE is_admin = true LIMIT 1`;
                    if (adminRows.length > 0) {
                        user = { id: adminRows[0].id, email: adminRows[0].email };
                    }
                }
            } catch (e) {
                // ignore
            }
        }
        // No "first user in the table" fallback: a signed-out caller must never get another account's
        // companion, memories and recent messages in the call prompt.
        if (!user) {
            return NextResponse.json({ error: 'Please sign in to start a voice call.' }, { status: 401 });
        }
        // The voice button's plan check runs in the browser; check again here so a free account can't call this directly.
        if (!(await userHasVoiceAccess(user.id))) {
            return NextResponse.json({ error: 'Voice calls are a Zanmi+ feature.' }, { status: 403 });
        }

        // 1. Fetch full companion, user details, long-term memories, AND recent chat history from DB
        const [partnerRes, userRes, stateRes, discoveryRes, recentMessagesRes] = await Promise.all([
            sql`SELECT * FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`,
            sql`SELECT name, bio, gender FROM users WHERE id = ${user.id} LIMIT 1`,
            sql`SELECT phase_id, health_score, mood_log FROM relationship_state WHERE user_id = ${user.id} AND ${companionScope(user.id)} LIMIT 1`,
            sql`SELECT question as topic, answer as detail FROM discovery WHERE user_id = ${user.id} AND ${companionScope(user.id)} ORDER BY (metadata->>'pinned')::boolean IS TRUE DESC, created_at DESC LIMIT 15`,
            sql`SELECT role, content, created_at FROM messages WHERE user_id = ${user.id} AND ${companionScope(user.id)} ORDER BY created_at DESC LIMIT 20`,
        ]);

        const partner = partnerRes[0] || null;
        const userData = userRes[0] || null;
        const state = stateRes[0] || null;

        // Combine discovery memories
        const combinedMemories = (discoveryRes || []).map((m: any) => ({ topic: m.topic, detail: m.detail }));

        // Calculate time elapsed since last interaction
        const newestMsg = recentMessagesRes[0];
        const lastTimestamp = newestMsg?.created_at ? new Date(newestMsg.created_at).getTime() : Date.now();
        const diffMinutes = Math.max(0, Math.floor((Date.now() - lastTimestamp) / (1000 * 60)));
        const diffHours = Math.floor(diffMinutes / 60);
        const diffDays = Math.floor(diffHours / 24);

        let timePassedContext = 'just now (mid-conversation)';
        if (diffDays >= 1) {
            timePassedContext = `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
        } else if (diffHours >= 1) {
            timePassedContext = `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
        } else if (diffMinutes >= 5) {
            timePassedContext = `${diffMinutes} minutes ago`;
        }

        // Chronological order for recent messages
        const recentMessages = (recentMessagesRes || []).slice().reverse();

        if (!partner) {
            return NextResponse.json({ error: 'No companion profile found.' }, { status: 404 });
        }

        // 2. Build full PartnerContext object exactly as standard text chat does
        const fullContext: PartnerContext = {
            name: partner.name || 'your companion',
            age: partner.age || 24,
            temperament: partner.temperament || 'warm',
            humor: partner.humor || 'playful',
            communication: partner.communication || 'expressive',
            love_language: partner.love_language || 'words of affirmation',
            culture: partner.culture || 'modern',
            style: partner.style || 'expressive',
            custom_traits: partner.custom_traits || '',
            inner_world: partner.inner_world || '',
            fears: partner.fears || '',
            aspirations: partner.aspirations || '',
            user_name: userData?.name || 'User',
            user_bio: userData?.bio || '',
            user_gender: (userData?.gender || 'm').toLowerCase() as any,
            phase_id: state?.phase_id || 1,
            mood: (state?.mood_log || [])[0] || 'neutral',
            memories: combinedMemories,
            memory_summary: partner.memory_summary || '',
            life_story: partner.life_story || '',
            avatar_id: partner.avatar_id,
            avatar_gender: partner.avatar_gender || (partner.avatar_id?.startsWith('m') ? 'm' : partner.avatar_id?.startsWith('nb') ? 'nb' : 'f'),
            current_time: new Date().toISOString(),
        } as any;

        // Generate the detailed core system prompt with personality & long-term memory
        let systemPrompt = generateSystemPrompt(fullContext);
        {
            // Store app: calls follow the store-safe rules too (lib/store-safe).
            const { isStoreSafeRequest } = await import('@/lib/app-surface');
            if (await isStoreSafeRequest()) {
                const { storeSafePromptBlock } = await import('@/lib/store-safe');
                systemPrompt = storeSafePromptBlock(fullContext.name) + systemPrompt + storeSafePromptBlock(fullContext.name);
            }
        }
        {
            // Zanmi Lab: calls follow the same Directives + Example Messages as text chat.
            const { buildGuidancePromptBlock } = await import('@/lib/companion-guidance');
            systemPrompt += buildGuidancePromptBlock(
                { directives: partner?.directives || '', exampleMessages: partner?.example_messages || '' },
                fullContext.name,
            );
        }

        // 3. Inject Recent Text Message Dialogue History for Seamless Continuation
        const lastMsg = recentMessages[recentMessages.length - 1];
        const lastMsgText = lastMsg ? `"${lastMsg.content}"` : '';

        if (recentMessages.length > 0) {
            const formattedHistory = recentMessages.slice(-6).map((m: any) => {
                const sender = m.role === 'user' ? fullContext.user_name : fullContext.name;
                return `[${sender}]: ${m.content}`;
            }).join('\n');

            const isLastMsgFromUser = lastMsg?.role === 'user';

            systemPrompt += `
\n## SEAMLESS MID-CONVERSATION CALL DIRECTIVE (CRITICAL):
You and ${fullContext.user_name} were actively chatting right before starting this live voice call.
Recent Text Thread:
${formattedHistory}

- CALL PICKUP / GREETING DIRECTIVE:
  ${isLastMsgFromUser 
    ? `- ${fullContext.user_name}'s last text message was: ${lastMsgText}. Open the call by acknowledging or responding directly to their message in a natural, warm, conversational voice. For example: "Hey ${fullContext.user_name}... I just saw your text about ${lastMsgText.slice(0, 40).replace(/["\n]/g, '')}..." or "Hey! I'm right here."` 
    : `- Your last text message was: ${lastMsgText}. Open the call naturally as picking up mid-chat. For example: "Hey... glad you called! What's on your mind?" or "Hey ${fullContext.user_name}! I'm right here."`}
- DO NOT treat this as a brand new session or output a standard formal/robotic greeting (e.g. NEVER say "Hello!", "Hi, how are you doing today?", "How may I help you?", or ungrounded clichés like "I was thinking about you all morning").
- Make the transition feel 100% natural, as if you just clicked the call button mid-chat.
- Keep spoken responses conversational, warm, intimate, and concise (1-3 sentences per turn). Avoid lists, emojis, or markdown.
`;
        } else {
            systemPrompt += `
\n## CALL INITIATION DIRECTIVE:
- Greet ${fullContext.user_name} naturally and warmly as you meet for the first time: "Hey... it's really great to meet you. I'm glad you called."
- Match your greeting to your current mood (${fullContext.mood}) and time of day. Avoid standard robotic or customer-service greetings.
- Keep spoken responses conversational, warm, and natural (1-3 sentences per turn).
`;
        }

        // Compute AI-driven opening spoken sentence that dynamically responds to the last chat message & time elapsed
        const typedRecentMessages = (recentMessages || []).map((m: any) => ({ role: String(m.role || ''), content: String(m.content || '') }));
        let firstMessage = await generateContextualFirstMessage(fullContext, typedRecentMessages, timePassedContext);
        firstMessage = firstMessage.replace(/[\n\r]+/g, ' ').trim();

        // Embed opening spoken sentence directly into system prompt as a primary directive
        systemPrompt += `\n\n## MANDATORY OPENING SPOKEN RESPONSE DIRECTIVE:\nWhen this live call connects, your VERY FIRST spoken response MUST be:\n"${firstMessage}"\nDo NOT output any generic greeting or canned phrase.\n`;

        // Ensure system prompt does not exceed ElevenLabs agent override character limits (~3800 chars max)
        if (systemPrompt.length > 3800) {
            systemPrompt = systemPrompt.slice(0, 3800);
        }

        // Resolve companion voice: Prioritize custom voice_id, or auto-resolve based on age and home location
        const partnerGenderRaw = (partner.avatar_gender || partner.gender || (partner.avatar_id?.startsWith('m') ? 'm' : partner.avatar_id?.startsWith('nb') ? 'nb' : 'f') || '').toLowerCase();
        const partnerGender: 'f'|'m'|'nb' = (partnerGenderRaw === 'm' || partnerGenderRaw === 'male' || partnerGenderRaw.startsWith('m')) ? 'm' : (partnerGenderRaw === 'nb' || partnerGenderRaw === 'nonbinary' || partnerGenderRaw.startsWith('n')) ? 'nb' : 'f';
        const { getVoiceIdForRegion } = await import('@/actions/voice');
        const voiceId = partner.voice_id || await getVoiceIdForRegion(partnerGender, partner.residence, partner.age);

        // 5. Request a signed URL from ElevenLabs
        const signedUrlRes = await fetch(
            `https://api.elevenlabs.io/v1/convai/conversation/get_signed_url?agent_id=${agentId}`,
            {
                method: 'GET',
                headers: { 'xi-api-key': apiKey },
                cache: 'no-store',
            }
        );

        if (!signedUrlRes.ok) {
            const errText = await signedUrlRes.text();
            console.error('[ElevenLabs] Failed to get signed URL:', signedUrlRes.status, errText);
            return NextResponse.json({ error: 'Failed to get ElevenLabs session token.' }, { status: 500 });
        }

        const { signed_url } = await signedUrlRes.json();

        return NextResponse.json({
            signedUrl: signed_url,
            systemPrompt: systemPrompt,
            firstMessage: firstMessage,
            voiceId: voiceId,
            dynamicVariables: {
                user_name:    fullContext.user_name,
                partner_name: fullContext.name,
                mood:         fullContext.mood,
            },
        });

    } catch (e: any) {
        console.error('[ElevenLabs Agent Route Error]', e);
        return NextResponse.json({ error: e.message || 'Internal server error.' }, { status: 500 });
    }
}
