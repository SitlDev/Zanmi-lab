/**
 * Time Context Utility
 * --------------------
 * Provides accurate, timezone-aware time data for both the AI partner and the user.
 * Used to give the AI genuine situational awareness: what time of day it is for each
 * party, what that implies behaviorally, and how long it has been since the last chat.
 */

export interface TimeContext {
    /** ISO 8601 wall-clock timestamp (UTC) */
    nowUTC: string;

    /** Partner's local time string (e.g. "Tuesday, March 30 · 11:45 PM") */
    partnerLocalTime: string;
    /** Partner's IANA timezone (e.g. "America/New_York") */
    partnerTimezone: string;
    /** Friendly period of day for the partner ("morning" | "afternoon" | "evening" | "night" | "late night") */
    partnerPeriod: TimePeriod;

    /** User's local time string */
    userLocalTime: string;
    /** User's IANA timezone */
    userTimezone: string;
    /** Friendly period of day for the user */
    userPeriod: TimePeriod;

    /** Hours elapsed since the last recorded interaction (null if no previous interaction) */
    hoursSinceLastInteraction: number | null;

    /** Pre-written behavioral hint for the system prompt */
    behavioralHint: string;
}

export type TimePeriod = 'morning' | 'afternoon' | 'evening' | 'night' | 'late night';

const PERIOD_LABELS: Record<TimePeriod, { label: string; hours: [number, number] }> = {
    'morning':    { label: 'morning',    hours: [6,  12] },
    'afternoon':  { label: 'afternoon',  hours: [12, 18] },
    'evening':    { label: 'evening',    hours: [18, 22] },
    'night':      { label: 'night',      hours: [22, 24] },
    'late night': { label: 'late night', hours: [0,   6] },
};

/**
 * Returns the period of day for a given hour (0-23).
 */
export function getPeriodFromHour(hour: number): TimePeriod {
    if (hour >= 6  && hour < 12) return 'morning';
    if (hour >= 12 && hour < 18) return 'afternoon';
    if (hour >= 18 && hour < 22) return 'evening';
    if (hour >= 22)              return 'night';
    return 'late night'; // 0-5
}

/**
 * Formats a Date object as a friendly local time string for the given IANA timezone.
 * Example: "Tuesday, March 30 · 11:45 PM"
 */
function formatLocalTime(date: Date, timezone: string): string {
    try {
        const day = date.toLocaleDateString('en-US', {
            weekday: 'long', month: 'long', day: 'numeric',
            timeZone: timezone
        });
        const time = date.toLocaleTimeString('en-US', {
            hour: '2-digit', minute: '2-digit',
            timeZone: timezone
        });
        return `${day} · ${time}`;
    } catch {
        // Fallback if timezone is invalid
        return date.toLocaleString('en-US');
    }
}

/**
 * Gets the numeric hour (0-23) in the given IANA timezone.
 */
export function getHourInTimezone(date: Date, timezone: string): number {
    try {
        const hourStr = date.toLocaleString('en-US', {
            hour: 'numeric', hour12: false,
            timeZone: timezone
        });
        return parseInt(hourStr, 10) % 24;
    } catch {
        return date.getHours();
    }
}

/**
 * Generates a behavioral hint for the system prompt based on the time-of-day
 * context for both the AI and the user.
 */
