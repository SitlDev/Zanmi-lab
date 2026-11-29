/**
 * Calculates a realistic chat reply delay by modelling three human phases:
 *   1. Reading the incoming message
 *   2. Formulating a response
 *   3. Typing it out
 *
 * Based on average human messaging speed (~40–50 WPM observable rate) with
 * natural variance and emotion-weighted think time.
 *
 * Voice / whisper mode returns 0 — TTS audio handles pacing in that context.
 */
export function calculateReplyDelay(
    userMessage: string,
    reply: string,
    ctx: { whisper_mode?: boolean; mood?: string; isFastTyping?: boolean }
): number {
    // Voice / whisper chat → immediate delivery, let TTS do the pacing
    if (ctx.whisper_mode) return 0;

    const factor = ctx.isFastTyping ? 0.25 : 0.5;

    // ── Phase 1: Read ──────────────────────────────────────────────────────
    const userWords = Math.max(1, userMessage.trim().split(/\s+/).length);
    const readWpm = (450 + Math.random() * 150) / factor;
    const readMs = Math.min(1000, Math.max(150, (userWords / readWpm) * 60_000));

    // ── Phase 2: Think ─────────────────────────────────────────────────────
    // Formulation time scales with response word count as a complexity proxy
    const replyWords = Math.max(1, reply.trim().split(/\s+/).length);
    const thinkBase =
        replyWords < 10 ? 200 :   
            replyWords < 20 ? 450 :   
                replyWords < 35 ? 800 :   
                    1200;    

    // Emotionally-weighted states surface the right words more slowly
    const emotionMs = ['hurt', 'defensive', 'vulnerable'].includes(ctx.mood ?? '')
        ? 200 + Math.random() * 200
        : 0;

    const thinkMs = (thinkBase + emotionMs + Math.random() * 300) * factor;

    // ── Phase 3: Type ──────────────────────────────────────────────────────
    // Observable chat typing rate is now 2x faster
    const effectiveRate =
        18 + Math.log(Math.max(reply.length, 1)) * 4 + (Math.random() - 0.5) * 4;
    const typeMs = ((reply.length / effectiveRate) * 1000) * factor;

    // ── Phase 4: Natural pauses ────────────────────────────────────────────
    const pauses = Math.floor(reply.length / 80);
    const pauseMs = pauses * (150 + Math.random() * 200) * factor;

    const totalMs = readMs + thinkMs + typeMs + pauseMs;

    // Cap at 6 seconds to prevent user frustration while still feeling like a real text message
    return Math.min(Math.round(totalMs), 6000);
}
