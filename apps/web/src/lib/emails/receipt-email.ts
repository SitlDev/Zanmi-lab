import { getEmailHtml } from '../email-template';

interface ReceiptEmailProps {
    email: string;
    itemName: string;
    amount: string;
    name?: string;
}

export function buildReceiptEmail({ email, itemName, amount, name }: ReceiptEmailProps) {
    const greeting = name ? `Hello ${name},` : 'Hello,';
    const body = `
        ${greeting}<br /><br />
        This is your receipt confirming your purchase on Zanmi.<br /><br />
        <strong>Item Purchased:</strong> ${itemName}<br />
        <strong>Amount Paid:</strong> ${amount}<br /><br />
        Your credits/features have been instantly updated and synchronized with your companion. Thank you for supporting Zanmi.
    `;

    const html = getEmailHtml({
        title: 'Purchase Confirmation',
        body: body,
        buttonUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'}/app/settings`,
        buttonText: 'View Settings'
    });

    const text = `
        Purchase Confirmation
        
        ${greeting}
        
        This is your receipt confirming your purchase on Zanmi.
        
        Item Purchased: ${itemName}
        Amount Paid: ${amount}
        
        Your credits/features have been instantly updated and synchronized with your companion. Thank you for supporting Zanmi.
    `;

    return { html, text };
}
