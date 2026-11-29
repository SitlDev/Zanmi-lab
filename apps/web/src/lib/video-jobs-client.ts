/**
 * Client side of background video jobs: start a job, then watch it until the clip
 * is ready. The server also writes the result onto the chat message, so a job that
 * finishes while the app is closed shows up from history; resumeVideoJobs() picks
 * up any job still in progress when the chat loads.
 */
import { useChatStore } from '@/hooks/useChatStore';

const watching = new Set<string>();
const POLL_MS = 6000;
const MAX_WATCH_MS = 20 * 60 * 1000;

export async function startVideoJob(params: {
    imageUrl?: string | null;
    scene?: string;      // the source photo's description; the server builds the motion prompt from it
    explicit?: boolean;  // the source photo was explicit (uses the video_motion_explicit block if set)
    prompt?: string;
    messageId?: string | null; // DB id of the chat message the clip belongs to
}): Promise<{ success: boolean; jobId?: string; error?: string }> {
    try {
        const res = await fetch('/api/chat/video', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(params),
        });
        const data = await res.json().catch(() => null);
        if (!data) return { success: false, error: 'Could not start the video right now. Please try again.' };
        return data;
    } catch {
        return { success: false, error: 'Could not start the video right now. Please try again.' };
    }
}

/** Polls a job and updates the chat bubble when the clip is ready or the job fails. */
export function watchVideoJob(jobId: string, localMessageId: string): void {
    if (watching.has(jobId)) return;
    watching.add(jobId);
    const startedAt = Date.now();

    const tick = async () => {
        try {
            const res = await fetch(`/api/chat/video/jobs/${jobId}`, { credentials: 'include' });
            if (res.status === 404 || res.status === 401) {
                watching.delete(jobId);
                useChatStore.getState().updateMessageMetadata(localMessageId, { isGeneratingVideo: false });
                return;
            }
            const data = await res.json().catch(() => null);
            const job = data?.job;
            if (job?.status === 'succeeded' && job.videoUrl) {
                watching.delete(jobId);
                useChatStore.getState().updateMessageMetadata(localMessageId, { videoUrl: job.videoUrl, isGeneratingVideo: false });
                return;
            }
            if (job?.status === 'failed') {
                watching.delete(jobId);
                useChatStore.getState().updateMessageMetadata(localMessageId, { isGeneratingVideo: false, videoError: job.error });
                return;
            }
        } catch {
            // Network blip — keep polling.
        }
        if (Date.now() - startedAt > MAX_WATCH_MS) {
            watching.delete(jobId);
            useChatStore.getState().updateMessageMetadata(localMessageId, { isGeneratingVideo: false });
            return;
        }
        setTimeout(tick, POLL_MS);
    };
    setTimeout(tick, POLL_MS);
}

/** After history loads: show a spinner and resume watching any video still being made. */
export function resumeVideoJobs(): void {
    const { messages, updateMessageMetadata } = useChatStore.getState();
    for (const m of messages) {
        const meta: any = m.metadata || {};
        if (meta.videoJobId && !meta.videoUrl && !meta.videoError && meta.videoStatus !== 'failed' && !watching.has(meta.videoJobId)) {
            updateMessageMetadata(m.id, { isGeneratingVideo: true });
            watchVideoJob(meta.videoJobId, m.id);
        }
    }
}
