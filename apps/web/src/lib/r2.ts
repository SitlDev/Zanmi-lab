import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

// Cloudflare R2 — S3-compatible storage, no egress fees, 10GB free
const R2_ACCOUNT_ID  = process.env.R2_ACCOUNT_ID!;
const R2_ACCESS_KEY  = process.env.R2_ACCESS_KEY_ID!;
const R2_SECRET_KEY  = process.env.R2_SECRET_ACCESS_KEY!;
const R2_BUCKET      = process.env.R2_BUCKET_NAME ?? 'visions';
const R2_PUBLIC_URL  = process.env.R2_PUBLIC_URL!; // e.g. https://pub-xxx.r2.dev

let _client: S3Client | null = null;

function getClient(): S3Client {
    if (!_client) {
        _client = new S3Client({
            region: 'auto',
            endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
            credentials: {
                accessKeyId:     R2_ACCESS_KEY,
                secretAccessKey: R2_SECRET_KEY,
            },
        });
    }
    return _client;
}

/** Upload a buffer to R2, returns the public URL */
export async function uploadToR2(
    buffer: Buffer,
    key: string,
    contentType = 'image/jpeg'
): Promise<string> {
    await getClient().send(new PutObjectCommand({
        Bucket:      R2_BUCKET,
        Key:         key,
        Body:        buffer,
        ContentType: contentType,
    }));
    return `${R2_PUBLIC_URL}/${key}`;
}

/** Delete an object from R2 by key */
export async function deleteFromR2(key: string): Promise<void> {
    await getClient().send(new DeleteObjectCommand({
        Bucket: R2_BUCKET,
        Key:    key,
    }));
}

/** Derive a public URL from a key (no API call needed) */
export function getR2PublicUrl(key: string): string {
    return `${R2_PUBLIC_URL}/${key}`;
}
