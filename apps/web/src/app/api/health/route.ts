import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
    const checkDb = request.nextUrl.searchParams.get('db') === '1';
    
    const response: { ok: boolean; timestamp: string; db?: boolean } = {
        ok: true,
        timestamp: new Date().toISOString(),
    };
    
    if (checkDb) {
        try {
            const { sql } = await import('@/lib/db');
            await sql`SELECT 1`;
            response.db = true;
        } catch {
            response.db = false;
        }
    }
    
    return NextResponse.json(response, {
        status: 200,
        headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
    });
}

export async function HEAD() {
    return new NextResponse(null, { status: 200 });
}
