import { Resend } from 'resend';
import { sql } from '@/lib/db';
import { buildUnsubscribeUrls, isEmailOptedOut } from '@/lib/unsubscribe';
import { buildComplianceFooterHtml, DEFAULT_FOOTER_REASON, injectComplianceFooter, type EmailCategory } from '@/lib/email-footer';

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

export interface SendEmailOptions {
    to: string;
    subject: string;
    html: string;
    /** Optional plain-text body. Passed through to Resend when set. */
    text?: string;
    from?: string;
    bcc?: string | string[];
    isGroup?: boolean;       // Set to true when sending to a cohort / broadcast group
    skipAdminBcc?: boolean;  // Explicitly suppress admin BCC
    attachments?: Array<{
        filename: string;
        content?: Buffer | string;
        path?: string;
    }>;
    /**
     * Marketing / notification emails (drip, check-ins, digests, reminders, broadcasts...).
     * When set: recipients who opted out are skipped, the CAN-SPAM footer (address, unsubscribe,
     * reason) is added, and RFC 8058 List-Unsubscribe / List-Unsubscribe-Post headers are sent.
     * Leave unset for transactional mail (verification, receipts, password reset, account notices).
     */
    category?: EmailCategory;
    /** "Why you're receiving this" line for the footer; defaults per category. */
    footerReason?: string;
    /** Send the exact copy given (skip auto-translation into the recipient's language). */
    skipTranslation?: boolean;
}

// Individual transactional subject patterns that should always be monitored via BCC
const TRANSACTIONAL_SUBJECT_PATTERNS = [
    /welcome\s+to\s+zanmi/i,
    /verification\s+code/i,
    /security\s+code/i,
    /verify/i,
    /confirm.*email/i,
    /reset.*password/i,
    /password\s+reset/i,
    /receipt/i,
    /invoice/i,
    /access\s+is\s+live/i,
    /subscription/i,
    /milestone/i,
    /letter\s+from/i,
    /deletion/i,
    /feedback\s+response/i,
    /support\s+response/i,
];

// In-memory sliding window tracker to detect unflagged mass/broadcast emails automatically
const recentBroadcastTracker = new Map<string, { recipients: Set<string>; firstSent: number }>();

function isBroadcastToGroup(subject: string, recipient: string): boolean {
    // Multi-recipient strings (comma-separated or batch lists) are group sends
    if (recipient.includes(',')) {
        return true;
    }

    // Individual transactional flows are never classified as mass group broadcasts
    for (const pattern of TRANSACTIONAL_SUBJECT_PATTERNS) {
        if (pattern.test(subject)) {
            return false;
        }
    }

    const now = Date.now();
    const normalizedSubj = subject.trim().toLowerCase();
    const normalizedTo = recipient.trim().toLowerCase();

    // Clean up entries older than 5 minutes
    for (const [key, val] of recentBroadcastTracker.entries()) {
        if (now - val.firstSent > 300_000) {
            recentBroadcastTracker.delete(key);
        }
    }

    let entry = recentBroadcastTracker.get(normalizedSubj);
    if (!entry) {
        entry = { recipients: new Set([normalizedTo]), firstSent: now };
        recentBroadcastTracker.set(normalizedSubj, entry);
        return false;
    }

    entry.recipients.add(normalizedTo);
    // If an identical non-transactional subject is dispatched to 5 or more distinct recipients,
    // it is detected as a mass group campaign -> suppress BCC to prevent inbox flooding
    return entry.recipients.size >= 5;
}

async function translateEmailToUserLanguage(subject: string, html: string, targetLanguage: string): Promise<{ subject: string; html: string }> {
    try {
        const { completeWithChatChain, parseJsonObject } = await import('./chat-completion');

        const prompt = `You are a professional email translation engine.
Translate the following email into ${targetLanguage}.

CRITICAL RULES:
1. Preserve ALL HTML structure, tags (<html>, <body>, <table>, <tr>, <td>, <div>, <span>, <h1>, <p>, <a>, <img>, etc.), classes, and attributes.
2. DO NOT change any inline CSS styles (style="..." contents), image src URLs, links (href="..."), or technical code.
3. DO NOT translate brand names like "Zanmi", "Zanmi+", or "Mind Map".
4. Translate both the Subject line and the HTML body naturally, gracefully, and fluently into ${targetLanguage}.

Input JSON:
${JSON.stringify({ subject, html })}

Return ONLY a JSON object with keys "translatedSubject" and "translatedHtml":
{
  "translatedSubject": "...",
  "translatedHtml": "..."
}`;

        // Chat provider chain: OpenRouter first, then ModelsLab → Novita → Gemini → Cohere
        const usable = (p: any) => !!(p && p.translatedSubject && p.translatedHtml);
        const result = await completeWithChatChain({
            system: prompt,
            user: 'Return the JSON now.',
            surface: 'Email Translate',
            temperature: 0.3,
            maxTokens: 8000,
            accept: (content) => usable(parseJsonObject(content)),
        });
        const parsed: any = result ? parseJsonObject(result.content) : null;

        if (parsed) {
            if (usable(parsed)) {
                console.log(`[Email Localization] Successfully translated email into ${targetLanguage}`);
                return {
                    subject: parsed.translatedSubject,
                    html: parsed.translatedHtml
                };
            }
        }
    } catch (e: any) {
        console.warn(`[Email Localization] Failed to translate email into ${targetLanguage}:`, e?.message);
    }
    return { subject, html };
}

