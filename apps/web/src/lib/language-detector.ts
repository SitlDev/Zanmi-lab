import { sql } from '@/lib/db';

export interface LanguageInfo {
    code: string;
    name: string;
    flag: string;
    label: string;
}

export const LANGUAGE_DICTIONARY: Record<string, { name: string; flag: string }> = {
    'en': { name: 'English', flag: '🇺🇸' },
    'es': { name: 'Spanish', flag: '🇪🇸' },
    'fr': { name: 'French', flag: '🇫🇷' },
    'de': { name: 'German', flag: '🇩🇪' },
    'pt': { name: 'Portuguese', flag: '🇵🇹' },
    'it': { name: 'Italian', flag: '🇮🇹' },
    'ru': { name: 'Russian', flag: '🇷🇺' },
    'ja': { name: 'Japanese', flag: '🇯🇵' },
    'zh': { name: 'Chinese', flag: '🇨🇳' },
    'ko': { name: 'Korean', flag: '🇰🇷' },
    'ar': { name: 'Arabic', flag: '🇸🇦' },
    'nl': { name: 'Dutch', flag: '🇳🇱' },
    'tr': { name: 'Turkish', flag: '🇹🇷' },
    'hi': { name: 'Hindi', flag: '🇮🇳' },
    'pl': { name: 'Polish', flag: '🇵🇱' },
    'sv': { name: 'Swedish', flag: '🇸🇪' },
    'vi': { name: 'Vietnamese', flag: '🇻🇳' },
    'th': { name: 'Thai', flag: '🇹🇭' },
    'uk': { name: 'Ukrainian', flag: '🇺🇦' },
    'he': { name: 'Hebrew', flag: '🇮🇱' }
};

/**
 * Fast local regex n-gram & script detector for immediate language resolution
 */
export function detectLanguageLocally(text: string): LanguageInfo | null {
    if (!text || text.trim().length === 0) return null;
    const cleaned = text.trim();

    // Script-based detection
    if (/[\u3040-\u30ff]/i.test(cleaned)) return { code: 'ja', name: 'Japanese', flag: '🇯🇵', label: 'Japanese 🇯🇵' };
    if (/[\u3400-\u4dbf\u4e00-\u9fff]/i.test(cleaned)) return { code: 'zh', name: 'Chinese', flag: '🇨🇳', label: 'Chinese 🇨🇳' };
    if (/[\uac00-\ud7af]/i.test(cleaned)) return { code: 'ko', name: 'Korean', flag: '🇰🇷', label: 'Korean 🇰🇷' };
    if (/[\u0400-\u04ff]/i.test(cleaned)) return { code: 'ru', name: 'Russian', flag: '🇷🇺', label: 'Russian 🇷🇺' };
    if (/[\u0600-\u06ff]/i.test(cleaned)) return { code: 'ar', name: 'Arabic', flag: '🇸🇦', label: 'Arabic 🇸🇦' };
    if (/[\u0900-\u097f]/i.test(cleaned)) return { code: 'hi', name: 'Hindi', flag: '🇮🇳', label: 'Hindi 🇮🇳' };
    if (/[\u0e00-\u0e7f]/i.test(cleaned)) return { code: 'th', name: 'Thai', flag: '🇹🇭', label: 'Thai 🇹🇭' };
    if (/[\u0590-\u05ff]/i.test(cleaned)) return { code: 'he', name: 'Hebrew', flag: '🇮🇱', label: 'Hebrew 🇮🇱' };

    // Common Latin word markers
    const lower = cleaned.toLowerCase();

    // Spanish
    if (/[¿¡]/.test(cleaned) || /\b(hola|cómo|estás|gracias|buenos|días|noches|amor|te|amo|por|favor|quién|eres|mi|tu|bien|mucho|amigo|amiga|nada|hacer|tengo|quiero|somos)\b/i.test(lower)) {
        return { code: 'es', name: 'Spanish', flag: '🇪🇸', label: 'Spanish 🇪🇸' };
    }
    // French
    if (/\b(bonjour|salut|merci|comment|allez|vous|tu|es|mon|chéri|chérie|avec|pourquoi|aujourd|oui|non|très|bien|qui|quoi|faire|suis|nous)\b/i.test(lower)) {
        return { code: 'fr', name: 'French', flag: '🇫🇷', label: 'French 🇫🇷' };
    }
    // German
    if (/\b(hallo|guten|tag|morgen|danke|wie|geht|dir|ich|du|bist|mein|schatz|mit|nicht|sehr|schön|was|wer|wo|haben|sein|kommen)\b/i.test(lower)) {
        return { code: 'de', name: 'German', flag: '🇩🇪', label: 'German 🇩🇪' };
    }
    // Portuguese
    if (/\b(olá|obrigado|obrigada|como|vai|você|está|meu|amor|tudo|bem|por|favor|bom|dia|tarde|noite|sim|não|muito|quem)\b/i.test(lower)) {
        return { code: 'pt', name: 'Portuguese', flag: '🇵🇹', label: 'Portuguese 🇵🇹' };
    }
    // Italian
    if (/\b(ciao|grazie|come|stai|mio|amore|buongiorno|buonasera|bene|molto|ti|amo|per|favore|chi|cosa|fai|dove|questo)\b/i.test(lower)) {
        return { code: 'it', name: 'Italian', flag: '🇮🇹', label: 'Italian 🇮🇹' };
    }
    // Dutch
    if (/\b(hallo|goedenmorgen|dank|je|wel|hoe|is|het|met|jou|mijn|liefje|niet|wel|goed|wat|wie|waar|spreek)\b/i.test(lower)) {
        return { code: 'nl', name: 'Dutch', flag: '🇳🇱', label: 'Dutch 🇳🇱' };
    }
    // Turkish
    if (/\b(merhaba|teşekkürler|nasıl|nasın|seni|seviyorum|canım|evet|hayır|iyi|günler|lütfen|ben|sen|bir|ne|neden)\b/i.test(lower)) {
        return { code: 'tr', name: 'Turkish', flag: '🇹🇷', label: 'Turkish 🇹🇷' };
    }

    // Default to English if Latin and no strong non-English markers match
    return { code: 'en', name: 'English', flag: '🇺🇸', label: 'English 🇺🇸' };
}

