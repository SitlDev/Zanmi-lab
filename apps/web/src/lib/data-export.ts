/**
 * Customer data export (GDPR Art. 15/20, CCPA): pure builders, no DB.
 *
 * The download is a zip with:
 *   - Zanmi-data-report.html  a readable report: account, each companion, memories, letters, conversations by date
 *   - zanmi-data.json         everything, machine-readable (portability)
 *   - README.txt              what's inside and the media retention policy
 *
 * Photos and videos are not included as files: they are kept on our servers for 6 months, then deleted.
 * The export carries their descriptions instead, so nothing private stays in an internal prompt format.
 */
import { plainPhotoMemory } from './chat-history';

export const MEDIA_RETENTION_TEXT =
    'Photos and videos are temporary. They stay on our servers for 6 months after they are created and are then deleted. ' +
    'This export includes a description of each photo and video instead of the files.';

type Row = Record<string, any>;

export type ExportInput = {
    exportedAt: Date;
    user: Row;
    userSettings: Row | null;
    companions: Row[];
    relationshipStates: Row[];
    memories: Row[];
    lore: Row[];
    letters: Row[];
    messages: Row[];
    /** conversation_contexts rows: the running summary, chapters and relationship arc per companion. */
    summaries?: Row[];
    /** memory_facts rows (lib/memory-facts). partner_id null = shared by all companions (name, job, city). */
    facts?: Row[];
    incompleteSections: string[];
};

const PHOTO_TAG_RE = /\[\s*IMAGE[\s:]([\s\S]*?)\]/gi;

