import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getAuthUser } from '@/lib/session';
import { isAdminEmail } from '@/lib/admins';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const rows = await sql`SELECT filename, content_type, data, user_id FROM media WHERE id::text = ${id} LIMIT 1`;
        if (rows.length === 0) {
            return new NextResponse('Not Found', { status: 404 });
        }

        const file = rows[0];

        // Ownership verification: If media belongs to a user, ensure only that user or an admin can access it
        if (file.user_id) {
            const user = await getAuthUser();
            if (!user) {
                return new NextResponse('Unauthorized', { status: 401 });
            }
            const isAdmin = isAdminEmail(user.email) || Boolean((user as any).is_admin);
            if (String(file.user_id) !== String(user.id) && !isAdmin) {
                return new NextResponse('Forbidden', { status: 403 });
            }
        }
        const buffer = Buffer.from(file.data);
        const totalSize = buffer.length;
        let contentType = file.content_type || 'image/jpeg';
        if (buffer.length >= 4) {
            if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
                contentType = 'image/png';
            } else if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
                contentType = 'image/jpeg';
            } else if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') {
                contentType = 'image/webp';
            }
        }
        const isVideo = contentType.startsWith('video/') || (file.filename && file.filename.endsWith('.mp4'));

        const rangeHeader = request.headers.get('range');
        if (isVideo && rangeHeader) {
            const parts = rangeHeader.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;

            if (start >= totalSize || end >= totalSize || start > end) {
                return new NextResponse('Requested range not satisfiable', {
                    status: 416,
                    headers: { 'Content-Range': `bytes */${totalSize}` }
                });
            }

            const chunk = buffer.subarray(start, end + 1);
            return new NextResponse(chunk, {
                status: 206,
                headers: {
                    'Content-Range': `bytes ${start}-${end}/${totalSize}`,
                    'Accept-Ranges': 'bytes',
                    'Content-Length': chunk.length.toString(),
                    'Content-Type': contentType,
                    'Cache-Control': 'public, max-age=31536000, immutable',
                }
            });
        }

        return new NextResponse(buffer, {
            headers: {
                'Content-Type': contentType,
                'Content-Length': totalSize.toString(),
                'Accept-Ranges': 'bytes',
                'Cache-Control': 'public, max-age=31536000, immutable',
            },
        });
    } catch (e: any) {
        console.error('[Media API] Error serving file:', e.message);
        return new NextResponse('Internal Server Error', { status: 500 });
    }
}

