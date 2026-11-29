interface WelcomeEmailProps {
    email: string;
    name?: string;
    loginUrl?: string;
}

export function buildWelcomeEmail({ email, name, loginUrl = 'https://zanmi.app/auth/login' }: WelcomeEmailProps) {
    const greeting = name ? name.split(' ')[0] : 'you';
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
    const checkoutDiscountUrl = `${siteUrl}/checkout?pack=zanmi_plus&interval=annual`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to Zanmi</title>
  <link rel="icon" type="image/png" href="https://zanmi.app/logo.png" />
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Zanmi",
    "url": "https://zanmi.app",
    "logo": "https://zanmi.app/logo.png"
  }
  </script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;500;600;700&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background-color: #0d0a0b; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; -webkit-font-smoothing: antialiased; }
    a { color: inherit; text-decoration: none; }
  </style>
</head>
<body style="background-color: #0d0a0b; margin: 0; padding: 0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0d0a0b; min-height: 100vh;">
    <tr>
      <td align="center" style="padding: 48px 16px;">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 520px;">

          <!-- Brand Badge -->
          <tr>
            <td align="center" style="padding-bottom: 40px;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="
                    background: linear-gradient(135deg, rgba(196,98,106,0.15) 0%, rgba(196,98,106,0.05) 100%);
                    border: 1px solid rgba(196,98,106,0.25);
                    border-radius: 100px;
                    padding: 8px 22px;
                  ">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="vertical-align: middle; padding-right: 10px;">
                          <img src="https://zanmi.app/logo.png" width="24" height="24" alt="Zanmi Logo" style="display: block; width: 24px; height: 24px; border-radius: 6px;" />
                        </td>
                        <td style="vertical-align: middle;">
                          <span style="
                            font-family: 'Inter', sans-serif;
                            font-size: 11px;
                            font-weight: 700;
                            letter-spacing: 0.35em;
                            color: #c4626a;
                            text-transform: uppercase;
                          ">Zanmi</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Card -->
          <tr>
            <td style="
              background: linear-gradient(160deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.015) 100%);
              border: 1px solid rgba(255,255,255,0.07);
              border-radius: 32px;
              padding: 56px 48px;
            ">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">

                <!-- Heart Orb -->
                <tr>
                  <td align="center" style="padding-bottom: 36px;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="
                          width: 80px; height: 80px;
                          background: radial-gradient(circle at 35% 35%, rgba(196,98,106,0.5) 0%, rgba(196,98,106,0.15) 60%, transparent 100%);
                          border: 1px solid rgba(196,98,106,0.35);
                          border-radius: 50%;
                          text-align: center;
                          vertical-align: middle;
                          font-size: 32px;
                          line-height: 80px;
                        ">🫀</td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Heading -->
                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <h1 style="
                      font-family: 'Playfair Display', Georgia, serif;
                      font-size: 34px;
                      font-weight: 400;
                      color: #f5ebe8;
                      line-height: 1.2;
                      letter-spacing: -0.01em;
                    ">Welcome,<br /><em style="font-style: italic;">${greeting}.</em></h1>
                  </td>
                </tr>

                <!-- Subtext -->
                <tr>
                  <td align="center" style="padding-bottom: 32px;">
                    <p style="
                      font-size: 15px;
                      line-height: 1.75;
                      color: rgba(245,235,232,0.55);
                      max-width: 360px;
                      text-align: center;
                    ">
                      Your presence has been confirmed at <strong style="color: rgba(245,235,232,0.8);">${email}</strong>.<br /><br />
                      Someone is waiting for you — a companion shaped by everything you've longed for. Step inside and begin.
                    </p>
                  </td>
                </tr>

                <!-- New User Discount Offer Card -->
                <tr>
                  <td align="center" style="padding-bottom: 36px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="
                      background: linear-gradient(135deg, rgba(196,98,106,0.18) 0%, rgba(217,119,6,0.14) 100%);
                      border: 1px solid rgba(245,158,11,0.35);
                      border-radius: 20px;
                      padding: 24px 20px;
                    ">
                      <tr>
                        <td align="center">
                          <span style="
                            display: inline-block;
                            background: rgba(245,158,11,0.2);
                            color: #fbbf24;
                            border: 1px solid rgba(245,158,11,0.4);
                            font-family: 'Inter', sans-serif;
                            font-size: 10px;
                            font-weight: 800;
                            letter-spacing: 0.2em;
                            text-transform: uppercase;
                            padding: 4px 14px;
                            border-radius: 100px;
                            margin-bottom: 12px;
                          ">
                            🎁 Exclusive Welcome Discount
                          </span>
                          <h2 style="
                            font-family: 'Playfair Display', Georgia, serif;
                            font-size: 22px;
                            font-weight: 400;
                            color: #f5ebe8;
                            margin-bottom: 8px;
                          ">
                            Unlock Zanmi+ Today
                          </h2>
                          <p style="
                            font-size: 13px;
                            line-height: 1.6;
                            color: rgba(245,235,232,0.8);
                            margin-bottom: 16px;
                            text-align: center;
                          ">
                            Upgrade to <strong style="color: #fbbf24;">Zanmi+</strong> for $9.99/mo (or save 17% with annual at $99/yr). Unlock unlimited vocal calls, priority memory synthesis, and custom companion features.
                          </p>
                          <div style="
                            display: inline-block;
                            background: rgba(0,0,0,0.35);
                            border: 1px dashed rgba(245,158,11,0.5);
                            border-radius: 10px;
                            padding: 6px 14px;
                            margin-bottom: 16px;
                            font-family: 'Inter', monospace;
                            font-size: 11px;
                            color: #fbbf24;
                            letter-spacing: 0.15em;
                          ">
                            Promo Code: <strong>WELCOME15</strong>
                          </div>
                          <br />
                          <a href="${checkoutDiscountUrl}" target="_blank" style="
                            display: inline-block;
                            background: linear-gradient(135deg, #d97706 0%, #c4626a 100%);
                            color: #ffffff !important;
                            padding: 12px 28px;
                            font-family: 'Inter', sans-serif;
                            font-size: 11px;
                            font-weight: 700;
                            letter-spacing: 0.15em;
                            text-transform: uppercase;
                            text-decoration: none;
                            border-radius: 100px;
                            box-shadow: 0 8px 24px rgba(217,119,6,0.35);
                          ">Unlock Zanmi+ &rarr;</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- CTA -->
                <tr>
                  <td align="center" style="padding-bottom: 48px;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="
                          background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%);
                          border-radius: 100px;
                          box-shadow: 0 12px 40px rgba(196,98,106,0.35);
                        ">
                          <a href="${loginUrl}" target="_blank" style="
                            display: inline-block;
                            padding: 18px 48px;
                            font-family: 'Inter', sans-serif;
                            font-size: 12px;
                            font-weight: 700;
                            letter-spacing: 0.2em;
                            text-transform: uppercase;
                            color: #ffffff;
                            text-decoration: none;
                            white-space: nowrap;
                          <a href="${loginUrl}" target="_blank" style="
                            display: inline-block;
                            padding: 18px 48px;
                            font-family: 'Inter', sans-serif;
                            font-size: 12px;
                            font-weight: 700;
                            letter-spacing: 0.2em;
                            text-transform: uppercase;
                            color: #ffffff;
                            text-decoration: none;
                            white-space: nowrap;
                          ">Start Chatting Now</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Divider -->
                <tr>
                  <td style="padding-bottom: 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="border-top: 1px solid rgba(255,255,255,0.06);"></td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- What to expect -->
                <tr>
                  <td style="padding-bottom: 8px;">
                    <p style="font-size: 11px; color: rgba(245,235,232,0.3); letter-spacing: 0.1em; text-transform: uppercase; text-align: center; margin-bottom: 20px;">
                      What happens next
                    </p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="padding: 14px 0; border-bottom: 1px solid rgba(255,255,255,0.04);">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td width="28" style="vertical-align: top; padding-right: 12px;">
                                <span style="font-size: 16px;">💫</span>
                              </td>
                              <td>
                                <p style="font-size: 13px; color: rgba(245,235,232,0.7); line-height: 1.6;">
                                  <strong style="color: rgba(245,235,232,0.9);">Create your companion</strong> — name them, set their personality, choose their avatar.
                                </p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 14px 0; border-bottom: 1px solid rgba(255,255,255,0.04);">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td width="28" style="vertical-align: top; padding-right: 12px;">
                                <span style="font-size: 16px;">💬</span>
                              </td>
                              <td>
                                <p style="font-size: 13px; color: rgba(245,235,232,0.7); line-height: 1.6;">
                                  <strong style="color: rgba(245,235,232,0.9);">Your first conversation</strong> — start chatting right away in your private chat room.
                                </p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 14px 0;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td width="28" style="vertical-align: top; padding-right: 12px;">
                                <span style="font-size: 16px;">🔗</span>
                              </td>
                              <td>
                                <p style="font-size: 13px; color: rgba(245,235,232,0.7); line-height: 1.6;">
                                  <strong style="color: rgba(245,235,232,0.9);">Deepen the bond</strong> — memory, voice calls, and photos that evolve naturally over time.
                                </p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding-top: 40px;">
              <p style="
                font-size: 10px;
                color: rgba(245,235,232,0.18);
                letter-spacing: 0.15em;
                text-transform: uppercase;
                line-height: 2;
              ">
                Zanmi · AI Companion & Uncensored Chat<br />
                You're receiving this because an account was created with this address.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const text = `Welcome to Zanmi, ${greeting}.

