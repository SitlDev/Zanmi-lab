/**
 * Next.js Instrumentation Hook
 * 
 * This file runs once when the Next.js server starts.
 * Used for one-time startup tasks that should run in the background.
 * 
 * @see https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */

export async function register() {
    // Only run on server startup, not during build
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        console.log('[instrumentation] Next.js server starting...');
        try {
            const { installErrorCapture } = await import('@/lib/error-alerts/install');
            installErrorCapture();
        } catch (err: any) {
            console.warn('[instrumentation] error capture not installed:', err?.message || err);
        }
        
        // Run one-time background jobs after a short delay to let the server stabilize
        setTimeout(async () => {
            try {
                const { runTop10CharacterSheetBackfill } = await import('@/actions/top10-character-sheet-backfill');
                await runTop10CharacterSheetBackfill();
            } catch (err: any) {
                console.error('[instrumentation] Startup job error:', err?.message || err);
            }
        }, 5000); // 5 second delay
    }
}

/** Every uncaught error in a route handler, server component, server action or middleware (Next.js 15+). */
export async function onRequestError(
    err: unknown,
    request: { path: string; method: string; headers: Record<string, string | string[] | undefined> },
    context: { routerKind?: string; routePath?: string; routeType?: string; renderSource?: string },
) {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    try {
        const { captureError, errorFrom } = await import('@/lib/error-alerts');
        const { message, stack } = errorFrom(err);
        const { BOT_NOISE_TAG, headerValue, isBotNoiseRequestError } = await import('@/lib/bot-noise');
        if (isBotNoiseRequestError(message, { hasActionHeader: headerValue(request.headers, 'next-action') != null })) {
            // Logged, not stored or emailed: unknown Server Action ids come from scanners or stale tabs.
            console.warn(BOT_NOISE_TAG, request.method, String(request.path || '').slice(0, 120), message.slice(0, 160));
            return;
        }
        const digest = (err as any)?.digest;
        await captureError({
            source: 'request',
            message,
            stack,
            route: `${request.method} ${context?.routePath || request.path}`,
            context: { path: request.path, routeType: context?.routeType, routerKind: context?.routerKind, renderSource: context?.renderSource, digest },
        });
    } catch { /* never throw from the error hook */ }
}
