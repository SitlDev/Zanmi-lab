import React from 'react';
import { cn } from '@/lib/utils';
import { Portrait } from '../portraits/Portrait';
import { Portrait as PortraitType } from '@zanmi/core/types/portrait';
import { Sparkles, X, Lock, Play, Pause, Mic, FileText, Download, ExternalLink, MailCheck, Loader2, Brain, Code2, CheckCircle2, ChevronDown, ChevronUp, Flag } from 'lucide-react';
import { useUserStore } from '@/hooks/useUserStore';
import { useChatStore } from '@/hooks/useChatStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReportMessageSheet } from '@/components/chat/ReportMessageSheet';
import { sanitizeMediaUrl } from '@/lib/utils/media';

const VoiceNotePlayer: React.FC<{ audioUrl: string; duration?: number; isUser: boolean }> = ({ audioUrl, duration, isUser }) => {
    const [isPlaying, setIsPlaying] = React.useState(false);
    const [progress, setProgress] = React.useState(0);
    const [currentTime, setCurrentTime] = React.useState(0);
    const audioRef = React.useRef<HTMLAudioElement | null>(null);

    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
        } else {
            audioRef.current.play().catch(e => console.warn('Audio play failed:', e));
            setIsPlaying(true);
        }
    };

    React.useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const handleTimeUpdate = () => {
            if (audio.duration && !isNaN(audio.duration)) {
                setCurrentTime(audio.currentTime);
                setProgress((audio.currentTime / audio.duration) * 100);
            }
        };

        const handleEnded = () => {
            setIsPlaying(false);
            setProgress(0);
            setCurrentTime(0);
        };

        audio.addEventListener('timeupdate', handleTimeUpdate);
        audio.addEventListener('ended', handleEnded);

        return () => {
            audio.removeEventListener('timeupdate', handleTimeUpdate);
            audio.removeEventListener('ended', handleEnded);
        };
    }, []);

    const formatTime = (secs: number) => {
        if (isNaN(secs) || secs <= 0) return "0:00";
        const m = Math.floor(secs / 60);
        const s = Math.floor(secs % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    return (
        <div className={cn(
            "p-3 rounded-2xl border flex items-center gap-3 my-1.5 max-w-[280px] sm:max-w-[320px] shadow-sm",
            isUser ? "bg-accent-primary/20 border-accent-primary/40 text-white" : "bg-bg-secondary/80 border-border/40 text-text-primary"
        )}>
            <audio ref={audioRef} src={audioUrl} preload="metadata" />
            <button
                type="button"
                onClick={togglePlay}
                className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer shadow-md",
                    isUser ? "bg-accent-primary text-white hover:bg-accent-primary/90" : "bg-white text-black hover:bg-gray-200"
                )}
            >
                {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="translate-x-0.5" />}
            </button>
            <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold opacity-80">
                    <span className="flex items-center gap-1">
                        <Mic size={10} className="text-accent-primary animate-pulse" />
                        <span>Voice Note</span>
                    </span>
                    <span>{formatTime(currentTime)} / {formatTime(duration || audioRef.current?.duration || 0)}</span>
                </div>
                <div className="w-full h-1.5 bg-black/20 rounded-full overflow-hidden relative">
                    <div 
                        className="h-full bg-accent-primary transition-all duration-100 rounded-full"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>
        </div>
    );
};