/** "[IMAGE: (24 year old woman:1.5), cozy bedroom... | explicit=true]" -> "[Photo: cozy bedroom...]" */
export function readableMessageText(content: string, metadata?: Row | null): string {
    let text = String(content || '')
        .replace(PHOTO_TAG_RE, (_m, desc) => `[Photo: ${plainPhotoMemory(String(desc)) || 'a photo'}]`)
        .replace(/\[\s*VIDEO\s*\]/gi, '[Video]')
        .replace(/\[NEXT\]/g, '\n')
        .trim();
    const meta = metadata || {};
    const hasPhotoNote = /\[Photo:/.test(text);
    if (!hasPhotoNote && (meta.imageUrl || meta.imageDescription)) {
        const d = meta.imageDescription ? String(meta.imageDescription) : meta.imagePrompt ? plainPhotoMemory(String(meta.imagePrompt)) : '';
        text = `${text}${text ? '\n' : ''}[Photo${d ? `: ${d}` : ''}]`;
    }
    if (meta.videoUrl && !/\[Video\]/.test(text)) text = `${text}${text ? '\n' : ''}[Video]`;
    return text;
}

/** Message rows for the JSON: content plus a plain description of any photo/video; internal generation fields dropped. */
export function portableMessage(m: Row): Row {
    const meta = (m.metadata && typeof m.metadata === 'object') ? m.metadata : {};
    const photo = meta.imageUrl || meta.imageDescription || PHOTO_TAG_RE.test(String(m.content || ''));
    PHOTO_TAG_RE.lastIndex = 0;
    return {
        id: m.id,
        companion_id: m.partner_id ?? null,
        role: m.role,
        created_at: m.created_at,
        text: readableMessageText(m.content, meta),
        ...(photo ? { photo_description: meta.imageDescription || null, photo_file: 'not included (photos are deleted after 6 months)' } : {}),
        ...(meta.videoUrl ? { video_file: 'not included (videos are deleted after 6 months)' } : {}),
    };
}

const COMPANION_PRIVATE_KEYS = /^(voice_id|voice_source|voice_fingerprint|avatar_seed|character_sheet_url|locked_appearance|face_closeup_url|custom_avatar_url|avatar_image_url)$/;

export function portableCompanion(c: Row): Row {
    const out: Row = {};
    for (const [k, v] of Object.entries(c || {})) {
        if (COMPANION_PRIVATE_KEYS.test(k)) continue;
        out[k] = v;
    }
    return out;
}

/** Account profile data without embedded images or links to temporary media files. */
export function portableProfile(meta: unknown): Row | null {
    if (!meta || typeof meta !== 'object') return null;
    const walk = (v: any, key = ''): any => {
        if (typeof v === 'string') {
            if (v.startsWith('data:')) return 'image not included';
            if (/^https?:\/\//.test(v) && /(image|photo|selfie|avatar|portrait|video|media|url)/i.test(key)) return 'file not included';
            return v.length > 4000 ? `${v.slice(0, 4000)}…` : v;
        }
        if (Array.isArray(v)) return v.map(x => walk(x, key));
        if (v && typeof v === 'object') {
            const o: Row = {};
            for (const [k, x] of Object.entries(v)) o[k] = walk(x, k);
            return o;
        }
        return v;
    };
    return walk(meta);
}

const groupKey = (r: Row) => (r?.partner_id === undefined || r?.partner_id === null ? 'shared' : String(r.partner_id));

function portableFact(f: Row): Row {
    return {
        fact: f.fact,
        kind: f.kind,
        importance: f.importance,
        first_learned: f.first_seen,
        last_mentioned: f.last_seen,
        status: f.retired_at ? 'no longer current' : 'current',
    };
}

export function buildExportJson(i: ExportInput): Row {
    const byCompanion = (rows: Row[], id: string) => rows.filter(r => groupKey(r) === id);
    const known = new Set(i.companions.map(c => String(c.id)));
    const unassigned = (rows: Row[]) => rows.filter(r => !known.has(groupKey(r)));
    return {
        export_date: i.exportedAt.toISOString(),
        platform: 'Zanmi (zanmi.app)',
        compliance_standard: 'GDPR Articles 15 & 20 / CCPA right to know and data portability',
        media_retention: MEDIA_RETENTION_TEXT,
        account: {
            id: i.user.id, email: i.user.email, name: i.user.name, plan: i.user.plan_id,
            credits: i.user.credits, created_at: i.user.created_at, last_seen_at: i.user.last_seen_at,
            profile: portableProfile(i.user.metadata),
            remembered_by_all_companions: (i.facts || []).filter(f => groupKey(f) === 'shared').map(portableFact),
        },
        settings: i.userSettings,
        companions: i.companions.map(c => {
            const id = String(c.id);
            return {
                profile: portableCompanion(c),
                relationship: byCompanion(i.relationshipStates, id)[0] ?? null,
                memories: byCompanion(i.memories, id),
                lorebook: byCompanion(i.lore, id),
                letters: byCompanion(i.letters, id),
                conversation: byCompanion(i.messages, id).map(portableMessage),
                conversation_summaries: byCompanion(i.summaries || [], id).map(s => ({
                    kind: s.type === 'meta' ? 'relationship_arc' : s.type === 'macro' ? 'chapter' : 'running_summary',
                    chapter: s.type === 'macro' ? s.batch_index : null,
                    messages_covered: s.message_count,
                    text: s.content,
                    updated_at: s.updated_at,
                })),
                remembered_facts: byCompanion(i.facts || [], id).map(portableFact),
            };
        }),
        // Rows saved before companions were tracked separately.
        not_linked_to_a_companion: {
            memories: unassigned(i.memories),
            lorebook: unassigned(i.lore),
            letters: unassigned(i.letters),
            conversation: unassigned(i.messages).map(portableMessage),
        },
        ...(i.incompleteSections.length ? { incomplete_sections: i.incompleteSections } : {}),
    };
}

export function escapeHtml(s: unknown): string {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const fmtDate = (d: unknown) => {
    const t = d ? new Date(String(d)) : null;
    return t && !isNaN(t.getTime()) ? t.toISOString().slice(0, 10) : '';
};
const fmtTime = (d: unknown) => {
    const t = d ? new Date(String(d)) : null;
    return t && !isNaN(t.getTime()) ? t.toISOString().slice(11, 16) + ' UTC' : '';
};

function profileTable(c: Row): string {
    const fields: [string, unknown][] = [
        ['Name', c.name], ['Age', c.age], ['Gender', c.avatar_gender], ['Lives in', c.residence],
        ['Personality', c.temperament], ['Humor', c.humor], ['Style', c.style], ['Career', c.career],
        ['Hobbies', c.hobbies], ['Created', fmtDate(c.created_at)], ['Archived', c.archived_at ? fmtDate(c.archived_at) : ''],
    ];
    return `<table>${fields.filter(([, v]) => v !== null && v !== undefined && v !== '')
        .map(([k, v]) => `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`).join('')}</table>`;
}

function conversationHtml(messages: Row[], companionName: string, userName: string): string {
    if (!messages.length) return '<p class="muted">No messages.</p>';
    let html = '';
    let day = '';
    for (const m of messages) {
        const d = fmtDate(m.created_at);
        if (d !== day) {
            day = d;
            html += `<h4>${escapeHtml(d || 'Undated')}</h4>`;
        }
        const who = m.role === 'user' ? (userName || 'You') : m.role === 'assistant' ? companionName : m.role;
        const text = escapeHtml(readableMessageText(m.content, m.metadata)).replace(/\n/g, '<br>');
        html += `<p class="msg ${m.role === 'user' ? 'me' : 'them'}"><span class="who">${escapeHtml(who)}</span> <span class="time">${escapeHtml(fmtTime(m.created_at))}</span><br>${text}</p>`;
    }
    return html;
}

export function buildReadableReport(i: ExportInput): string {
    const userName = i.user.name || 'You';
    const known = new Set(i.companions.map(c => String(c.id)));
    const sections = i.companions.map(c => {
        const id = String(c.id);
        const name = c.name || 'Companion';
        const mem = i.memories.filter(r => groupKey(r) === id);
        const lore = i.lore.filter(r => groupKey(r) === id);
        const letters = i.letters.filter(r => groupKey(r) === id);
        const msgs = i.messages.filter(r => groupKey(r) === id);
        return `<section><h2>${escapeHtml(name)}</h2>${profileTable(c)}
<h3>What ${escapeHtml(name)} remembers about you (${mem.length})</h3>
${mem.length ? `<ul>${mem.map(r => `<li>${escapeHtml(r.question ? `${r.question}: ${r.answer ?? ''}` : r.answer ?? '')}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}
<h3>Lorebook (${lore.length})</h3>
${lore.length ? `<ul>${lore.map(r => `<li><b>${escapeHtml(r.key)}</b>: ${escapeHtml(r.value)}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}
<h3>Letters (${letters.length})</h3>
${letters.length ? letters.map(r => `<div class="letter"><b>${escapeHtml(r.subject || 'Letter')}</b> <span class="time">${escapeHtml(fmtDate(r.created_at))}, from ${escapeHtml(r.sender || '')}</span><p>${escapeHtml(r.content).replace(/\n/g, '<br>')}</p></div>`).join('') : '<p class="muted">None.</p>'}
<h3>Conversation (${msgs.length} messages)</h3>
${conversationHtml(msgs, name, userName)}</section>`;
    });
    const loose = i.messages.filter(r => !known.has(groupKey(r)));
    const looseMem = i.memories.filter(r => !known.has(groupKey(r)));
    if (loose.length || looseMem.length) {
        sections.push(`<section><h2>Not linked to a specific companion</h2>
<p class="muted">Saved before companions were tracked separately.</p>
${looseMem.length ? `<h3>Memories (${looseMem.length})</h3><ul>${looseMem.map(r => `<li>${escapeHtml(r.question ? `${r.question}: ${r.answer ?? ''}` : r.answer ?? '')}</li>`).join('')}</ul>` : ''}
${loose.length ? `<h3>Conversation (${loose.length} messages)</h3>${conversationHtml(loose, 'Companion', userName)}` : ''}</section>`);
    }
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Your Zanmi data — ${escapeHtml(fmtDate(i.exportedAt))}</title>
<style>
body{font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:820px;margin:32px auto;padding:0 20px;color:#1d1d1f;line-height:1.5}
h1{margin-bottom:4px}h2{margin-top:40px;border-bottom:2px solid #e11d48;padding-bottom:4px}h3{margin-top:24px}h4{margin:20px 0 6px;color:#6e6e73;font-size:13px;text-transform:uppercase;letter-spacing:.05em}
table{border-collapse:collapse}th{text-align:left;padding:3px 16px 3px 0;color:#6e6e73;font-weight:600;vertical-align:top}td{padding:3px 0}
.muted,.time{color:#8e8e93;font-size:13px}.note{background:#fff4f6;border:1px solid #fecdd6;border-radius:10px;padding:12px 14px}
.msg{margin:6px 0;padding:8px 12px;border-radius:12px;max-width:85%}.me{background:#eef2ff;margin-left:auto}.them{background:#f5f5f7}.who{font-weight:600}
.letter{border-left:3px solid #e5e5ea;padding-left:12px;margin:12px 0}@media print{.msg{break-inside:avoid}}
</style></head><body>
<h1>Your Zanmi data</h1>
<p class="muted">Exported ${escapeHtml(i.exportedAt.toISOString().replace('T', ' ').slice(0, 16))} UTC for ${escapeHtml(i.user.email)}</p>
<p class="note">${escapeHtml(MEDIA_RETENTION_TEXT)} The full data is also in <b>zanmi-data.json</b> in this download.${i.incompleteSections.length ? ` Some parts could not be read this time (${escapeHtml(i.incompleteSections.join(', '))}); please export again or contact support@zanmi.app.` : ''}</p>
<h2>Account</h2>
<table><tr><th>Name</th><td>${escapeHtml(i.user.name)}</td></tr><tr><th>Email</th><td>${escapeHtml(i.user.email)}</td></tr>
<tr><th>Plan</th><td>${escapeHtml(i.user.plan_id || 'free')}</td></tr><tr><th>Member since</th><td>${escapeHtml(fmtDate(i.user.created_at))}</td></tr>
<tr><th>Companions</th><td>${i.companions.length}</td></tr><tr><th>Messages</th><td>${i.messages.length}</td></tr></table>
${sections.join('\n')}
</body></html>`;
}

export function buildReadme(i: ExportInput): string {
    return `Your Zanmi data export
Exported: ${i.exportedAt.toISOString()} (UTC)
Account: ${i.user.email}

What's in this download
- Zanmi-data-report.html  Open in any browser. Your account, each companion, what they remember, letters,
                          and your conversations by date. Print or "Save as PDF" from the browser if you like.
- zanmi-data.json         The same data in a machine-readable format you can import elsewhere.

Photos and videos
${MEDIA_RETENTION_TEXT}

Questions or corrections: support@zanmi.app
`;
}