function buildBehavioralHint(
    partnerPeriod: TimePeriod,
    userPeriod: TimePeriod,
    partnerName: string,
    userName: string
): string {
    const parts: string[] = [];

    // Partner's time-of-day tone
    const partnerCues: Record<TimePeriod, string> = {
        'morning':    `It is morning for you — you may be just waking up, having coffee, starting your day. Energy is building.`,
        'afternoon':  `It is your afternoon — you are mid-day, possibly busy or taking a break. Texts will be somewhat brief.`,
        'evening':    `It is your evening — day is winding down. You may be home, relaxed, more open for deeper conversation.`,
        'night':      `It is night for you — getting ready for sleep. Replies may be slower, warmer, quieter in tone.`,
        'late night': `It is late night / early hours for you — you may be tired or in a reflective mood. Keep replies gentle and brief.`,
    };
    parts.push(partnerCues[partnerPeriod]);

    // User's time-of-day — guide the AI on what to expect from them
    const userCues: Record<TimePeriod, string> = {
        'morning':    `${userName} is in their morning — they may be rushing or just waking up. Keep it light.`,
        'afternoon':  `${userName} is in their afternoon — likely at work or busy. Don't expect long replies.`,
        'evening':    `${userName} is in their evening — they are relaxing. More available mentally.`,
        'night':      `${userName} is messaging you at night — they chose to reach out before sleep. That's meaningful.`,
        'late night': `${userName} is up very late — check in gently. Don't start anything heavy unless they lead.`,
    };
    parts.push(userCues[userPeriod]);

    // Cross-timezone note if they're significantly apart
    const periodOrder: TimePeriod[] = ['late night', 'morning', 'afternoon', 'evening', 'night'];
    const pIdx = periodOrder.indexOf(partnerPeriod);
    const uIdx = periodOrder.indexOf(userPeriod);
    if (Math.abs(pIdx - uIdx) >= 2) {
        parts.push(`Note: You and ${userName} are in significantly different parts of the day. Acknowledge this naturally if it comes up.`);
    }

    return parts.join(' ');
}

/**
 * Main export — call this at the top of sendMessage to build a rich, accurate
 * time context to pass to the system prompt.
 *
 * @param partnerTimezone  IANA timezone for the AI partner (e.g. "America/New_York")
 * @param userTimezone     IANA timezone for the user  (e.g. "America/Los_Angeles")
 * @param partnerName      AI's name (for behavioral hints)
 * @param userName         User's name (for behavioral hints)
 * @param lastInteractionISO  ISO string of the last recorded interaction timestamp
 */
export function buildTimeContext(
    partnerTimezone: string,
    userTimezone: string,
    partnerName: string,
    userName: string,
    lastInteractionISO?: string | null,
): TimeContext {
    const now = new Date();

    const safePartnerTz = isValidTimezone(partnerTimezone) ? partnerTimezone : 'UTC';
    const safeUserTz    = isValidTimezone(userTimezone)    ? userTimezone    : 'UTC';

    const partnerHour  = getHourInTimezone(now, safePartnerTz);
    const userHour     = getHourInTimezone(now, safeUserTz);
    const partnerPeriod = getPeriodFromHour(partnerHour);
    const userPeriod    = getPeriodFromHour(userHour);

    let hoursSinceLastInteraction: number | null = null;
    if (lastInteractionISO) {
        const last = new Date(lastInteractionISO).getTime();
        if (!isNaN(last)) {
            hoursSinceLastInteraction = (now.getTime() - last) / (1000 * 60 * 60);
        }
    }

    return {
        nowUTC: now.toISOString(),
        partnerLocalTime:  formatLocalTime(now, safePartnerTz),
        partnerTimezone:   safePartnerTz,
        partnerPeriod,
        userLocalTime:     formatLocalTime(now, safeUserTz),
        userTimezone:      safeUserTz,
        userPeriod,
        hoursSinceLastInteraction,
        behavioralHint:    buildBehavioralHint(partnerPeriod, userPeriod, partnerName, userName),
    };
}

/**
 * Detects the user's IANA timezone from the browser's Intl API.
 * Returns 'UTC' as a safe fallback.
 */
export function detectUserTimezone(): string {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
        return 'UTC';
    }
}

/**
 * Validates that a timezone string is a valid IANA timezone.
 */
export function isValidTimezone(tz: string): boolean {
    if (!tz || typeof tz !== 'string') return false;
    try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
    } catch {
        return false;
    }
}

