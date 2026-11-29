/** Node-only hooks: process handlers + console.error tap for hot-spot prefixes. Idempotent. */
import { shouldCaptureConsole } from './core';
import { captureError, errorFrom } from './index';

export function installErrorCapture() {
    const g = globalThis as any;
    if (g.__zanmiErrorCaptureInstalled) return;
    g.__zanmiErrorCaptureInstalled = true;

    process.on('unhandledRejection', (reason) => {
        const { message, stack } = errorFrom(reason);
        void captureError({ source: 'unhandledRejection', message, stack });
    });
    process.on('uncaughtExceptionMonitor', (err) => {
        const { message, stack } = errorFrom(err);
        void captureError({ source: 'uncaughtException', message, stack });
    });

    const original = console.error.bind(console);
    g.__zanmiRawConsoleError = original;
    console.error = (...args: any[]) => {
        original(...args);
        try {
            if (!shouldCaptureConsole(args[0])) return;
            const err = args.find(a => a instanceof Error) as Error | undefined;
            const message = args.map(a => (a instanceof Error ? a.message : typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })())).join(' ');
            void captureError({ source: 'console', message, stack: err?.stack });
        } catch { /* never break logging */ }
    };
}
