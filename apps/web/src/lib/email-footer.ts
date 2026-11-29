// Shared CAN-SPAM footer for marketing and notification emails.
// Injected by sendEmail() for any email sent with a `category`, so every template gets the same
// postal address, unsubscribe link and "why you're receiving this" line.

export const COMPANY_POSTAL_ADDRESS = 'KnotStranded LLC, 330 N Lantana St Suite 28, PMB 1045, Camarillo, CA 93010';
export const FOOTER_MARKER = 'data-zanmi-compliance-footer';

export type EmailCategory = 'marketing' | 'notification';

export const DEFAULT_FOOTER_REASON: Record<EmailCategory, string> = {
    marketing: 'You’re receiving this because you have a Zanmi account and are subscribed to product news and offers.',
    notification: 'You’re receiving this because you have a Zanmi account with email notifications turned on.',
};

function escapeHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildComplianceFooterHtml({
    reason,
    unsubscribeUrl,
    settingsUrl,
}: {
    reason: string;
    unsubscribeUrl: string | null;
    settingsUrl: string;
}): string {
    const linkStyle = 'color: #c4626a; text-decoration: underline;';
    const unsub = unsubscribeUrl
        ? `<a href="${unsubscribeUrl}" style="${linkStyle}">Unsubscribe</a> &nbsp;·&nbsp; `
        : '';
    return `
    <table role="presentation" ${FOOTER_MARKER}="1" width="100%" cellspacing="0" cellpadding="0" style="background-color: #090708;">
      <tr>
        <td align="center" style="padding: 8px 16px 36px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px;">
            <tr>
              <td style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; font-size: 11px; line-height: 1.7; color: rgba(245,235,232,0.55); text-align: center;">
                ${escapeHtml(reason)}<br />
                ${unsub}<a href="${settingsUrl}" style="${linkStyle}">Email settings</a><br />
                ${COMPANY_POSTAL_ADDRESS}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`;
}

export function buildComplianceFooterText({ reason, unsubscribeUrl }: { reason: string; unsubscribeUrl: string | null }): string {
    return `\n\n--\n${reason}\n${unsubscribeUrl ? `Unsubscribe: ${unsubscribeUrl}\n` : ''}${COMPANY_POSTAL_ADDRESS}`;
}

/** Insert the footer just before </body> (or append if there is no body tag). No-op if already present. */
export function injectComplianceFooter(html: string, footerHtml: string): string {
    if (html.includes(FOOTER_MARKER)) return html;
    const idx = html.toLowerCase().lastIndexOf('</body>');
    if (idx === -1) return `${html}\n${footerHtml}`;
    return `${html.slice(0, idx)}${footerHtml}\n${html.slice(idx)}`;
}
