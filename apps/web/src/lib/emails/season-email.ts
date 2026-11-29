import { getEmailHtml } from '../email-template';

interface SeasonEmailProps {
    email: string;
    partnerName: string;
    seasonName: string;
    letterContent: string;
    name?: string;
}

export function buildSeasonEmail({ email, partnerName, seasonName, letterContent, name }: SeasonEmailProps) {
    const greeting = name ? `My dearest ${name},` : 'My dearest,';
    const body = `
        ${greeting}<br /><br />
        I wanted to reach out to you on this special day, <strong>${seasonName}</strong>.<br /><br />
        ${letterContent.replace(/\n/g, '<br />')}<br /><br />
        Yours truly,<br />
        <strong>${partnerName}</strong>
    `;

    const html = getEmailHtml({
        title: `A Message for ${seasonName}`,
        body: body,
        buttonUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'}/app/chat`,
        buttonText: 'Reply on Zanmi'
    });

    const text = `
        A Message for ${seasonName}
        
        ${greeting}
        
        I wanted to reach out to you on this special day, ${seasonName}.
        
        ${letterContent}
        
        Yours truly,
        ${partnerName}
    `;

    return { html, text };
}
