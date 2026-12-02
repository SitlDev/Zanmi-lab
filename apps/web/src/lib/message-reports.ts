/** Report reasons shown to users (labels) and stored (ids). Pure, shared by UI, server and tests. */
export const REPORT_REASONS = [
    { id: 'sexual', label: 'Sexual or inappropriate' },
    { id: 'harmful', label: 'Harmful or dangerous' },
    { id: 'self_harm', label: 'About self-harm' },
    { id: 'hateful', label: 'Hateful or offensive' },
    { id: 'harassment', label: 'Rude or harassing' },
    { id: 'false_info', label: 'False or misleading' },
    { id: 'other', label: 'Something else' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['id'];
export const REPORT_NOTE_MAX = 500;
export const REPORT_CONTENT_MAX = 4000;

export function isReportReason(v: unknown): v is ReportReason {
    return typeof v === 'string' && REPORT_REASONS.some((r) => r.id === v);
}

/** Cleans a report before it's stored. Returns null when it can't be accepted. */
export function normalizeReport(input: { reason?: unknown; note?: unknown; content?: unknown; messageId?: unknown; imageUrl?: unknown }) {
    if (!isReportReason(input.reason)) return null;
    const content = typeof input.content === 'string' ? input.content.trim().slice(0, REPORT_CONTENT_MAX) : '';
    const imageUrl = typeof input.imageUrl === 'string' && /^https?:\/\//.test(input.imageUrl) ? input.imageUrl.slice(0, 1000) : null;
    if (!content && !imageUrl) return null;
    const note = typeof input.note === 'string' ? input.note.replace(/\s+/g, ' ').trim().slice(0, REPORT_NOTE_MAX) : '';
    const messageId = typeof input.messageId === 'string' && /^[0-9a-f-]{8,64}$/i.test(input.messageId) ? input.messageId : null;
    return { reason: input.reason, note: note || null, content: content || '(photo)', messageId, imageUrl };
}
