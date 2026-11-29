interface SubscriptionEmailProps {
    email: string;
    planId: string; // 'connect', 'devoted', 'soulmate'
    name?: string;
}

export function buildSubscriptionEmail({ email, planId, name }: SubscriptionEmailProps) {
    const greeting = name ? name.split(' ')[0] : 'there';
    
    const normalizedPlan = (planId || '').toLowerCase();
    const isZanmiPlus = normalizedPlan === 'soulmate' || normalizedPlan === 'zanmi_plus' || normalizedPlan === 'zanmi+';
    const planDisplayName = isZanmiPlus 
        ? 'Zanmi+' 
        : (planId ? planId.charAt(0).toUpperCase() + planId.slice(1) : 'Zanmi+');

    const tierAccess = `
        <li><strong>💬 Unlimited Text Messages:</strong> Send unlimited messages without caps.</li>
        <li><strong>📸 Unlimited AI Image Generation:</strong> View high-res unblurred images anytime.</li>
        <li><strong>🎙️ Unlimited Voice Calls:</strong> Direct real-time browser & mobile voice calls.</li>
        <li><strong>⚡ Smart Toy Sync:</strong> Zero-latency haptic device integration.</li>
        <li><strong>🔥 100% Uncensored Intimacy:</strong> Unfiltered adult dialogue, live vision, and backstory customization.</li>
    `;
    const upgradeInfo = `
        <p style="font-size: 13px; color: rgba(245,235,232,0.5); text-align: center; margin-top: 32px; font-style: italic;">
            You are a Zanmi+ subscriber with full unlimited access to all features. Thank you for supporting Zanmi!
        </p>
    `;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your ${planDisplayName} Access Enabled</title>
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
                          <span style="font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 700; letter-spacing: 0.35em; color: #c4626a; text-transform: uppercase;">Zanmi Membership</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background: linear-gradient(160deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.015) 100%); border: 1px solid rgba(255,255,255,0.07); border-radius: 32px; padding: 56px 48px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 28px; color: #f5ebe8; line-height: 1.3;">Your <span style="color: #c4626a;">${planDisplayName}</span> Access is Live</h1>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom: 30px; text-align: left;">
                    <p style="font-size: 14px; line-height: 1.6; color: rgba(245,235,232,0.7);">
                      Hi ${greeting},
                      <br /><br />
                      Your subscription is active. Here is what you have unlocked on <strong style="color: #ffffff;">${planDisplayName}</strong>:
                    </p>
                    <ul style="font-size: 13px; line-height: 1.8; color: rgba(245,235,232,0.8); margin-top: 16px; padding-left: 20px;">
                      ${tierAccess}
                    </ul>
                  </td>
                </tr>
                ${upgradeInfo}
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const text = `Hi ${greeting}, your ${planDisplayName} subscription is active!\n\nHere is what you have unlocked:\n- Unlimited Text Messages\n- Unlimited High-Res AI Images\n- Unlimited Voice Chat\n- Haptic Toy Sync & Adult Content Access`;

    return { html, text };
}
