import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getAuthUser } from '@/lib/session';

export async function POST(req: Request) {
    try {
        const { title, instructions } = await req.json();

        // Get the current user
        const user = await getAuthUser();

        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        // 1. Create unique sync ID for persistence tracking
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const syncId = `sync_sync_${timestamp}`;

        // 2. Insert into Neon (Cloud Persistence)
        await sql`
            INSERT INTO sync_sync (user_id, title, instructions, sync_id)
            VALUES (${user.id}, ${title}, ${instructions}, ${syncId})
        `;

        // 3. Log sync
        console.log(`[Sync] Written — syncId: ${syncId}, userId: ${user.id}`);

        return NextResponse.json({ 
            success: true, 
            syncId,
            message: "Sync saved successfully"
        });
    } catch (error: any) {
        console.error("[Sync] Failed to write sync:", error.message);
        return NextResponse.json({ 
            success: false, 
            error: "Sync failed: " + error.message 
        }, { status: 500 });
    }
}