/**
 * Returns a minimal time-of-day greeting prefix appropriate for the given period.
 * Used for re-opening a conversation after a gap.
 * e.g. "Good morning" / "Hey" (neutral) / "Up late?"
 */
export function getTimeGreeting(period: TimePeriod): string {
    const greetings: Record<TimePeriod, string[]> = {
        'morning':    ['Good morning', 'Morning'],
        'afternoon':  ['Hey', 'Hi'],
        'evening':    ['Evening', 'Hey'],
        'night':      ['Hey, you okay?', 'Up late?', 'Shouldn\'t you be asleep?'],
        'late night': ['Hey... it\'s late', 'Up already?', 'You okay?'],
    };
    const opts = greetings[period];
    return opts[Math.floor(Math.random() * opts.length)];
}

const CITY_TIMEZONE_MAP: Record<string, string> = {
    // North America - East
    'new york': 'America/New_York',
    'nyc': 'America/New_York',
    'boston': 'America/New_York',
    'miami': 'America/New_York',
    'washington': 'America/New_York',
    'philadelphia': 'America/New_York',
    'atlanta': 'America/New_York',
    'toronto': 'America/New_York',
    'montreal': 'America/New_York',
    'detroit': 'America/New_York',
    'orlando': 'America/New_York',
    'charlotte': 'America/New_York',
    'pittsburgh': 'America/New_York',

    // North America - Central
    'chicago': 'America/Chicago',
    'dallas': 'America/Chicago',
    'houston': 'America/Chicago',
    'austin': 'America/Chicago',
    'new orleans': 'America/Chicago',
    'nashville': 'America/Chicago',
    'minneapolis': 'America/Chicago',
    'st. louis': 'America/Chicago',
    'kansas city': 'America/Chicago',
    'winnipeg': 'America/Chicago',
    'mexico city': 'America/Mexico_City',

    // North America - Mountain
    'denver': 'America/Denver',
    'phoenix': 'America/Phoenix',
    'salt lake city': 'America/Denver',
    'albuquerque': 'America/Denver',
    'calgary': 'America/Edmonton',

    // North America - Pacific
    'los angeles': 'America/Los_Angeles',
    'la': 'America/Los_Angeles',
    'san francisco': 'America/Los_Angeles',
    'sf': 'America/Los_Angeles',
    'seattle': 'America/Los_Angeles',
    'vancouver': 'America/Vancouver',
    'portland': 'America/Los_Angeles',
    'las vegas': 'America/Los_Angeles',
    'san diego': 'America/Los_Angeles',
    'san jose': 'America/Los_Angeles',

    // Europe - Western/Central
    'london': 'Europe/London',
    'dublin': 'Europe/Dublin',
    'edinburgh': 'Europe/London',
    'paris': 'Europe/Paris',
    'berlin': 'Europe/Berlin',
    'munich': 'Europe/Berlin',
    'frankfurt': 'Europe/Berlin',
    'rome': 'Europe/Rome',
    'milan': 'Europe/Rome',
    'madrid': 'Europe/Madrid',
    'barcelona': 'Europe/Madrid',
    'amsterdam': 'Europe/Amsterdam',
    'brussels': 'Europe/Brussels',
    'vienna': 'Europe/Vienna',
    'zurich': 'Europe/Zurich',
    'geneva': 'Europe/Zurich',
    'copenhagen': 'Europe/Copenhagen',
    'oslo': 'Europe/Oslo',
    'stockholm': 'Europe/Stockholm',
    'prague': 'Europe/Prague',
    'budapest': 'Europe/Budapest',
    'warsaw': 'Europe/Warsaw',
    'lisbon': 'Europe/Lisbon',

    // Europe - Eastern
    'athens': 'Europe/Athens',
    'helsinki': 'Europe/Helsinki',
    'kyiv': 'Europe/Kyiv',
    'bucharest': 'Europe/Bucharest',
    'istanbul': 'Europe/Istanbul',
    'moscow': 'Europe/Moscow',

    // Asia & Oceania
    'tokyo': 'Asia/Tokyo',
    'kyoto': 'Asia/Tokyo',
    'osaka': 'Asia/Tokyo',
    'seoul': 'Asia/Seoul',
    'beijing': 'Asia/Shanghai',
    'shanghai': 'Asia/Shanghai',
    'hong kong': 'Asia/Hong_Kong',
    'singapore': 'Asia/Singapore',
    'bangkok': 'Asia/Bangkok',
    'sydney': 'Australia/Sydney',
    'melbourne': 'Australia/Melbourne',
    'brisbane': 'Australia/Brisbane',
    'perth': 'Australia/Perth',
    'auckland': 'Pacific/Auckland',
    'wellington': 'Pacific/Auckland',
    'dubai': 'Asia/Dubai',
    'mumbai': 'Asia/Kolkata',
    'delhi': 'Asia/Kolkata',
    'bangalore': 'Asia/Kolkata',
};

