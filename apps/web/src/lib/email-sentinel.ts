import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY 
    ? new Resend(process.env.RESEND_API_KEY)
    : null;

export interface SentinelEmailOptions {
    subject: string;
    html: string;
}

export async function sendSentinelEmail({ subject, html }: SentinelEmailOptions) {
    if (!resend) {
        console.warn("[Sentinel Email] RESEND_API_KEY is not set. Simulating mail send.");
        return { success: true, simulated: true };
    }

    try {
        const fromEmail = 'Zanmi Sentinel <alerts@zanmi.app>';
        const hasLogo = /logo\.png|icon\.png|Zanmi Logo/i.test(html);
        
        let finalHtml = html;
        if (!hasLogo) {
            finalHtml = `
            <div style="background-color: #0d0a0b; color: #f5ebe8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 32px 24px; min-height: 100%;">
                <div style="max-width: 600px; margin: 0 auto;">
                    <div style="text-align: center; margin-bottom: 24px;">
                        <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 auto;">
                            <tr>
                                <td style="background: rgba(196,98,106,0.15); border: 1px solid rgba(196,98,106,0.3); border-radius: 100px; padding: 6px 18px;">
                                    <table role="presentation" cellspacing="0" cellpadding="0">
                                        <tr>
                                            <td style="vertical-align: middle; padding-right: 8px;">
                                                <img src="https://zanmi.app/logo.png" width="20" height="20" alt="Zanmi Logo" style="display: block; width: 20px; height: 20px; border-radius: 4px;" />
                                            </td>
                                            <td style="vertical-align: middle;">
                                                <span style="font-size: 11px; font-weight: 700; letter-spacing: 0.25em; color: #c4626a; text-transform: uppercase;">Zanmi Sentinel</span>
                                            </td>
                                        </tr>
                                    </table>
                                </td>
                            </tr>
                        </table>
                    </div>
                    <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 20px; padding: 28px;">
                        ${html}
                    </div>
                </div>
            </div>
            `;
        }

        const { data, error } = await resend.emails.send({
            from: fromEmail,
            to: 'knotstranded@gmail.com',
            subject: `[ZANMI-SENTINEL] ${subject}`,
            html: finalHtml,
        });

        if (error) {
            console.error("[Sentinel Email] Resend error:", error);
            return { success: false, error };
        }

        return { success: true, id: data?.id };
    } catch (e: any) {
        console.error("[Sentinel Email] Exception during resend send:", e);
        return { success: false, error: e.message };
    }
}
