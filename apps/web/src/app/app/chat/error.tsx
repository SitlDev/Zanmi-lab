'use client';

import { useEffect } from 'react';

export default function ChatError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error('Chat boundary caught error:', error);
    }, [error]);

    return (
        <div className="flex-1 flex flex-col items-center justify-center bg-bg-primary text-text-primary p-4">
            <h2 className="text-xl font-semibold mb-4">Something went wrong in the chat</h2>
            <div className="bg-bg-secondary p-4 rounded-xl text-sm mb-6 max-w-md break-words text-accent-red">
                {error.message || 'Unknown error occurred'}
            </div>
            <button
                onClick={() => reset()}
                className="px-4 py-2 bg-accent-primary text-white rounded-xl font-medium"
            >
                Try again
            </button>
        </div>
    );
}
