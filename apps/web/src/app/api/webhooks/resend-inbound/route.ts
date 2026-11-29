import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { sendEmail } from '@/lib/email';
import { sql } from '@/lib/db';

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

export async function POST(req: Request) {
    try {
        const body = await req.json();
        console.log('[Resend Inbound Webhook] Received event:', JSON.stringify(body, null, 2));

        const emailData = body?.data || body;
        const emailId = emailData?.email_id || emailData?.id;

        if (!emailId) {
            console.warn('[Resend Inbound Webhook] No email_id found in body payload');
            return NextResponse.json({ message: 'No email_id provided' }, { status: 400 });
        }

        // Fetch full email content using the Receiving API (resend.emails.receiving.get)
        let fullEmail: any = null;
        if (resend) {
            try {
                // The correct API for inbound/received emails is resend.emails.receiving.get()
                const getRes = await (resend.emails as any).receiving?.get(emailId);
                fullEmail = getRes?.data || getRes || null;
                console.log('[Resend Inbound Webhook] Full email fetched:', JSON.stringify({
                    hasHtml: !!fullEmail?.html,
                    hasText: !!fullEmail?.text,
                    subject: fullEmail?.subject,
                    from: fullEmail?.from,
                }, null, 2));
            } catch (err: any) {
                console.warn('[Resend Inbound Webhook] Error fetching full email content via receiving API:', err?.message);
            }
        }

        const sender = fullEmail?.from || emailData?.from || 'Unknown Sender';
        const senderName = Array.isArray(sender) ? sender.join(', ') : String(sender);
        const recipient = Array.isArray(emailData?.to) ? emailData.to.join(', ') : (emailData?.to || 'hello@zanmi.app');

        // Only handle emails addressed to Zanmi domains (prevent cross-domain relay leakage)
        if (!recipient.toLowerCase().includes('zanmi.app')) {
            console.log("[Resend Inbound Webhook] Ignoring non-Zanmi domain for recipient:", recipient);
            return NextResponse.json({ message: 'Ignored non-Zanmi domain', recipient }, { status: 200 });
        }
        const subject = fullEmail?.subject || emailData?.subject || '(No Subject)';
        const receivedAt = fullEmail?.created_at || emailData?.created_at || new Date().toISOString();

        // Build the email body HTML from the fetched content
        let rawBodyHtml: string;
        if (fullEmail?.html && fullEmail.html.trim().length > 0) {
            rawBodyHtml = fullEmail.html;
        } else if (fullEmail?.text && fullEmail.text.trim().length > 0) {
            rawBodyHtml = `<pre style="font-family: system-ui, sans-serif; white-space: pre-wrap; word-break: break-word; font-size: 14px; line-height: 1.6;">${fullEmail.text.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>`;
        } else {
            rawBodyHtml = `<p style="color: rgba(245,235,232,0.5); font-style: italic;">[Email body could not be retrieved. Email ID: ${emailId}]</p>`;
            console.warn('[Resend Inbound Webhook] No html or text body found on fetched email. emailId:', emailId);
        }

        const forwardingHtml = `
        <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 680px; margin: 0 auto; padding: 24px; background-color: #0d0a0b; color: #f5ebe8; border-radius: 20px; border: 1px solid rgba(255,255,255,0.1);">
            <div style="margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.12);">
                <span style="background-color: rgba(196,98,106,0.2); color: #c4626a; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.15em; padding: 6px 12px; border-radius: 100px; display: inline-block; margin-bottom: 16px;">
                    Inbound Email Forwarded · Zanmi App
                </span>
                <h2 style="margin: 8px 0; font-size: 20px; color: #ffffff; font-weight: 700;">${subject}</h2>
                <div style="font-size: 13px; color: rgba(245,235,232,0.7); line-height: 1.6; margin-top: 12px;">
                    <div><strong>From:</strong> ${senderName}</div>
                    <div><strong>To:</strong> ${recipient}</div>
                    <div><strong>Date:</strong> ${new Date(receivedAt).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', dateStyle: 'full', timeStyle: 'short' })}</div>
                    <div><strong>Email ID:</strong> <code style="font-size: 10px; color: rgba(245,235,232,0.4);">${emailId}</code></div>
                </div>
            </div>

            <div style="background-color: rgba(255,255,255,0.03); padding: 20px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.06); font-size: 14px; line-height: 1.6; color: #e5dcd9;">
                ${rawBodyHtml}
            </div>

            <div style="margin-top: 24px; font-size: 11px; color: rgba(245,235,232,0.4); text-align: center;">
                Zanmi Inbound Relay · Forwarded directly to sentinel inbox
            </div>
        </div>
        `;

        // Forward to primary admin inbox
        const sendResult = await sendEmail({
            to: 'knotstranded@gmail.com',
            subject: `[INBOUND] ${subject}`,
            html: forwardingHtml,
            from: 'Zanmi Relay <noreply@zanmi.app>',
        });

        // Log inbound email to database for audit trail
        try {
            await sql`
                INSERT INTO email_logs (user_email, subject, body_text)
                VALUES (${senderName}, ${`[INBOUND] ${subject}`}, ${forwardingHtml})
            `;
        } catch (dbErr) {
            console.warn('[Resend Inbound Webhook] Could not log to email_logs:', dbErr);
        }

        console.log('[Resend Inbound Webhook] Successfully forwarded inbound email:', sendResult);
        return NextResponse.json({ success: true, id: emailId });
    } catch (e: any) {
        console.error('[Resend Inbound Webhook] Handler error:', e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

