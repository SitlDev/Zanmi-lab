"use client";

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    ShieldCheck, Moon, Sun, Sunrise, Ghost, Sparkles, Zap, Lock,
    Plus, Minus, Volume2, Mic, Heart, Palette, Radio, 
    Smartphone, Download, Shield, Sliders, CheckCircle2, ChevronRight, Activity,
    SlidersHorizontal, Sparkle, Settings as SettingsIcon, Brain, RefreshCw, Save, AlertCircle,
    type LucideIcon
} from 'lucide-react';
import { useSettingsStore, VisualTheme } from '@/hooks/useSettingsStore';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useUserStore } from '@/hooks/useUserStore';
import { useHardwareStore } from '@/hooks/useHardwareStore';
import { getCompanionOutreachEnabled, getEmailNotificationsEnabled, setCompanionOutreachEnabled, setEmailNotificationsEnabled } from '@/actions/email-preferences';
import { triggerLocalHaptic } from '@/utils/haptics';
import { useSession } from 'next-auth/react';
import { UpgradeModal } from '@/components/abundance/UpgradeModal';
import { PhysicalBridgeModal } from '@/components/abundance/PhysicalBridgeModal';
import { BackstoryEditor } from '@/components/settings/BackstoryEditor';
import { CompanionGuidanceEditor } from '@/components/settings/CompanionGuidanceEditor';
import { useIsStoreApp } from '@/lib/store-app-client';
import { postToNative } from '@/lib/native-bridge';
import { CustomAvatarGenerator } from '@/components/settings/CustomAvatarGenerator';
import { SelfieReferenceManager } from '@/components/settings/SelfieReferenceManager';
import { SillyTavernImporter } from '@/components/settings/SillyTavernImporter';
import { PromoCodeRedeemer } from '@/components/settings/PromoCodeRedeemer';
import { ReferralCard } from '@/components/settings/ReferralCard';
import { PrivacyControlCenter } from '@/components/settings/PrivacyControlCenter';
import { usePricingCohort } from '@/hooks/usePricingCohort';
import { updatePartnerSettings } from '@/actions/chat';
import { isAdminEmail } from '@/lib/admins';
import { cn } from '@/lib/utils';
import { parseCustomTraits, type TraitMap } from '@/lib/companion-traits';

type PersonalitySnapshot = {
    companionName: string; temperament: string; humor: string; voice: string; hair: string;
    eyes: string; body: string; wardrobe: string; trope: string; petName: string;
};

// Visual Theme Configuration
const THEMES: Array<{ id: VisualTheme; label: string; icon: any; color: string; tier: number }> = [
    { id: 'romantic-dark', label: 'Romantic', icon: Moon, color: 'bg-[#c4626a]', tier: 1 },
    { id: 'calm-light', label: 'Calm', icon: Sun, color: 'bg-[#7a9e8e]', tier: 1 },
    { id: 'motivational-warm', label: 'Motivation', icon: Sunrise, color: 'bg-[#e8a030]', tier: 2 },
    { id: 'midnight', label: 'Midnight', icon: Ghost, color: 'bg-[#38bdf8]', tier: 3 },
    { id: 'sunset', label: 'Sunset', icon: Sunrise, color: 'bg-[#fb923c]', tier: 3 },
    { id: 'ethereal', label: 'Ethereal', icon: Sparkles, color: 'bg-[#c084fc]', tier: 3 },
    { id: 'celestial', label: 'Celestial', icon: Moon, color: 'bg-[#9333ea]', tier: 5 },
    { id: 'singularity', label: 'Singularity', icon: Zap, color: 'bg-[#10b981]', tier: 6 },
    { id: 'incarnation', label: 'Incarnation', icon: Ghost, color: 'bg-[#dc2626]', tier: 7 },
];

const LANGUAGES = [
    'Words of Affirmation',
    'Acts of Service',
    'Receiving Gifts',
    'Quality Time',
    'Physical Touch',
];

const VOICE_ACCENTS = [
    { id: 'deep-british', label: 'Deep & Husky (British Accent)' },
    { id: 'soft-french', label: 'Soft & Gentle (French Accent)' },
    { id: 'melodic-australian', label: 'Melodic & Warm (Australian Accent)' },
    { id: 'gentle-southern', label: 'Gentle & Sweet (American Southern)' },
    { id: 'playful-japanese', label: 'Playful & Cute (Japanese-English)' },
    { id: 'balanced-american', label: 'Natural & Balanced (Standard Accent)' },
];

const SOUNDSCAPES = [
    { id: 'rain', label: 'Rainy Window 🌧️' },
    { id: 'fireplace', label: 'Fireplace Crackle 🔥' },
    { id: 'cafe', label: 'Cozy Cafe Jazz ☕' },
    { id: 'lofi', label: 'Lo-Fi Chill Beats 🎧' },
    { id: 'starlight', label: 'Starlight Ambient 🌌' },
];

const TEMPERAMENTS = ['Empathetic', 'Playful', 'Bold', 'Seductive', 'Intellectual', 'Gentle'];
const HUMORS = ['Witty & Sarcastic', 'Playful & Teasing', 'Dry & Clever', 'Gentle & Sweet', 'Warm & Cheerful'];
const RELATIONSHIP_TROPES = ['Eternal Soulmates', 'Childhood Friends to Lovers', 'Secret Romance', 'Protector & Confidante', 'Enemies to Lovers'];
const HAIR_STYLES = ['Raven Black Wavy', 'Golden Blonde Sleek', 'Chestnut Brown Curls', 'Platinum Silver Bob', 'Auburn Pixie Cut'];
const EYE_COLORS = ['Emerald Green', 'Deep Sapphire Blue', 'Warm Hazel', 'Dark Amber', 'Amethyst Violet'];
const BODY_TYPES = ['Athletic & Toned', 'Curvy & Soft', 'Petite & Slender', 'Tall & Elegant', 'Hourglass'];
const WARDROBE_ARCHETYPES = ['Casual Chic', 'Elegant Evening', 'Cozy Loungewear', 'Streetwear & Denim', 'Vintage Romance'];

// ── Reusable Interactive Toggle Switch ──────────────────────────────────────────
interface ToggleSwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    label?: string;
    id?: string;
}

