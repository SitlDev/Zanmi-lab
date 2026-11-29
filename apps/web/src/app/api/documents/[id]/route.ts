import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { generateCompanionPdf } from '@/lib/pdf-generator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const resolvedParams = await context.params;
        const docId = resolvedParams.id;
        const { searchParams } = new URL(req.url);
        const download = searchParams.get('download') === 'true';

        if (!docId) {
            return NextResponse.json({ error: 'Missing document id' }, { status: 400 });
        }

        let title = 'Companion Document';
        let content = '';
        let partnerName = 'Your Companion';
        let userName = 'You';
        let documentType = 'Personal Document';

        // 1. Check partner_letters first
        const letterRows = await sql`
            SELECT pl.subject, pl.content, p.name as partner_name, u.name as user_name
            FROM partner_letters pl
            LEFT JOIN users u ON u.id = pl.user_id
            LEFT JOIN partners p ON p.user_id = pl.user_id
            WHERE pl.id::text = ${docId}
            LIMIT 1
        `.catch(() => []);

        if (letterRows && letterRows.length > 0) {
            const letter = letterRows[0];
            title = letter.subject || 'A Letter from My Heart';
            content = letter.content || '';
            partnerName = letter.partner_name || 'Your Companion';
            userName = letter.user_name || 'You';
            documentType = 'Personal Letter';
        } else {
            // 2. Check messages table (where metadata contains document or id matches)
            const messageRows = await sql`
                SELECT m.content, m.metadata, p.name as partner_name, u.name as user_name
                FROM messages m
                LEFT JOIN users u ON u.id = m.user_id
                LEFT JOIN partners p ON p.id = m.partner_id
                WHERE m.id::text = ${docId} 
                   OR (m.metadata->'document'->>'id')::text = ${docId}
                LIMIT 1
            `.catch(() => []);

            if (messageRows && messageRows.length > 0) {
                const msg = messageRows[0];
                const metaDoc = msg.metadata?.document || msg.metadata?.pdf;
                title = metaDoc?.title || 'Companion Document';
                content = metaDoc?.content || msg.content || '';
                partnerName = msg.partner_name || 'Your Companion';
                userName = msg.user_name || 'You';
                documentType = metaDoc?.documentType || metaDoc?.type || 'Personal Document';
            }
        }

        if (!content || !content.trim()) {
            return NextResponse.json({ error: 'Document content not found' }, { status: 404 });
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
        console.error('[Document ID GET Error]:', err);
        return NextResponse.json({ error: err?.message || 'Failed to retrieve PDF document' }, { status: 500 });
    }
}
