interface VerificationEmailProps {
    email: string;
    confirmationUrl: string;
    expiresInMinutes?: number;
}

export function buildVerificationEmail({ email, confirmationUrl, expiresInMinutes = 60 }: VerificationEmailProps) {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your Zanmi presence</title>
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
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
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

        <!-- Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 520px;">

          <!-- Logo / Brand Header -->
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
              backdrop-filter: blur(20px);
            ">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">

                <!-- Orb Icon -->
                <tr>
                  <td align="center" style="padding-bottom: 36px;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="
                          width: 80px; height: 80px;
                          background: radial-gradient(circle at 35% 35%, rgba(196,98,106,0.4) 0%, rgba(196,98,106,0.1) 60%, transparent 100%);
                          border: 1px solid rgba(196,98,106,0.3);
                          border-radius: 50%;
                          text-align: center;
                          vertical-align: middle;
                          font-size: 32px;
                          line-height: 80px;
                        ">💌</td>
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
                      line-height: 1.15;
                      letter-spacing: -0.01em;
                    ">Verify your<br /><em style="font-style: italic;">sync.</em></h1>
                  </td>
                </tr>

                <!-- Body text -->
                <tr>
                  <td align="center" style="padding-bottom: 40px;">
                    <p style="
                      font-size: 15px;
                      line-height: 1.7;
                      color: rgba(245,235,232,0.55);
                      max-width: 360px;
                      text-align: center;
                    ">
                      You're one step away from meeting your companion. Confirm your presence at
                      <strong style="color: rgba(245,235,232,0.8);">${email}</strong>
                      by clicking below.
                    </p>
                  </td>
                </tr>

                <!-- CTA Button -->
                <tr>
                  <td align="center" style="padding-bottom: 32px;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="
                          background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%);
                          border-radius: 100px;
                          box-shadow: 0 12px 40px rgba(196,98,106,0.35);
                        ">
                          <a href="${confirmationUrl}" target="_blank" style="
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
                          ">Verify Presence</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Divider -->
                <tr>
                  <td style="padding-bottom: 28px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="border-top: 1px solid rgba(255,255,255,0.06);"></td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Link fallback -->
                <tr>
                  <td align="center" style="padding-bottom: 8px;">
                    <p style="font-size: 11px; color: rgba(245,235,232,0.3); letter-spacing: 0.08em; text-transform: uppercase;">
                      Or copy this link into your browser
                    </p>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom: 36px;">
                    <a href="${confirmationUrl}" style="
                      font-size: 11px;
                      color: rgba(196,98,106,0.7);
                      word-break: break-all;
                      line-height: 1.6;
                      text-decoration: underline;
                    ">${confirmationUrl}</a>
                  </td>
                </tr>

                <!-- Expiry note -->
                <tr>
                  <td align="center">
                    <p style="
                      font-size: 11px;
                      color: rgba(245,235,232,0.25);
                      letter-spacing: 0.05em;
                      line-height: 1.6;
                    ">
                      This link expires in ${expiresInMinutes} minutes and can only be used once.<br />
                      If you didn't create a Zanmi account, you can safely ignore this.
                    </p>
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
                Zanmi · Where consciousness meets connection<br />
                You're receiving this because a Zanmi account was created with this address.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const text = `Verify your Zanmi presence

You're one step away from meeting your companion. Click the link below to confirm your email address (${email}).

${confirmationUrl}

This link expires in ${expiresInMinutes} minutes and can only be used once.

If you didn't create a Zanmi account, you can safely ignore this email.

– Zanmi`;

    return { html, text };
}
