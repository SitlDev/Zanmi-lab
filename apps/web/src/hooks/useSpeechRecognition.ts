import { useState, useCallback, useRef, useEffect } from 'react';
import { transcribeAudioChunk } from '../actions/voice';

interface SpeechRecognitionOptions {
    onResult: (transcript: string) => void;
    onInterim?: (transcript: string) => void;
    onEnd?: () => void;
    onError?: (error: string) => void;
    language?: string;
    continuous?: boolean;
    isPaused?: boolean; // When true, VAD is frozen but mic stream stays alive
}

export function useSpeechRecognition({
    onResult,
    onError,
    isPaused = false,
}: SpeechRecognitionOptions) {
    const [isListening, setIsListening] = useState(false);
    const [interimTranscript, setInterimTranscript] = useState('');

    const isSupported = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

    // Persistent mic infrastructure — never torn down while overlay is open
    const streamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const rafRef = useRef<number | null>(null);

    // Per-utterance recording state
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    // VAD state
    const isSpeakingRef = useRef(false);
    const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
    const voiceFrameCountRef = useRef(0);    // consecutive frames above threshold
    const recordingStartRef = useRef<number>(0); // when current recording began
    const lastFrameTimeRef = useRef<number>(0);  // for throttling rAF to ~20fps

    // VAD tuning constants
    const VAD_THRESHOLD = 30;        // energy level to count as voice (0-255)
    const VOICE_FRAMES_NEEDED = 3;   // consecutive frames required before recording starts
    const SILENCE_MS = 700;          // ms of silence before submitting
    const MIN_RECORDING_MS = 400;    // ignore recordings shorter than this (noise bursts)
    const FRAME_INTERVAL_MS = 50;    // ~20fps VAD sampling rate

    // Use ref for isPaused so the rAF loop always sees the latest value without re-creating
    const isPausedRef = useRef(isPaused);
    useEffect(() => {
        const wasPaused = isPausedRef.current;
        isPausedRef.current = isPaused;

        if (isPaused && !wasPaused) {
            // AI started speaking — flush any in-progress utterance cleanly
            if (silenceTimerRef.current) {
                clearTimeout(silenceTimerRef.current);
                silenceTimerRef.current = null;
            }
            isSpeakingRef.current = false;
            setInterimTranscript('');
            if (mediaRecorderRef.current?.state === 'recording') {
                mediaRecorderRef.current.stop(); // triggers onstop → submits audio
            }
        }
    }, [isPaused]);

    const handleAudioData = useCallback(async (blob: Blob, durationMs: number) => {
        // Ignore noise bursts shorter than minimum speech duration
        if (blob.size < 1500 || durationMs < MIN_RECORDING_MS) {
            console.debug(`[VAD] Skipped short clip: ${durationMs}ms, ${blob.size}b`);
            return;
        }

        try {
            setInterimTranscript('Processing...');
            const formData = new FormData();
            formData.append('file', blob, 'audio.webm');

            const result = await transcribeAudioChunk(formData);
            if (result.success && result.text?.trim()) {
                onResult(result.text.trim());
            } else if (!result.success) {
                // Silently log — don't surface minor errors (empty speech, background noise)
                console.warn('[STT]', result.error);
            }
        } catch (err) {
            console.error('[STT] Unexpected error:', err);
        } finally {
            setInterimTranscript('');
        }
    }, [onResult]);

    const startNewRecorder = useCallback((stream: MediaStream) => {
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : 'audio/webm';

        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (e) => {
            if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };

        recorder.onstop = () => {
            const durationMs = Date.now() - recordingStartRef.current;
            if (audioChunksRef.current.length > 0) {
                const blob = new Blob(audioChunksRef.current, { type: mimeType });
                handleAudioData(blob, durationMs);
            }
            audioChunksRef.current = [];

            // Prepare a fresh recorder ready for the next utterance
            if (streamRef.current?.active) {
                startNewRecorder(streamRef.current);
            }
        };
    }, [handleAudioData]);

    // rAF-based VAD loop — throttled to ~20fps to reduce CPU usage
    const vadLoop = useCallback((timestamp: number) => {
        if (!analyserRef.current || !streamRef.current?.active) return;

        // Throttle: only process every FRAME_INTERVAL_MS
        if (timestamp - lastFrameTimeRef.current < FRAME_INTERVAL_MS) {
            rafRef.current = requestAnimationFrame(vadLoop);
            return;
        }
        lastFrameTimeRef.current = timestamp;

        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;

        if (!isPausedRef.current) {
            if (average > VAD_THRESHOLD) {
                voiceFrameCountRef.current += 1;

                // Require VOICE_FRAMES_NEEDED consecutive frames before committing to speech
                if (!isSpeakingRef.current && voiceFrameCountRef.current >= VOICE_FRAMES_NEEDED) {
                    isSpeakingRef.current = true;
                    recordingStartRef.current = Date.now();
                    setInterimTranscript('...');
                    if (mediaRecorderRef.current?.state === 'inactive') {
                        mediaRecorderRef.current.start();
                    }
                }
                // Cancel any pending silence timer — user is still speaking
                if (silenceTimerRef.current) {
                    clearTimeout(silenceTimerRef.current);
                    silenceTimerRef.current = null;
                }
            } else {
                voiceFrameCountRef.current = 0; // reset debounce on any quiet frame

                if (isSpeakingRef.current && !silenceTimerRef.current) {
                    silenceTimerRef.current = setTimeout(() => {
                        isSpeakingRef.current = false;
                        silenceTimerRef.current = null;
                        if (mediaRecorderRef.current?.state === 'recording') {
                            mediaRecorderRef.current.stop();
                        }
                    }, SILENCE_MS);
                }
            }
        } else {
            // Paused (AI speaking) — reset debounce so we start fresh when unpaused
            voiceFrameCountRef.current = 0;
        }

        rafRef.current = requestAnimationFrame(vadLoop);
    }, []);

    // Full teardown — only called on mute toggle or overlay close
    const stop = useCallback(() => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

        if (mediaRecorderRef.current?.state !== 'inactive') {
            mediaRecorderRef.current?.stop();
        }
        mediaRecorderRef.current = null;

        if (audioContextRef.current) {
            audioContextRef.current.close().catch(() => {});
            audioContextRef.current = null;
        }

        if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop());
            streamRef.current = null;
        }

        isSpeakingRef.current = false;
        setIsListening(false);
        setInterimTranscript('');
    }, []);

    // Start the persistent mic stream — called once when overlay opens
    const start = useCallback(async () => {
        if (!isSupported) {
            onError?.('Microphone not supported');
            return;
        }
        if (streamRef.current?.active) return; // already running

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            const audioCtx = new window.AudioContext();
            audioContextRef.current = audioCtx;

            const source = audioCtx.createMediaStreamSource(stream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 512;
            analyser.smoothingTimeConstant = 0.1;
            source.connect(analyser);
            analyserRef.current = analyser;

            startNewRecorder(stream);
            setIsListening(true);
            rafRef.current = requestAnimationFrame(vadLoop);
        } catch (err: any) {
            console.error('[Mic]', err);
            onError?.('Failed to access microphone');
        }
    }, [isSupported, startNewRecorder, vadLoop, onError]);

    // Cleanup on unmount
    useEffect(() => () => { stop(); }, [stop]);

    return { start, stop, isListening, interimTranscript, isSupported };
}
