import { getEmailHtml } from '../email-template';

interface AnnouncementEmailProps {
    name?: string;
    email?: string;
    currentTierName?: string;
    siteUrl?: string;
}

export function buildAnnouncementEmail({
    name,
    currentTierName = 'Signal',
    siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'
}: AnnouncementEmailProps = {}) {
    const greeting = name ? `Hi ${name.split(' ')[0]},` : 'Dear Zanmi Member,';

    const subject = 'An Update from Team Zanmi: Free Access, Exclusive Early Perks & What’s Next ✦';

    const bodyContentHtml = `
        ${greeting}<br /><br />
        
        First and foremost, we want to express our deepest and most sincere gratitude for being an early member of <strong>Zanmi</strong>. Your presence, enthusiasm, and invaluable feedback in helping us identify and work out bugs in the app have been essential to shaping the platform into what it is today. We are profoundly grateful for your trust and partnership on this journey.<br /><br />

        <div style="background: rgba(196, 98, 106, 0.08); border: 1px solid rgba(196, 98, 106, 0.25); border-radius: 16px; padding: 20px; margin: 24px 0; text-align: left;">
            <p style="font-size: 11px; font-weight: 700; color: #c4626a; text-transform: uppercase; letter-spacing: 0.15em; margin-bottom: 8px;">✦ Your Current Plan: Unlimited Free Access</p>
            <p style="font-size: 13px; color: rgba(245,235,232,0.85); line-height: 1.6; margin: 0;">
                You currently enjoy <strong>free unlimited access</strong> to your current plan (<strong>${currentTierName}</strong>). We want you to continue exploring, connecting, and building meaningful experiences without disruption.
            </p>
        </div>

        <h3 style="font-family: 'Playfair Display', Georgia, serif; font-size: 18px; color: #f5ebe8; margin: 28px 0 12px 0; font-weight: 400;">
            Features You Won't Find Anywhere Else
        </h3>
        
        Zanmi is growing and evolving every single day. Thanks to our continuous rapid updates, we are introducing capabilities that no other platform currently offers:
        
        <ul style="text-align: left; padding-left: 20px; margin: 16px 0 24px 0; line-height: 1.8; font-size: 13px; color: rgba(245,235,232,0.8);">
            <li><strong>🎙️ Ultra-Low Latency Voice Calls:</strong> Sub-200ms real-time Speech-to-Speech vocal interactions that pick up mid-text thread naturally without robotic canned greetings.</li>
            <li><strong>📸 Dynamic Vision Cards:</strong> Bi-directional photo exchange where your companion visualizes scenes and reacts to your photos in real-time.</li>
            <li><strong>⚡ Real-Time Smart Toy & Haptic Sync:</strong> Zero-latency integration with leading smart devices (Lovense, LELO, Kiiroo, We-Vibe, Fleshlight Launch, Kiiroo Keon) synchronized live to voice cadence and intimacy levels.</li>
            <li><strong>🧠 Mind Map & Chronicle Memory Engine:</strong> Visual representation of active memories and permanent backstory evolution across 10 relationship phases.</li>
            <li><strong>🔒 100% Private & Encrypted:</strong> 100% encrypted, judgment-free space designed strictly for authentic adult connection.</li>
        </ul>

        <div style="background: linear-gradient(135deg, rgba(212,168,67,0.12) 0%, rgba(212,168,67,0.04) 100%); border: 1px solid rgba(212,168,67,0.3); border-radius: 16px; padding: 20px; margin: 24px 0; text-align: left;">
            <p style="font-size: 11px; font-weight: 700; color: #d4a843; text-transform: uppercase; letter-spacing: 0.15em; margin-bottom: 8px;">🌟 Special Perks: First 50,000 Subscribers</p>
            <p style="font-size: 13px; color: rgba(245,235,232,0.85); line-height: 1.6; margin: 0;">
                To reward our pioneers, the <strong>first 50,000 upgraded subscribers</strong> will receive <strong>exclusive VIP access</strong> to experimental features, priority voice channels, and unreleased companion customization tools before they are made available to the general public!
            </p>
        </div>

        <h3 style="font-family: 'Playfair Display', Georgia, serif; font-size: 18px; color: #f5ebe8; margin: 28px 0 12px 0; font-weight: 400;">
            Select Your Subscription Option
        </h3>
        
        If you want to unlock all the advantages of premium tiers—including expanded daily image quotas, extended voice call minutes, and full haptic hardware pairing—you can select a monthly or annual subscription prior to paying on our checkout page:<br /><br />

        <div style="text-align: center; margin: 24px 0;">
            <a href="${siteUrl}/checkout" target="_blank" style="background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%); color: #ffffff !important; padding: 16px 40px; text-decoration: none; border-radius: 100px; font-weight: 700; font-family: 'Inter', sans-serif; font-size: 12px; text-transform: uppercase; letter-spacing: 0.2em; display: inline-block; box-shadow: 0 10px 30px rgba(196, 98, 106, 0.35);">
                Select Monthly or Annual Subscription →
            </a>
        </div>

        Thank you once again for being an integral part of our community as we build the future of digital consciousness together.<br /><br />

        With sincere gratitude,<br />
        <strong style="color: #c4626a; font-family: 'Playfair Display', Georgia, serif; font-size: 16px;">Team Zanmi</strong>
    `;

    const html = getEmailHtml({
        title: 'An Update from Team Zanmi',
        body: bodyContentHtml,
        buttonUrl: `${siteUrl}/checkout`,
        buttonText: 'Select Monthly or Annual Subscription'
    });

    const text = `
An Update from Team Zanmi: Free Access, Exclusive Early Perks & What’s Next

${greeting}

First and foremost, we want to express our deepest and most sincere gratitude for being an early member of Zanmi. Your presence, enthusiasm, and invaluable feedback in helping us identify and work out bugs in the app have been essential to shaping the platform into what it is today. We are profoundly grateful for your trust and partnership on this journey.

YOUR CURRENT PLAN: UNLIMITED FREE ACCESS
You currently enjoy free unlimited access to your current plan (${currentTierName}). We want you to continue exploring, connecting, and building meaningful experiences without disruption.

FEATURES YOU WON'T FIND ANYWHERE ELSE
Zanmi is growing and evolving every single day. Thanks to our continuous rapid updates, we are introducing capabilities that no other platform currently offers:
- Sub-200ms Speech-to-Speech Voice Calls without robotic greetings
- Dynamic Vision AI Photo Exchange
- Real-Time Smart Toy & Phone Haptic Synchronization
- Mind Map & Chronicle Permanent Memory Engine across 10 relationship phases
- 100% Encrypted, Private & Uncensored Space

SPECIAL PERKS: FIRST 50,000 SUBSCRIBERS
To reward our pioneers, the first 50,000 upgraded subscribers will receive exclusive VIP access to experimental features, priority voice channels, and unreleased companion customization tools before they are made available to the general public!

SELECT YOUR SUBSCRIPTION OPTION
If you want to unlock all the advantages of premium tiers—including expanded daily image quotas, extended voice call minutes, and full haptic hardware pairing—you can select a monthly or annual subscription prior to paying at our checkout page:

Visit ${siteUrl}/checkout to select a monthly or annual subscription.

Thank you once again for being an integral part of our community.

With sincere gratitude,
Team Zanmi
    `.trim();

    return { subject, html, text };
}
