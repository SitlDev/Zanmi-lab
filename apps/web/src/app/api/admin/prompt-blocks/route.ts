import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-session';
import { DEFAULT_PROMPT_BLOCKS, PROMPT_BLOCK_DESCRIPTIONS, PromptBlockKey } from '@/lib/prompt-blocks-defaults';
import { clearPromptBlockCache } from '@/lib/prompt-blocks';

export const dynamic = 'force-dynamic';

/** Lists every block: its key, when it's sent, the default text, and any Postgres override. */
export async function GET() {
    if (!(await isAdminRequest())) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    let rows: any[] = [];
    try {
        rows = await sql`SELECT key, content, enabled, updated_by, updated_at FROM prompt_blocks`;
    } catch { /* table not created yet */ }
    const byKey = new Map(rows.map(r => [r.key, r]));
    const blocks = (Object.keys(DEFAULT_PROMPT_BLOCKS) as PromptBlockKey[]).map(key => ({
        key,
        whenSent: PROMPT_BLOCK_DESCRIPTIONS[key],
        defaultContent: DEFAULT_PROMPT_BLOCKS[key],
        override: byKey.get(key) || null,
    }));
    return NextResponse.json({ success: true, blocks });
}

/**
 * Sets or clears an override.
 * Body: { key, content }  — content null/empty removes the override (back to default).
 */
export async function PUT(req: Request) {
    if (!(await isAdminRequest())) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    const body: any = await req.json().catch(() => ({}));
    const key = String(body.key || '');
    if (!(key in DEFAULT_PROMPT_BLOCKS)) {
        return NextResponse.json({ success: false, error: `Unknown block key: ${key}` }, { status: 400 });
    }
    const content = typeof body.content === 'string' ? body.content : '';
    if (!content.trim()) {
        await sql`DELETE FROM prompt_blocks WHERE key = ${key}`;
    } else {
        await sql`
            INSERT INTO prompt_blocks (key, content, enabled, updated_by, updated_at)
            VALUES (${key}, ${content}, TRUE, ${body.updatedBy || 'admin'}, NOW())
            ON CONFLICT (key) DO UPDATE SET content = EXCLUDED.content, enabled = TRUE,
                updated_by = EXCLUDED.updated_by, updated_at = NOW()
        `;
    }
    clearPromptBlockCache();
    return NextResponse.json({ success: true, key, usingDefault: !content.trim() });
}