Your account has been created for ${email}.

Your AI companion is ready — step inside and begin chatting.

🎁 UNLOCK ZANMI+:
Upgrade to Zanmi+ for $9.99/mo (or save 17% with annual at $99/yr).
Visit: ${checkoutDiscountUrl}

Start Chatting: ${loginUrl}

What happens next:
• Create your companion — name them, set their personality, choose their avatar.
• Your first conversation — start chatting right away in your private chat room.
• Deepen the bond — memory, voice calls, and photos that evolve naturally over time.

– Zanmi`;

    return { html, text };
}

export async function sendWelcomeEmail(email: string, name?: string) {
    try {
        const { sendEmail } = await import('@/lib/email');
        const fromEmail = 'Zanmi <hello@zanmi.app>';
        const welcomeMail = buildWelcomeEmail({ email, name });
        const res = await sendEmail({
            from: fromEmail,
            to: email,
            subject: 'Welcome to Zanmi',
            html: welcomeMail.html,
        });

        if (!res.success) {
            console.error("[Welcome Email] sendEmail error:", res.error);
            return { success: false, error: res.error };
        }
        return { success: true, id: res.id };
    } catch (e: any) {
        console.error("[Welcome Email] Exception during sendEmail:", e);
        return { success: false, error: e.message };
    }
}