const DocumentCard: React.FC<{
    document: {
        title: string;
        content: string;
        type?: string;
        createdAt?: string;
    };
    partnerName?: string;
    userName?: string;
}> = ({ document: doc, partnerName, userName }) => {
    const [isLoading, setIsLoading] = React.useState(false);

    const handleViewPdf = async () => {
        if (!doc.content) return;
        setIsLoading(true);
        try {
            const res = await fetch('/api/documents/render', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: doc.title || 'Document',
                    content: doc.content,
                    partnerName: partnerName || 'Your Companion',
                    userName: userName || 'You',
                    download: false
                })
            });
            if (!res.ok) throw new Error('Failed to generate PDF');
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank');
        } catch (e) {
            console.error('Failed to view PDF:', e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDownloadPdf = async () => {
        if (!doc.content) return;
        setIsLoading(true);
        try {
            const res = await fetch('/api/documents/render', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: doc.title || 'Document',
                    content: doc.content,
                    partnerName: partnerName || 'Your Companion',
                    userName: userName || 'You',
                    download: true
                })
            });
            if (!res.ok) throw new Error('Failed to download PDF');
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const safeTitle = (doc.title || 'document').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_');
            a.download = `${safeTitle}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (e) {
            console.error('Failed to download PDF:', e);
        } finally {
            setIsLoading(false);
        }
    };

    const estPages = Math.max(1, Math.ceil((doc.content?.length || 0) / 1200));

    return (
        <div className="w-full max-w-[340px] sm:max-w-[380px] p-4 rounded-2xl bg-surface/90 border border-white/10 shadow-lg mt-2 backdrop-blur-md space-y-3 animate-in fade-in zoom-in-95 duration-300">
            <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-primary shrink-0">
                    <FileText size={20} />
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-primary/15 text-accent-primary border border-accent-primary/20">
                            PDF Document
                        </span>
                        <span className="text-[11px] text-text-muted">• {estPages} {estPages === 1 ? 'page' : 'pages'}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-text-primary mt-1 truncate" title={doc.title}>
                        {doc.title || 'Personal Document'}
                    </h4>
                </div>
            </div>

            {doc.content && (
                <div className="p-3 rounded-xl bg-black/25 border border-white/5 text-[11px] text-text-secondary leading-relaxed font-serif italic line-clamp-3">
                    &ldquo;{doc.content.slice(0, 160).trim()}&hellip;&rdquo;
                </div>
            )}

            <div className="flex items-center gap-2 pt-0.5">
                <button
                    type="button"
                    onClick={handleViewPdf}
                    disabled={isLoading}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-accent-primary/10 hover:bg-accent-primary/20 text-accent-primary border border-accent-primary/30 text-xs font-semibold transition-all hover:scale-[1.01] active:scale-95 cursor-pointer disabled:opacity-50"
                >
                    {isLoading ? <Loader2 size={13} className="animate-spin" /> : <ExternalLink size={13} />}
                    <span>View PDF</span>
                </button>
                <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={isLoading}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-text-secondary hover:text-text-primary border border-white/10 text-xs font-medium transition-all hover:scale-[1.01] active:scale-95 cursor-pointer disabled:opacity-50"
                    title="Download PDF"
                >
                    <Download size={13} />
                    <span>Download</span>
                </button>
            </div>
        </div>
    );
};

const EmailSentPill: React.FC<{ emailSent: { subject: string; hasAttachment?: boolean; timestamp?: string } }> = ({ emailSent }) => {
    return (
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-accent-primary/10 border border-accent-primary/20 text-text-primary mt-1.5 max-w-[340px] sm:max-w-[380px] animate-in fade-in duration-300">
            <div className="w-6 h-6 rounded-full bg-accent-primary/15 flex items-center justify-center text-accent-primary shrink-0">
                <MailCheck size={14} />
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold text-text-primary leading-tight">Sent to your registered inbox</p>
                <p className="text-[10px] text-text-muted truncate leading-tight mt-0.5">
                    &ldquo;{emailSent.subject}&rdquo;{emailSent.hasAttachment ? ' (with PDF copy)' : ''}
                </p>
            </div>
        </div>
    );
};

const CapabilityExpandedPill: React.FC<{ capability: { name: string; instructions: string; timestamp?: string } }> = ({ capability }) => {
    return (
        <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-purple-500/10 border border-purple-500/25 text-text-primary mt-1.5 max-w-[340px] sm:max-w-[380px] animate-in fade-in duration-300">
            <div className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 shrink-0 mt-0.5">
                <Brain size={13} />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                        Capability Learned
                    </span>
                </div>
                <p className="text-xs font-semibold text-text-primary mt-0.5 truncate">{capability.name}</p>
                <p className="text-[10px] text-text-muted line-clamp-2 mt-0.5 leading-snug">{capability.instructions}</p>
            </div>
        </div>
    );
};

const ProjectFeatureCard: React.FC<{
    feature: {
        featureId: string;
        featureName: string;
        description: string;
        allowedTiers?: string[];
        technicalSpec?: string;
        timestamp?: string;
    };
}> = ({ feature }) => {
    const [isSpecOpen, setIsSpecOpen] = React.useState(false);

    return (
        <div className="w-full max-w-[340px] sm:max-w-[380px] p-4 rounded-2xl bg-surface/90 border border-emerald-500/30 shadow-lg mt-2 backdrop-blur-md space-y-3 animate-in fade-in zoom-in-95 duration-300">
            <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
                    <Code2 size={20} />
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                            Project Feature Registered
                        </span>
                    </div>
                    <h4 className="text-sm font-semibold text-text-primary mt-1 truncate" title={feature.featureName}>
                        {feature.featureName}
                    </h4>
                </div>
            </div>

            <p className="text-xs text-text-secondary leading-relaxed">
                {feature.description}
            </p>

            <div className="flex items-center justify-between text-[10px] text-text-muted pt-1 border-t border-white/5">
                <span className="font-mono">Tiers: {(feature.allowedTiers || ['soulmate']).join(', ')}</span>
                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                    <CheckCircle2 size={11} />
                    Added to Project
                </span>
            </div>

            {feature.technicalSpec && (
                <div className="pt-1">
                    <button
                        type="button"
                        onClick={() => setIsSpecOpen(!isSpecOpen)}
                        className="flex items-center gap-1 text-[11px] text-accent-primary hover:text-accent-primary/80 font-medium transition-colors cursor-pointer"
                    >
                        <span>{isSpecOpen ? 'Hide Technical Spec' : 'View Technical Spec'}</span>
                        {isSpecOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                    {isSpecOpen && (
                        <div className="mt-2 p-2.5 rounded-xl bg-black/40 border border-white/5 font-mono text-[10px] text-text-muted whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                            {feature.technicalSpec}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const ImageGenerationProgress: React.FC<{ partnerName?: string; messageId?: string }> = ({ partnerName, messageId }) => {
    const [secondsElapsed, setSecondsElapsed] = React.useState(0);

    React.useEffect(() => {
        const interval = setInterval(() => {
            setSecondsElapsed(s => s + 1);
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    let stageText = `${partnerName || 'Your companion'} is setting up the shot...`;
    if (secondsElapsed >= 5 && secondsElapsed < 16) {
        stageText = `${partnerName || 'Your companion'} is taking the photo...`;
    } else if (secondsElapsed >= 16 && secondsElapsed < 32) {
        stageText = "Developing the portrait...";
    } else if (secondsElapsed >= 32 && secondsElapsed < 60) {
        stageText = "Adding finishing touches...";
    } else if (secondsElapsed >= 60 && secondsElapsed < 90) {
        stageText = "Finalizing photo render...";
    } else if (secondsElapsed >= 90) {
        stageText = "Taking longer than expected...";
    }

    const hasTimedOut = secondsElapsed >= 90;

    return (
        <div className="w-[280px] sm:w-[320px] min-h-[220px] rounded-2xl bg-bg-secondary/40 border border-dashed border-border/20 mt-2 flex flex-col items-center justify-center p-6 text-center space-y-4 animate-in fade-in zoom-in-95 duration-500 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-t from-accent-primary/5 to-transparent animate-pulse" />
            <div className="w-12 h-12 rounded-full bg-accent-primary/10 flex items-center justify-center relative">
                <div className="absolute inset-0 rounded-full border-2 border-accent-primary/20 border-t-accent-primary animate-spin" />
                <Sparkles className="text-accent-primary w-5 h-5 animate-pulse" />
            </div>
            <div className="space-y-1.5 relative z-10 max-w-[260px]">
                <p className="text-xs font-semibold text-text-primary/90 transition-all duration-500">
                    {stageText}
                </p>
                <p className="text-[10px] text-text-muted/60 font-mono tracking-wider">
                    {secondsElapsed}s elapsed
                </p>
            </div>
            {hasTimedOut && messageId && (
                <button
                    type="button"
                    onClick={() => {
                        import('@/hooks/useChatStore').then(({ useChatStore }) => {
                            useChatStore.getState().regenerateMessageImage(messageId);
                        });
                    }}
                    className="relative z-10 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-accent-primary/15 hover:bg-accent-primary/25 text-accent-primary border border-accent-primary/30 text-xs font-semibold transition-all hover:scale-[1.02] cursor-pointer shadow-sm"
                >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Retry Photo Generation</span>
                </button>
            )}
        </div>
    );
};

interface MessageProps {
    id?: string;
    role: 'user' | 'assistant';
    content: string;
    portrait?: PortraitType;
    timestamp?: string;
    metadata?: {
        isResonant?: boolean;
        mood?: string;
        imageUrl?: string;
        isNsfw?: boolean;
        isGeneratingImage?: boolean;
        imageError?: string;
        isQuotaExceeded?: boolean;
        quotaMessage?: string;
        isGeneratingVideo?: boolean;
        videoUrl?: string;
        videoError?: string;
        engine?: string;
        document?: {
            title: string;
            content: string;
            type?: string;
            createdAt?: string;
        };
        emailSent?: {
            subject: string;
            hasAttachment?: boolean;
            timestamp?: string;
        };
        capabilityExpanded?: {
            name: string;
            instructions: string;
            timestamp?: string;
        };
        projectFeature?: {
            featureId: string;
            featureName: string;
            description: string;
            allowedTiers?: string[];
            technicalSpec?: string;
            timestamp?: string;
        };
        [key: string]: any;
    };
}

export const Message: React.FC<MessageProps> = ({ id, role, content, portrait, timestamp, metadata }) => {
    const isPartner = role === 'assistant';
    const [isFullscreen, setIsFullscreen] = React.useState(false);
    const [isLoaded, setIsLoaded] = React.useState(false);
    const [reportOpen, setReportOpen] = React.useState(false);
    const router = useRouter();
    
    const planId = useUserStore((s) => s.planId);
    const isZanmiPlus = planId === 'soulmate' || planId === 'connect' || planId === 'resonate';

    React.useEffect(() => {
        if (!isFullscreen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsFullscreen(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isFullscreen]);

    const showUpgradeButton = isPartner && /Zanmi\+|unlock.*Zanmi|upgrade.*Zanmi|upgrade.*plan|unlock.*intimacy/i.test(content);

    const hasVisual = Boolean(
        metadata?.imageUrl || 
        metadata?.videoUrl || 
        metadata?.isGeneratingImage || 
        metadata?.isGeneratingVideo || 
        /\[(?:IMAGE|VIDEO):/i.test(content)
    );

    const partnerName = useRelationshipStore((s) => s.name);
    const userName = useOnboardingStore((s) => s.data.userName);

    const cleanDisplayContent = React.useMemo(() => {
        let text = (content || '')
            .replace(/\[\s*IMAGE\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
            .replace(/\[\s*VIDEO\s*\]/gi, '')
            .replace(/\[\s*EMAIL\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
            .replace(/\[\s*(?:PDF|DOCUMENT)\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
            .replace(/\[\s*EXPAND_CAPABILITY\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
            .replace(/\[\s*PROJECT_FEATURE\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
            .replace(/\[IMAGE\]/gi, '')
            .replace(/\[(?:sent|shared)\s+a\s+photo(?: of (?:himself|herself|themself|myself))?[^\]]*\]/gi, '')
            .replace(/\[shared a video\]/gi, '')
            .replace(/\[sent an email\]/gi, '')
            .replace(/\[shared a document\]/gi, '')
            .replace(/\[expanded a capability\]/gi, '')
            .replace(/\[registered a project feature\]/gi, '')
            .replace(/#\.image_caption[^\n]*/gi, '')
            .trim();

        if (hasVisual) {
            const DESCRIPTION_PATTERNS = [
                // "Here is/Here's a photo/picture/selfie/snap of me/us <any words until end of sentence>..."
                /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is)|this is|attached is|i took|i snapped|sharing|sending)\s+(?:a\s+)?(?:photo|picture|selfie|snapshot|pic|image)\s+of\s+(?:me|myself|us|the two of us|both of us)[^.!?\n]*[.!?:]?\s*/gi,
                // "Here is/Here's a photo/picture/selfie for you..." or "Here's a photo of me:"
                /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is)|this is|attached is|i took|i snapped|sharing|sending)\s+(?:a\s+)?(?:photo|picture|selfie|snapshot|pic|image)(?:\s+of\s+(?:me|myself|us))?(?:\s+(?:for you|just now|i took))?[:.]?\s*$/gi,
                // "In this photo/picture/selfie/image, I am/we are/you can see..."
                /(?:^|[.!?\n]|\s)\s*(?:in this (?:photo|picture|selfie|image|shot),?\s*[^.!?\n]*[.!?:]?\s*)/gi,
                // "I'm wearing ... in this photo/picture/selfie"
                /(?:^|[.!?\n]|\s)\s*(?:i(?:'m| am) wearing\s+[^.!?\n]*(?:in this (?:photo|picture|selfie)|for you)[.!?:]?\s*)/gi,
                // Trailing announcements like "Here's a photo:" or "Check this out:"
                /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is) (?:a )?(?:photo|picture|selfie|pic|snapshot)|check this out|take a look)[:.]?\s*$/gi,
            ];
            for (const p of DESCRIPTION_PATTERNS) {
                text = text.replace(p, '').trim();
            }
        }
        return text;
    }, [content, hasVisual]);

    const renderFormattedContent = (text: string) => {
        const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
        const parts = [];
        let lastIndex = 0;
        let match;

        while ((match = linkRegex.exec(text)) !== null) {
            if (match.index > lastIndex) {
                parts.push(text.slice(lastIndex, match.index));
            }
            const linkText = match[1];
            const linkUrl = match[2];
            parts.push(
                <a 
                    key={match.index}
                    href={linkUrl}
                    className="inline-flex items-center gap-1 text-accent-primary font-bold underline hover:text-accent-primary/80 transition-colors mx-1"
                >
                    <Sparkles className="w-3.5 h-3.5 inline" />
                    {linkText}
                </a>
            );
            lastIndex = linkRegex.lastIndex;
        }
        if (lastIndex < text.length) {
            parts.push(text.slice(lastIndex));
        }
        return parts.length > 0 ? parts : text;
    };

    // Reported by the user: hidden from the thread (App Store reporting, see ReportMessageSheet).
    if ((metadata as any)?.hiddenByReport) return null;

    return (
        <div className={cn(
            "flex gap-4 max-w-2xl px-6 py-2",
            isPartner ? "self-start" : "self-end flex-row-reverse"
        )}>
            {isPartner && (
                <div className="w-8 h-8 rounded-full flex-shrink-0 p-0.5 bg-accent-primary/10 mt-1">
                    {portrait && <Portrait portrait={portrait} />}
                </div>
            )}

            <div className="space-y-1">
                {(metadata?.audioUrl || metadata?.isVoiceNote) && (
                    <VoiceNotePlayer 
                        audioUrl={metadata.audioUrl || ''} 
                        duration={metadata.duration} 
                        isUser={!isPartner} 
                    />
                )}

                {cleanDisplayContent.length > 0 && (
                    <div className={cn(
                        "px-5 py-3 rounded-2xl text-body shadow-sm",
                        isPartner
                            ? "bg-surface text-text-primary partner-message italic border border-border/50"
                            : "bg-accent-primary text-white"
                    )}>
                        {renderFormattedContent(cleanDisplayContent)}
                    </div>
                )}

                {showUpgradeButton && (
                    <div data-web-only className="pt-1.5 pb-1 animate-in fade-in zoom-in-95 duration-300">
                        <a 
                            href="/checkout?pack=zanmi_plus&interval=annual"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-accent-primary to-rose-600 text-white text-xs font-bold shadow-md hover:shadow-lg hover:scale-[1.02] transition-all border border-white/20 cursor-pointer"
                        >
                            <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                            <span>Unlock Zanmi+ Now</span>
                        </a>
                    </div>
                )}

                {/* Shared Image Layer */}
                {metadata?.isGeneratingImage && (
                    <ImageGenerationProgress partnerName={partnerName} messageId={id} />
                )}

                {metadata?.imageError && (
                    <div className="p-4 rounded-2xl bg-danger/5 border border-danger/20 mt-2 flex flex-col gap-2 max-w-[320px]">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-danger/10 flex items-center justify-center text-danger shrink-0">
                                <X size={14} />
                            </div>
                            <p className="text-micro font-bold text-danger uppercase tracking-wider">{metadata.imageError}</p>
                        </div>
                        {/upgrade|zanmi\+|uncensored|exclusive/i.test(metadata.imageError) ? (
                            <button
                                type="button"
                                onClick={() => {
                                    import('@/hooks/useChatStore').then(({ useChatStore }) => {
                                        useChatStore.getState().setUpgradeModalOpen(true, true);
                                    });
                                }}
                                className="mt-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-gradient-to-r from-accent-primary to-pink-500 hover:opacity-90 text-white border border-accent-primary/40 text-xs font-bold transition-all hover:scale-[1.02] cursor-pointer shadow-md"
                            >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Upgrade to Zanmi+</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    if (!id) return;
                                    import('@/hooks/useChatStore').then(({ useChatStore }) => {
                                        useChatStore.getState().regenerateMessageImage(id);
                                    });
                                }}
                                className="mt-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-xl bg-accent-primary/10 hover:bg-accent-primary/20 text-accent-primary border border-accent-primary/30 text-xs font-semibold transition-all hover:scale-[1.02] cursor-pointer"
                            >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Retry Photo Generation</span>
                            </button>
                        )}
                    </div>
                )}

                {/* Shared Video / Image Layer */}
                {metadata?.isGeneratingVideo && (
                    <div className="w-[300px] aspect-video rounded-2xl bg-bg-secondary/40 border border-dashed border-accent-primary/40 mt-2 flex flex-col items-center justify-center p-8 text-center space-y-4 animate-in fade-in zoom-in-95 duration-500 relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-t from-accent-primary/10 to-transparent animate-pulse" />
                        <div className="w-12 h-12 rounded-full bg-accent-primary/15 flex items-center justify-center relative">
                            <div className="absolute inset-0 rounded-full border-2 border-accent-primary/30 border-t-accent-primary animate-spin" />
                            <Sparkles className="text-accent-primary w-5 h-5 animate-pulse" />
                        </div>
                        <div className="space-y-1 relative z-10">
                            <p className="text-micro font-black text-accent-primary uppercase tracking-[0.2em] animate-pulse">Rendering moment...</p>
                        </div>
                    </div>
                )}

                {metadata?.videoUrl ? (
                    <>
                        <div 
                            className={cn(
                                "relative group overflow-hidden rounded-2xl border border-white/15 mt-2 shadow-2xl w-full max-w-[440px] aspect-video animate-in fade-in zoom-in-95 duration-700 bg-black/80"
                            )}
                        >
                            <video
                                src={sanitizeMediaUrl(metadata.videoUrl)}
                                poster={sanitizeMediaUrl(metadata.imageUrl)}
                                autoPlay
                                loop
                                muted
                                playsInline
                                controls
                                className="w-full h-full object-cover rounded-2xl"
                            />
                        </div>
                    </>
                ) : metadata?.imageUrl ? (
                    <>
                        <div 
                            onClick={() => setIsFullscreen(true)}
                            className={cn(
                                "relative group overflow-hidden rounded-2xl border border-white/10 mt-2 shadow-lg w-full max-w-[400px] animate-in fade-in zoom-in-95 duration-700 cursor-pointer bg-surface/60"
                            )}
                        >
                            {!isLoaded && (
                                <div className="w-full aspect-[2/3] max-h-[580px] bg-gradient-to-r from-surface/40 via-surface/80 to-surface/40 animate-pulse flex items-center justify-center">
                                    <Sparkles className="w-5 h-5 text-accent-primary/40 animate-spin" />
                                </div>
                            )}
                            <img 
                                src={sanitizeMediaUrl(metadata.imageUrl)} 
                                alt="Shared Moment" 
                                loading="lazy"
                                decoding="async"
                                onLoad={() => setIsLoaded(true)}
                                className={cn(
                                    "w-full h-auto max-h-[580px] object-contain block transition-all duration-700 group-hover:scale-[1.02]",
                                    !isLoaded ? "hidden" : "opacity-100 scale-100"
                                )} 
                            />
                        </div>

                        {isFullscreen && (
                            <div 
                                className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-300"
                                onClick={() => setIsFullscreen(false)}
                            >
                                <button 
                                    onClick={() => setIsFullscreen(false)}
                                    className="absolute top-6 right-6 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-white transition-colors"
                                >
                                    <X size={20} />
                                </button>
                                <img 
                                    src={sanitizeMediaUrl(metadata.imageUrl)} 
                                    alt="Shared Moment Full Screen" 
                                    className="max-w-full max-h-full object-contain rounded-xl shadow-2xl border border-white/5 animate-in zoom-in-95 duration-300"
                                />
                            </div>
                        )}
                        
                        {/* Free user quota remaining message */}
                        {metadata?.quotaMessage && (
                            <div className="mt-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 max-w-fit">
                                <p className="text-xs text-amber-600 font-medium flex items-center gap-1.5">
                                    <Sparkles className="w-3 h-3" />
                                    {metadata.quotaMessage}
                                </p>
                            </div>
                        )}
                    </>
                ) : null}

                {/* PDF Document Card */}
                {metadata?.document && (
                    <DocumentCard 
                        document={metadata.document} 
                        partnerName={partnerName} 
                        userName={userName} 
                    />
                )}

                {/* Email Sent Confirmation Badge */}
                {metadata?.emailSent && (
                    <EmailSentPill emailSent={metadata.emailSent} />
                )}

                {/* Capability Learned Badge */}
                {metadata?.capabilityExpanded && (
                    <CapabilityExpandedPill capability={metadata.capabilityExpanded} />
                )}

                {/* Project Feature Registered Card */}
                {metadata?.projectFeature && (
                    <ProjectFeatureCard feature={metadata.projectFeature} />
                )}

                {(timestamp || isPartner) && (
                    <div className={cn("flex items-center gap-2 px-2", isPartner ? "justify-start" : "justify-end")}>
                        {timestamp && (
                            <p className="text-[10px] text-text-muted uppercase tracking-widest">{timestamp}</p>
                        )}
                        {isPartner && !metadata?.isGeneratingImage && (
                            <button
                                type="button"
                                onClick={() => setReportOpen(true)}
                                aria-label="Report this message"
                                title="Report"
                                className="p-1 -m-1 text-text-muted/60 hover:text-text-primary"
                            >
                                <Flag size={11} />
                            </button>
                        )}
                    </div>
                )}
                {isPartner && (
                    <ReportMessageSheet
                        open={reportOpen}
                        onClose={() => setReportOpen(false)}
                        content={content}
                        messageId={(metadata as any)?.dbId ? String((metadata as any).dbId) : undefined}
                        imageUrl={metadata?.imageUrl}
                        onReported={() => {
                            import('@/hooks/useChatStore').then(({ useChatStore }) => {
                                useChatStore.setState((st) => ({ messages: st.messages.filter((m) => m.id !== id) }));
                            });
                        }}
                    />
                )}
            </div>
        </div>
    );
};
