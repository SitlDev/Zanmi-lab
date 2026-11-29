'use server';

import { auth } from '@/auth';
import { sql } from '@/lib/db';
import { headers } from 'next/headers';

export async function captureUserTelemetry() {
    try {
        const session = await auth();
        if (!session?.user?.id) return { success: false, error: 'Unauthorized' };

        const headersList = await headers();
        
        // Vercel provided headers
        const ip = headersList.get('x-forwarded-for')?.split(',')[0]?.trim() 
            || headersList.get('x-real-ip') 
            || 'Unknown';
            
        let country = headersList.get('x-vercel-ip-country') || 'Unknown';
        let city = headersList.get('x-vercel-ip-city') || 'Unknown';
        let timezone = headersList.get('x-vercel-ip-timezone') || 'Unknown';

        let lat: number | undefined = undefined;
        let lon: number | undefined = undefined;

        // Estimate location from IP if Vercel headers are missing
        if ((country === 'Unknown' || city === 'Unknown') && ip !== 'Unknown' && ip !== '127.0.0.1' && ip !== '::1') {
            try {
                const res = await fetch(`http://ip-api.com/json/${ip}?fields=country,city,timezone,lat,lon`, { cache: 'no-store' });
                if (res.ok) {
                    const data = await res.json();
                    if (data.country) country = data.country;
                    if (data.city) city = data.city;
                    if (data.timezone) timezone = data.timezone;
                    if (typeof data.lat === 'number') lat = data.lat;
                    if (typeof data.lon === 'number') lon = data.lon;
                }
            } catch (e) {
                console.warn('[Telemetry] IP-API fallback failed', e);
            }
        }

        // Update the user's metadata to store telemetry
        const rows = await sql`SELECT metadata FROM users WHERE id = ${session.user.id}`;
        if (rows.length === 0) return { success: false, error: 'User not found' };

        let currentMetadata: any = rows[0].metadata || {};
        if (typeof currentMetadata === 'string') {
            try { currentMetadata = JSON.parse(currentMetadata); } catch { currentMetadata = {}; }
        }
        if (Array.isArray(currentMetadata)) {
            const merged: any = {};
            for (const item of currentMetadata) {
                let obj = item;
                if (typeof obj === 'string') {
                    try { obj = JSON.parse(obj); } catch { obj = {}; }
                }
                if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
                    Object.assign(merged, obj);
                }
            }
            currentMetadata = merged;
        }
        
        const newMetadata = {
            ...currentMetadata,
            last_ip: ip,
            last_location: `${city}, ${country}`,
            last_timezone: timezone,
            last_lat: lat ?? currentMetadata.last_lat,
            last_lon: lon ?? currentMetadata.last_lon,
            last_telemetry_at: new Date().toISOString()
        };

        await sql`UPDATE users SET metadata = ${JSON.stringify(newMetadata)}::jsonb WHERE id = ${session.user.id}`;
        return { success: true };
    } catch (error: any) {
        console.error('[Telemetry] Failed to capture telemetry:', error.message);
        return { success: false, error: error.message };
    }
}
