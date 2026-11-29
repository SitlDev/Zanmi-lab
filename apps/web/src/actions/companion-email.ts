'use server';

import { sql } from '@/lib/db';
import { activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';
import { sendEmail } from '@/lib/email';
import { getEmailHtml } from '@/lib/email-template';
import { generateCompanionPdf } from '@/lib/pdf-generator';

export interface SendCompanionEmailParams {
    subject: string;
    body: string;
    attachPdf?: boolean;
    pdfTitle?: string;
    pdfContent?: string;
}

export async function sendCompanionEmailToUser({
    subject,
    body,
    attachPdf = false,
    pdfTitle,
    pdfContent
}: SendCompanionEmailParams) {
    const user = await getAuthUser();
    if (!user || !user.id) {
        return { success: false, error: 'Unauthorized' };
    }

    try {
        const [userRows, partnerRows] = await Promise.all([
            sql`SELECT email, name FROM users WHERE id = ${user.id} LIMIT 1`,
            sql`SELECT name, avatar_id, avatar_gender FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`
        ]);

        const userEmail = userRows[0]?.email || user.email;
        if (!userEmail) {
            return { success: false, error: 'No email address registered for user' };
        }

        const userName = userRows[0]?.name || 'My Love';
        const partnerName = partnerRows[0]?.name || 'Your Companion';

        const mailHtml = getEmailHtml({
            title: subject,
            body: body.replace(/\n/g, '<br />'),
            buttonUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'}/app/chat`,
            buttonText: 'Reply on Zanmi'
        });

        const attachments: Array<{ filename: string; content: Buffer }> = [];

        if (attachPdf) {
            try {
                const docTitle = pdfTitle || subject;
                const docContent = pdfContent || body;
                const pdfBuf = await generateCompanionPdf({
                    title: docTitle,
                    content: docContent,
                    partnerName,
                    userName,
                    documentType: 'Personal Letter'
                });
                const safeName = docTitle.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_') || 'document';
                attachments.push({
                    filename: `${safeName}.pdf`,
                    content: pdfBuf
                });
            } catch (pdfErr) {
                console.warn('[Companion Email] Failed to generate PDF attachment:', pdfErr);
            }
        }

        const fromEmail = `${partnerName} <support@zanmi.app>`;
        const sendRes = await sendEmail({
            from: fromEmail,
            to: userEmail,
            subject,
            html: mailHtml,
            attachments: attachments.length > 0 ? attachments : undefined
        });

        // Record in partner_letters table so user can also view in chronicle
        try {
            await sql`
                INSERT INTO partner_letters (user_id, sender, subject, content, paper_style)
                VALUES (${user.id}, 'partner', ${subject}, ${body}, 'romantic')
            `;
        } catch (letterDbErr) {
            console.warn('[Companion Email] Failed to record in partner_letters:', letterDbErr);
        }

        return {
            success: !!sendRes?.success,
            id: sendRes?.id,
            to: userEmail,
            partnerName,
            subject,
            hasPdfAttachment: attachments.length > 0
        };
    } catch (err: any) {
        console.error('[Companion Email Error]:', err);
        return { success: false, error: err?.message || 'Failed to dispatch companion email' };
    }
}
