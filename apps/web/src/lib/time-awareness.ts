/**
 * Server-side sense of time for the companion.
 * "Now" in the user's saved timezone (IP/client fallback), the gap since the user's last message in
 * plain words, time of day and weekday, packed into one prompt block with usage guidance.
 */
import { getHourInTimezone, getPeriodFromHour, isValidTimezone } from '@/utils/timeContext';

/** Saved users.timezone → initial_timezone → IP-derived (metadata.last_timezone) → client → UTC. */
export function resolveUserTimezone(...candidates: Array<string | null | undefined>): string {
    for (const c of candidates) {
        if (c && typeof c === 'string' && c !== 'Unknown' && isValidTimezone(c)) return c;
    }
    return 'UTC';
}

function dayKey(d: Date, tz: string): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** Calendar days between two instants in tz (0 = same local day). */
export function localDaysApart(earlier: Date, later: Date, tz: string): number {
    const a = Date.parse(dayKey(earlier, tz) + 'T00:00:00Z');
    const b = Date.parse(dayKey(later, tz) + 'T00:00:00Z');
    return Math.round((b - a) / 86400000);
}

/** Plain-words gap since the user's last message, or null when there is no earlier message. */
export function describeGap(last: Date | null, now: Date, tz: string): string | null {
    if (!last || isNaN(last.getTime())) return null;
    const mins = Math.max(0, (now.getTime() - last.getTime()) / 60000);
    if (mins < 10) return 'you were just talking a few minutes ago';
    if (mins < 60) return 'you talked less than an hour ago';
    const days = localDaysApart(last, now, tz);
    const lastPeriod = getPeriodFromHour(getHourInTimezone(last, tz));
    if (days === 0) {
        const hrs = Math.round(mins / 60);
        if (hrs < 3) return 'you talked a couple of hours ago';
        return `you talked earlier this ${lastPeriod === 'late night' || lastPeriod === 'night' ? 'night' : lastPeriod}`;
    }
    if (days === 1) {
        if (lastPeriod === 'night' || lastPeriod === 'late night' || lastPeriod === 'evening') return 'you last talked last night';
        return 'you last talked yesterday';
    }
    if (days < 7) return `it's been ${days} days since you last talked`;
    if (days < 14) return "it's been over a week since you last talked";
    if (days < 60) return `it's been about ${Math.round(days / 7)} weeks since you last talked`;
    return "it's been a long time (over a month) since you last talked";
}

export function formatLocalNow(now: Date, tz: string): { weekday: string; date: string; time: string } {
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(now);
    const date = new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'long', day: 'numeric', year: 'numeric' }).format(now);
    const time = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(now);
    return { weekday, date, time };
}

export interface TimeAwarenessInput {
    now?: Date;
    userTimezone: string;
    lastUserMessageAt: Date | null;
    userName?: string;
}

export interface TimeAwareness {
    block: string;
    hoursSinceLastUserMessage: number | null;
    gapText: string | null;
    isFirstReplyAfterGap: boolean;
}

/** Threshold for actively acknowledging a gap. */
export const GAP_MENTION_HOURS = 6;

export function buildTimeAwareness(input: TimeAwarenessInput): TimeAwareness {
    const now = input.now || new Date();
    const tz = resolveUserTimezone(input.userTimezone);
    const name = input.userName || 'they';
    const { weekday, date, time } = formatLocalNow(now, tz);
    const period = getPeriodFromHour(getHourInTimezone(now, tz));
    const gapText = describeGap(input.lastUserMessageAt, now, tz);
    const hours = input.lastUserMessageAt ? (now.getTime() - input.lastUserMessageAt.getTime()) / 3600000 : null;
    const isFirstReplyAfterGap = hours !== null && hours >= GAP_MENTION_HOURS;

    const lines = [
        '## SENSE OF TIME',
        `- For ${name} it is ${weekday}, ${date}, ${time} (${period}, ${tz}).`,
        gapText ? `- Since ${name}'s previous message: ${gapText}.` : `- This is your first conversation with ${name}.`,
        isFirstReplyAfterGap
            ? `- This is your first reply after a gap. You may acknowledge it once, warmly and briefly (e.g. "hey, it's been a few days, I missed you"), if it fits.`
            : `- No need to mention the gap. Do not bring up how long it has been in this reply.`,
        '- Use time naturally, like a real person: greetings that fit the time of day, the weekday, or the weekend. Do not mention the time or date in every message.',
        `- Never guilt-trip ${name} about being away, and never invent what ${name} was doing while away. Ask instead if curious.`,
    ];
    return { block: lines.join('\n'), hoursSinceLastUserMessage: hours, gapText, isFirstReplyAfterGap };
}
