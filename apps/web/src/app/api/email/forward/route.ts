import { NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export async function POST(req: Request) {
    if (!resend) {
        console.error('[Email Forward] RESEND_API_KEY is not set');
        return NextResponse.json({ error: 'Mail server not configured' }, { status: 500 });
    }

    try {
        const payload = await req.json();
        
        // Resend sends the email details inside data
        const emailData = payload.data || payload;
        const from = emailData.from;
        const to = Array.isArray(emailData.to) ? emailData.to[0] : emailData.to;
        const subject = emailData.subject || '(No Subject)';
        const html = emailData.html || emailData.text || '';
        const text = emailData.text || '';

        if (!from || !to) {
            return NextResponse.json({ error: 'Invalid email payload' }, { status: 400 });
        }

        // Only handle emails addressed to Zanmi domains (prevent cross-domain relay leakage)
        const recipientLower = String(to).toLowerCase();
        if (!recipientLower.includes('zanmi.app')) {
            console.log("[Email Forward] Ignoring non-Zanmi domain for recipient:", to);
            return NextResponse.json({ message: 'Ignored non-Zanmi domain', to }, { status: 200 });
        }

        console.log(`[Email Forward] Forwarding email from ${from} (originally to ${to}) with subject: "${subject}"`);

        // Forward to the admin destination
        const { data, error } = await resend.emails.send({
            from: 'Zanmi Forwarder <alerts@zanmi.app>',
            to: 'knotstranded@gmail.com',
            replyTo: from,
            subject: `[Fwd: ${subject}] (to ${to})`,
            html: `
                <div style="background-color: #fcfbfb; padding: 20px; border-bottom: 3px solid #10b981; font-family: sans-serif;">
                    <p style="margin: 0; font-size: 12px; color: #7f7a7c;">
                        <strong>Zanmi Inbound Forwarder</strong><br />
                        <strong>Original From:</strong> ${from}<br />
                        <strong>Original To:</strong> ${to}
                    </p>
                </div>
                <div style="padding: 20px; font-family: sans-serif;">
                    ${html}
                </div>
            `,
            text: `Original From: ${from}\nOriginal To: ${to}\n\n${text}`
        });

        if (error) {
            console.error('[Email Forward] Resend send failure:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        return NextResponse.json({ success: true, id: data?.id });
    } catch (err: any) {
        console.error('[Email Forward] Hook error:', err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
