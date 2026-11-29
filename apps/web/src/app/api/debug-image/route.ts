import { NextRequest, NextResponse } from 'next/server';
import { generateCompanionImage } from '@/actions/chat';
import { sql } from '@/lib/db';
import { getAuthUser } from '@/lib/session';
import { isAdminEmail } from '@/lib/admins';
import { adultAvatarImagePath } from '@zanmi/core/constants/adult-avatars';

/**
 * DEEP DIAGNOSTIC ROUTE
 * Tests the entire chain: Neon DB -> NovitaAI -> Vercel Blob
 * Restricted to admin accounts only.
 */
export async function GET(req: NextRequest) {
    const authUser = await getAuthUser();
    if (!authUser || !isAdminEmail(authUser.email)) {
        return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const prompt = searchParams.get('prompt') || 'test portrait';
    const avatarId = searchParams.get('avatarId') || 'f_30s_1';

    const logs: string[] = [];
    const addLog = (m: string) => { console.log(`[DEBUG-API] ${m}`); logs.push(m); };

    try {
        addLog(`Starting Diagnostic for Avatar: ${avatarId} with Prompt: "${prompt}"`);
        addLog(`Authenticated User: ${authUser.email}`);

        // Check Quota in DB
        const rows = await sql`SELECT plan_id, metadata FROM users WHERE id = ${authUser.id} LIMIT 1`;
        const dbUser = rows[0] || null;
        if (!dbUser) throw new Error(`User row not found in database for ID ${authUser.id}`);
        addLog(`User Quota Found: Daily(${dbUser.metadata?.daily_images}), Bonus(${dbUser.metadata?.bonus_images})`);


        // 4. Run the Action with Admin Override (Forces the Elite logic)
        addLog("Calling generateCompanionImage...");
        const startTime = performance.now();
        const result = await generateCompanionImage(prompt, { 
            adminOverride: true,
            avatarId: avatarId,
            authUserOverride: authUser
        });
        const endTime = performance.now();
        const durationSeconds = ((endTime - startTime) / 1000).toFixed(2);

        if (!result.success) {
            throw new Error(`Action Failed: ${result.error}`);
        }

        addLog(`SUCCESS! Image URL: ${result.url}`);

        const html = `
            <html>
                <body style="background: #111; color: #fff; font-family: monospace; padding: 2rem;">
                    <h2>ALL SYSTEMS GO</h2>
                    <p>Generation Time: ${durationSeconds}s</p>
                    <div style="margin-top: 1rem; border: 1px solid #333; padding: 1rem; background: #000; overflow-y: auto; max-height: 200px;">
                        ${logs.map(l => `<div>${l}</div>`).join('')}
                    </div>
                    <div style="margin-top: 2rem; display: flex; gap: 2rem;">
                        <div style="flex: 1;">
                            <h3>Original Avatar (${avatarId})</h3>
                            <img src="${adultAvatarImagePath(avatarId)}" style="max-width: 100%; border-radius: 8px; border: 2px solid #333;" alt="Original Avatar" />
                        </div>
                        <div style="flex: 1;">
                            <h3>Generated Image</h3>
                            <img src="${result.url}" style="max-width: 100%; border-radius: 8px; border: 2px solid #00f0ff;" alt="Generated Image" />
                        </div>
                    </div>
                </body>
            </html>
        `;

        return new NextResponse(html, { headers: { 'Content-Type': 'text/html' } });

    } catch (e: any) {
        addLog(`FATAL: ${e.message}`);
        return NextResponse.json({ 
            status: "FAILURE",
            logs,
            error: e.message 
        }, { status: 500 });
    }
}
