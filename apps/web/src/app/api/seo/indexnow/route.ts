import { NextResponse } from 'next/server';

const INDEXNOW_DEFAULT_KEY = 'd8b5c92471ae4f71a815a51fbef094bc';
const HOST = 'zanmi.app';
const BASE_URL = `https://${HOST}`;

const PUBLIC_PAGES = [
    'https://zanmi.app',
    'https://zanmi.app/landing',
    'https://zanmi.app/faq',
    'https://zanmi.app/checkout',
    'https://zanmi.app/onboarding',
    'https://zanmi.app/media',
    'https://zanmi.app/guidelines',
    'https://zanmi.app/disclaimer',
    'https://zanmi.app/terms',
    'https://zanmi.app/privacy',
    'https://zanmi.app/auth/login',
    'https://zanmi.app/auth/signup',
    'https://zanmi.app/auth/register'
];

export async function GET() {
    const key = process.env.INDEXNOW_KEY || INDEXNOW_DEFAULT_KEY;
    return NextResponse.json({
        service: 'IndexNow Protocol Submission API',
        host: HOST,
        keyLocation: `${BASE_URL}/${key}.txt`,
        supportedEngines: ['Microsoft Bing', 'Yandex', 'Naver', 'Seznam.cz'],
        monitoredPages: PUBLIC_PAGES.length,
        pages: PUBLIC_PAGES,
        status: 'ready'
    });
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const key = process.env.INDEXNOW_KEY || INDEXNOW_DEFAULT_KEY;
        const urlsToSubmit: string[] = Array.isArray(body?.urls) && body.urls.length > 0
            ? body.urls
            : PUBLIC_PAGES;

        const payload = {
            host: HOST,
            key: key,
            keyLocation: `${BASE_URL}/${key}.txt`,
            urlList: urlsToSubmit
        };

        const response = await fetch('https://api.indexnow.org/indexnow', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8'
            },
            body: JSON.stringify(payload)
        });

        const isSuccess = response.status === 200 || response.status === 202;
        const responseText = await response.text();

        return NextResponse.json({
            success: isSuccess,
            status: response.status,
            statusText: response.statusText,
            submittedCount: urlsToSubmit.length,
            urls: urlsToSubmit,
            enginesNotified: ['Microsoft Bing', 'Yandex', 'Naver', 'Seznam.cz'],
            responseMessage: responseText || 'Submitted successfully to IndexNow gateway'
        });
    } catch (error: any) {
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to submit IndexNow request'
            },
            { status: 500 }
        );
    }
}
