"use client";

import React, { useMemo, useState } from 'react';
import {
    Users, TrendingUp, Percent, Video, ImageIcon, Megaphone, HardDrive,
    ArrowUpRight, AlertCircle, CheckCircle, Database, MessageSquare, ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AdminOverviewData, AdminMetaAds } from '@/actions/admin';

// Soft Light palette (validated: violet + coral pass CVD/contrast on white).
const VIOLET = '#6d4ae8';
const CORAL = '#e8604f';

type NavTarget = 'users' | 'revenue' | 'subscriptions' | 'visits' | 'media' | 'system';

interface Props {
    stats: any;
    revenue: any;
    visitsStats: any;
    overview: AdminOverviewData | null;
    metaAds?: AdminMetaAds | null;
    onRefreshMetaAds?: () => void;
    refreshingMetaAds?: boolean;
    dbHealth: any;
    walletsHeadline?: string;
    walletsNeedAttention?: boolean;
    onNavigate: (tab: NavTarget) => void;
}

const money = (n: number | undefined) =>
    n === undefined || n === null ? '—' : `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (n: number | undefined) => (n === undefined || n === null ? '—' : Number(n).toLocaleString());

function Card({ title, icon: Icon, action, onAction, className, children }: {
    title: string; icon?: any; action?: string; onAction?: () => void; className?: string; children: React.ReactNode;
}) {
    return (
        <section className={cn('al-card rounded-2xl p-5 flex flex-col gap-4', className)}>
            <header className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    {Icon && (
                        <span className="w-8 h-8 rounded-xl bg-[#f1edff] flex items-center justify-center flex-shrink-0">
                            <Icon size={16} style={{ color: VIOLET }} />
                        </span>
                    )}
                    <h3 className="text-sm font-semibold text-[#1f1a2e] truncate">{title}</h3>
                </div>
                {action && onAction && (
                    <button type="button" onClick={onAction} className="text-xs font-medium text-[#6d4ae8] hover:text-[#4f30c9] flex items-center gap-0.5 cursor-pointer">
                        {action}<ChevronRight size={14} />
                    </button>
                )}
            </header>
            {children}
        </section>
    );
}

function Metric({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'good' | 'bad' }) {
    return (
        <div>
            <p className="text-xs text-[#6b6480]">{label}</p>
            <p className="text-2xl font-semibold tracking-tight text-[#1f1a2e] mt-1 tabular-nums">{value}</p>
            {sub && <p className={cn('text-xs mt-1', tone === 'bad' ? 'text-[#c2410c]' : 'text-[#6b6480]')}>{sub}</p>}
        </div>
    );
}

// Single-series area chart with a hover crosshair + tooltip.
function SignupsChart({ data }: { data: { date: string; count: number }[] }) {
    const [hover, setHover] = useState<number | null>(null);
    const W = 640, H = 180, PAD_L = 28, PAD_B = 22, PAD_T = 10;
    const max = Math.max(1, ...data.map(d => d.count));
    const niceMax = Math.max(2, Math.ceil(max / 2) * 2);
    const x = (i: number) => PAD_L + (i * (W - PAD_L - 8)) / Math.max(1, data.length - 1);
    const y = (v: number) => PAD_T + (H - PAD_T - PAD_B) * (1 - v / niceMax);
    const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.count).toFixed(1)}`).join(' ');
    const area = data.length ? `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z` : '';
    const fmt = (s: string) => new Date(s + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

    if (!data.length) return <p className="text-sm text-[#6b6480]">No signup data yet.</p>;

    return (
        <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="New signups per day, last 30 days"
                onMouseLeave={() => setHover(null)}
                onMouseMove={(e) => {
                    const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
                    const px = ((e.clientX - r.left) / r.width) * W;
                    const i = Math.round(((px - PAD_L) / (W - PAD_L - 8)) * (data.length - 1));
                    setHover(Math.max(0, Math.min(data.length - 1, i)));
                }}>
                <defs>
                    <linearGradient id="al-area" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor={VIOLET} stopOpacity="0.22" />
                        <stop offset="100%" stopColor={VIOLET} stopOpacity="0" />
                    </linearGradient>
                </defs>
                {[0, niceMax / 2, niceMax].map(v => (
                    <g key={v}>
                        <line x1={PAD_L} x2={W - 8} y1={y(v)} y2={y(v)} stroke="#ece8f5" strokeWidth="1" />
                        <text x={PAD_L - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#8a84a0">{v}</text>
                    </g>
                ))}
                <path d={area} fill="url(#al-area)" />
                <path d={line} fill="none" stroke={VIOLET} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {[0, Math.floor((data.length - 1) / 2), data.length - 1].map(i => (
                    <text key={i} x={x(i)} y={H - 6} fontSize="10" fill="#8a84a0" textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{fmt(data[i].date)}</text>
                ))}
                {hover !== null && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={PAD_T} y2={y(0)} stroke="#cfc6ee" strokeWidth="1" />
                        <circle cx={x(hover)} cy={y(data[hover].count)} r="4.5" fill={VIOLET} stroke="#fff" strokeWidth="2" />
                    </g>
                )}
            </svg>
            {hover !== null && (
                <div className="absolute top-0 pointer-events-none rounded-lg bg-[#1f1a2e] text-white text-xs px-2.5 py-1.5 shadow-lg whitespace-nowrap"
                    style={{ left: `${(x(hover) / W) * 100}%`, transform: 'translateX(-50%)' }}>
                    {fmt(data[hover].date)} · <b>{data[hover].count}</b> signup{data[hover].count === 1 ? '' : 's'}
                </div>
            )}
        </div>
    );
}

