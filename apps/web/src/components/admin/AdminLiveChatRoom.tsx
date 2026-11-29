"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Activity,
    Play,
    Pause,
    ArrowDown,
    Search,
    Filter,
    ImageIcon,
    User as UserIcon,
    Sparkles,
    Eye,
    Maximize2,
    X,
    ExternalLink,
    RefreshCw,
    Volume2,
    VolumeX,
    MessageCircle,
    Flame,
    Zap,
    Crown,
    Trash2,
    ChevronDown,
    Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AdminLiveChatMessage } from '@/actions/admin';
import { adultAvatarImagePath, adultizeAvatarUrl } from '@zanmi/core/constants/adult-avatars';

interface AdminLiveChatRoomProps {
    users?: any[];
    onSelectUser?: (user: any) => void;
}

export function AdminLiveChatRoom({ users = [], onSelectUser }: AdminLiveChatRoomProps) {
    const [messages, setMessages] = useState<AdminLiveChatMessage[]>([]);
    const [latestServerTime, setLatestServerTime] = useState<string | null>(null);
    const [isStreaming, setIsStreaming] = useState(true);
    const [autoScroll, setAutoScroll] = useState(true);
    const [unreadCount, setUnreadCount] = useState(0);
    const [soundEnabled, setSoundEnabled] = useState(false);
    const [loadingInitial, setLoadingInitial] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'assistant'>('all');
    const [mediaOnly, setMediaOnly] = useState(false);
    const [nsfwOnly, setNsfwOnly] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<string>('all');

    // Stats
    const [stats, setStats] = useState<{
        messagesToday: number;
        activeUsersHour: number;
        imagesToday: number;
        totalChatters: number;
    }>({
        messagesToday: 0,
        activeUsersHour: 0,
        imagesToday: 0,
        totalChatters: 0,
    });

    // Lightbox modal state
    const [lightboxMedia, setLightboxMedia] = useState<{
        url: string;
        prompt?: string | null;
        engine?: string | null;
        isNsfw?: boolean;
        userName?: string | null;
        companionName?: string | null;
        createdAt?: string;
    } | null>(null);

    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const bottomMarkerRef = useRef<HTMLDivElement>(null);
    const isUserScrolledUpRef = useRef(false);

    // Audio chime for new incoming messages
    const playChime = useCallback(() => {
        if (!soundEnabled) return;
        try {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
            osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12); // A5
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
        } catch {}
    }, [soundEnabled]);

    // Fetch live stats
    const fetchStats = useCallback(async () => {
        try {
            const res = await fetch('/api/admin/live-chats?stats=true');
            if (res.ok) {
                const data = await res.json();
                if (data.success && data.stats) {
                    setStats(data.stats);
                }
            }
        } catch {}
    }, []);

    // Initial Load
    const fetchInitialFeed = useCallback(async () => {
        setLoadingInitial(true);
        setError(null);
        try {
            const url = selectedUserId !== 'all' 
                ? `/api/admin/live-chats?limit=80&userId=${encodeURIComponent(selectedUserId)}`
                : `/api/admin/live-chats?limit=80`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            if (data.success && Array.isArray(data.messages)) {
                setMessages(data.messages);
                setLatestServerTime(data.serverTime || new Date().toISOString());
                setUnreadCount(0);
            } else if (data.error) {
                setError(data.error);
            }
        } catch (err: any) {
            setError(err.message || 'Failed to load initial feed');
        } finally {
            setLoadingInitial(false);
        }
    }, [selectedUserId]);

    // Live Delta Polling
    const pollDelta = useCallback(async () => {
        if (!isStreaming || !latestServerTime) return;
        try {
            const url = selectedUserId !== 'all'
                ? `/api/admin/live-chats?since=${encodeURIComponent(latestServerTime)}&userId=${encodeURIComponent(selectedUserId)}`
                : `/api/admin/live-chats?since=${encodeURIComponent(latestServerTime)}`;
            const res = await fetch(url);
            if (!res.ok) return;
            const data = await res.json();
            if (data.success && Array.isArray(data.messages) && data.messages.length > 0) {
                setMessages((prev) => {
                    const existingIds = new Set(prev.map(m => m.id));
                    const newItems = data.messages.filter((m: AdminLiveChatMessage) => !existingIds.has(m.id));
                    if (newItems.length === 0) return prev;

                    // Play chime on new arrival
                    playChime();

                    // If user scrolled up, increment unread banner
                    if (isUserScrolledUpRef.current) {
                        setUnreadCount(c => c + newItems.length);
                    }

                    // Keep buffer to maximum 300 messages to prevent memory pressure
                    const combined = [...prev, ...newItems];
                    return combined.slice(-300);
                });
                setLatestServerTime(data.serverTime || new Date().toISOString());
            }
        } catch {}
    }, [isStreaming, latestServerTime, selectedUserId, playChime]);

    // Initial load effect
    useEffect(() => {
        fetchInitialFeed();
        fetchStats();
    }, [fetchInitialFeed, fetchStats]);

    // 2-second real-time streaming polling
    useEffect(() => {
        if (!isStreaming) return;
        const interval = setInterval(() => {
            pollDelta();
        }, 2000);
        return () => clearInterval(interval);
    }, [isStreaming, pollDelta]);

    // Periodically update stats every 15 seconds
    useEffect(() => {
        const statsInterval = setInterval(fetchStats, 15000);
        return () => clearInterval(statsInterval);
    }, [fetchStats]);

    // Scroll tracking
    const handleScroll = () => {
        if (!scrollContainerRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
        const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
        const isUp = distanceFromBottom > 100;
        isUserScrolledUpRef.current = isUp;
        if (!isUp) {
            setUnreadCount(0);
        }
    };

    // Auto-scroll effect
    useEffect(() => {
        if (autoScroll && !isUserScrolledUpRef.current && bottomMarkerRef.current) {
            bottomMarkerRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, autoScroll]);

    const scrollToBottom = () => {
        isUserScrolledUpRef.current = false;
        setUnreadCount(0);
        bottomMarkerRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    // Filter messages
    const filteredMessages = messages.filter((m) => {
        if (roleFilter !== 'all' && m.role !== roleFilter) return false;
        if (mediaOnly && !m.imageUrl && !m.media_url && !m.videoUrl) return false;
        if (nsfwOnly && !m.isNsfw) return false;
        if (selectedUserId !== 'all' && m.user_id !== selectedUserId) return false;
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            const textMatch = m.content.toLowerCase().includes(q);
            const userMatch = (m.user_email || '').toLowerCase().includes(q) || (m.user_name || '').toLowerCase().includes(q);
            const compMatch = (m.companion_name || '').toLowerCase().includes(q);
            const promptMatch = (m.imagePrompt || '').toLowerCase().includes(q);
            if (!textMatch && !userMatch && !compMatch && !promptMatch) return false;
        }
        return true;
    });

    // Helper to format companion avatar src
    const formatCompanionAvatar = (avatarId?: string | null, customUrl?: string | null) => {
        if (customUrl) return customUrl;
        if (!avatarId) return '';
        if (avatarId.startsWith('http://') || avatarId.startsWith('https://') || avatarId.startsWith('/api/') || avatarId.startsWith('data:')) {
            return avatarId;
        }
        if (avatarId.includes('.')) return adultizeAvatarUrl(`/avatars/${avatarId}`);
        if (avatarId.startsWith('custom_')) return `/avatars/${avatarId}.jpg`;
        return adultAvatarImagePath(avatarId);
    };

    // Clean conversational text for display (strip [IMAGE: ...] tags cleanly)
    const cleanDialogueText = (content: string): string => {
        if (!content) return '';
        let cleaned = content.replace(/\[\s*IMAGE[\s:][\s\S]*?(?:\]|$)/gi, '').trim();
        cleaned = cleaned.replace(/\[\s*VIDEO[\s\S]*?(?:\]|$)/gi, '').trim();
        cleaned = cleaned.replace(/\[\s*PDF[\s\S]*?(?:\]|$)/gi, '').trim();
        cleaned = cleaned.replace(/\[\s*EMAIL[\s\S]*?(?:\]|$)/gi, '').trim();
        return cleaned;
    };

    return (
        <div className="space-y-6 animate-fadeIn">
            {/* ── TOP STATS & LIVE INDICATOR BAR ────────────────────────── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-black/60 rounded-2xl border border-white/10 p-4 backdrop-blur-xl flex items-center justify-between shadow-lg">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-text-muted">Live Stream Status</p>
                        <div className="flex items-center gap-2 mt-1">
                            <span className={cn(
                                "w-2.5 h-2.5 rounded-full",
                                isStreaming ? "bg-emerald-400 animate-pulse shadow-[0_0_10px_#10b981]" : "bg-amber-400"
                            )} />
                            <span className="text-sm font-black uppercase tracking-wider text-white">
                                {isStreaming ? 'Live' : 'Paused'}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsStreaming(!isStreaming)}
                        className={cn(
                            "w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer",
                            isStreaming ? "bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                        )}
                        title={isStreaming ? "Pause Live Streaming" : "Resume Live Streaming"}
                    >
                        {isStreaming ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
                    </button>
                </div>

                <div className="bg-black/60 rounded-2xl border border-white/10 p-4 backdrop-blur-xl flex items-center justify-between shadow-lg">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-text-muted">Messages Today</p>
                        <p className="text-xl font-black text-white mt-0.5">{stats.messagesToday.toLocaleString()}</p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-primary">
                        <MessageCircle size={16} />
                    </div>
                </div>

                <div className="bg-black/60 rounded-2xl border border-white/10 p-4 backdrop-blur-xl flex items-center justify-between shadow-lg">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-text-muted">Active Users (1h)</p>
                        <p className="text-xl font-black text-emerald-400 mt-0.5">{stats.activeUsersHour.toLocaleString()}</p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                        <Zap size={16} />
                    </div>
                </div>

                <div className="bg-black/60 rounded-2xl border border-white/10 p-4 backdrop-blur-xl flex items-center justify-between shadow-lg">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-text-muted">Images Generated</p>
                        <p className="text-xl font-black text-pink-400 mt-0.5">{stats.imagesToday.toLocaleString()}</p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400">
                        <ImageIcon size={16} />
                    </div>
                </div>
            </div>

            {/* ── FILTER & ACTION CONTROLS ───────────────────────────────── */}
            <div className="bg-black/70 rounded-3xl border border-white/15 p-4 md:p-5 backdrop-blur-2xl space-y-4 shadow-xl">
                <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                    {/* Search Input */}
                    <div className="relative flex-1">
                        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search live dialogue, prompts, emails, or companions..."
                            className="w-full bg-white/5 border border-white/10 rounded-2xl pl-10 pr-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-accent-primary/60 transition-all font-medium"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    {/* User Isolation Filter */}
                    <div className="w-full md:w-64">
                        <select
                            value={selectedUserId}
                            onChange={(e) => setSelectedUserId(e.target.value)}
                            className="w-full bg-black/60 border border-white/10 rounded-2xl px-3 py-2 text-xs text-white font-medium focus:outline-none focus:border-accent-primary/60 cursor-pointer"
                        >
                            <option value="all">👥 All Users & Conversations</option>
                            {users.map((u) => (
                                <option key={u.id} value={u.id}>
                                    {u.name || u.email} ({u.companion_name || 'Companion'})
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Live Room Action Toggles */}
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Auto-Scroll Toggle */}
                        <button
                            type="button"
                            onClick={() => setAutoScroll(!autoScroll)}
                            className={cn(
                                "px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer flex items-center gap-1.5",
                                autoScroll
                                    ? "bg-accent-primary/20 text-accent-primary border-accent-primary/40 shadow-sm"
                                    : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                            )}
                            title="Auto-scroll to latest incoming messages"
                        >
                            <ArrowDown size={13} className={autoScroll ? "animate-bounce" : ""} />
                            <span>Auto-Scroll: {autoScroll ? 'ON' : 'OFF'}</span>
                        </button>

                        {/* Sound Alert Toggle */}
                        <button
                            type="button"
                            onClick={() => setSoundEnabled(!soundEnabled)}
                            className={cn(
                                "p-2 rounded-xl border transition-all cursor-pointer",
                                soundEnabled
                                    ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                                    : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                            )}
                            title={soundEnabled ? "Mute incoming message chime" : "Enable incoming message chime"}
                        >
                            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                        </button>

                        {/* Reset / Refresh Feed */}
                        <button
                            type="button"
                            onClick={fetchInitialFeed}
                            className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                            title="Reload live message feed"
                        >
                            <RefreshCw size={15} className={loadingInitial ? "animate-spin" : ""} />
                        </button>

                        {/* Clear Local Buffer */}
                        <button
                            type="button"
                            onClick={() => setMessages([])}
                            className="p-2 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                            title="Clear local view buffer"
                        >
                            <Trash2 size={15} />
                        </button>
                    </div>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 flex-nowrap scrollbar-none text-[10px] font-black uppercase tracking-wider">
                    <button
                        type="button"
                        onClick={() => { setRoleFilter('all'); setMediaOnly(false); setNsfwOnly(false); }}
                        className={cn(
                            "px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex-shrink-0",
                            roleFilter === 'all' && !mediaOnly && !nsfwOnly
                                ? "bg-white text-black border-white"
                                : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                        )}
                    >
                        All Messages ({messages.length})
                    </button>

                    <button
                        type="button"
                        onClick={() => setMediaOnly(!mediaOnly)}
                        className={cn(
                            "px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 flex-shrink-0",
                            mediaOnly
                                ? "bg-pink-500 text-white border-pink-400 shadow-md"
                                : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                        )}
                    >
                        <ImageIcon size={12} />
                        <span>Images Only</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setNsfwOnly(!nsfwOnly)}
                        className={cn(
                            "px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 flex-shrink-0",
                            nsfwOnly
                                ? "bg-rose-600 text-white border-rose-500 shadow-md"
                                : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                        )}
                    >
                        <Flame size={12} />
                        <span>Uncensored / NSFW</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setRoleFilter(roleFilter === 'user' ? 'all' : 'user')}
                        className={cn(
                            "px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 flex-shrink-0",
                            roleFilter === 'user'
                                ? "bg-blue-500 text-white border-blue-400 shadow-md"
                                : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                        )}
                    >
                        <UserIcon size={12} />
                        <span>User Messages</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setRoleFilter(roleFilter === 'assistant' ? 'all' : 'assistant')}
                        className={cn(
                            "px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 flex-shrink-0",
                            roleFilter === 'assistant'
                                ? "bg-accent-primary text-white border-accent-primary shadow-md"
                                : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                        )}
                    >
                        <Sparkles size={12} />
                        <span>Companion Replies</span>
                    </button>

                    {selectedUserId !== 'all' && (
                        <button
                            type="button"
                            onClick={() => setSelectedUserId('all')}
                            className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
                        >
                            <span>Clear User Filter</span>
                            <X size={11} />
                        </button>
                    )}
                </div>
            </div>

            {/* ── CHAT ROOM LIVE SCROLLING STREAM CONTAINER ──────────────── */}
            <div className="relative bg-black/80 rounded-[2.5rem] border border-white/15 p-4 md:p-6 backdrop-blur-3xl shadow-2xl overflow-hidden">
                {/* Floating Jump to Latest Button */}
                {unreadCount > 0 && (
                    <motion.button
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        onClick={scrollToBottom}
                        className="absolute top-6 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-accent-primary text-white text-xs font-black uppercase tracking-wider shadow-xl flex items-center gap-2 border border-white/20 hover:scale-105 transition-all cursor-pointer animate-pulse"
                    >
                        <ArrowDown size={14} />
                        <span>{unreadCount} new live message{unreadCount > 1 ? 's' : ''} (Jump to latest)</span>
                    </motion.button>
                )}

                {/* Message Scroll Viewport */}
                <div
                    ref={scrollContainerRef}
                    onScroll={handleScroll}
                    className="h-[650px] overflow-y-auto space-y-4 pr-2 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent"
                >
                    {loadingInitial && (
                        <div className="h-full flex flex-col items-center justify-center space-y-3 text-text-muted">
                            <RefreshCw size={24} className="animate-spin text-accent-primary" />
                            <p className="text-xs font-black uppercase tracking-widest">Connecting to Live Chat Room...</p>
                        </div>
                    )}

                    {!loadingInitial && error && (
                        <div className="h-full flex flex-col items-center justify-center space-y-3 p-6 text-center">
                            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                                <X size={20} />
                            </div>
                            <p className="text-sm font-bold text-rose-400">{error}</p>
                            <button
                                type="button"
                                onClick={fetchInitialFeed}
                                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-all cursor-pointer"
                            >
                                Try Reconnecting
                            </button>
                        </div>
                    )}

                    {!loadingInitial && !error && filteredMessages.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center space-y-2 text-text-muted text-center p-6">
                            <MessageCircle size={28} className="text-gray-600 mb-2" />
                            <p className="text-sm font-bold text-white">No messages match your active filters</p>
                            <p className="text-xs text-gray-500">Waiting for live messages to flow through the stream...</p>
                        </div>
                    )}

                    {!loadingInitial && !error && filteredMessages.map((msg, index) => {
                        const isUser = msg.role === 'user';
                        const companionAvatarSrc = formatCompanionAvatar(msg.companion_avatar_id, msg.companion_custom_avatar_url);
                        const isZanmiPlus = msg.user_plan_id === 'soulmate' || (Boolean(msg.user_plan_id) && msg.user_plan_id !== 'signal');
                        const cleanedText = cleanDialogueText(msg.content);
                        const hasImage = Boolean(msg.imageUrl || msg.media_url);
                        const resolvedImageUrl = msg.imageUrl || msg.media_url;

                        return (
                            <motion.div
                                key={msg.id || `${msg.user_id}-${msg.created_at}-${index}`}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2 }}
                                className={cn(
                                    "p-4 rounded-3xl border transition-all backdrop-blur-xl relative group",
                                    isUser
                                        ? "bg-slate-900/60 border-slate-700/40 hover:border-slate-500/50"
                                        : "bg-black/60 border-accent-primary/25 hover:border-accent-primary/40"
                                )}
                            >
                                {/* Header / Identity Strip */}
                                <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-white/10 flex-wrap">
                                    {/* Left: Sender & Companion details */}
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        {/* Avatar stack */}
                                        <div className="flex items-center -space-x-2">
                                            {/* User Avatar */}
                                            <div className="w-8 h-8 rounded-full bg-blue-500/20 border-2 border-black overflow-hidden flex items-center justify-center shrink-0">
                                                {msg.user_avatar_url ? (
                                                    <img src={msg.user_avatar_url} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-[10px] font-black text-blue-300 uppercase">
                                                        {(msg.user_name || msg.user_email || 'U')[0]}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Companion Avatar */}
                                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-pink-500/20 to-purple-500/20 border-2 border-black overflow-hidden flex items-center justify-center shrink-0">
                                                {companionAvatarSrc ? (
                                                    <img src={companionAvatarSrc} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-[10px] font-bold text-pink-300">♥</span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span className="text-xs font-black text-white truncate">
                                                    {msg.user_name || 'User'}
                                                </span>
                                                <span className="text-[10px] text-gray-400 font-mono truncate max-w-[140px] md:max-w-[180px]">
                                                    ({msg.user_email})
                                                </span>

                                                {/* Tier badge */}
                                                <span className={cn(
                                                    "px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider",
                                                    isZanmiPlus
                                                        ? "bg-gradient-to-r from-pink-500/20 to-accent-primary/20 text-pink-300 border border-pink-500/30 font-bold"
                                                        : "bg-white/10 text-gray-300 border border-white/10"
                                                )}>
                                                    {isZanmiPlus ? 'Zanmi+' : 'Free Signal'}
                                                </span>

                                                {/* Companion Name */}
                                                <span className="text-[10px] text-gray-400">
                                                    talking with <strong className="text-pink-300 font-bold">{msg.companion_name || 'Companion'}</strong>
                                                </span>

                                                {msg.phase_id && (
                                                    <span className="px-1.5 py-0.5 rounded text-[8.5px] font-mono bg-purple-500/10 text-purple-300 border border-purple-500/20">
                                                        Phase {msg.phase_id}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right: Message Metadata & Action Buttons */}
                                    <div className="flex items-center gap-2 shrink-0">
                                        {/* Timestamp */}
                                        <div className="flex items-center gap-1 text-[9.5px] text-gray-400 font-mono">
                                            <Clock size={11} />
                                            <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                                        </div>

                                        {/* Filter To User Action */}
                                        <button
                                            type="button"
                                            onClick={() => setSelectedUserId(msg.user_id)}
                                            className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[9px] font-bold text-gray-300 hover:text-white border border-white/10 transition-all cursor-pointer"
                                            title="Filter feed to only this user's conversation"
                                        >
                                            Filter User
                                        </button>

                                        {/* Inspect User Drawer */}
                                        {onSelectUser && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const matched = users.find(u => u.id === msg.user_id);
                                                    if (matched) {
                                                        onSelectUser(matched);
                                                    } else {
                                                        onSelectUser({
                                                            id: msg.user_id,
                                                            email: msg.user_email,
                                                            name: msg.user_name,
                                                            plan_id: msg.user_plan_id,
                                                            companion_name: msg.companion_name,
                                                            companion_avatar_id: msg.companion_avatar_id
                                                        });
                                                    }
                                                }}
                                                className="px-2.5 py-1 rounded-lg bg-accent-primary/20 hover:bg-accent-primary/30 text-[9px] font-bold text-accent-primary border border-accent-primary/30 transition-all cursor-pointer flex items-center gap-1"
                                                title="Open full user profile & control drawer"
                                            >
                                                <Eye size={10} />
                                                <span>Inspect</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Message Body & Dialogue */}
                                <div className="space-y-3">
                                    <div className="flex items-start gap-2.5">
                                        <div className={cn(
                                            "px-2 py-0.5 rounded-md text-[8.5px] font-black uppercase tracking-wider shrink-0 mt-0.5",
                                            isUser
                                                ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                                : "bg-accent-primary/20 text-accent-primary border border-accent-primary/30"
                                        )}>
                                            {isUser ? 'User' : msg.companion_name || 'Companion'}
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            {cleanedText ? (
                                                <p className="text-xs text-gray-100 leading-relaxed whitespace-pre-wrap select-text">
                                                    {cleanedText}
                                                </p>
                                            ) : (
                                                <p className="text-xs italic text-gray-500">
                                                    {hasImage ? '[Shared a photo in chat]' : '[Empty message]'}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* ── IMAGE THUMBNAIL CARD ──────────────────────────── */}
                                    {hasImage && resolvedImageUrl && (
                                        <div className="mt-3 pl-8">
                                            <div className="inline-block relative rounded-2xl overflow-hidden border border-white/20 bg-black/40 shadow-xl group/thumb max-w-[280px]">
                                                {/* Image Thumbnail */}
                                                <img
                                                    src={resolvedImageUrl}
                                                    alt={msg.imagePrompt || "Shared image"}
                                                    className="w-full max-h-[220px] object-cover rounded-2xl transition-transform duration-300 group-hover/thumb:scale-105 cursor-pointer"
                                                    onClick={() => setLightboxMedia({
                                                        url: resolvedImageUrl,
                                                        prompt: msg.imagePrompt,
                                                        engine: msg.engine,
                                                        isNsfw: msg.isNsfw,
                                                        userName: msg.user_name || msg.user_email,
                                                        companionName: msg.companion_name,
                                                        createdAt: msg.created_at
                                                    })}
                                                    loading="lazy"
                                                />

                                                {/* Thumbnail Overlays */}
                                                <div className="absolute top-2 left-2 flex items-center gap-1.5 flex-wrap">
                                                    {/* Engine Tag */}
                                                    <span className={cn(
                                                        "px-2 py-0.5 rounded-md text-[8.5px] font-mono font-bold uppercase tracking-wider backdrop-blur-md shadow-sm border",
                                                        (msg.engine === 'novita' || /pony|novita/i.test(msg.engine || ''))
                                                            ? "bg-purple-950/80 text-purple-300 border-purple-500/40"
                                                            : "bg-cyan-950/80 text-cyan-300 border-cyan-500/40"
                                                    )}>
                                                        {(msg.engine === 'novita' || /pony|novita/i.test(msg.engine || '')) ? 'Novita · Pony V6' : 'Fal.ai · FLUX'}
                                                    </span>

                                                    {/* NSFW Tag */}
                                                    {msg.isNsfw && (
                                                        <span className="px-2 py-0.5 rounded-md text-[8.5px] font-mono font-bold uppercase tracking-wider bg-rose-950/80 text-rose-300 border border-rose-500/40 backdrop-blur-md">
                                                            🔞 Uncensored
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Click to expand overlay button */}
                                                <button
                                                    type="button"
                                                    onClick={() => setLightboxMedia({
                                                        url: resolvedImageUrl,
                                                        prompt: msg.imagePrompt,
                                                        engine: msg.engine,
                                                        isNsfw: msg.isNsfw,
                                                        userName: msg.user_name || msg.user_email,
                                                        companionName: msg.companion_name,
                                                        createdAt: msg.created_at
                                                    })}
                                                    className="absolute bottom-2 right-2 p-1.5 rounded-xl bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/20 opacity-0 group-hover/thumb:opacity-100 transition-opacity cursor-pointer shadow-lg"
                                                    title="Expand Image"
                                                >
                                                    <Maximize2 size={13} />
                                                </button>
                                            </div>

                                            {/* Image Prompt Snippet */}
                                            {msg.imagePrompt && (
                                                <p className="text-[10px] text-gray-400 font-mono mt-1.5 truncate max-w-[280px]">
                                                    <span className="text-gray-500">Prompt: </span>
                                                    {msg.imagePrompt}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        );
                    })}

                    <div ref={bottomMarkerRef} className="h-2" />
                </div>
            </div>

            {/* ── FULL-RESOLUTION LIGHTBOX MODAL ─────────────────────────── */}
            <AnimatePresence>
                {lightboxMedia && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 md:p-8"
                        onClick={() => setLightboxMedia(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-black/90 rounded-3xl border border-white/20 overflow-hidden max-w-4xl w-full max-h-[90vh] flex flex-col md:flex-row shadow-2xl"
                        >
                            {/* Left: Image Container */}
                            <div className="flex-1 bg-black flex items-center justify-center p-4 relative min-h-[300px]">
                                <img
                                    src={lightboxMedia.url}
                                    alt="Full image preview"
                                    className="max-h-[75vh] w-auto max-w-full object-contain rounded-xl shadow-2xl"
                                />
                            </div>

                            {/* Right: Metadata Inspector */}
                            <div className="w-full md:w-80 p-6 bg-slate-950/90 border-t md:border-t-0 md:border-l border-white/10 flex flex-col justify-between space-y-4">
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-xs font-black uppercase tracking-widest text-text-muted">Image Inspector</p>
                                        <button
                                            type="button"
                                            onClick={() => setLightboxMedia(null)}
                                            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white flex items-center justify-center transition-all cursor-pointer"
                                        >
                                            <X size={15} />
                                        </button>
                                    </div>

                                    <div className="space-y-2">
                                        <div>
                                            <span className="text-[10px] text-gray-400 uppercase font-black tracking-wider block">Engine</span>
                                            <span className="text-xs font-bold text-cyan-300">
                                                {lightboxMedia.engine || 'Fal.ai FLUX'}
                                            </span>
                                        </div>

                                        <div>
                                            <span className="text-[10px] text-gray-400 uppercase font-black tracking-wider block">Generated For</span>
                                            <span className="text-xs font-medium text-white">
                                                {lightboxMedia.userName} & {lightboxMedia.companionName}
                                            </span>
                                        </div>

                                        {lightboxMedia.isNsfw && (
                                            <div>
                                                <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                                    🔞 Uncensored / Zanmi+
                                                </span>
                                            </div>
                                        )}

                                        {lightboxMedia.prompt && (
                                            <div>
                                                <span className="text-[10px] text-gray-400 uppercase font-black tracking-wider block mb-1">Prompt</span>
                                                <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-gray-300 font-mono leading-relaxed max-h-48 overflow-y-auto">
                                                    {lightboxMedia.prompt}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-white/10 flex items-center gap-2">
                                    <a
                                        href={lightboxMedia.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex-1 py-2 px-3 rounded-xl bg-accent-primary hover:bg-accent-primary/80 text-white text-xs font-bold transition-all text-center flex items-center justify-center gap-2 shadow-lg"
                                    >
                                        <ExternalLink size={13} />
                                        <span>Open Full Image</span>
                                    </a>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