/**
 * Uses the chat provider chain (OpenRouter first) to classify language if prompt text is long/ambiguous
 */
export async function detectLanguageWithAI(text: string): Promise<LanguageInfo> {
    const localRes = detectLanguageLocally(text);
    if (localRes && localRes.code !== 'en') {
        return localRes; // High confidence local match
    }

    try {
        const { completeWithChatChain, parseJsonObject } = await import('./chat-completion');

        const prompt = `Classify the language of the following text message. Return ONLY a JSON object:
{
  "code": "en" | "es" | "fr" | "de" | "pt" | "it" | "ru" | "ja" | "zh" | "ko" | "ar" | "nl" | "tr" | "hi" | "pl" | "sv" | "vi" | "th" | "uk" | "he",
  "name": "English" | "Spanish" | "French" | etc
}

Text: "${text.slice(0, 300)}"`;

        // Chat provider chain: OpenRouter first, then ModelsLab → Novita → Gemini → Cohere
        const result = await completeWithChatChain({
            system: prompt,
            user: 'Return the JSON now.',
            surface: 'Language Detect',
            temperature: 0,
            maxTokens: 60,
            deadlineMs: 15000,
            accept: (content) => !!parseJsonObject(content)?.code,
        });
        const parsed: any = result ? parseJsonObject(result.content) : null;
        if (parsed) {
            const langObj = LANGUAGE_DICTIONARY[parsed.code?.toLowerCase()] || { name: parsed.name || 'English', flag: '🌐' };
            return {
                code: parsed.code || 'en',
                name: langObj.name,
                flag: langObj.flag,
                label: `${langObj.name} ${langObj.flag}`
            };
        }
    } catch (e) {
        console.warn('[Language Detector] AI detection fallback:', e);
    }

    return localRes || { code: 'en', name: 'English', flag: '🇺🇸', label: 'English 🇺🇸' };
}

/**
 * Updates a user's spoken language in DB based on their message history or current message
 */
export async function updateUserSpokenLanguage(userId: string, sampleContent?: string) {
    try {
        await sql`
            ALTER TABLE users ADD COLUMN IF NOT EXISTS detected_language TEXT DEFAULT 'English 🇺🇸'
        `.catch(console.error);

        let textToAnalyze = sampleContent || '';

        if (!textToAnalyze) {
            // mc:user-wide: user's spoken language is a per-user setting
            const recentMsgs = await sql`
                SELECT content 
                FROM messages 
                WHERE user_id = ${userId} AND role = 'user' AND content IS NOT NULL AND LENGTH(content) > 3
                ORDER BY created_at DESC 
                LIMIT 5
            `;
            if (recentMsgs && recentMsgs.length > 0) {
                textToAnalyze = recentMsgs.map(m => m.content).join(' ');
            }
        }

        if (!textToAnalyze) return;

        const langInfo = await detectLanguageWithAI(textToAnalyze);
        if (!langInfo) return;

        const userRows = await sql`SELECT metadata FROM users WHERE id = ${userId} LIMIT 1`;
        let metaObj: any = userRows[0]?.metadata || {};
        if (typeof metaObj === 'string') {
            try { metaObj = JSON.parse(metaObj); } catch { metaObj = {}; }
        }
        if (Array.isArray(metaObj)) {
            const merged: any = {};
            for (const item of metaObj) {
                let obj = item;
                if (typeof obj === 'string') {
                    try { obj = JSON.parse(obj); } catch { obj = {}; }
                }
                if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
                    Object.assign(merged, obj);
                }
            }
            metaObj = merged;
        }
        const updatedMeta = {
            ...metaObj,
            detected_language: langInfo.label,
            language_code: langInfo.code
        };

        await sql`
            UPDATE users 
            SET detected_language = ${langInfo.label},
                metadata = ${JSON.stringify(updatedMeta)}::jsonb
            WHERE id = ${userId}
        `;
    } catch (e: any) {
        console.error('[Language Detector] Failed to update user language:', e?.message);
    }
}
