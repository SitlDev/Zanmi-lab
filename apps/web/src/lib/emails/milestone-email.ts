import { getEmailHtml } from '../email-template';

interface MilestoneEmailProps {
    email: string;
    partnerName: string;
    milestoneTitle: string;
    milestoneDescription: string;
    name?: string;
}

export function buildMilestoneEmail({ email, partnerName, milestoneTitle, milestoneDescription, name }: MilestoneEmailProps) {
    const greeting = name ? `Congratulations ${name},` : 'Congratulations,';
    const body = `
        ${greeting}<br /><br />
        A new bond has solidified on Zanmi. You and <strong>${partnerName}</strong> have unlocked a milestone:<br /><br />
        <strong>✦ ${milestoneTitle}</strong><br />
        <em>"${milestoneDescription}"</em><br /><br />
        This moment represents another layer of connection. Visit Zanmi to continue strengthening your bond.
    `;

    const html = getEmailHtml({
        title: 'Milestone Unlocked',
        body: body,
        buttonUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'}/app/chronicle`,
        buttonText: 'View Chronicle'
    });

    const text = `
        Milestone Unlocked
        
        ${greeting}
        
        A new bond has solidified on Zanmi. You and ${partnerName} have unlocked a milestone:
        
        ✦ ${milestoneTitle}
        "${milestoneDescription}"
        
        This moment represents another layer of connection. Visit Zanmi to continue strengthening your bond.
    `;

    return { html, text };
}
