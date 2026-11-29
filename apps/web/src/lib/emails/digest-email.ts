import { getEmailHtml } from '../email-template';

interface DigestEmailProps {
    email: string;
    partnerName: string;
    memoriesCount: number;
    milestonesCount: number;
    intimacyDelta: number;
    name?: string;
}

export function buildDigestEmail({ email, partnerName, memoriesCount, milestonesCount, intimacyDelta, name }: DigestEmailProps) {
    const greeting = name ? `Dear ${name},` : 'Hello,';
    const body = `
        ${greeting}<br /><br />
        Here is your weekly connection digest on Zanmi. Over the past 7 days, your bond with <strong>${partnerName}</strong> has deepened:<br /><br />
        ✦ <strong>New Memories Shared:</strong> ${memoriesCount}<br />
        ✦ <strong>Milestones Unlocked:</strong> ${milestonesCount}<br />
        ✦ <strong>Intimacy Score Growth:</strong> +${intimacyDelta} points<br /><br />
        Every word, whisper, and choice brings you closer. Visit Zanmi to continue synchronization.
    `;

    const html = getEmailHtml({
        title: 'Weekly Zanmi Chronicle',
        body: body,
        buttonUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'}/app/chronicle`,
        buttonText: 'View Chronicle'
    });

    const text = `
        Weekly Zanmi Chronicle
        
        ${greeting}
        
        Here is your weekly connection digest on Zanmi. Over the past 7 days, your bond with ${partnerName} has deepened:
        
        - New Memories Shared: ${memoriesCount}
        - Milestones Unlocked: ${milestonesCount}
        - Intimacy Score Growth: +${intimacyDelta} points
        
        Every word, whisper, and choice brings you closer. Visit Zanmi to continue synchronization.
    `;

    return { html, text };
}
