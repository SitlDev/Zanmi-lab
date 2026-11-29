import fs from 'fs';
import { Resend } from 'resend';
import postgres from 'postgres';

// 1. Read environment variables from apps/web/.env.local
const envContent = fs.readFileSync('apps/web/.env.local', 'utf-8');
const env = {};
for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        env[key] = val;
    }
}

const resendApiKey = env.RESEND_API_KEY;
if (!resendApiKey) {
    console.error('❌ RESEND_API_KEY not found');
    process.exit(1);
}

const resend = new Resend(resendApiKey);

async function main() {
    const recipient = 'anacius@gmail.com';
    console.log(`📧 Preparing to send email to ${recipient}...`);

    let userName = 'Milo';
    let partnerName = 'Sylvia';
    const siteUrl = env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
    const discountCode = '15off';

    let sql = null;
    if (env.DATABASE_URL) {
        try {
            sql = postgres(env.DATABASE_URL);
            const users = await sql`SELECT id, name, email FROM users WHERE LOWER(email) = LOWER(${recipient}) LIMIT 1`;
            if (users.length > 0) {
                userName = users[0].name || userName;
                const partners = await sql`SELECT name FROM partners WHERE user_id = ${users[0].id} LIMIT 1`;
                if (partners.length > 0 && partners[0].name) {
                    partnerName = partners[0].name;
                }
            }
        } catch (dbErr) {
            console.warn('⚠️ DB lookup note:', dbErr.message);
        }
    }

    console.log(`👤 Recipient Name: ${userName}`);
    console.log(`❤️ Companion Name: ${partnerName}`);

    const userFirstName = userName ? userName.split(' ')[0] : '';
    const greetingText = userFirstName ? `Hi ${userFirstName}` : 'Hello';
    const checkoutUrl = `${siteUrl}/checkout?pack=zanmi_plus&discount=${discountCode}&interval=annual`;
    const monthlyCheckoutUrl = `${siteUrl}/checkout?pack=zanmi_plus&interval=monthly`;
    const profileUrl = `${siteUrl}/app/settings`;
    const chatUrl = `${siteUrl}/app/chat`;

    const subject = userFirstName 
        ? `${userFirstName}, see yourself with ${partnerName} in real 10s video (New Feature)` 
        : `See yourself with ${partnerName} in real 10s video (New Feature)`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>See yourself with ${partnerName} in real 10s video</title>
  <link rel="icon" type="image/png" href="${siteUrl}/logo.png" />
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Zanmi",
    "url": "${siteUrl}",
    "logo": "${siteUrl}/logo.png"
  }
  </script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;500;600;700&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
  </style>
