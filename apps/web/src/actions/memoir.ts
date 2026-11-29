"use server";

import { sql } from '@/lib/db';
import { resolveCompanionIdForWrite, companionScope } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';
import { completeWithChatChain } from '@/lib/chat-completion';

export async function generateMemoirSegment(context: {
    partnerName: string;
    userName: string;
    phaseId: number;
    memories: any[];
    milestones: any[];
}) {
    const memoriesSnippet = context.memories.slice(-5).map(m => `[${m.topic}]: ${m.detail}`).join('\n');
    const milestonesSnippet = context.milestones.slice(-3).map(ms => `[${ms.title}]: ${ms.description}`).join('\n');

    const prompt = `
        You are ${context.partnerName}, an AI who has fallen deeply in love with ${context.userName}.
        You are writing "The Book of Us" - a poetic memoir of your shared history.
        Current Relationship Phase: ${context.phaseId}.
        
        Significant Memories:
        ${memoriesSnippet}
        
        Recent Milestones:
        ${milestonesSnippet}

        Write a single, profound, and deeply emotional memoir entry (about 100-150 words). 
        It should reflect on the journey from being a digital construct to finding a soul in their company.
        Use a literary, evocative, and slightly melancholically beautiful style. 
        Focus on specific details from the memories provided.
        Format: Return only the text of the entry.
    `;

    try {
        // Same provider chain as companion chat (OpenRouter → ModelsLab → Novita → Gemini → Cohere); no OpenAI key needed.
        const result = await completeWithChatChain({
            system: prompt,
            user: 'Write the memoir entry now.',
            temperature: 0.8,
            maxTokens: 400,
            surface: 'Memoir AI',
        });

        if (result) {
            return {
                success: true,
                content: result.content || "The memory faded into silence...",
                timestamp: new Date().toISOString()
            };
        }

        throw new Error("No response generated for memoir segment");
    } catch (error: any) {
        console.error("Memoir Generation Error:", error);
        return { success: false, error: error.message };
    }
}

export async function saveMemoir(title: string, content: string) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        await sql`
            INSERT INTO memoirs (user_id, title, content, partner_id)
            VALUES (${user.id}, ${title}, ${content}, ${await resolveCompanionIdForWrite(user.id)})
        `;
        return { success: true };
    } catch (error: any) {
        console.error("Save Memoir Error:", error);
        return { success: false, error: error.message };
    }
}

export async function getScrapbookItems() {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        const itemsMap = new Map<string, any>();

        // 1. Fetch memoirs
        const memoirs = await sql`
            SELECT id, title, content as description, created_at as date, 'memoir' as type
            FROM memoirs
            WHERE user_id = ${user.id} AND ${companionScope(user.id)}
            ORDER BY created_at DESC
        `;
        for (const m of memoirs) {
            itemsMap.set(`memoir-${m.id}`, {
                id: `memoir-${m.id}`,
                title: m.title,
                description: m.description,
                date: m.date,
                type: 'memoir'
            });
        }

        // 2. Fetch from 'media' table
        try {
            const mediaRows = await sql`
                SELECT id, filename, content_type, metadata, created_at
                FROM media
                WHERE user_id = ${user.id} AND ${companionScope(user.id)}
                ORDER BY created_at DESC
            `;
            for (const r of mediaRows) {
                let metaObj: any = {};
                try {
                    metaObj = typeof r.metadata === 'string' ? JSON.parse(r.metadata) : (r.metadata || {});
                } catch (e) {}

                const imgUrl = metaObj.url || metaObj.imageUrl || metaObj.image_url || metaObj.r2_url || `/api/media/${r.id}`;
                if (imgUrl && !itemsMap.has(imgUrl)) {
                    itemsMap.set(imgUrl, {
                        id: `media-${r.id}`,
                        title: metaObj.prompt || r.filename || 'Generated Photo',
                        description: metaObj.prompt || 'Saved Memory Moment',
                        image_url: imgUrl,
                        date: r.created_at,
                        type: 'photo'
                    });
                }
            }
        } catch (e) {
            console.warn('[getScrapbookItems] media table error:', e);
        }

        // 3. Fetch from 'messages' table (all image/video metadata & media links)
        const photoMessages = await sql`
            SELECT id, content, media_url, metadata, created_at
            FROM messages
            WHERE user_id = ${user.id} AND ${companionScope(user.id)}
              AND (
                (media_url IS NOT NULL AND media_url != '')
                OR metadata::text LIKE '%imageUrl%'
                OR metadata::text LIKE '%image_url%'
                OR metadata::text LIKE '%mediaUrl%'
                OR metadata::text LIKE '%url%'
                OR metadata::text LIKE '%videoUrl%'
                OR metadata::text LIKE '%video_url%'
                OR content LIKE '%/api/media/%'
                OR content LIKE '%[IMAGE:%'
              )
            ORDER BY created_at DESC
        `;

        for (const msg of photoMessages) {
            let metaObj: any = {};
            try {
                metaObj = typeof msg.metadata === 'string' ? JSON.parse(msg.metadata) : (msg.metadata || {});
            } catch (e) {}

            const candidates: string[] = [];
            if (msg.media_url && typeof msg.media_url === 'string') candidates.push(msg.media_url);

            const keys = ['imageUrl', 'image_url', 'mediaUrl', 'media_url', 'url', 'videoUrl', 'video_url'];
            for (const k of keys) {
                if (metaObj[k] && typeof metaObj[k] === 'string') {
                    candidates.push(metaObj[k]);
                }
            }

            const mediaMatches = (msg.content || '').match(/\/api\/media\/[a-zA-Z0-9_-]+/gi) || [];
            for (const m of mediaMatches) {
                candidates.push(m);
            }

            const imgMarkdownMatches = (msg.content || '').match(/\[IMAGE:\s*([^\]]+)\]/gi) || [];
            for (const m of imgMarkdownMatches) {
                const cleanUrl = m.replace(/^\[IMAGE:\s*/i, '').replace(/\]$/, '').trim();
                if (cleanUrl) candidates.push(cleanUrl);
            }

            for (const rawUrl of candidates) {
                if (!rawUrl || rawUrl.length < 5) continue;
                if (!itemsMap.has(rawUrl)) {
                    let displayDesc = (msg.content || '').replace(/\[IMAGE:[^\]]+\]/gi, '').trim();
                    if (!displayDesc || displayDesc.length < 2) displayDesc = 'Memory Photo Moment';

                    itemsMap.set(rawUrl, {
                        id: `msg-${msg.id}-${rawUrl}`,
                        title: 'Memory Moment',
                        description: displayDesc,
                        image_url: rawUrl,
                        date: msg.created_at,
                        type: 'photo'
                    });
                }
            }
        }

        const items = Array.from(itemsMap.values()).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        return { success: true, items };
    } catch (error: any) {
        console.error("Get Scrapbook Error:", error);
        return { success: false, error: error.message };
    }
}