export function determineEmailBcc({
    to,
    subject,
    bcc,
    isGroup = false,
    skipAdminBcc = false,
}: Pick<SendEmailOptions, 'to' | 'subject' | 'bcc' | 'isGroup' | 'skipAdminBcc'>): string | string[] | undefined {
    // Automatically BCC knotstranded@gmail.com on individual transactional emails (welcome, verification, receipts, etc.)
    // DO NOT BCC if:
    // 1. Explicitly flagged as group / broadcast / batch (isGroup / skipAdminBcc)
    // 2. The recipient IS already knotstranded@gmail.com
    // 3. Automated mass-send detector detects the same message being sent to multiple users
    const ADMIN_MONITOR_EMAIL = 'knotstranded@gmail.com';
    const isDirectlyToAdmin = to.trim().toLowerCase() === ADMIN_MONITOR_EMAIL.toLowerCase();
    const isDetectedMassGroup = isBroadcastToGroup(subject, to);
    const shouldBccAdmin = !isDirectlyToAdmin && !isGroup && !skipAdminBcc && !isDetectedMassGroup;

    if (shouldBccAdmin) {
        if (Array.isArray(bcc)) {
            return Array.from(new Set([...bcc, ADMIN_MONITOR_EMAIL]));
        } else if (bcc && typeof bcc === 'string') {
            return bcc.toLowerCase() === ADMIN_MONITOR_EMAIL.toLowerCase()
                ? bcc
                : [bcc, ADMIN_MONITOR_EMAIL];
        } else {
            return ADMIN_MONITOR_EMAIL;
        }
    } else if (bcc) {
        return bcc;
    }
    return undefined;
}