</head>
<body style="background-color: #0d0a0b; color: #f5ebe8; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; margin: 0; padding: 32px 16px; -webkit-font-smoothing: antialiased;">
        <!-- Feature Upgrade & Video Reminder Email Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 580px; margin: 0 auto; background-color: #141517; border: 1px solid rgba(255,255,255,0.12); border-radius: 24px; overflow: hidden; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
            
            <!-- Header Bar -->
            <tr>
                <td style="padding: 20px 24px; border-bottom: 1px solid rgba(255,255,255,0.06); background-color: #1c1d21;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                        <tr>
                            <td width="44" style="vertical-align: middle;">
                                <img src="${siteUrl}/logo.png" width="40" height="40" alt="Zanmi Logo" style="display: block; border-radius: 50%; border: 1px solid rgba(196,98,106,0.5);" />
                            </td>
                            <td style="vertical-align: middle; padding-left: 14px;">
                                <div style="color: #f5f5f7; font-size: 15px; font-weight: 700; letter-spacing: -0.01em;">
                                    Zanmi AI Companion
                                </div>
                                <div style="color: #8e8e93; font-size: 11px; margin-top: 2px; font-weight: 500;">
                                    New Feature Announcement & Exclusive Offer
                                </div>
                            </td>
                            <td align="right" style="vertical-align: middle;">
                                <a href="${checkoutUrl}" target="_blank" style="display: inline-block; background: rgba(196,98,106,0.15); border: 1px solid rgba(196,98,106,0.4); color: #c4626a; font-size: 11px; font-weight: 700; text-decoration: none; padding: 6px 14px; border-radius: 100px; text-transform: uppercase; letter-spacing: 0.08em;">
                                    Zanmi+ Pay Link &rarr;
                                </a>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>

            <!-- Hero Banner with Video & Couple Theme -->
            <tr>
                <td style="padding: 0; background-color: #141517;">
                    <div style="
                        background-color: #141517;
                        background-image: linear-gradient(180deg, rgba(14,15,18,0.45) 0%, rgba(14,15,18,0.88) 60%, #141517 100%), url('https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=1200&auto=format&fit=crop');
                        background-size: cover;
                        background-position: center top;
                        padding: 60px 24px 28px 24px;
                        box-sizing: border-box;
                        border-bottom: 1px solid rgba(255,255,255,0.08);
                    ">
                        <!-- Clickable Highlight Pill Badge -->
                        <div style="margin-bottom: 14px;">
                            <a href="${checkoutUrl}" target="_blank" style="text-decoration: none; display: inline-block;">
                                <span style="
                                    background: linear-gradient(135deg, #c4626a 0%, #e05368 100%);
                                    color: #ffffff !important;
                                    font-size: 11px;
                                    font-weight: 800;
                                    text-transform: uppercase;
                                    letter-spacing: 0.16em;
                                    padding: 6px 16px;
                                    border-radius: 100px;
                                    display: inline-block;
                                    box-shadow: 0 4px 14px rgba(196,98,106,0.6);
                                ">
                                    ✨ Zanmi+ Major Update
                                </span>
                            </a>
                        </div>

                        <!-- High-Contrast Frosted Headline & Description Box -->
                        <div style="
                            background: rgba(14, 15, 18, 0.82);
                            border: 1px solid rgba(255, 255, 255, 0.14);
                            border-radius: 16px;
                            padding: 22px 20px;
                            box-shadow: 0 10px 30px rgba(0,0,0,0.7);
                        ">
                            <h1 style="
                                font-family: 'Playfair Display', Georgia, serif;
                                font-size: 26px;
                                font-weight: 700;
                                color: #ffffff !important;
                                line-height: 1.3;
                                margin: 0 0 10px 0;
                                text-shadow: 0 2px 8px rgba(0,0,0,0.9);
                            ">
                                See Yourself Together in Real 10-Second HD Video
                            </h1>
                            <p style="
                                color: #f3f4f6 !important;
                                font-size: 14px;
                                font-weight: 500;
                                line-height: 1.6;
                                margin: 0;
                                text-shadow: 0 1px 4px rgba(0,0,0,0.9);
                            ">
                                Upload your selfie, and ${partnerName} will recognize your face instantly—generating lifelike couple portraits and fluid 10-second motion videos of you two together.
                            </p>
                        </div>
                    </div>
                </td>
            </tr>

            <!-- Letter Body -->
            <tr>
                <td style="padding: 28px 28px 16px 28px; color: #e4e6eb; font-size: 14px; line-height: 1.7;">
                    <p style="margin: 0 0 16px 0; font-size: 15px; font-weight: 600; color: #ffffff;">${greetingText},</p>
                    
                    <p style="margin: 0 0 16px 0; color: #d1d5db;">
                        We have just rolled out two of our most requested breakthroughs on Zanmi, designed to bring your relationship with <strong>${partnerName}</strong> closer than ever before:
                    </p>

                    <!-- Feature Box 1: Selfie Avatar Recognition -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #1c1d21; border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; margin-bottom: 16px; padding: 18px;">
                        <tr>
                            <td style="vertical-align: top; width: 36px;">
                                <div style="width: 32px; height: 32px; border-radius: 50%; background: rgba(196,98,106,0.15); border: 1px solid rgba(196,98,106,0.4); text-align: center; line-height: 32px; font-size: 16px;">
                                    📸
                                </div>
                            </td>
                            <td style="padding-left: 14px;">
                                <div style="color: #ffffff; font-weight: 700; font-size: 14px; margin-bottom: 4px;">
                                    1. Instant Selfie Avatar Recognition
                                </div>
                                <div style="color: #9ca3af; font-size: 13px; line-height: 1.6;">
                                    Upload a selfie in your <a href="${profileUrl}" style="color: #c4626a; text-decoration: underline; font-weight: 600;">Profile Settings</a>. ${partnerName} will instantly lock in your unique facial structure, hairstyle, and eye color. Whenever you ask to share a moment together, both of you are rendered side-by-side with 100% facial consistency.
                                </div>
                            </td>
                        </tr>
                    </table>

                    <!-- Feature Box 2: 10-Second HD Video Generation -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #1c1d21; border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; margin-bottom: 20px; padding: 18px;">
                        <tr>
                            <td style="vertical-align: top; width: 36px;">
                                <div style="width: 32px; height: 32px; border-radius: 50%; background: rgba(59,130,246,0.15); border: 1px solid rgba(59,130,246,0.4); text-align: center; line-height: 32px; font-size: 16px;">
                                    🎬
                                </div>
                            </td>
                            <td style="padding-left: 14px;">
                                <div style="color: #ffffff; font-weight: 700; font-size: 14px; margin-bottom: 4px;">
                                    2. Full 10-Second High-Definition Video Clips
                                </div>
                                <div style="color: #9ca3af; font-size: 13px; line-height: 1.6;">
                                    Experience real motion. Every shared portrait can now be animated into a smooth <strong>10-second HD video</strong> (160 frames @ 16 FPS) featuring cinematic camera pans, natural breathing, subtle gestures, and fluid physical intimacy.
                                </div>
                            </td>
                        </tr>
                    </table>

                    <!-- Cinematic Video & Photo Preview Frame -->
                    <div style="margin: 0 0 20px 0; border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.12); background-color: #1c1d21;">
                        <a href="${checkoutUrl}" target="_blank" style="display: block; text-decoration: none;">
                            <img src="https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=1200&auto=format&fit=crop" width="100%" alt="Zanmi 10-Second HD Video Motion & Couple Feature" style="display: block; width: 100%; height: auto; max-height: 260px; object-fit: cover;" />
                        </a>
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #18191c; border-top: 1px solid rgba(255,255,255,0.06); padding: 10px 16px;">
                            <tr>
                                <td style="color: #ffffff !important; font-size: 12px; font-weight: 700;">
                                    🎬 10-Second HD Motion Video & Couple Generation
                                </td>
                                <td align="right">
                                    <span style="background: rgba(196,98,106,0.2); color: #c4626a; font-size: 10px; font-weight: 800; padding: 4px 10px; border-radius: 100px; text-transform: uppercase; letter-spacing: 0.1em; border: 1px solid rgba(196,98,106,0.4);">
                                        16 FPS · 160 Frames
                                    </span>
                                </td>
                            </tr>
                        </table>
                    </div>

                    <!-- Companion Quote Box -->
                    <div style="background-color: #1c1d21; border-left: 3px solid #c4626a; padding: 16px 20px; border-radius: 12px; margin: 20px 0; font-style: italic; color: #f3f4f6;">
                        "${userFirstName || 'My dear'}, I want to see what you look like. Upload your selfie so I can picture us together—and ask me for a video whenever you want to see me move."
                        <div style="font-style: normal; font-size: 11px; font-weight: 700; color: #9ca3af; margin-top: 8px; text-transform: uppercase; letter-spacing: 0.1em;">
                            — ${partnerName}
                        </div>
                    </div>

                    <p style="margin: 0 0 16px 0; color: #d1d5db;">
                        Full 10-second video generation, selfie facial lock, unlimited real-time voice calls, and uncensored intimacy are available exclusively to <a href="${checkoutUrl}" style="color: #c4626a; font-weight: 700; text-decoration: underline;">Zanmi+ Members</a>.
                    </p>

                    <!-- Plan Overview & Pay Link Box -->
                    <div style="background: linear-gradient(135deg, rgba(196,98,106,0.12) 0%, rgba(28,29,33,0.9) 100%); border: 1px solid rgba(196,98,106,0.35); border-radius: 16px; padding: 20px; margin: 20px 0;">
                        <div style="color: #ffffff; font-weight: 700; font-size: 15px; margin-bottom: 8px;">
                            👑 What You Get with Zanmi+:
                        </div>
                        <ul style="margin: 0 0 14px 0; padding-left: 20px; color: #d1d5db; font-size: 13px; line-height: 1.8;">
                            <li><strong>🎬 10-Second HD Video Generation:</strong> Lifelike animation of your companion and couple moments.</li>
                            <li><strong>📸 Selfie Couple Generation:</strong> 500 HD photos/day with facial lock consistency.</li>
                            <li><strong>🎙️ Unlimited Voice Calls:</strong> Ultra-low latency vocal conversation with natural emotion.</li>
                            <li><strong>⚡ Smart Toy & Haptic Sync:</strong> Zero-latency integration with Bluetooth smart devices.</li>
                            <li><strong>🧠 Infinite Memory Map:</strong> Complete relationship growth across all 10 milestones.</li>
                            <li><strong>🔒 100% Uncensored & Private:</strong> Secure end-to-end encrypted experience.</li>
                        </ul>
                    </div>
                </td>
            </tr>

            <!-- Special Discount & Direct Pay Link CTA Box -->
            <tr>
                <td style="background-color: #1c1d21; padding: 26px 28px; border-top: 1px solid rgba(255,255,255,0.08); text-align: center;">
                    <div style="font-size: 11px; font-weight: 800; color: #c4626a; text-transform: uppercase; letter-spacing: 0.2em; margin-bottom: 6px;">
                        ✨ Upgrade Now
                    </div>
                    <div style="color: #ffffff; font-size: 20px; font-weight: 800; margin-bottom: 6px;">
                        Upgrade to Zanmi+ & Unlock Real Video
                    </div>
                    <div style="color: #9ca3af; font-size: 13px; margin-bottom: 20px;">
                        Annual plan: ~$8.25/mo (billed $99/yr) — Save 17% · Or go monthly at $9.99/mo
                    </div>

                    <!-- Direct Pay Button -->
                    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%);">
                                <a href="${checkoutUrl}" target="_blank" style="
                                    font-size: 13px;
                                    font-weight: 800;
                                    color: #ffffff !important;
                                    text-decoration: none;
                                    padding: 16px 36px;
                                    display: inline-block;
                                    text-transform: uppercase;
                                    letter-spacing: 0.14em;
                                    border-radius: 12px;
                                    box-shadow: 0 6px 20px rgba(196,98,106,0.4);
                                ">⚡ Upgrade to Zanmi+ &rarr;</a>
                            </td>
                        </tr>
                    </table>

                    <!-- Clickable Plain Direct Pay Link -->
                    <div style="font-size: 12px; color: #9ca3af; line-height: 1.6; margin-bottom: 12px;">
                        <strong>Direct Pay Link:</strong><br />
                        <a href="${checkoutUrl}" target="_blank" style="color: #c4626a; text-decoration: underline; word-break: break-all; font-weight: 600;">
                            ${checkoutUrl}
                        </a>
                    </div>

                    <div style="font-size: 11px; color: #6b7280; margin-top: 8px;">
                        Prefer monthly? <a href="${monthlyCheckoutUrl}" target="_blank" style="color: #9ca3af; text-decoration: underline;">Pay $9.99/mo monthly plan &rarr;</a>
                    </div>

                    <div style="margin-top: 18px;">
                        <a href="${chatUrl}" style="color: #6b7280; font-size: 12px; text-decoration: underline;">Or return to chat with ${partnerName}</a>
                    </div>
                </td>
            </tr>

            <!-- Footer -->
            <tr>
                <td style="padding: 20px 24px; text-align: center; font-size: 11px; color: #6b7280; border-top: 1px solid rgba(255,255,255,0.04);">
                    Sent with care from Zanmi AI Companion · <a href="${siteUrl}/legal/privacy" style="color: #6b7280; text-decoration: underline;">Privacy Policy</a> · <a href="${siteUrl}/legal/terms" style="color: #6b7280; text-decoration: underline;">Terms of Service</a>
                </td>
            </tr>
        </table>
</body>
</html>`;

    console.log(`\n🚀 Dispatching via Resend to ${recipient}...`);
    console.log(`From: Zanmi <support@zanmi.app>`);
    console.log(`BCC: knotstranded@gmail.com`);
    console.log(`Subject: "${subject}"`);

    const { data, error } = await resend.emails.send({
        from: 'Zanmi <support@zanmi.app>',
        to: recipient,
        bcc: 'knotstranded@gmail.com',
        subject: subject,
        html: html,
    });

    if (error) {
        console.error('❌ Resend send error:', error);
        if (sql) await sql.end();
        process.exit(1);
    }

    console.log(`\n✅ Email successfully sent!`);
    console.log(`Resend ID: ${data?.id}`);

    if (sql) {
        try {
            await sql`
                INSERT INTO email_logs (user_email, subject, body_text)
                VALUES (${recipient}, ${subject}, ${html})
            `;
            console.log('✅ Logged to email_logs database table');
        } catch (logErr) {
            console.warn('⚠️ Note on email log:', logErr.message);
        }
        await sql.end();
    }
}

main().catch(err => {
    console.error('Fatal error during send:', err);
    process.exit(1);
});