export default function AdminOverview({ stats, revenue, visitsStats, overview, metaAds, onRefreshMetaAds, refreshingMetaAds, dbHealth, walletsHeadline, walletsNeedAttention, onNavigate }: Props) {
    const signupSeries = useMemo(() => {
        const byDay: Record<string, number> = revenue?.signupsByDay || {};
        return Object.keys(byDay).sort().map(date => ({ date, count: byDay[date] }));
    }, [revenue]);

    const last7 = signupSeries.slice(-7).reduce((s, d) => s + d.count, 0);
    const prev7 = signupSeries.slice(-14, -7).reduce((s, d) => s + d.count, 0);
    const weekDelta = prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : null;

    const totalUsers = stats?.totalUsers ?? 0;
    const paid = revenue?.totalPaid ?? 0;

    const funnel = [
        { label: 'Unique visitors', value: visitsStats?.uniqueVisitors ?? 0 },
        { label: 'Signed up', value: totalUsers },
        { label: 'Active this week', value: stats?.activeThisWeek ?? 0 },
        { label: 'Paying (Zanmi+)', value: paid },
    ];
    const funnelMax = Math.max(1, ...funnel.map(f => f.value));

    const metaSources = (visitsStats?.topSources || []).filter((s: any) => /facebook|^fb|meta|instagram|^ig$/i.test(s.source || ''));
    const metaVisits = metaSources.reduce((s: number, r: any) => s + (r.count || 0), 0);
    const metaShare = visitsStats?.totalVisits ? Math.round((metaVisits / visitsStats.totalVisits) * 100) : 0;
    const metaCampaigns = (visitsStats?.topCampaigns || []).slice(0, 3);

    const jobs = overview?.mediaJobs;
    const ret = overview?.retention;
    const retPct = ret && ret.totalMedia > 0 ? (ret.expiringIn30d + ret.overRetention) / ret.totalMedia : 0;

    return (
        <div className="space-y-5">
            {/* Hero row */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <Card title="Revenue" icon={TrendingUp} action="Revenue" onAction={() => onNavigate('revenue')} className="xl:col-span-2">
                    <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
                        <div>
                            <p className="text-xs text-[#6b6480]">Estimated MRR</p>
                            <p className="text-4xl font-semibold tracking-tight text-[#1f1a2e] tabular-nums">{money(revenue?.estimatedMRR)}</p>
                            <p className="text-xs text-[#6b6480] mt-1">ARR {money(revenue?.estimatedARR)} · {num(paid)} paying</p>
                        </div>
                        <Metric label="New signups, 30 days" value={num(revenue?.recentSignups30d)}
                            sub={weekDelta === null ? `${last7} in the last 7 days` : `${last7} last 7 days (${weekDelta >= 0 ? '+' : ''}${weekDelta}% vs prior week)`}
                            tone={weekDelta !== null && weekDelta < 0 ? 'bad' : undefined} />
                        <Metric label="Paid signups, 30 days" value={num(overview?.paidSignups30d)} />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-[#6b6480] mb-1">New signups per day</p>
                        <SignupsChart data={signupSeries} />
                    </div>
                </Card>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-5">
                    <Card title="Users" icon={Users} action="All users" onAction={() => onNavigate('users')}>
                        <div className="grid grid-cols-2 gap-4">
                            <Metric label="Total" value={num(totalUsers)} />
                            <Metric label="Active this week" value={num(stats?.activeThisWeek)} />
                        </div>
                    </Card>
                    <Card title="Free → paid" icon={Percent} action="Subscriptions" onAction={() => onNavigate('subscriptions')}>
                        <div className="grid grid-cols-2 gap-4">
                            <Metric label="Conversion" value={`${revenue?.conversionRate ?? '0.0'}%`} />
                            <Metric label="Free users" value={num(revenue?.totalFree)} />
                        </div>
                    </Card>
                </div>
            </div>

            {/* Bento row */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                <Card title="Funnel" icon={ArrowUpRight} className="xl:col-span-2">
                    <ul className="space-y-3">
                        {funnel.map((f, i) => {
                            // Signups are a share of visitors; active and paying are shares of signups.
                            const base = i === 0 ? null : i === 1 ? funnel[0].value : funnel[1].value;
                            const pctOfPrev = base ? Math.round((f.value / base) * 100) : null;
                            return (
                                <li key={f.label}>
                                    <div className="flex justify-between text-xs mb-1">
                                        <span className="text-[#3d3650] font-medium">{f.label}</span>
                                        <span className="text-[#6b6480] tabular-nums">{num(f.value)}{pctOfPrev !== null && <span className="ml-2 text-[#8a84a0]">{pctOfPrev}% of {i === 1 ? 'visitors' : 'signups'}</span>}</span>
                                    </div>
                                    <div className="h-2.5 rounded-full bg-[#f1edff] overflow-hidden" title={`${f.label}: ${num(f.value)}`}>
                                        <div className="h-full rounded-full" style={{ width: `${Math.max(2, (f.value / funnelMax) * 100)}%`, background: VIOLET, opacity: 1 - i * 0.18 }} />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <p className="text-[11px] text-[#8a84a0]">All-time totals. Visitors come from site visit tracking.</p>
                </Card>

                <Card title="Top companions" icon={MessageSquare} className="xl:col-span-2">
                    {overview?.topCompanions?.length ? (
                        <ul className="divide-y divide-[#f0edf7]">
                            {overview.topCompanions.map((c, i) => (
                                <li key={c.id} className="flex items-center gap-3 py-2.5">
                                    <span className="w-5 text-xs text-[#8a84a0] tabular-nums">{i + 1}</span>
                                    {c.avatarUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={c.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover bg-[#f1edff]" />
                                    ) : (
                                        <span className="w-9 h-9 rounded-full bg-[#f1edff] flex items-center justify-center text-sm font-semibold" style={{ color: VIOLET }}>{c.name.charAt(0)}</span>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium text-[#1f1a2e] truncate">{c.name}</p>
                                        <p className="text-xs text-[#8a84a0] truncate">{c.ownerEmail || '—'}</p>
                                    </div>
                                    <span className="text-sm text-[#3d3650] tabular-nums">{num(c.messages30d)}<span className="text-xs text-[#8a84a0] ml-1">msgs</span></span>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="text-sm text-[#6b6480]">No companion activity in the last 30 days.</p>}
                </Card>

                <Card title="Media jobs" icon={Video} action="Media" onAction={() => onNavigate('media')}>
                    <div className="grid grid-cols-2 gap-4">
                        <Metric label="Queued" value={num(jobs?.queued)} />
                        <Metric label="Processing" value={num(jobs?.processing)} />
                        <Metric label="Done, 24h" value={num(jobs?.succeeded24h)} />
                        <Metric label="Failed, 24h" value={num(jobs?.failed24h)} tone={jobs && jobs.failed24h > 0 ? 'bad' : undefined}
                            sub={jobs && jobs.failed24h > 0 ? 'Needs a look' : undefined} />
                    </div>
                    <p className="text-xs text-[#6b6480] flex items-center gap-1.5"><ImageIcon size={13} />{num(stats?.messagesToday)} messages today · {num(stats?.totalVideoMessages)} videos all-time</p>
                </Card>

                <Card title="Facebook & Instagram ads" icon={Megaphone} action="Traffic" onAction={() => onNavigate('visits')}>
                    {metaAds?.ok ? (
                        <>
                            <div className="grid grid-cols-2 gap-4">
                                <Metric label="Spend, 30 days" value={money(metaAds.spend)} sub={`${num(metaAds.clicks)} clicks · ${metaAds.ctr.toFixed(2)}% CTR`} />
                                <Metric label="Cost per signup" value={metaAds.costPerSignup !== null ? money(metaAds.costPerSignup) : '—'}
                                    sub={`${num(metaAds.signups)} signups from Meta`} />
                                <Metric label="Cost per paid user" value={metaAds.costPerPaid !== null ? money(metaAds.costPerPaid) : '—'}
                                    sub={`${num(metaAds.paidSignups)} paid`} />
                                <Metric label="Cost per click" value={money(metaAds.cpc)} />
                            </div>
                            {metaAds.campaigns.length > 0 && (
                                <ul className="text-xs space-y-1">
                                    {metaAds.campaigns.slice(0, 3).map(c => (
                                        <li key={c.id} className="flex justify-between gap-2"><span className="truncate text-[#3d3650]">{c.name}</span><span className="text-[#8a84a0] tabular-nums">{money(c.spend)}</span></li>
                                    ))}
                                </ul>
                            )}
                            <p className="text-[11px] text-[#8a84a0] flex items-center justify-between gap-2">
                                <span>Signups counted from Zanmi&apos;s own tracking of first visit source.</span>
                                {onRefreshMetaAds && (
                                    <button type="button" onClick={onRefreshMetaAds} className="text-[#6d4ae8] hover:text-[#4f30c9] font-medium cursor-pointer flex-shrink-0">
                                        {refreshingMetaAds ? 'Refreshing…' : 'Refresh'}
                                    </button>
                                )}
                            </p>
                        </>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 gap-4">
                                <Metric label="Visits" value={num(metaVisits)} />
                                <Metric label="Share of traffic" value={`${metaShare}%`} />
                            </div>
                            {metaCampaigns.length > 0 && (
                                <ul className="text-xs space-y-1">
                                    {metaCampaigns.map((c: any) => (
                                        <li key={c.campaign} className="flex justify-between gap-2"><span className="truncate text-[#3d3650]">{c.campaign}</span><span className="text-[#8a84a0] tabular-nums">{num(c.count)}</span></li>
                                    ))}
                                </ul>
                            )}
                            {metaAds?.configured && metaAds.error ? (
                                <p className="text-[11px] text-[#c2410c] flex items-start gap-1"><AlertCircle size={12} className="mt-px flex-shrink-0" />Meta Ads error: {metaAds.error}</p>
                            ) : (
                                <p className="text-[11px] text-[#8a84a0]">Ad spend not connected yet. Add META_ADS_TOKEN and META_AD_ACCOUNT_ID to show spend and cost per signup.</p>
                            )}
                        </>
                    )}
                </Card>

                <Card title="Storage & retention" icon={HardDrive}>
                    <div className="flex items-center gap-4">
                        <svg viewBox="0 0 36 36" className="w-20 h-20 -rotate-90 flex-shrink-0" role="img" aria-label="Share of stored media due for deletion">
                            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#f1edff" strokeWidth="5" />
                            <circle cx="18" cy="18" r="15.5" fill="none" stroke={CORAL} strokeWidth="5" strokeLinecap="round"
                                strokeDasharray={`${Math.max(0.5, retPct * 97.4)} 97.4`} />
                        </svg>
                        <div className="space-y-1 text-xs">
                            <p className="text-[#1f1a2e]"><b className="text-base tabular-nums">{num(ret?.totalMedia)}</b> stored files</p>
                            <p className="text-[#3d3650]"><span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: CORAL }} />{num(ret?.expiringIn30d)} expire within 30 days</p>
                            {ret && ret.overRetention > 0 && (
                                <p className="text-[#c2410c] flex items-center gap-1"><AlertCircle size={12} />{num(ret.overRetention)} past 6 months</p>
                            )}
                        </div>
                    </div>
                    <p className="text-[11px] text-[#8a84a0]">Customer photos and videos are deleted after 6 months.</p>
                </Card>

                <Card title="System health" icon={Database} action="System" onAction={() => onNavigate('system')}>
                    <ul className="space-y-2 text-sm">
                        <li className="flex items-center justify-between">
                            <span className="text-[#3d3650]">Database</span>
                            <span className={cn('flex items-center gap-1 text-xs font-medium', dbHealth?.status === 'healthy' ? 'text-[#15803d]' : 'text-[#c2410c]')}>
                                {dbHealth?.status === 'healthy' ? <CheckCircle size={13} /> : <AlertCircle size={13} />}
                                {dbHealth?.latencyMs ? `${dbHealth.latencyMs} ms` : dbHealth?.status || '—'}
                            </span>
                        </li>
                        <li className="flex items-center justify-between">
                            <span className="text-[#3d3650]">Image wallets</span>
                            <span className={cn('flex items-center gap-1 text-xs font-medium', walletsNeedAttention ? 'text-[#c2410c]' : 'text-[#15803d]')}>
                                {walletsNeedAttention ? <AlertCircle size={13} /> : <CheckCircle size={13} />}{walletsHeadline || '—'}
                            </span>
                        </li>
                        <li className="flex items-center justify-between">
                            <span className="text-[#3d3650]">Usage cost today</span>
                            <span className="text-xs font-medium text-[#1f1a2e] tabular-nums">{money(stats?.dailyAccountUsageCost)}</span>
                        </li>
                    </ul>
                </Card>
            </div>
        </div>
    );
}
