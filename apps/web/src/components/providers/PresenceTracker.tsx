"use client";

import { useEffect } from 'react';
import { updateUserPresence, incrementUserPresence } from '@/actions/relationship';

export function PresenceTracker() {
    useEffect(() => {
        let interval: ReturnType<typeof setInterval>;

        const run = async () => {
            // Record first-load presence
            const res = await updateUserPresence();
            if (!res.success) return;

            // Update every 5 minutes while on site
            interval = setInterval(async () => {
                try {
                    await incrementUserPresence(5);
                } catch {
                    // Ignore presence update failures
                }
            }, 5 * 60 * 1000);
        };

        run();

        return () => {
            if (interval) clearInterval(interval);
        };
    }, []);

    return null;
}
