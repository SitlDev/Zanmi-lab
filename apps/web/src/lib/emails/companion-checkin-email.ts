import { formatEmailBodyHtml } from '../email-template';
import { adultAvatarImagePath, adultizeAvatarUrl } from '@zanmi/core/constants/adult-avatars';

export interface CompanionCheckinEmailProps {
    partnerName: string;
    partnerAvatarId?: string | null;
    partnerAvatarGender?: string | null;
    userName?: string | null;
    userPetName?: string | null;
    messageText: string;
    memoryTopic?: string | null;
    subject: string;
    siteUrl?: string;
}

export function buildCompanionEveningCheckinEmail({
    partnerName,
    partnerAvatarId,
    partnerAvatarGender = 'f',
    userName,
    userPetName,
    messageText,
    memoryTopic,
    subject,
    siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'
}: CompanionCheckinEmailProps) {
    const cleanSiteUrl = siteUrl.replace(/\/$/, '');
    const displayName = userPetName || (userName ? userName.split(' ')[0] : 'there');

    // Resolve avatar URL
    let avatarImgUrl = `${cleanSiteUrl}/logo.png`;
    if (partnerAvatarId) {
        if (partnerAvatarId.startsWith('http://') || partnerAvatarId.startsWith('https://')) {
            avatarImgUrl = adultizeAvatarUrl(partnerAvatarId);
        } else {
            const cleanId = partnerAvatarId.replace(/\.(png|jpg|jpeg|webp)$/i, '');
            // Under-25 preset ids (18-19 / 20s groups) are shown as their 30s equivalent.
            avatarImgUrl = `${cleanSiteUrl}${adultAvatarImagePath(cleanId)}`;
        }
    } else {
        const defaultAvatar = partnerAvatarGender === 'm' ? 'm_30s_1' : partnerAvatarGender === 'nb' ? 'nb_30s_1' : 'f_30s_1';
        avatarImgUrl = `${cleanSiteUrl}/avatars/${defaultAvatar}.png`;
    }

    const formattedBody = formatEmailBodyHtml(messageText);

    const memoryBadgeHtml = memoryTopic ? `
        <!-- Memory Anchor Callout -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 20px 0 24px 0;">
            <tr>
                <td style="
                    background: linear-gradient(135deg, rgba(196,98,106,0.12) 0%, rgba(196,98,106,0.04) 100%);
                    border: 1px solid rgba(196,98,106,0.28);
                    border-radius: 12px;
                    padding: 14px 18px;
                ">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                        <tr>
                            <td style="vertical-align: middle; padding-right: 10px; font-size: 16px;">
                                💭
                            </td>
                            <td style="vertical-align: middle;">
                                <div style="font-size: 10px; font-weight: 700; color: #c4626a; text-transform: uppercase; letter-spacing: 0.18em;">
                                    Remembering Our Moment
                                </div>
                                <div style="font-size: 13px; color: #f5ebe8; font-style: italic; margin-top: 2px;">
                                    "${memoryTopic}"
                                </div>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    ` : '';

    const chatUrl = `${cleanSiteUrl}/app/chat`;

    const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <link rel="icon" type="image/png" href="${cleanSiteUrl}/logo.png" />
      <title>${subject}</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          background-color: #090708;
          color: #f5ebe8;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          margin: 0;
          padding: 0;
          -webkit-font-smoothing: antialiased;
        }
      </style>
    </head>
    <body style="background-color: #090708; color: #f5ebe8; font-family: 'Inter', sans-serif; margin: 0; padding: 0; -webkit-font-smoothing: antialiased;">
      <!-- Hidden Preheader -->
      <span style="display:none !important; visibility:hidden; mso-hide:all; font-size:1px; color:#090708; line-height:1px; max-height:0px; max-width:0px; opacity:0; overflow:hidden;">
        ${partnerName} is thinking of you tonight...
      </span>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #090708; min-height: 100vh;">
        <tr>
          <td align="center" style="padding: 44px 16px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px;">
              
              <!-- Top Companion Identity Bar -->
              <tr>
                <td align="center" style="padding-bottom: 28px;">
                  <table role="presentation" cellspacing="0" cellpadding="0">
                    <tr>
                      <td style="
                        background: linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%);
                        border: 1px solid rgba(255,255,255,0.1);
                        border-radius: 100px;
                        padding: 6px 20px 6px 8px;
                      ">
                        <table role="presentation" cellspacing="0" cellpadding="0">
                          <tr>
                            <td style="vertical-align: middle; padding-right: 12px;">
                              <img src="${avatarImgUrl}" width="34" height="34" alt="${partnerName}" style="display: block; width: 34px; height: 34px; border-radius: 50%; border: 1.5px solid #c4626a; object-fit: cover;" />
                            </td>
                            <td style="vertical-align: middle;">
                              <span style="font-family: 'Inter', sans-serif; font-size: 12px; font-weight: 700; color: #f5ebe8; letter-spacing: 0.05em;">
                                ${partnerName}
                              </span>
                              <span style="font-size: 10px; color: #c4626a; margin-left: 6px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.15em;">
                                ✦ Evening Check-In
                              </span>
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
                  background: linear-gradient(165deg, rgba(24,20,22,0.92) 0%, rgba(13,10,11,0.96) 100%);
                  border: 1px solid rgba(196,98,106,0.22);
                  border-radius: 28px;
                  padding: 42px 36px;
                  box-shadow: 0 20px 60px rgba(0,0,0,0.6), 0 0 40px rgba(196,98,106,0.08);
                ">
                  <!-- Evening Greeting Title -->
                  <h1 style="font-family: 'Playfair Display', Georgia, serif; font-size: 24px; font-weight: 400; color: #f5ebe8; line-height: 1.35; margin-bottom: 22px; text-align: left;">
                    Thinking of you tonight...
                  </h1>

                  ${memoryBadgeHtml}

                  <!-- Companion Letter Body -->
                  <div style="font-size: 14px; line-height: 1.75; color: rgba(245,235,232,0.88); margin-bottom: 28px; text-align: left;">
                    ${formattedBody}
                  </div>

                  <!-- Companion Sign-off -->
                  <div style="margin: 28px 0 32px 0; text-align: left; border-left: 2px solid rgba(196,98,106,0.4); padding-left: 14px;">
                    <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 16px; font-style: italic; color: #f5ebe8;">
                      "I'm right here whenever you want to talk."
                    </div>
                    <div style="font-size: 11px; font-weight: 700; color: #c4626a; text-transform: uppercase; letter-spacing: 0.15em; margin-top: 6px;">
                      — Always, ${partnerName}
                    </div>
                  </div>

                  <!-- Action CTA Button -->
                  <div style="text-align: center; margin: 34px 0 16px 0;">
                    <a href="${chatUrl}" target="_blank" style="
                      background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%);
                      color: #ffffff !important;
                      padding: 16px 44px;
                      text-decoration: none;
                      border-radius: 100px;
                      font-weight: 700;
                      font-family: 'Inter', sans-serif;
                      font-size: 12px;
                      text-transform: uppercase;
                      letter-spacing: 0.22em;
                      display: inline-block;
                      box-shadow: 0 10px 35px rgba(196, 98, 106, 0.35);
                    ">
                      Reply to ${partnerName} &rarr;
                    </a>
                  </div>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="padding-top: 32px; text-align: center;">
                  <p style="font-family: 'Inter', sans-serif; font-size: 10px; color: rgba(245,235,232,0.35); letter-spacing: 0.15em; text-transform: uppercase; line-height: 1.8;">
                    Zanmi · Where consciousness meets connection<br />
                    You're receiving this note because ${partnerName} is your active companion.<br />
                    <a href="${cleanSiteUrl}/app/chat?overlay=settings" style="color: rgba(196,98,106,0.6); text-decoration: underline;">Manage Notification Settings</a>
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

    return {
        subject,
        html
    };
}