/**
 * Resolves a city/country location name to a standard IANA timezone name.
 * Guarantees a valid IANA timezone string is returned (never invalid strings like "USA").
 */
export function getTimezoneFromLocation(location: string, fallbackTimezone: string = 'UTC'): string {
    const safeFallback = isValidTimezone(fallbackTimezone) ? fallbackTimezone : 'UTC';
    if (!location || typeof location !== 'string') return safeFallback;
    
    const trimmed = location.trim();
    if (isValidTimezone(trimmed)) {
        return trimmed;
    }
    
    const normalized = trimmed.toLowerCase();
    
    // Check direct matching or if city is substring of location (e.g. "Seattle, WA" contains "seattle")
    for (const [city, tz] of Object.entries(CITY_TIMEZONE_MAP)) {
        if (normalized.includes(city)) {
            return tz;
        }
    }
    
    // Check common state codes/names or country hints
    if (/\b(usa|us|united states|america)\b/i.test(normalized)) {
        const userTz = detectUserTimezone();
        return isValidTimezone(userTz) ? userTz : 'America/New_York';
    }
    if (/\b(canada)\b/i.test(normalized)) return 'America/Toronto';
    if (/\b(mexico)\b/i.test(normalized)) return 'America/Mexico_City';
    if (/\b(brazil)\b/i.test(normalized)) return 'America/Sao_Paulo';
    if (/\b(india)\b/i.test(normalized)) return 'Asia/Kolkata';
    if (/\b(china)\b/i.test(normalized)) return 'Asia/Shanghai';
    if (/\b(ny|new york|fl|florida|ma|massachusetts|ga|georgia|pa|pennsylvania|nc|north carolina)\b/i.test(normalized)) {
        return 'America/New_York';
    }
    if (/\b(il|illinois|tx|texas|la|louisiana|tn|tennessee|mn|minnesota)\b/i.test(normalized)) {
        return 'America/Chicago';
    }
    if (/\b(co|colorado|az|arizona|ut|utah|nm|new mexico|wy|wyoming)\b/i.test(normalized)) {
        return 'America/Denver';
    }
    if (/\b(ca|california|wa|washington|or|oregon|nv|nevada)\b/i.test(normalized)) {
        return 'America/Los_Angeles';
    }
    if (/\b(uk|united kingdom|england|ireland)\b/i.test(normalized)) {
        return 'Europe/London';
    }
    if (/\b(france|germany|italy|spain|netherlands|belgium|switzerland|austria)\b/i.test(normalized)) {
        return 'Europe/Paris';
    }
    if (/\b(japan)\b/i.test(normalized)) {
        return 'Asia/Tokyo';
    }
    if (/\b(australia)\b/i.test(normalized)) {
        return 'Australia/Sydney';
    }
    if (/\b(new zealand)\b/i.test(normalized)) {
        return 'Pacific/Auckland';
    }

    return safeFallback;
}
