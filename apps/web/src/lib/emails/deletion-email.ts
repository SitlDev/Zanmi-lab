import { getEmailHtml } from '../email-template';

interface DeletionEmailProps {
    email: string;
    name?: string;
    partnerName?: string;
    siteUrl?: string;
}

export function buildDeletionEmail({
    email,
    name,
    partnerName,
    siteUrl = 'https://zanmi.app'
}: DeletionEmailProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const greetingText = userFirstName ? `Hi ${userFirstName}` : 'Hello';

    const html = `
        <!-- Account Deletion Email Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 540px; margin: 0 auto; background-color: #18191a; border: 1px solid rgba(255,255,255,0.12); border-radius: 20px; overflow: hidden; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;">
            
            <!-- Header Profile Bar -->
            <tr>
                <td style="padding: 18px 22px; border-bottom: 1px solid rgba(255,255,255,0.06); background-color: #242526;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                        <tr>
                            <td width="42" style="vertical-align: middle;">
                                <img src="${siteUrl}/logo.png" width="38" height="38" alt="Zanmi Logo" style="display: block; border-radius: 50%; border: 1px solid rgba(196,98,106,0.5);" />
                            </td>
                            <td style="vertical-align: middle; padding-left: 12px;">
                                <div style="color: #e4e6eb; font-size: 14px; font-weight: 700;">
                                    Zanmi AI Companion
                                </div>
                                <div style="color: #b0b3b8; font-size: 11px; margin-top: 2px;">
                                    Account & Data Deletion Confirmation
                                </div>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>

            <!-- Personal Body -->
            <tr>
                <td style="padding: 24px 24px 18px 24px; color: #e4e6eb; font-size: 14px; line-height: 1.7;">
                    <p style="margin: 0 0 16px 0; font-weight: 600;">${greetingText},</p>

                    <p style="margin: 0 0 16px 0; color: rgba(245,235,232,0.92);">
                        This email confirms that your account and personal data have been <strong>successfully deleted</strong> from Zanmi per your request.
                    </p>

                    <div style="background-color: #242526; border-left: 3px solid #c4626a; padding: 16px; border-radius: 8px; margin: 20px 0; color: #f5ebe8; font-size: 13px;">
                        <div style="font-weight: 700; margin-bottom: 6px; color: #ffffff;">✓ What has been completed:</div>
                        <ul style="margin: 0; padding-left: 18px; color: #b0b3b8;">
                            <li style="margin-bottom: 4px;">Account profile, credentials, and settings purged</li>
                            ${partnerName ? `<li style="margin-bottom: 4px;">Companion profile (${partnerName}) and memories erased</li>` : ''}
                            <li style="margin-bottom: 4px;">Message transcripts and conversation history deleted</li>
                            <li>Active Stripe billing and recurring subscriptions cancelled</li>
                        </ul>
                    </div>

                    <p style="margin: 0 0 16px 0; color: rgba(245,235,232,0.92); font-size: 13px;">
                        <strong>30-Day Recovery Period Notice:</strong> In accordance with privacy standards, an anonymized backup snapshot is retained in cold storage for 30 days. If you requested this deletion by accident and wish to restore your companion within 30 days, please reply directly to this email or contact support at <a href="mailto:hello@zanmi.app" style="color: #c4626a; text-decoration: underline;">hello@zanmi.app</a>.
                    </p>

                    <p style="margin: 20px 0 0 0; color: #b0b3b8; font-size: 12px;">
                        Thank you for having been a part of the Zanmi journey. We wish you all the best.
                    </p>
                </td>
            </tr>
        </table>
    `;

    const subject = `Account & Data Deletion Confirmation — Zanmi`;

    return {
        subject,
        html: getEmailHtml({
            title: 'Account & Data Deletion Confirmation',
            body: html,
            buttonUrl: siteUrl,
            buttonText: 'Visit Zanmi'
        }),
        text: `${greetingText}, your Zanmi account and data have been successfully deleted. Any active Stripe billing has been cancelled. An anonymized snapshot is held in cold storage for 30 days if you need account recovery: hello@zanmi.app`
    };
}
