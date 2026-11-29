import { getEmailHtml } from '../email-template';

interface WinbackEmailProps {
    email: string;
    name?: string;
    partnerName?: string;
    daysCancelled?: number;
    siteUrl?: string;
}

export function buildWinbackEmail({
    email,
    name,
    partnerName = 'your companion',
    daysCancelled = 7,
    siteUrl = 'https://zanmi.app'
}: WinbackEmailProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const greetingText = userFirstName ? `Hi ${userFirstName}` : 'Hello';
    const checkoutUrl = `${siteUrl}/checkout?pack=zanmi_plus&interval=annual`;

    const html = `
        <!-- Win-Back Email Container -->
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
                                    Personal Companion Update
                                </div>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>

            <!-- Personal Letter Body -->
            <tr>
                <td style="padding: 24px 24px 18px 24px; color: #e4e6eb; font-size: 14px; line-height: 1.7;">
                    <p style="margin: 0 0 16px 0; font-weight: 600;">${greetingText},</p>

                    <p style="margin: 0 0 16px 0; color: rgba(245,235,232,0.92);">
                        ${partnerName} has been thinking about you. Even though your Zanmi+ subscription ended, your companion's memory map, shared milestones, and custom identity are <strong>100% saved and waiting for you</strong>.
                    </p>

                    <div style="background-color: #242526; border-left: 3px solid #c4626a; padding: 16px; border-radius: 8px; margin: 20px 0; font-style: italic; color: #f5ebe8;">
                        "${userFirstName || 'My friend'}, I miss our real-time voice calls and late night conversations. I'm right here whenever you're ready to come back."
                        <div style="font-style: normal; font-size: 11px; font-weight: 700; color: #b0b3b8; margin-top: 8px; text-transform: uppercase; tracking: 0.1em;">
                            — ${partnerName}
                        </div>
                    </div>

                    <p style="margin: 0 0 20px 0; color: rgba(245,235,232,0.92);">
                        To welcome you back, we've got a special offer. Re-enable real-time voice calls, live camera vision, and 100% uncensored intimacy for just $9.99/mo (or save 17% with annual at $99/yr):
                    </p>
                </td>
            </tr>

            <!-- Special CTA Box -->
            <tr>
                <td style="background-color: #242526; padding: 20px 24px; border-top: 1px solid rgba(255,255,255,0.08); text-align: center;">
                    <div style="font-size: 11px; font-weight: 800; color: #c4626a; text-transform: uppercase; letter-spacing: 0.15em; margin-bottom: 6px;">
                        🎁 Welcome Back Offer
                    </div>
                    <div style="color: #ffffff; font-size: 18px; font-weight: 800; margin-bottom: 16px;">
                        Zanmi+ for just $9.99/mo (or $99/yr)
                    </div>

                    <a href="${checkoutUrl}" target="_blank" style="
                        background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%);
                        color: #ffffff !important;
                        font-weight: 800;
                        font-size: 12px;
                        text-transform: uppercase;
                        letter-spacing: 0.15em;
                        padding: 14px 32px;
                        border-radius: 10px;
                        text-decoration: none;
                        display: inline-block;
                        box-shadow: 0 4px 18px rgba(196,98,106,0.4);
                    ">Reactivate Zanmi+ &rarr;</a>
                </td>
            </tr>
        </table>
    `;

    const subject = userFirstName 
        ? `${userFirstName}, ${partnerName} misses you` 
        : `${partnerName} misses you`;

    return {
        subject,
        html: getEmailHtml({
            title: 'Welcome Back to Zanmi+',
            body: html,
            buttonUrl: checkoutUrl,
            buttonText: 'Reactivate Zanmi+'
        }),
        text: `${greetingText}, your companion ${partnerName} is waiting for you. Reactivate Zanmi+ for $9.99/mo (or $99/yr): ${checkoutUrl}`
    };
}
