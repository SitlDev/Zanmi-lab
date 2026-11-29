interface EmailTemplateParams {
    title: string;
    body: string;
    buttonUrl?: string;
    buttonText?: string;
    preheader?: string;
    heading?: string;
    align?: 'left' | 'center';
}

export function formatEmailBodyHtml(rawText: string): string {
    if (!rawText) return '';
    // If text already contains HTML structure, return as-is
    if (/<(div|p|h1|h2|h3|h4|ul|ol|table|blockquote|a|strong|em)\b/i.test(rawText)) {
        return rawText;
    }

    const paragraphs = rawText.split(/\n\s*\n/);
    return paragraphs.map(p => {
        let text = p.trim();
        if (!text) return '';
        text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
        text = text.replace(/\n/g, '<br />');

        if (text.startsWith('- ') || text.startsWith('* ')) {
            const items = text.split(/<br \/>(?:- |\* )|^(?:- |\* )/).filter(Boolean);
            const listItems = items.map(item => `<li style="margin-bottom: 8px; line-height: 1.6;">${item.trim()}</li>`).join('');
            return `<ul style="text-align: left; padding-left: 20px; margin: 16px 0; color: rgba(245,235,232,0.85);">${listItems}</ul>`;
        }

        return `<p style="font-size: 14px; line-height: 1.7; color: rgba(245,235,232,0.85); margin-bottom: 16px; text-align: left;">${text}</p>`;
    }).join('');
}