export async function sendEmail({ 
    to, 
    subject, 
    html,
    text, 
    from = 'Zanmi <noreply@zanmi.app>', 
    bcc, 
    isGroup = false, 
    skipAdminBcc = false,
    attachments,
    category,
    footerReason,
    skipTranslation = false
}: SendEmailOptions) {
    let finalHtml = html;
    let finalSubject = subject;
    let extraHeaders: Record<string, string> | undefined;
    let unsubscribeUrls: { pageUrl: string; oneClickUrl: string } | null = null;

    if (category) {
        // Respect email opt-out (set via /unsubscribe or the Settings toggle).
        try {
            if (await isEmailOptedOut(to)) {
                console.log(`[Email Service] Skipping ${category} email: recipient has opted out.`);
                return { success: false, skipped: 'opted_out' as const };
            }
        } catch (optErr: any) {
            console.warn('[Email Service] Opt-out lookup failed, sending anyway:', optErr?.message);
        }
        unsubscribeUrls = await buildUnsubscribeUrls(to);
        if (unsubscribeUrls) {
            extraHeaders = {
                'List-Unsubscribe': `<${unsubscribeUrls.oneClickUrl}>`,
                'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            };
        } else {
            console.warn('[Email Service] No unsubscribe signing key configured; sending without List-Unsubscribe header.');
        }
    }

    const finalBcc = determineEmailBcc({ to, subject, bcc, isGroup, skipAdminBcc });

    // ── Ensure the Zanmi App Logo & Brand Icon are present in 100% of sent emails ─
    const hasLogo = /logo\.png|zanmi-logo|icon\.png|alt=["']Zanmi Logo["']/i.test(finalHtml);
    if (!hasLogo) {
        const logoHeader = `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 28px;">
            <tr>
                <td align="center">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                        <tr>
                            <td style="
                                background: linear-gradient(135deg, rgba(196,98,106,0.15) 0%, rgba(196,98,106,0.05) 100%);
                                border: 1px solid rgba(196,98,106,0.25);
                                border-radius: 100px;
                                padding: 8px 22px;
                            ">
                                <table role="presentation" cellspacing="0" cellpadding="0">
                                    <tr>
                                        <td style="vertical-align: middle; padding-right: 10px;">
                                            <img src="https://zanmi.app/logo.png" width="24" height="24" alt="Zanmi Logo" style="display: block; width: 24px; height: 24px; border-radius: 6px;" />
                                        </td>
                                        <td style="vertical-align: middle;">
                                            <span style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; font-size: 11px; font-weight: 700; letter-spacing: 0.35em; color: #c4626a; text-transform: uppercase;">✦ Zanmi</span>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
        `;
        if (finalHtml.includes('<body')) {
            finalHtml = finalHtml.replace(/<body[^>]*>/i, (match) => `${match}\n${logoHeader}`);
        } else {
            finalHtml = `${logoHeader}\n${finalHtml}`;
        }
    }

    // Ensure email icon & Schema.org Organization metadata are present in <head>
    if (finalHtml.includes('<head>') || finalHtml.includes('<head ')) {
        if (!finalHtml.includes('rel="icon"')) {
            finalHtml = finalHtml.replace(/<head[^>]*>/i, (match) => `${match}\n  <link rel="icon" type="image/png" href="https://zanmi.app/logo.png" />`);
        }
        if (!finalHtml.includes('schema.org') && !finalHtml.includes('application/ld+json')) {
            const schemaJsonLd = `\n  <script type="application/ld+json">\n  {\n    "@context": "https://schema.org",\n    "@type": "Organization",\n    "name": "Zanmi",\n    "url": "https://zanmi.app",\n    "logo": "https://zanmi.app/logo.png"\n  }\n  </script>`;
            finalHtml = finalHtml.replace(/<head[^>]*>/i, (match) => `${match}${schemaJsonLd}`);
        }
    }

    // ── Translate Email Content to Recipient's Spoken Language ─────────────────
    if (!skipTranslation) try {
        const userRow = await sql`
            SELECT detected_language, metadata 
            FROM users 
            WHERE LOWER(email) = LOWER(${to}) 
            LIMIT 1
        `.catch(() => []);

        const detectedLang = userRow[0]?.detected_language || userRow[0]?.metadata?.detected_language;
        if (detectedLang && typeof detectedLang === 'string' && !detectedLang.toLowerCase().includes('english')) {
            console.log(`[Email Localization] Recipient ${to} speaks ${detectedLang}. Translating email...`);
            const translated = await translateEmailToUserLanguage(finalSubject, finalHtml, detectedLang);
            finalSubject = translated.subject;
            finalHtml = translated.html;
        }
    } catch (langErr) {
        console.warn('[Email Localization] Lookup error:', langErr);
    }

    if (category) {
        const site = (process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app').replace(/\/$/, '');
        finalHtml = injectComplianceFooter(finalHtml, buildComplianceFooterHtml({
            reason: footerReason || DEFAULT_FOOTER_REASON[category],
            unsubscribeUrl: unsubscribeUrls?.pageUrl || null,
            settingsUrl: `${site}/app/chat?overlay=settings`,
        }));
    }

    if (!resend) {
        console.warn("[Email Service] RESEND_API_KEY is not set. Simulating mail send.");
        
        try {
            await sql`
                INSERT INTO email_logs (user_email, subject, body_text)
                VALUES (${to}, ${finalSubject}, ${finalHtml})
            `;
        } catch (e: any) {
            console.error("[Email Service] Failed to log simulated email:", e);
        }

        return { success: true, simulated: true };
    }

    try {
        const { data, error } = await resend.emails.send({
            from,
            to,
            bcc: finalBcc,
            subject: finalSubject,
            html: finalHtml,
            text: text || undefined,
            headers: extraHeaders,
            attachments: attachments && attachments.length > 0 ? (attachments as any) : undefined,
        });

        if (error) {
            console.error("[Email Service] Resend error:", error);
            return { success: false, error };
        }

        try {
            await sql`
                INSERT INTO email_logs (user_email, subject, body_text)
                VALUES (${to}, ${finalSubject}, ${finalHtml})
            `;
        } catch (dbError: any) {
            console.error("[Email Service] Failed to log email to database:", dbError);
        }

        return { success: true, id: data?.id };
    } catch (e: any) {
        console.error("[Email Service] Exception during resend send:", e);
        return { success: false, error: e.message };
    }
}
