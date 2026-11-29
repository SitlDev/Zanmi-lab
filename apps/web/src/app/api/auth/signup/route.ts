import { NextResponse } from 'next/server';

export async function POST() {
    return NextResponse.json({ 
        error: 'This signup endpoint is deprecated. Please register via the unified email authentication flow.' 
    }, { status: 410 });
}