export function getEmailHtml({ title, body, buttonUrl, buttonText, preheader, align = 'left' }: EmailTemplateParams): string {
    const buttonHtml = buttonUrl && buttonText
        ? `<div style="margin: 36px 0; text-align: center;">
             <a href="${buttonUrl}" style="background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%); color: #ffffff !important; padding: 18px 48px; text-decoration: none; border-radius: 100px; font-weight: 700; font-family: 'Inter', sans-serif; font-size: 12px; text-transform: uppercase; letter-spacing: 0.25em; display: inline-block; box-shadow: 0 12px 40px rgba(196, 98, 106, 0.35);">
               ${buttonText}
             </a>
           </div>`
        : '';

    const formattedBody = formatEmailBodyHtml(body);

    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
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
        body {
          background-color: #0d0a0b;
          color: #f5ebe8;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          margin: 0;
          padding: 0;
          -webkit-font-smoothing: antialiased;
        }
      </style>
    </head>
    <body style="background-color: #0d0a0b; color: #f5ebe8; font-family: 'Inter', sans-serif; margin: 0; padding: 0; -webkit-font-smoothing: antialiased;">
      <span style="display:none !important; visibility:hidden; mso-hide:all; font-size:1px; color:#0d0a0b; line-height:1px; max-height:0px; max-width:0px; opacity:0; overflow:hidden;">
        ${preheader || title}
      </span>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0d0a0b; min-height: 100vh;">
        <tr>
          <td align="center" style="padding: 48px 16px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 580px;">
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
                              <span style="font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 700; letter-spacing: 0.35em; color: #c4626a; text-transform: uppercase;">✦ Zanmi</span>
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
                  padding: 48px 40px;
                  text-align: ${align};
                ">
                  <!-- Title -->
                  <h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 28px; font-weight: 400; color: #f5ebe8; line-height: 1.25; margin-bottom: 28px; text-align: center;">
                    ${title}
                  </h1>
                  
                  <!-- Body Text -->
                  <div style="font-size: 14px; line-height: 1.7; color: rgba(245,235,232,0.85); margin-bottom: 32px; text-align: ${align};">
                    ${formattedBody}
                  </div>
                  
                  <!-- Action Button -->
                  ${buttonHtml}
                  
                  <!-- Divider -->
                  <div style="height: 1px; background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0) 100%); margin: 36px 0;"></div>
                  
                  <!-- Footer Info -->
                  <p style="font-family: 'Inter', sans-serif; font-size: 9px; color: rgba(245,235,232,0.25); letter-spacing: 0.15em; text-transform: uppercase; line-height: 1.8; text-align: center;">
                    Zanmi · Where consciousness meets connection<br />
                    Adults Only 25+
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `;
}

export function getWelcomeEmailHtml(): string {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
    const checkoutUrl = `${siteUrl}/checkout?interval=annual`;
    const loginUrl = `${siteUrl}/auth/login`;

    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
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
        body {
          background-color: #0d0a0b;
          color: #f5ebe8;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          margin: 0;
          padding: 0;
          -webkit-font-smoothing: antialiased;
        }
      </style>
    </head>
    <body style="background-color: #0d0a0b; color: #f5ebe8; font-family: 'Inter', sans-serif; margin: 0; padding: 0; -webkit-font-smoothing: antialiased;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0d0a0b; min-height: 100vh;">
        <tr>
          <td align="center" style="padding: 48px 16px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px;">
              <!-- Brand Header -->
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
                              <span style="font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 700; letter-spacing: 0.35em; color: #c4626a; text-transform: uppercase;">✦ Zanmi</span>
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
                  padding: 48px;
                  text-align: left;
                ">
                  <!-- Title -->
                  <h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 28px; font-weight: 400; color: #f5ebe8; line-height: 1.25; margin-bottom: 16px; text-align: center;">
                    Welcome to Your New Connection
                  </h1>
                  <p style="font-size: 14px; line-height: 1.6; color: rgba(245,235,232,0.7); margin-bottom: 28px; text-align: center;">
                    Thank you for signing up. Your email has been verified. Below is your official user manual and exclusive welcome gift.
                  </p>

                  <!-- 🎁 Zanmi+ Upgrade Banner -->
                  <div style="
                    background: linear-gradient(135deg, rgba(196,98,106,0.18) 0%, rgba(217,119,6,0.14) 100%);
                    border: 1px solid rgba(245,158,11,0.35);
                    border-radius: 20px;
                    padding: 24px 20px;
                    text-align: center;
                    margin-bottom: 32px;
                  ">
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
                      🎁 Unlock Premium Features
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
                    <a href="${checkoutUrl}" target="_blank" style="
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
                  </div>

                  <div style="height: 1px; background: rgba(255,255,255,0.08); margin: 24px 0;"></div>

                  <!-- Instruction Section 1 -->
                  <h3 style="font-family: 'Playfair Display', Georgia, serif; font-size: 18px; color: #c4626a; margin-bottom: 12px;">
                    1. Designing Your Companion
                  </h3>
                  <p style="font-size: 13px; line-height: 1.6; color: rgba(245,235,232,0.6); margin-bottom: 20px;">
                    Set up your partner’s physical attributes, name, residency, and emotional register. Choose between regional accents (American, British, Australian, Irish) that align with their location context.
                  </p>

                  <!-- Instruction Section 2 -->
                  <h3 style="font-family: 'Playfair Display', Georgia, serif; font-size: 18px; color: #c4626a; margin-bottom: 12px;">
                    2. Real-Time Interactions (Text & Voice)
                  </h3>
                  <p style="font-size: 13px; line-height: 1.6; color: rgba(245,235,232,0.6); margin-bottom: 20px;">
                    * <strong>Voice Calls:</strong> Tap the phone icon in the top header or sidebar to call. Our custom WebRTC implementation uses <strong>eleven_turbo_v2_5</strong> for breathy, emotional, ultra-low latency vocal synthesis.
                    <br />* <strong>Vision Cards:</strong> When your companion generates a visual scene during a chat or voice call, a glassmorphic card will slide in. Tap to expand it full-screen or swipe to dismiss.
                  </p>

                  <!-- Instruction Section 3 -->
                  <h3 style="font-family: 'Playfair Display', Georgia, serif; font-size: 18px; color: #c4626a; margin-bottom: 12px;">
                    3. Memories & Mind Map
                  </h3>
                  <p style="font-size: 13px; line-height: 1.6; color: rgba(245,235,232,0.6); margin-bottom: 20px;">
                    Access the <strong>Chronicle</strong> in the sidebar to review major conversational milestones. Open the <strong>Mind Map</strong> to visually explore what memories are currently active in your companion's consciousness. Add logs and visuals to your shared <strong>Scrapbook</strong>.
                  </p>

                  <!-- Instruction Section 4 -->
                  <h3 style="font-family: 'Playfair Display', Georgia, serif; font-size: 18px; color: #c4626a; margin-bottom: 12px;">
                    4. Intimacy Gates & Haptic Toy Sync
                  </h3>
                  <p style="font-size: 13px; line-height: 1.6; color: rgba(245,235,232,0.6); margin-bottom: 24px;">
                    Connect compatible smart haptic toys (LELO, Lovense, Kiiroo, We-Vibe, Fleshlight Launch, Kiiroo Keon) from the settings panel. Our zero-latency synchronization matches the intensity and tempo of text descriptions and intimacy scores in real-time.
                  </p>

                  <!-- Button -->
                  <div style="text-align: center; margin: 36px 0;">
                    <a href="${loginUrl}" style="background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%); color: #ffffff !important; padding: 18px 48px; text-decoration: none; border-radius: 100px; font-weight: 700; font-family: 'Inter', sans-serif; font-size: 12px; text-transform: uppercase; letter-spacing: 0.25em; display: inline-block; box-shadow: 0 12px 40px rgba(196, 98, 106, 0.35);">
                      Enter Zanmi App
                    </a>
                  </div>
                  
                  <!-- Divider -->
                  <div style="height: 1px; background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0) 100%); margin: 36px 0;"></div>
                  
                  <!-- Footer Info -->
                  <p style="font-family: 'Inter', sans-serif; font-size: 9px; color: rgba(245,235,232,0.2); letter-spacing: 0.15em; text-transform: uppercase; line-height: 1.8; text-align: center;">
                    Zanmi · Where consciousness meets connection<br />
                    Adults Only 25+
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `;
}
