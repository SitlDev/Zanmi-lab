import { NextResponse } from 'next/server';

export async function GET() {
    if (process.env.NODE_ENV !== 'development') {
        return NextResponse.json({ error: 'Diagnostic routes are disabled in production.' }, { status: 403 });
    }

    try {
        const apiKey = process.env.NOVITA_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: "NOVITA_API_KEY is missing from .env.local" }, { status: 500 });
        }

        const url = "https://api.novita.ai/openapi/v1/billing/balance/detail";
        
        try {
            const res = await fetch(url, {
                headers: { "Authorization": `Bearer ${apiKey}` },
                cache: 'no-store'
            });
            
            const data = await res.json();
            const usdBalance = data.availableBalance ? (parseFloat(data.availableBalance) / 10000).toFixed(4) : "0.0000";
            
            return NextResponse.json({
                status: "SUCCESS",
                balance_usd: `$${usdBalance}`,
                raw_data: data
            });
        } catch (err: any) {
            return NextResponse.json({ status: "FAILURE", error: err.message }, { status: 500 });
        }
    } catch (error: any) {
        return NextResponse.json({ status: "FAILURE", error: error.message }, { status: 500 });
    }
}
