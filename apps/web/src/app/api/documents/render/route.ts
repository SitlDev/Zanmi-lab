import { NextRequest, NextResponse } from 'next/server';
import { generateCompanionPdf } from '@/lib/pdf-generator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const {
            title = 'Companion Document',
            content = '',
            partnerName = 'Your Companion',
            userName = 'You',
            documentType = 'Personal Document',
            download = false
        } = body;

        if (!content || !content.trim()) {
            return NextResponse.json({ error: 'Content is required' }, { status: 400 });
        }

        const pdfBuffer = await generateCompanionPdf({
            title,
            content,
            partnerName,
            userName,
            documentType
        });

        const safeTitle = title.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_') || 'document';
        const disposition = download ? 'attachment' : 'inline';

        return new NextResponse(pdfBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `${disposition}; filename="${safeTitle}.pdf"`,
                'Content-Length': pdfBuffer.length.toString(),
                'Cache-Control': 'private, no-cache, no-store, must-revalidate',
            }
        });
    } catch (err: any) {
        console.error('[Document Render Error]:', err);
        return NextResponse.json({ error: err?.message || 'Failed to render PDF document' }, { status: 500 });
    }
}

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const title = searchParams.get('title') || 'Companion Document';
        const content = searchParams.get('content') || '';
        const partnerName = searchParams.get('partnerName') || 'Your Companion';
        const userName = searchParams.get('userName') || 'You';
        const documentType = searchParams.get('type') || 'Personal Document';
        const download = searchParams.get('download') === 'true';

        if (!content || !content.trim()) {
            return NextResponse.json({ error: 'Content is required' }, { status: 400 });
        }

        const pdfBuffer = await generateCompanionPdf({
            title,
            content,
            partnerName,
            userName,
            documentType
        });

        const safeTitle = title.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_') || 'document';
        const disposition = download ? 'attachment' : 'inline';

        return new NextResponse(pdfBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `${disposition}; filename="${safeTitle}.pdf"`,
                'Content-Length': pdfBuffer.length.toString(),
                'Cache-Control': 'private, no-cache, no-store, must-revalidate',
            }
        });
    } catch (err: any) {
        console.error('[Document Render GET Error]:', err);
        return NextResponse.json({ error: err?.message || 'Failed to render PDF document' }, { status: 500 });
    }
}