function ToggleSwitch({ checked, onChange, disabled = false, label, id }: ToggleSwitchProps) {
    return (
        <div className="flex items-center gap-2.5 shrink-0">
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={label}
                id={id}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={cn(
                    "w-12 h-6 rounded-full relative transition-all duration-300 flex items-center p-0.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-accent-primary/40",
                    checked
                        ? "bg-accent-primary shadow-[0_0_12px_rgba(244,63,94,0.4)]"
                        : "bg-white/10 border border-white/10 hover:bg-white/15",
                    disabled && "opacity-40 cursor-not-allowed"
                )}
            >
                <motion.div
                    animate={{ x: checked ? 24 : 2 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className="w-5 h-5 rounded-full bg-white shadow-md flex items-center justify-center text-[8px] font-black text-black select-none"
                />
            </button>
            <span className={cn(
                "text-[10px] font-mono font-bold tracking-wider uppercase select-none min-w-[26px]",
                checked ? "text-accent-primary font-black" : "text-text-muted"
            )}>
                {checked ? 'ON' : 'OFF'}
            </span>
        </div>
    );
}

// ── Accordion Category Component with + and - Expansion ───────────────────────
interface AccordionCategoryProps {
    id: string;
    title: string;
    subtitle?: string;
    icon: LucideIcon;
    badge?: string;
    badgeColor?: string;
    isOpen: boolean;
    onToggle: () => void;
    children: React.ReactNode;
}

function AccordionCategory({
    id,
    title,
    subtitle,
    icon: Icon,
    badge,
    badgeColor = "bg-accent-primary/20 text-accent-primary border-accent-primary/30",
    isOpen,
    onToggle,
    children
}: AccordionCategoryProps) {
    return (
        <section 
            id={`category-${id}`}
            className={cn(
                "rounded-[2rem] border transition-all duration-300 overflow-hidden shadow-xl min-w-0 max-w-full",
                isOpen 
                    ? "bg-bg-secondary/70 border-accent-primary/35 shadow-[0_12px_40px_rgba(0,0,0,0.35)] ring-1 ring-accent-primary/20"
                    : "bg-bg-secondary/35 border-border/20 hover:border-white/20 hover:bg-bg-secondary/55"
            )}
        >
            <button
                type="button"
                onClick={onToggle}
                className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left cursor-pointer transition-colors select-none"
                aria-expanded={isOpen}
            >
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                    <div className={cn(
                        "w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300",
                        isOpen
                            ? "bg-gradient-to-tr from-accent-primary to-rose-400 text-white shadow-md shadow-accent-primary/30 scale-105"
                            : "bg-white/5 text-text-muted border border-white/10"
                    )}>
                        <Icon size={20} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-display font-bold text-base sm:text-lg text-text-primary">
                                {title}
                            </h3>
                            {badge && (
                                <span className={cn(
                                    "px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border",
                                    badgeColor
                                )}>
                                    {badge}
                                </span>
                            )}
                        </div>
                        {subtitle && (
                            <p className="text-xs text-text-muted truncate mt-0.5 max-w-sm sm:max-w-md">
                                {subtitle}
                            </p>
                        )}
                    </div>
                </div>

                {/* + and - Indicator Button */}
                <div className={cn(
                    "w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-all font-mono font-bold text-sm",
                    isOpen
                        ? "bg-accent-primary/25 border-accent-primary/60 text-accent-primary shadow-sm"
                        : "bg-white/5 border-white/15 text-text-muted hover:text-white hover:bg-white/10"
                )}>
                    {isOpen ? (
                        <span className="text-lg leading-none select-none font-black">-</span>
                    ) : (
                        <span className="text-base leading-none select-none font-black">+</span>
                    )}
                </div>
            </button>

            <AnimatePresence initial={false}>
                {isOpen && (
                    <motion.div
                        key="content"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: "easeInOut" }}
                    >
                        <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-white/5 space-y-6 min-w-0 max-w-full">
                            {children}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </section>
    );
}

// ── Main Settings View ─────────────────────────────────────────────────────────
export function SettingsView() {
    const storeApp = useIsStoreApp();
    const { 
        theme, setTheme, 
        loveLanguage, setLoveLanguage, 
        isWhisperMode, setWhisperMode, 
        isHapticEnabled, setHaptics,
        isSoundscapeEnabled, setSoundscapeEnabled,
        soundscapeId, setSoundscapeId,
        isAutoVisionMemoryEnabled, setAutoVisionMemoryEnabled,
        isRealisticFrictionEnabled, setRealisticFrictionEnabled,
        voiceVolume, ambientVolume, setVolumes 
    } = useSettingsStore();

    const { data: onboarding, updateData: updateOnboarding } = useOnboardingStore();
    const { unlocks, phaseId, name: partnerName } = useRelationshipStore();
    const { planId, featureGates } = useUserStore();
    const { data: session } = useSession();
    const { isConnected: isHardwareConnected, triggerPulse } = useHardwareStore();
    const { cohort, pricing: cohortPricing } = usePricingCohort();

    const isAdmin = isAdminEmail(session?.user?.email);
    const isZanmiPlus = planId === 'soulmate' || planId === 'zanmi_plus' || isAdmin;

    // Accordion expansion state: Plan is open by default, others start collapsed
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
        plan: true,
        voice: false,
        personality: false,
        appearance: false,
        haptics: false,
        integrations: false,
        privacy: false,
    });

    const [portalLoading, setPortalLoading] = useState(false);
    const [cancelLoading, setCancelLoading] = useState(false);
    const [cancelNotice, setCancelNotice] = useState<string | null>(null);
    const [switchLoading, setSwitchLoading] = useState(false);
    const [switchNotice, setSwitchNotice] = useState<string | null>(null);
    const [isAbundanceOpen, setIsAbundanceOpen] = useState(false);
    const [isBridgeOpen, setIsBridgeOpen] = useState(false);
    const [isTestingVibration, setIsTestingVibration] = useState(false);
    const [vibrationFeedback, setVibrationFeedback] = useState<string | null>(null);

    // Companion personality state. Start from what is saved (custom_traits + onboarding store hydrated from the
    // partners row), not hard-coded defaults, so saving never resets choices the user didn't touch.
    const customTraits = (onboarding as any).custom_traits || onboarding.customTraits || '';
    const buildPersonalitySnapshot = (): PersonalitySnapshot => {
        const t = parseCustomTraits(customTraits);
        return {
            companionName: onboarding.partnerName || partnerName || 'Zanmi',
            temperament: onboarding.temperament || 'Empathetic',
            humor: onboarding.humor || 'Playful',
            voice: t.voice || 'deep-british',
            hair: t.hair || 'Raven Black Wavy',
            eyes: t.eyes || 'Emerald Green',
            body: t.body || 'Athletic & Toned',
            wardrobe: t.wardrobe || 'Casual Chic',
            trope: t.trope || 'Eternal Soulmates',
            petName: t.petName || 'My Love',
        };
    };
    const initialSnapshot = React.useMemo(buildPersonalitySnapshot, []); // eslint-disable-line react-hooks/exhaustive-deps
    const hydratedSnapshotRef = React.useRef<PersonalitySnapshot>(initialSnapshot);
    const [companionName, setCompanionName] = useState(initialSnapshot.companionName);
    const [petName, setPetName] = useState(initialSnapshot.petName);
    const [voiceAccent, setVoiceAccent] = useState(initialSnapshot.voice);
    const [customElevenLabsId, setCustomElevenLabsId] = useState('');
    const [temperament, setTemperament] = useState(initialSnapshot.temperament);
    const [humor, setHumor] = useState(initialSnapshot.humor);
    const [relationshipTrope, setRelationshipTrope] = useState(initialSnapshot.trope);
    const [hairStyle, setHairStyle] = useState(initialSnapshot.hair);
    const [eyeColor, setEyeColor] = useState(initialSnapshot.eyes);
    const [bodyType, setBodyType] = useState(initialSnapshot.body);
    const [wardrobe, setWardrobe] = useState(initialSnapshot.wardrobe);
    const currentPersonality = (): PersonalitySnapshot => ({
        companionName, temperament, humor, voice: voiceAccent, hair: hairStyle, eyes: eyeColor,
        body: bodyType, wardrobe, trope: relationshipTrope, petName,
    });

    // Settings often mounts before the server sync fills the stores (always, in a private window).
    // When fresher saved data arrives, adopt it for every field the user hasn't edited yet.
    useEffect(() => {
        const fresh = buildPersonalitySnapshot();
        const prev = hydratedSnapshotRef.current;
        const cur = currentPersonality();
        const pick = <K extends keyof PersonalitySnapshot>(k: K) => (cur[k] === prev[k] ? fresh[k] : cur[k]);
        setCompanionName(pick('companionName'));
        setTemperament(pick('temperament'));
        setHumor(pick('humor'));
        setVoiceAccent(pick('voice'));
        setHairStyle(pick('hair'));
        setEyeColor(pick('eyes'));
        setBodyType(pick('body'));
        setWardrobe(pick('wardrobe'));
        setRelationshipTrope(pick('trope'));
        setPetName(pick('petName'));
        hydratedSnapshotRef.current = fresh;
    }, [onboarding.partnerName, partnerName, onboarding.temperament, onboarding.humor, customTraits]); // eslint-disable-line react-hooks/exhaustive-deps
    const [isSavingPersonality, setIsSavingPersonality] = useState(false);
    const [personalitySaved, setPersonalitySaved] = useState(false);

    // Email notifications (marketing + companion check-in / digest emails). Backed by users.marketing_opt_out.
    const [emailNotifsEnabled, setEmailNotifsEnabled] = useState<boolean | null>(null);
    const [emailNotifsSaving, setEmailNotifsSaving] = useState(false);
    const [emailNotifsError, setEmailNotifsError] = useState<string | null>(null);
    useEffect(() => {
        let cancelled = false;
        getEmailNotificationsEnabled().then(res => {
            if (!cancelled && res.success && typeof res.enabled === 'boolean') setEmailNotifsEnabled(res.enabled);
        }).catch(() => {});
        return () => { cancelled = true; };
    }, []);
    const handleEmailNotifsChange = async (val: boolean) => {
        const previous = emailNotifsEnabled;
        setEmailNotifsEnabled(val);
        setEmailNotifsSaving(true);
        setEmailNotifsError(null);
        const res = await setEmailNotificationsEnabled(val).catch(() => ({ success: false } as { success: boolean }));
        setEmailNotifsSaving(false);
        if (!res.success) {
            setEmailNotifsEnabled(previous);
            setEmailNotifsError('Could not save. Please try again.');
        }
    };

    // "Let my companion message me" (in-app outreach after inactivity). Default on.
    const [outreachEnabled, setOutreachEnabled] = useState<boolean | null>(null);
    const [outreachSaving, setOutreachSaving] = useState(false);
    const [outreachError, setOutreachError] = useState<string | null>(null);
    useEffect(() => {
        let cancelled = false;
        getCompanionOutreachEnabled().then(res => {
            if (!cancelled && res.success && typeof res.enabled === 'boolean') setOutreachEnabled(res.enabled);
        }).catch(() => {});
        return () => { cancelled = true; };
    }, []);
    const handleOutreachChange = async (val: boolean) => {
        const previous = outreachEnabled;
        setOutreachEnabled(val);
        setOutreachSaving(true);
        setOutreachError(null);
        const res = await setCompanionOutreachEnabled(val).catch(() => ({ success: false } as { success: boolean }));
        setOutreachSaving(false);
        if (!res.success) {
            setOutreachEnabled(previous);
            setOutreachError('Could not save. Please try again.');
        }
    };

    const toggleSection = (section: string) => {
        setExpandedSections(prev => ({
            ...prev,
            [section]: !prev[section]
        }));
    };

    const expandAll = () => {
        setExpandedSections({
            plan: true,
            voice: true,
            personality: true,
            appearance: true,
            haptics: true,
            integrations: true,
            privacy: true,
        });
    };

    const collapseAll = () => {
        setExpandedSections({
            plan: false,
            voice: false,
            personality: false,
            appearance: false,
            haptics: false,
            integrations: false,
            privacy: false,
        });
    };

    const SETTINGS_SECTION_IDS = ['plan', 'voice', 'personality', 'appearance', 'haptics', 'integrations', 'privacy'] as const;
    const allSectionsExpanded = SETTINGS_SECTION_IDS.every((id) => expandedSections[id]);
    const allSectionsCollapsed = SETTINGS_SECTION_IDS.every((id) => !expandedSections[id]);

    const handleSavePersonality = async () => {
        setIsSavingPersonality(true);
        setPersonalitySaved(false);

        // Only send picker keys the user actually changed; the server merges them over the saved string.
        const cur = currentPersonality();
        const base = hydratedSnapshotRef.current;
        const savedTraits = parseCustomTraits(customTraits);
        const changedTraits: TraitMap = {};
        (['voice', 'hair', 'eyes', 'body', 'wardrobe', 'trope', 'petName'] as const).forEach((k) => {
            if (cur[k] !== base[k] || savedTraits[k]) changedTraits[k] = cur[k];
        });
        const customTraitsString = Object.keys(changedTraits).length
            ? (Object.entries(changedTraits) as [string, string][]).map(([k, v]) => `${k}:${v}`).join(';')
            : undefined;

        try {
            await updatePartnerSettings({
                name: companionName,
                temperament,
                humor,
                ...(customTraitsString ? { custom_traits: customTraitsString } : {}),
                love_language: loveLanguage,
            });
            hydratedSnapshotRef.current = cur;

            updateOnboarding({
                partnerName: companionName,
                temperament,
                humor,
            });

            setPersonalitySaved(true);
            setTimeout(() => setPersonalitySaved(false), 3000);
        } catch (err) {
            console.error('Failed to save partner settings:', err);
        } finally {
            setIsSavingPersonality(false);
        }
    };

    const handleManageSubscription = async () => {
        setPortalLoading(true);
        try {
            const res = await fetch('/api/stripe/portal', { method: 'POST' });
            const { url, error } = await res.json();
            if (error) throw new Error(error);
            window.location.href = url;
        } catch (e) {
            console.error("Failed to open billing portal", e);
            setPortalLoading(false);
        }
    };

    const handleSwitchInterval = async (interval: 'monthly' | 'annual') => {
        setSwitchLoading(true);
        setSwitchNotice(null);
        try {
            const res = await fetch('/api/stripe/upgrade-subscription', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ interval, discount: true, cohort }),
            });
            const data = await res.json();
            if (data.error) {
                if (data.redirectUrl) {
                    window.location.href = data.redirectUrl;
                    return;
                }
                throw new Error(data.error);
            }
            setSwitchNotice(data.message || 'Subscription updated successfully.');
            await useUserStore.getState().syncAbundance();
        } catch (e: any) {
            // Graceful fallback to Stripe portal for user confirmation
            handleManageSubscription();
        } finally {
            setSwitchLoading(false);
        }
    };

    const handleCancelSubscription = async () => {
        if (!confirm("Are you sure you want to cancel your Zanmi subscription?\n\nYou will retain full access to all Zanmi+ features until the end of your current billing period.")) {
            return;
        }

        setCancelLoading(true);
        setCancelNotice(null);

        try {
            const res = await fetch('/api/stripe/cancel-subscription', { method: 'POST' });
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            setCancelNotice(data.message || 'Subscription will cancel at period end.');
        } catch (e: any) {
            alert(`Error: ${e.message || 'Failed to cancel subscription'}`);
        } finally {
            setCancelLoading(false);
        }
    };

    return (
        <div className="space-y-6 pb-20 w-full max-w-4xl mx-auto min-w-0">
            <UpgradeModal isOpen={isAbundanceOpen} onClose={() => setIsAbundanceOpen(false)} />
            <PhysicalBridgeModal isOpen={isBridgeOpen} onClose={() => setIsBridgeOpen(false)} />

            {/* Header with Expand / Collapse Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-white/5">
                <div>
                    <h2 className="text-xl sm:text-2xl font-display font-bold text-text-primary flex items-center gap-2.5">
                        <SettingsIcon size={22} className="text-accent-primary" />
                        Settings & Customization
                    </h2>
                    <p className="text-xs text-text-muted mt-1">
                        Configure voice, personality, themes{storeApp ? '' : ', haptic sync'} and vault controls.
                    </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <button
                        type="button"
                        onClick={expandAll}
                        disabled={allSectionsExpanded}
                        aria-pressed={allSectionsExpanded}
                        className={cn(
                            "px-3 py-1.5 rounded-full border text-[10px] font-bold transition-all flex items-center gap-1.5",
                            allSectionsExpanded
                                ? "bg-white/5 border-white/10 text-text-muted cursor-not-allowed opacity-50"
                                : "bg-white/10 hover:bg-white/20 border-white/20 text-white cursor-pointer"
                        )}
                    >
                        <Plus size={12} />
                        <span>Expand All</span>
                    </button>
                    <button
                        type="button"
                        onClick={collapseAll}
                        disabled={allSectionsCollapsed}
                        className={cn(
                            "px-3 py-1.5 rounded-full border text-[10px] font-bold transition-all flex items-center gap-1.5",
                            allSectionsCollapsed
                                ? "bg-white/5 border-white/10 text-text-muted cursor-not-allowed opacity-50"
                                : "bg-white/10 hover:bg-white/20 border-white/20 text-white cursor-pointer"
                        )}
                    >
                        <Minus size={12} />
                        <span>Collapse All</span>
                    </button>
                </div>
            </div>

            {/* ── Category 1: 💳 Plan & Subscription ──────────────────────────── */}
            {/* Store app: membership goes through the native paywall (Apple / Google in-app purchase). */}
            {storeApp && (
                <div className="mb-4 p-5 rounded-2xl bg-surface/30 border border-white/5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <div className="text-xs font-bold text-text-primary">{(!planId || planId === 'signal') ? 'Spark' : 'Zanmi+'}</div>
                        <p className="text-xs text-text-secondary">{(!planId || planId === 'signal') ? 'Unlimited messages and photos, voice calls and more with Zanmi+.' : 'Your Zanmi+ membership is active.'}</p>
                    </div>
                    {(!planId || planId === 'signal') ? (
                        <button type="button" onClick={() => postToNative({ type: 'zanmi:open-paywall', reason: 'settings' })}
                            className="shrink-0 px-4 py-2 rounded-full bg-accent-primary text-white text-xs font-bold">Get Zanmi+</button>
                    ) : (
                        <a href="https://apps.apple.com/account/subscriptions" className="shrink-0 px-4 py-2 rounded-full border border-white/20 text-text-primary text-xs font-bold">Manage</a>
                    )}
                </div>
            )}

            {/* Web: plans and billing (Stripe). Hidden in the store app. */}
            <div data-web-only>
            <AccordionCategory
                id="plan"
                title="Plan & Membership"
                subtitle={(!planId || planId === 'signal') ? "Spark Tier (Free Access)" : "Zanmi+ Active Member"}
                icon={ShieldCheck}
                badge={(!planId || planId === 'signal') ? "Free Tier" : "Zanmi+ Active"}
                badgeColor={(!planId || planId === 'signal') ? "bg-white/10 text-white/70 border-white/20" : "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"}
                isOpen={expandedSections.plan}
                onToggle={() => toggleSection('plan')}
            >
                <div className="flex flex-col gap-6 p-5 rounded-2xl bg-surface/30 border border-white/5 min-w-0 max-w-full">
                    <div className="flex flex-col gap-4 min-w-0">
                        <div className="space-y-1.5 min-w-0">
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-text-primary">
                                <Sparkles size={14} className="text-accent-primary shrink-0" />
                                <span className="whitespace-normal break-words">{(!planId || planId === 'signal') ? 'Free Spark Tier ($0.00)' : 'Zanmi+ All-Access Membership'}</span>
                            </div>
                            <p className="text-xs text-text-secondary leading-relaxed">
                                {(!planId || planId === 'signal')
                                    ? 'Upgrade to Zanmi+ for fewer limits for adults 25+, unlimited photos, real-time voice calls, live camera vision, and haptic sync. Private and judgment-free.'
                                    : 'Your Zanmi+ subscription is active: fewer limits for adults 25+, unlimited photos, real-time voice calls, live camera vision, and smart toy sync.'
                                }
                            </p>
                        </div>

                        <div className="flex flex-col gap-2 w-full min-w-0">
                            {(!planId || planId === 'signal') ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            window.location.href = `/checkout?pack=zanmi_plus&interval=annual${cohort ? `&cohort=${cohort}` : ''}`;
                                        }}
                                        className="w-full px-4 py-2.5 rounded-full bg-gradient-to-r from-accent-primary via-rose-500 to-accent-primary hover:brightness-110 text-white font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-accent-primary/25 cursor-pointer flex items-center justify-center gap-1.5 whitespace-normal text-center"
                                    >
                                        <Sparkles size={13} className="shrink-0" />
                                        <span>Annual — ~$8.25/mo ($99/yr)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            window.location.href = '/checkout?pack=zanmi_plus&interval=monthly';
                                        }}
                                        className="w-full px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-normal text-center"
                                    >
                                        <span>Monthly — $9.99/mo</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => handleSwitchInterval('annual')}
                                        disabled={switchLoading || portalLoading}
                                        className="w-full px-4 py-2 rounded-full bg-gradient-to-r from-amber-500/20 to-rose-500/20 border border-amber-500/40 text-amber-300 hover:text-white hover:bg-amber-500/30 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-normal text-center disabled:opacity-60"
                                        title="Switch to annual billing for ~$8.25/mo rate ($99/yr)"
                                    >
                                        <Sparkles size={12} className="text-amber-400 shrink-0" />
                                        <span>{switchLoading ? 'Updating Plan...' : 'Upgrade to Annual (~$8.25/mo)'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleManageSubscription}
                                        disabled={portalLoading}
                                        className="w-full px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-normal text-center disabled:opacity-60"
                                    >
                                        <span>{portalLoading ? 'Opening Portal...' : 'Manage & Upgrade on Stripe'}</span>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {isZanmiPlus && (
                        <div className="pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-text-muted">
                            <div className="flex items-center gap-2">
                                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                <span className="text-white/80 font-medium">Subscription active · Voice & vision enabled</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                                <button
                                    type="button"
                                    onClick={handleManageSubscription}
                                    disabled={portalLoading}
                                    className="hover:text-white underline cursor-pointer"
                                >
                                    Change Plan / Tier on Stripe
                                </button>
                                <span>·</span>
                                <button
                                    type="button"
                                    onClick={handleManageSubscription}
                                    disabled={portalLoading}
                                    className="hover:text-white underline cursor-pointer"
                                >
                                    Payment Methods & Invoices
                                </button>
                                <span>·</span>
                                <button
                                    type="button"
                                    onClick={handleCancelSubscription}
                                    disabled={cancelLoading}
                                    className="hover:text-rose-400 underline cursor-pointer"
                                >
                                    {cancelLoading ? 'Canceling...' : 'Cancel Subscription'}
                                </button>
                            </div>
                        </div>
                    )}

                    {switchNotice && (
                        <p className="text-[11px] font-mono text-emerald-400 text-center sm:text-right leading-tight bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2.5">
                            ✓ {switchNotice}
                        </p>
                    )}

                    {cancelNotice && (
                        <p className="text-[11px] font-mono text-emerald-400 text-center sm:text-right leading-tight bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2.5">
                            ✓ {cancelNotice}
                        </p>
                    )}
                </div>

                {/* Invite a friend: earn a free month of Zanmi+ */}
                <div className="pt-2">
                    <ReferralCard />
                </div>

                {/* Promo Code Redemption */}
                <div className="pt-2">
                    <PromoCodeRedeemer />
                </div>
            </AccordionCategory>
            </div>

            {/* ── Category 2: 🎙️ Voice, Audio & Soundscapes ─────────────────── */}
            <AccordionCategory
                id="voice"
                title="Voice, Audio & Soundscapes"
                subtitle="Whisper mode, ambient noise, volume sliders, and voice timbres"
                icon={Mic}
                badge={isWhisperMode ? "Whisper Active" : undefined}
                isOpen={expandedSections.voice}
                onToggle={() => toggleSection('voice')}
            >
                <div className="space-y-4">
                    {/* Whisper Mode Toggle */}
                    <div className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-surface/30">
                        <div className="space-y-0.5 pr-4">
                            <p className="font-bold text-xs text-text-primary">Whisper Mode</p>
                            <p className="text-[10px] text-text-muted">Soft intimate audio messages in the chat stream.</p>
                        </div>
                        <ToggleSwitch
                            id="toggle-whisper"
                            label="Toggle Whisper Mode"
                            checked={isWhisperMode}
                            onChange={(val) => {
                                if (isZanmiPlus || unlocks.whisperMode) {
                                    setWhisperMode(val);
                                } else {
                                    setIsAbundanceOpen(true);
                                }
                            }}
                        />
                    </div>

                    {/* Ambient Soundscapes Toggle */}
                    <div className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-surface/30">
                        <div className="space-y-0.5 pr-4">
                            <p className="font-bold text-xs text-text-primary">Ambient Soundscapes</p>
                            <p className="text-[10px] text-text-muted">Continuous atmospheric calming background sounds.</p>
                        </div>
                        <ToggleSwitch
                            id="toggle-soundscape"
                            label="Toggle Ambient Soundscapes"
                            checked={isSoundscapeEnabled}
                            onChange={(val) => setSoundscapeEnabled(val)}
                        />
                    </div>

                    {/* Soundscape Selector (shown if Soundscapes is enabled) */}
                    {isSoundscapeEnabled && (
                        <motion.div 
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="p-4 rounded-2xl border border-white/5 bg-surface/20 space-y-2.5"
                        >
                            <p className="text-[10px] font-black uppercase tracking-wider text-text-muted">Active Soundscape</p>
                            <div className="flex flex-wrap gap-2">
                                {SOUNDSCAPES.map((sc) => (
                                    <button
                                        key={sc.id}
                                        type="button"
                                        onClick={() => setSoundscapeId(sc.id)}
                                        className={cn(
                                            "px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer",
                                            soundscapeId === sc.id
                                                ? "bg-accent-primary text-white border-accent-primary shadow-sm"
                                                : "bg-surface/40 border-white/5 text-text-muted hover:text-white"
                                        )}
                                    >
                                        {sc.label}
                                    </button>
                                ))}
                            </div>
                        </motion.div>
                    )}

                    {/* Voice Accent Selector */}
                    <div className="p-4 rounded-2xl border border-white/5 bg-surface/30 space-y-2.5">
                        <p className="font-bold text-xs text-text-primary">Voice Accent & Cadence</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {VOICE_ACCENTS.map((acc) => (
                                <button
                                    key={acc.id}
                                    type="button"
                                    onClick={() => setVoiceAccent(acc.id)}
                                    className={cn(
                                        "p-2.5 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer flex items-center justify-between",
                                        voiceAccent === acc.id
                                            ? "bg-accent-primary/15 border-accent-primary/50 text-accent-primary"
                                            : "bg-surface/20 border-white/5 text-text-muted hover:text-text-primary"
                                    )}
                                >
                                    <span className="truncate">{acc.label}</span>
                                    {voiceAccent === acc.id && <div className="w-1.5 h-1.5 rounded-full bg-accent-primary shrink-0" />}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Custom Voice ID Input */}
                    <div className="p-4 rounded-2xl border border-white/5 bg-surface/30 space-y-1.5">
                        <p className="font-bold text-xs text-text-primary">Custom Voice Model ID (Optional)</p>
                        <p className="text-[10px] text-text-muted">Override with a custom ElevenLabs 20-character voice identifier.</p>
                        <input
                            type="text"
                            placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
                            value={customElevenLabsId}
                            onChange={(e) => setCustomElevenLabsId(e.target.value)}
                            className="w-full px-3.5 py-2 rounded-xl bg-bg-primary border border-white/10 text-xs text-text-primary focus:outline-none focus:border-accent-primary/50 font-mono"
                        />
                    </div>

                    {/* Volume Sliders */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <div className="p-4 rounded-2xl border border-white/5 bg-surface/30 space-y-2">
                            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-wider text-text-muted">
                                <span>Voice Volume</span>
                                <span>{Math.round(voiceVolume * 100)}%</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.01"
                                value={voiceVolume}
                                onChange={(e) => setVolumes(parseFloat(e.target.value), ambientVolume)}
                                className="w-full accent-accent-primary h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer"
                            />
                        </div>

                        <div className="p-4 rounded-2xl border border-white/5 bg-surface/30 space-y-2">
                            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-wider text-text-muted">
                                <span>Ambient Volume</span>
                                <span>{Math.round(ambientVolume * 100)}%</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.01"
                                value={ambientVolume}
                                onChange={(e) => setVolumes(voiceVolume, parseFloat(e.target.value))}
                                className="w-full accent-accent-primary h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer"
                            />
                        </div>
                    </div>
                </div>
            </AccordionCategory>

            {/* ── Category 3: 🎭 Personality & Emotional Dynamics ───────────── */}
            <AccordionCategory
                id="personality"
                title="Personality & Dynamics"
                subtitle="Temperament, humor, emotional friction, tropes, and backstory"
                icon={Heart}
                isOpen={expandedSections.personality}
                onToggle={() => toggleSection('personality')}
            >
                <div className="space-y-5">
                    {/* Names & Pet Names */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Companion Name</label>
                            <input
                                type="text"
                                value={companionName}
                                onChange={(e) => setCompanionName(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-bg-primary border border-white/10 text-xs text-text-primary focus:outline-none focus:border-accent-primary/50"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Companion's Pet Name for You</label>
                            <input
                                type="text"
                                value={petName}
                                onChange={(e) => setPetName(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-bg-primary border border-white/10 text-xs text-text-primary focus:outline-none focus:border-accent-primary/50"
                            />
                        </div>
                    </div>

                    {/* Realistic Emotional Friction Toggle */}
                    <div className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-surface/30">
                        <div className="space-y-0.5 pr-4">
                            <p className="font-bold text-xs text-text-primary">Realistic Emotional Friction & Disagreements</p>
                            <p className="text-[10px] text-text-muted">Allow companion to experience natural vulnerability and respectful disagreements instead of pure sycophancy.</p>
                        </div>
                        <ToggleSwitch
                            id="toggle-friction"
                            label="Toggle Realistic Emotional Friction"
                            checked={isRealisticFrictionEnabled}
                            onChange={(val) => setRealisticFrictionEnabled(val)}
                        />
                    </div>

                    {/* Temperament */}
                    <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-text-muted">Temperament</p>
                        <div className="flex flex-wrap gap-2">
                            {TEMPERAMENTS.map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => setTemperament(t)}
                                    className={cn(
                                        "px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer",
                                        temperament === t
                                            ? "bg-accent-primary text-white border-accent-primary shadow-sm"
                                            : "bg-surface/30 border-white/5 text-text-muted hover:text-white"
                                    )}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Humor Style */}
                    <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-text-muted">Humor Style</p>
                        <div className="flex flex-wrap gap-2">
                            {HUMORS.map((h) => (
                                <button
                                    key={h}
                                    type="button"
                                    onClick={() => setHumor(h)}
                                    className={cn(
                                        "px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer",
                                        humor === h
                                            ? "bg-accent-primary text-white border-accent-primary shadow-sm"
                                            : "bg-surface/30 border-white/5 text-text-muted hover:text-white"
                                    )}
                                >
                                    {h}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Love Language */}
                    <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-text-muted">Love Language</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {LANGUAGES.map((lang) => (
                                <button
                                    key={lang}
                                    type="button"
                                    onClick={() => setLoveLanguage(lang as any)}
                                    className={cn(
                                        "p-3 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer flex items-center justify-between",
                                        loveLanguage === lang
                                            ? "bg-accent-primary/15 border-accent-primary/50 text-accent-primary"
                                            : "bg-surface/20 border-white/5 text-text-muted hover:text-text-primary"
                                    )}
                                >
                                    <span>{lang}</span>
                                    {loveLanguage === lang && <div className="w-1.5 h-1.5 rounded-full bg-accent-primary shrink-0" />}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Relationship Trope */}
                    <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-text-muted">Relationship Trope</p>
                        <div className="flex flex-wrap gap-2">
                            {RELATIONSHIP_TROPES.map((tr) => (
                                <button
                                    key={tr}
                                    type="button"
                                    onClick={() => setRelationshipTrope(tr)}
                                    className={cn(
                                        "px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer",
                                        relationshipTrope === tr
                                            ? "bg-accent-primary text-white border-accent-primary shadow-sm"
                                            : "bg-surface/30 border-white/5 text-text-muted hover:text-white"
                                    )}
                                >
                                    {tr}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Save Personality Button */}
                    <div className="pt-2 flex items-center gap-3">
                        <button
                            type="button"
                            onClick={handleSavePersonality}
                            disabled={isSavingPersonality}
                            className="px-5 py-2.5 rounded-xl bg-accent-primary hover:bg-accent-primary/90 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer flex items-center gap-2"
                        >
                            {isSavingPersonality ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                            <span>Save Personality Settings</span>
                        </button>
                        {personalitySaved && (
                            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                                <CheckCircle2 size={14} />
                                Saved to Companion Memory!
                            </span>
                        )}
                    </div>

                    {/* Backstory & Lorebook Editor */}
                    <div className="pt-4 border-t border-white/5">
                        <BackstoryEditor />
                    </div>

                    {/* Directives & Example Messages (Zanmi Lab) */}
                    <div className="pt-4 border-t border-white/5">
                        <CompanionGuidanceEditor />
                    </div>
                </div>
            </AccordionCategory>

            {/* ── Category 4: 🎨 Appearance, Themes & Avatars ───────────────── */}
            <AccordionCategory
                id="appearance"
                title="Appearance, Themes & Avatars"
                subtitle="Visual themes, physical visual DNA, custom avatars, and profile photo"
                icon={Palette}
                isOpen={expandedSections.appearance}
                onToggle={() => toggleSection('appearance')}
            >
                <div className="space-y-6">
                    {/* Visual Themes Grid */}
                    <div className="space-y-3">
                        <p className="text-[10px] font-black uppercase tracking-wider text-text-muted">Color Palette & Interface Theme</p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {THEMES.map((t) => {
                                const isLocked = phaseId < t.tier;
                                return (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => !isLocked && setTheme(t.id)}
                                        className={cn(
                                            "p-3.5 rounded-2xl border transition-all duration-300 relative overflow-hidden text-left cursor-pointer",
                                            theme === t.id
                                                ? "bg-bg-secondary border-accent-primary shadow-lg ring-1 ring-accent-primary/40"
                                                : "bg-surface/20 border-white/5 hover:border-text-muted",
                                            isLocked && "opacity-50 cursor-not-allowed grayscale"
                                        )}
                                    >
                                        <div className={cn("w-7 h-7 rounded-xl mb-2 flex items-center justify-center text-white", t.color)}>
                                            {isLocked ? <Lock size={12} /> : <t.icon size={14} />}
                                        </div>
                                        <p className="font-bold text-xs">{t.label}</p>
                                        {isLocked ? (
                                            <p className="text-[9px] text-accent-warm font-bold mt-0.5">Phase {t.tier}</p>
                                        ) : (
                                            theme === t.id && <p className="text-[9px] text-accent-primary font-bold mt-0.5">Active</p>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Selected Avatar Restoration & Advisory */}
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-start gap-3">
                        <AlertCircle size={18} className="text-amber-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p className="font-bold text-amber-300">Companion Avatar Restored & Image Generation Policy</p>
                            <p className="text-[11px] text-amber-200/80 leading-relaxed">
                                Your selected companion avatar has been restored. We focus on successful image generation and only censor underage nudity and porn. To ensure generated photos pass automated safety scans smoothly, we recommend choosing or describing an avatar that is <strong>21+ years old</strong>.
                            </p>
                        </div>
                    </div>

                    {/* Physical Traits Selector */}
                    <div className="p-4 rounded-2xl border border-white/5 bg-surface/30 space-y-4">
                        <p className="font-bold text-xs text-text-primary">Companion Visual Physical Traits</p>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Hairstyle</label>
                                <select 
                                    value={hairStyle} 
                                    onChange={(e) => setHairStyle(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-white/10 text-xs text-text-primary focus:outline-none"
                                >
                                    {HAIR_STYLES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Eye Color</label>
                                <select 
                                    value={eyeColor} 
                                    onChange={(e) => setEyeColor(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-white/10 text-xs text-text-primary focus:outline-none"
                                >
                                    {EYE_COLORS.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Body Build</label>
                                <select 
                                    value={bodyType} 
                                    onChange={(e) => setBodyType(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-white/10 text-xs text-text-primary focus:outline-none"
                                >
                                    {BODY_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-text-muted">Wardrobe Style</label>
                                <select 
                                    value={wardrobe} 
                                    onChange={(e) => setWardrobe(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-white/10 text-xs text-text-primary focus:outline-none"
                                >
                                    {WARDROBE_ARCHETYPES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Avatar Generator & Profile Photo */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                        <CustomAvatarGenerator />
                        <SelfieReferenceManager />
                    </div>
                </div>
            </AccordionCategory>

            {/* ── Category 5: ⚡ Hardware & Haptics Sync ─────────────────────── */}
            {/* Store app: haptics / smart-toy sync is web-only */}
            <div data-web-only>
            <AccordionCategory
                id="haptics"
                title="Hardware & Haptics Sync"
                subtitle="Smart toy BLE pairing, phone vibration pulses, and tactile feedback"
                icon={Smartphone}
                badge={isHardwareConnected ? "Connected" : isHapticEnabled ? "Haptics ON" : "Disabled"}
                badgeColor={isHardwareConnected ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : isHapticEnabled ? "bg-rose-500/20 text-rose-300 border-rose-500/30" : "bg-white/10 text-text-muted border-white/10"}
                isOpen={expandedSections.haptics}
                onToggle={() => toggleSection('haptics')}
            >
                <div className="space-y-4">
                    {/* Haptic Enable Toggle */}
                    <div className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-surface/30">
                        <div className="space-y-0.5 pr-4">
                            <p className="font-bold text-xs text-text-primary">Smart Toy & Phone Haptics</p>
                            <p className="text-[10px] text-text-muted">Real-time Bluetooth vibration synchronization matching text descriptions and intimacy scores.</p>
                        </div>
                        <ToggleSwitch
                            id="toggle-haptics"
                            label="Toggle Hardware Haptics"
                            checked={isHapticEnabled}
                            onChange={(val) => setHaptics(val)}
                        />
                    </div>

                    {/* Device Status & Actions */}
                    <div className="p-4 rounded-2xl border border-white/5 bg-surface/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                                <div className={cn(
                                    "w-2 h-2 rounded-full",
                                    isHardwareConnected ? "bg-emerald-400 animate-pulse" : "bg-text-muted/40"
                                )} />
                                <p className="text-xs font-bold text-text-primary">
                                    {isHardwareConnected ? 'Smart Hardware Paired & Active' : 'Ready for Bluetooth Connection'}
                                </p>
                            </div>
                            <p className="text-[10px] text-text-muted">Compatible with LELO, Lovense, Kiiroo, and smartphone tactile motors.</p>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsTestingVibration(true);
                                        triggerLocalHaptic('TEST_PULSE');
                                        triggerPulse(80, 1000);

                                        const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
                                        if (isIOS) {
                                            setVibrationFeedback('Haptic pulse sent! (Ensure iPhone System Haptics is ON)');
                                        } else {
                                            setVibrationFeedback('Phone vibration pulse sent!');
                                        }

                                        setTimeout(() => {
                                            setIsTestingVibration(false);
                                            setVibrationFeedback(null);
                                        }, 2200);
                                    }}
                                    className={cn(
                                        "px-3.5 py-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5",
                                        isTestingVibration
                                            ? "bg-rose-500/20 border-rose-500/40 text-rose-300 shadow-md shadow-rose-500/20 animate-pulse"
                                            : "bg-white/5 hover:bg-white/10 border-white/10 text-text-primary"
                                    )}
                                >
                                    <Activity size={13} className={cn("text-rose-400", isTestingVibration && "animate-spin")} />
                                    <span>{isTestingVibration ? 'Vibrating...' : 'Test Vibration'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsBridgeOpen(true)}
                                    className="px-4 py-2 rounded-xl bg-accent-primary hover:bg-accent-primary/90 text-white text-[11px] font-bold transition-all shadow-md cursor-pointer flex items-center gap-1.5"
                                >
                                    <Radio size={13} />
                                    <span>Device Bridge</span>
                                </button>
                            </div>
                            {vibrationFeedback && (
                                <p className="text-[10px] text-rose-300/90 font-medium animate-fade-in text-right">
                                    {vibrationFeedback}
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </AccordionCategory>
            </div>

            {/* ── Category 6: 📥 Integrations & Character Cards ─────────────── */}
            <AccordionCategory
                id="integrations"
                title="Integrations & Character Cards"
                subtitle="Import SillyTavern PNG character cards and community specifications"
                icon={Download}
                isOpen={expandedSections.integrations}
                onToggle={() => toggleSection('integrations')}
            >
                <div className="space-y-4">
                    <p className="text-xs text-text-muted leading-relaxed">
                        Import V2 PNG character cards or JSON files from SillyTavern and community repositories. The card becomes a new companion with its personality and lorebook; your current companion is never changed.
                    </p>
                    <SillyTavernImporter />
                </div>
            </AccordionCategory>

            {/* ── Category 7: 🛡️ Privacy, Security & Data Vault ──────────────── */}
            <AccordionCategory
                id="privacy"
                title="Privacy, Security & Data Vault"
                subtitle="Encrypted storage, Live Vision auto-memory, and GDPR data export"
                icon={Shield}
                isOpen={expandedSections.privacy}
                onToggle={() => toggleSection('privacy')}
            >
                <div className="space-y-4">
                    {/* Live Vision Auto-Memory Toggle */}
                    <div className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-surface/30">
                        <div className="space-y-0.5 pr-4">
                            <p className="font-bold text-xs text-text-primary">Live Vision Auto-Memory</p>
                            <p className="text-[10px] text-text-muted">Automatically extract and anchor companion memories when scanning moments in Live Vision.</p>
                        </div>
                        <ToggleSwitch
                            id="toggle-vision-memory"
                            label="Toggle Live Vision Auto-Memory"
                            checked={isAutoVisionMemoryEnabled}
                            onChange={(val) => setAutoVisionMemoryEnabled(val)}
                        />
                    </div>

                    {/* Email Notifications Toggle */}
                    <div className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-surface/30">
                        <div className="space-y-0.5 pr-4">
                            <p className="font-bold text-xs text-text-primary">Email Notifications</p>
                            <p className="text-[10px] text-text-muted">Companion check-ins, digests, reminders and Zanmi offers by email. Account emails (receipts, security) are always sent.</p>
                            {emailNotifsError && <p className="text-[10px] text-rose-400">{emailNotifsError}</p>}
                        </div>
                        <ToggleSwitch
                            id="toggle-email-notifications"
                            label="Toggle Email Notifications"
                            checked={emailNotifsEnabled ?? true}
                            disabled={emailNotifsEnabled === null || emailNotifsSaving}
                            onChange={handleEmailNotifsChange}
                        />
                    </div>

                    {/* Companion Outreach Toggle */}
                    <div className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-surface/30">
                        <div className="space-y-0.5 pr-4">
                            <p className="font-bold text-xs text-text-primary">Let my companion message me</p>
                            <p className="text-[10px] text-text-muted">If you've been away a while, your companion can send you a message first (never between 9 PM and 10 AM your time).</p>
                            {outreachError && <p className="text-[10px] text-rose-400">{outreachError}</p>}
                        </div>
                        <ToggleSwitch
                            id="toggle-companion-outreach"
                            label="Toggle companion messages"
                            checked={outreachEnabled ?? true}
                            disabled={outreachEnabled === null || outreachSaving}
                            onChange={handleOutreachChange}
                        />
                    </div>

                    {/* Privacy & GDPR Control Center */}
                    <PrivacyControlCenter />
                </div>
            </AccordionCategory>
        </div>
    );
}
