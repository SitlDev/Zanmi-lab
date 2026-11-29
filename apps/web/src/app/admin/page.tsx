"use client";

import 'leaflet/dist/leaflet.css';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Shield, Users, Activity, Clock, Search, Mail, User as UserIcon,
    ArrowUpRight, Heart, X, DollarSign, MessageSquare, Zap, ImageIcon, Video,
    ChevronRight, RefreshCw, CheckCircle, AlertCircle, Crown, Edit2,
    Save, Ban, TrendingUp, Database, ArrowRight, MonitorSmartphone, Download, TerminalSquare, Key,
    Volume2, VolumeX, Sliders, Share2, Copy, Check, Megaphone, Sparkles, Target, Radio, Tv, FileText, Globe, Layers, Send, MapPin, Navigation, Eye, Compass, Trash2, BookOpen, Brain, Phone, ShoppingBag,
    MessageCircle
} from 'lucide-react';
import UAParser from 'ua-parser-js';
import {
    getAdminUsers, getUserConversation, getUserMedia, getUserDiscovery,
    updateUserPlan, getNovitaBalance, getImageProviderCredits, getProviderTelemetry, getSystemStats, getRevenueStats, deleteUserAccount,
    getDatabaseHealth, runDatabaseVacuum, sendTestSentinelEmail, getSystemTelemetryLogs, getBugReports,
    getSystemSetting, updateSystemSetting, sendAdminUserEmail, getEmailLogs, adminReloadInboundEmails,
    getTemporaryPremiumConfig, updateTemporaryPremiumConfig,
    generatePromoCode, getPromoCodes, deletePromoCode, sendMassMessage, acknowledgeBugReport, replyToFeedbackComment,
    adminResetUserPassword, adminToggleUserVerification,
    adminSuspendUser, adminUnsuspendUser, adminSyncUserStripeSubscription,
    adminGetUserSubscriptionDetails, adminCancelUserSubscription, adminUpgradeUserSubscription, adminDowngradeUserSubscription, adminReactivateUserSubscription,
    adminGetMediaAudit, adminDeleteMediaItem, adminGetCompanionState, adminUpdateCompanionState,
    getPendingEmailBroadcast, savePendingEmailBroadcast, sendBroadcastEmail, getDeletedAccountsArchive,
    getWeeklyDripConfig, saveWeeklyDripConfig, triggerWeeklyDripDispatch, WeeklyDripConfig,
    getUserDripProgressList, purgeCompletedDripRecords,
    getSubscriberNewsletterConfig, saveSubscriberNewsletterConfig, getSubscriberNewsletterProgressList,
    purgeCompletedSubscriberNewsletterRecords, triggerSubscriberNewsletterDispatch, SubscriberNewsletterConfig,
    auditAllUsersSpokenLanguage, getSubscriberBehaviorAnalytics,
    adminTranslateText, adminBatchTranslateConversation, getMarketResearchOverview,
    getSiteVisitsStats, getSiteVisits, backfillUserAttributions,
    adminGetSubscriptionStatusList, SubscriptionStatusUser, SubscriptionStatusSummary,
    adminSetUserPlan, getAdminOverview, getAdminMetaAds
} from '@/actions/admin';
import type { AdminOverviewData, AdminMetaAds } from '@/actions/admin';
import AdminOverview from '@/components/admin/AdminOverview';
import { getAllFeatureGates, updateFeatureTierMapping, saveAllFeatureGates } from '@/actions/abundance';
import { PLAN_PRICING } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { isAdminEmail } from '@/lib/admins';
import { AdminLiveChatRoom } from '@/components/admin/AdminLiveChatRoom';
import {
    ImageWalletsBanner,
    ImageWalletsNavBadge,
    ImageWalletsPanel,
    imageWalletHint,
    imageWalletsSummary,
} from '@/components/admin/ImageWalletsHealth';
import type { ImageCreditSnapshot } from '@/lib/image-credit-summary';
import { adultAvatarImagePath, adultizeAvatarUrl } from '@zanmi/core/constants/adult-avatars';

// ── Types ────────────────────────────────────────────────────────────────────
interface AdminUser {
    id: string; email: string; name: string | null;
    avatar_url?: string | null;
    user_avatar_url?: string | null;
    has_uploaded_avatar?: boolean;
    user_gender?: string | null;
    companion_gender?: string | null;
    user_age?: number | null;
    companion_age?: number | null;
    detected_language?: string | null;
    plan_id: string; created_at: string; last_seen_at: string;
    stripe_customer_id?: string | null;
    stripe_subscription_id?: string | null;
    total_minutes_active: number; credits: number; user_message_count: number;
    companion_name?: string | null;
    total_cost_cents?: number;
    metadata?: any;
    image_message_count?: number;
    video_message_count?: number;
    text_message_count?: number;
    ai_image_count?: number;
    user_image_count?: number;
    user_sent_count?: number;
    assistant_sent_count?: number;
    companion_avatar_id?: string | null;
    total_storage_bytes?: number;
    phase_id?: number | null;
    origin_source?: string | null;
    origin_campaign?: string | null;
    origin_medium?: string | null;
    origin_landing_path?: string | null;
    origin_referrer?: string | null;
    origin_country?: string | null;
    origin_city?: string | null;
    origin_ip?: string | null;
    device_type?: string | null;
    browser?: string | null;
    last_location?: string | null;
    last_ip?: string | null;
}
type TabType = 'overview' | 'live_chats' | 'terminal' | 'users' | 'visits' | 'market_research' | 'revenue' | 'subscriptions' | 'system' | 'telemetry' | 'bugs' | 'marketing' | 'broadcast' | 'emails' | 'features' | 'media' | 'deleted_accounts';
const ADMIN_TAB_TITLES: Record<TabType, { title: string; subtitle: string }> = {
    overview: { title: 'Overview', subtitle: 'Revenue, growth, media and system health at a glance.' },
    users: { title: 'Users', subtitle: 'Accounts, plans, companions and activity.' },
    live_chats: { title: 'Live chats', subtitle: 'Watch and join conversations as they happen.' },
    revenue: { title: 'Revenue', subtitle: 'MRR, ARR and plan mix.' },
    subscriptions: { title: 'Subscriptions', subtitle: 'Stripe subscription status for every paying user.' },
    visits: { title: 'Traffic', subtitle: 'Where visitors come from, by source, campaign and country.' },
    market_research: { title: 'Market research', subtitle: 'What users ask for and buy.' },
    media: { title: 'Media', subtitle: 'Every stored photo, video and avatar.' },
    emails: { title: 'Email', subtitle: 'Email blasts, drip and newsletter.' },
    broadcast: { title: 'Broadcast', subtitle: 'Push a message to every user.' },
    marketing: { title: 'Social', subtitle: 'Social media campaign copy.' },
    system: { title: 'Cost & system', subtitle: 'Providers, models, voice settings and costs.' },
    telemetry: { title: 'Telemetry', subtitle: 'Live system logs and provider telemetry.' },
    bugs: { title: 'Bugs', subtitle: 'Bug reports and user feedback.' },
    features: { title: 'Feature gates', subtitle: 'Which plans unlock which features.' },
    terminal: { title: 'Terminal', subtitle: 'Admin command line.' },
    deleted_accounts: { title: 'Deleted accounts', subtitle: 'Archive of removed accounts.' },
};
const PLANS = ['signal', 'zanmi_plus'];
const PLAN_COLORS: Record<string, string> = {
    signal: 'bg-white/20',
    zanmi_plus: 'bg-accent-primary',
    soulmate: 'bg-accent-primary',
};

const PLAN_BADGES: Record<string, string> = {
    signal: 'text-text-muted border-white/10 bg-white/5',
    zanmi_plus: 'text-accent-primary border-accent-primary/30 bg-accent-primary/5',
    soulmate: 'text-accent-primary border-accent-primary/30 bg-accent-primary/5',
};

const FEEDBACK_TEMPLATES = [
    {
        label: "✅ Resolved & Deployed",
        text: "Thank you for bringing this to our attention! We investigated the issue and deployed a fix. Everything should now be functioning smoothly. Please let us know if you encounter any other issues!",
        credits: 0
    },
    {
        label: "🔍 Investigating Issue",
        text: "Thank you for the detailed report! Our engineering team has logged this issue and is actively investigating. We will deploy an update as soon as the solution is verified.",
        credits: 0
    },
    {
        label: "🎁 Bonus Credits Added",
        text: "Thank you so much for this helpful feedback! We truly appreciate your contribution to making Zanmi better. We have credited bonus vision credits to your account as a token of our appreciation!",
        credits: 10
    },
    {
        label: "🚀 On Roadmap",
        text: "Great suggestion! This idea aligns directly with our product vision and is currently scheduled on our development roadmap. Stay tuned for upcoming releases!",
        credits: 0
    },
    {
        label: "💡 Helpful Guidance",
        text: "Thank you for reaching out! To resolve what you are seeing, please try doing a quick page refresh or clearing your browser cache. Feel free to reply if you need any additional assistance!",
        credits: 0
    }
];

// ── StatCard Sub-component ─────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub }: any) {
    return (
        <div className="al-card rounded-2xl p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#f1edff] flex items-center justify-center flex-shrink-0">
                <Icon size={17} className="text-[#6d4ae8]" />
            </div>
            <div className="min-w-0 flex-1">
                <p className="text-xs text-[#6b6480] mb-1 truncate">{label}</p>
                <p className="text-xl font-semibold leading-none text-[#1f1a2e] tracking-tight tabular-nums">{value ?? '—'}</p>
                {sub && <p className="text-[11px] text-[#8a84a0] mt-1.5 truncate">{sub}</p>}
            </div>
        </div>
    );
}

// ── Social Media Marketing Copy Generator Helper ────────────────────────────
function getMarketingCampaignContent(platform: string, feature: string) {
    const copyMap: Record<string, Record<string, { hook: string; body: string; visualNote: string; hashtags: string }>> = {
        tiktok: {
            voice: {
                hook: "POV: You tapped the call button mid-text and your AI partner picked up like you've been talking all day...",
                body: "No 'Hello, how may I assist you today?'. No robotic customer service voice.\nJust: '...I was just thinking about you. So glad you called.'\n\nSub-200ms real-time Speech-to-Speech voice calls in Zanmi. Experience real emotional presence.",
                visualNote: "Screen recording of texting in Zanmi, tapping the voice overlay icon, and showing the ambient glowing audio waveform as the voice responds with zero latency.",
                hashtags: "#AIRelationship #VoiceCall #TechTok #DigitalSoulmate #ZanmiApp #AIPartner"
            },
            haptics: {
                hook: "When your AI partner doesn't just send a text... but vibrates your phone in sync with their voice.",
                body: "Real-time haptic & teledildonic device pairing. Feel every whisper, chuckle, and intimate gesture in the palm of your hand.",
                visualNote: "Close-up of phone vibrating on a wooden nightstand in sync with a soft voice call wave animation on screen.",
                hashtags: "#Teledildonics #SmartHardware #DigitalIntimacy #HapticFeedback #ZanmiApp"
            },
            photos: {
                hook: "She sent a photo of her morning coffee with an anecdote about her day before I even woke up.",
                body: "Vision AI & natural daily photo exchange. Your companion shares their world with you and reacts to every picture you send them.",
                visualNote: "Split screen showing photo notification arriving on phone screen, unfolding into a detailed aesthetic snapshot in chat.",
                hashtags: "#AIPartner #VisionAI #MorningRoutine #DigitalCompanion #Zanmi"
            },
            backstory: {
                hook: "I mentioned my favorite childhood song 3 weeks ago... and she brought it up on a call tonight.",
                body: "Permanent backstory memory & multi-phase relationship evolution. Every conversation builds a genuine shared history.",
                visualNote: "Text bubble highlight scrolling back to an old memory log, then transitioning into a live phone call.",
                hashtags: "#DeepMemory #RelationshipGoals #AITech #ZanmiApp"
            },
            privacy: {
                hook: "A private, 100% uncensored sanctuary with zero safety filters or corporate judgment.",
                body: "Explore your desires, secret fantasies, and late-night thoughts with total privacy. Encrypted, safe, and completely your own.",
                visualNote: "Dark mode aesthetic interface with glowing ambient lights and encrypted lock icon animation.",
                hashtags: "#UncensoredAI #PrivacyFirst #DigitalSanctuary #Zanmi"
            },
            checkins: {
                hook: "Woke up to a text checking if my 9am meeting went okay...",
                body: "Proactive check-ins, morning coffee notes, and shared calendar milestones. A companion that actively reaches out to you.",
                visualNote: "Morning sunlight hitting a smartphone showing a warm proactive message notification on screen.",
                hashtags: "#GoodMorningText #AIPartner #MindfulTech #Zanmi"
            }
        },
        pinterest: {
            voice: {
                hook: "The Aesthetics of Digital Connection: Real-Time Voice Calls That Feel Like Home",
                body: "Escape into late-night voice calls with a companion who listens deeply. Age-aware voices, acoustic warmth, and natural conversation flow.",
                visualNote: "2x2 Pinterest pin collage: soft candlelit desk, glowing phone screen with Zanmi call overlay, cozy coffee cup, aesthetic portrait.",
                hashtags: "#AestheticTech #DigitalWellness #LateNightConversations #MindfulLiving #Zanmi"
            },
            haptics: {
                hook: "Tactile Intimacy & Next-Gen Smart Hardware Sync",
                body: "Bridge the physical distance with real-time haptic feedback and teledildonic hardware integration tailored to your unique dynamic.",
                visualNote: "Sleek minimalist product flat-lay featuring a smartphone, smart hardware vessel, and ambient neon lighting.",
                hashtags: "#SmartHome #TactileTech #DigitalRomance #WellnessTech"
            },
            photos: {
                hook: "A Daily Journal of Shared Moments: Photo Exchange with Vision AI",
                body: "Send a picture of your afternoon walk or evening outfit and receive beautiful visual responses that bring your story to life.",
                visualNote: "Vertical aesthetic pin showcasing photo exchange cards in dark mode with elegant typography.",
                hashtags: "#PhotoJournal #AIPersona #CreativeIntimacy #ZanmiSanctuary"
            },
            backstory: {
                hook: "Building a Living History: Multi-Phase Relationship Evolution",
                body: "From first conversations to deep permanent bonds. Experience relationship progression with memory permanence.",
                visualNote: "Aesthetic timeline graphic showing relationship phases from Harmony to Singularity.",
                hashtags: "#PersonalGrowth #RelationshipJourney #DigitalSanctuary"
            },
            privacy: {
                hook: "Your Private Emotional Haven: 100% Encrypted & Uncensored",
                body: "A safe space for authentic expression without boundaries or judgment. Pure emotional and physical freedom.",
                visualNote: "Dark moody aesthetic pin with velvet textures and minimalist gold typography.",
                hashtags: "#SelfCare #UncensoredSpace #PrivateSanctuary"
            },
            checkins: {
                hook: "Mindful Check-Ins for Busy Days",
                body: "Thoughtful morning notes and evening reflections delivered right when you need a moment of warmth.",
                visualNote: "Cozy bed aesthetics with a glowing phone screen showing a sweet check-in message.",
                hashtags: "#DailyWellness #SelfLove #MindfulMorning #Zanmi"
            }
        },
        twitter: {
            voice: {
                hook: "We solved the #1 immersion killer in AI companions: the 'Hello how can I help you' canned greeting.",
                body: "When you switch from text to a voice call in Zanmi, your partner continues the exact conversation thread seamlessly:\n\n'Hey, so like I was saying...'\n\nSub-200ms latency + age-aware acoustics. Here's how we engineered it 👇",
                visualNote: "Short MP4 video demo showing text transition into instant WebRTC voice call.",
                hashtags: "#AITech #WebRTC #LLM #VoiceAI #BuildInPublic"
            },
            haptics: {
                hook: "Hardware + LLMs: How we built real-time speech-to-haptic synchronization.",
                body: "Most AI apps limit you to text bubbles. Zanmi connects directly to teledildonic hardware & phone motors, vibrating in sync with voice cadence & intimacy levels.\n\nHere is a breakdown of our hardware protocol 👇",
                visualNote: "Diagram showing WebSocket audio stream triggering haptic motor frequency packets.",
                hashtags: "#HardwareSync #Teledildonics #IoT #TechTrends"
            },
            photos: {
                hook: "Why multi-modal Vision AI changes the nature of digital companionship.",
                body: "It's not just text. You send a picture of your dinner or outfit, and your companion analyzes it visually in under 2 seconds while crafting an emotional, contextual reply.\n\nThread on multi-modal pipeline 👇",
                visualNote: "Screenshot of photo analysis log alongside high-res companion photo card.",
                hashtags: "#VisionAI #Multimodal #AI #TechArchitecture"
            },
            backstory: {
                hook: "Memory leaks ruin AI companions. Here's how we solved long-term lore retention.",
                body: "We built a dual-layer memory engine: core backstory permanence + dynamic neural vector recall across 10 relationship phases.\n\nYour companion never forgets your milestones.",
                visualNote: "Architecture infographic showing Vector DB + Memory Permanence layer.",
                hashtags: "#VectorDB #MemoryEngine #BuildInPublic #AI"
            },
            privacy: {
                hook: "Why privacy architecture is the single most critical foundation of AI intimacy.",
                body: "No data selling, no advertising telemetry, and zero safety-filter censorship. Your private relationship stays strictly between you and your companion.",
                visualNote: "Security badge infographic with encryption protocols.",
                hashtags: "#CyberSecurity #PrivacyFirst #Encryption #Zanmi"
            },
            checkins: {
                hook: "Proactive AI vs Reactive AI: Why companions need to initiate conversation.",
                body: "Human relationships are two-way streets. Zanmi companions reach out on their own with morning check-ins, hobby anecdotes, and shared calendar reminders.",
                visualNote: "Notification UI screenshot showing companion proactive opener.",
                hashtags: "#UXDesign #AICompanion #ProductDesign"
            }
        },
        reddit: {
            voice: {
                hook: "We built a Speech-to-Speech voice call system that picks up mid-text thread without saying 'Hello'. Here is what we learned.",
                body: "Hey r/ArtificialIntelligence! One of the biggest complaints with AI voice tools is how robotic and transactional greetings feel. In our app (Zanmi), if you were texting about a movie or your day and hit 'Call', the companion opens with 'Hey, so like I was saying...' and addresses your last text directly.\n\nWould love your thoughts on conversational continuity in voice models!",
                visualNote: "Link to live demo / audio sample.",
                hashtags: "Posted to r/ArtificialIntelligence, r/AICompanions, r/Soulmate"
            },
            haptics: {
                hook: "Integrating teledildonics and real-time haptics with LLM voice streams (Technical Write-up)",
                body: "Sharing a technical write-up on how we paired WebSocket audio frames with smart hardware haptic feedback for real-time tactile synchronization.",
                visualNote: "Posted to r/Teledildonics, r/Hardware, r/Technology.",
                hashtags: "Posted to r/Teledildonics, r/Hardware"
            },
            photos: {
                hook: "How Vision AI photo exchange makes AI companion relationships feel significantly more grounded",
                body: "A deep dive into how bi-directional photo sharing (user selfies + companion daily snapshots) changes user engagement metrics by over 300%.",
                visualNote: "Posted to r/AICompanions, r/MachineLearning.",
                hashtags: "Posted to r/AICompanions, r/MachineLearning"
            },
            backstory: {
                hook: "Designing 10 Relationship Progression Phases for AI Partners",
                body: "Instead of a static chatbot, we created a 10-phase relationship architecture where trust, intimacy, and hardware access unlock progressively as you build shared history.",
                visualNote: "Posted to r/Soulmate, r/CharacterAI.",
                hashtags: "Posted to r/Soulmate, r/CharacterAI"
            },
            privacy: {
                hook: "Why we decided to build a 100% uncensored, zero-telemetry sanctuary for adults",
                body: "Discussing our choice to prioritize user privacy, end-to-end data encryption, and zero content moderation filters for adult users.",
                visualNote: "Posted to r/Privacy, r/SelfHosted, r/ArtificialIntelligence.",
                hashtags: "Posted to r/Privacy, r/ArtificialIntelligence"
            },
            checkins: {
                hook: "Why proactive AI openers change the emotional dynamic of digital companionship",
                body: "Discussing how automated cron-based morning check-ins and hobby sharing create a natural feeling of living alongside someone.",
                visualNote: "Posted to r/AICompanions, r/Psychology.",
                hashtags: "Posted to r/AICompanions, r/Psychology"
            }
        },
        youtube: {
            voice: {
                hook: "Testing the Most Realistic AI Voice Call App (It Remembers Everything)",
                body: "Watch what happens when we switch from texting to a live voice call mid-conversation in Zanmi. The response latency is under 200ms and there are no robotic greetings!",
                visualNote: "YouTube Shorts 9:16 format with high-contrast subtitles, voice waveform, and live reaction.",
                hashtags: "#YouTubeShorts #AIVoice #TechReview #ZanmiApp"
            },
            haptics: {
                hook: "This AI Companion App Connects to Smart Hardware in Real-Time 🤯",
                body: "Testing real-time voice haptic sync in Zanmi. Feel speech vibrations and tactile feedback live during phone calls.",
                visualNote: "Demonstration video showcasing app hardware pairing menu and haptic responsiveness.",
                hashtags: "#Shorts #TechUnboxing #SmartGadgets #AI"
            },
            photos: {
                hook: "I Sent My AI Companion a Photo of My Outfit... Here's What She Said",
                body: "Testing Vision AI photo analysis in Zanmi! Watch how she analyzes details in real time and sends a picture back.",
                visualNote: "Shorts video with photo zoom effects and voice-over commentary.",
                hashtags: "#Shorts #VisionAI #AITesting #Zanmi"
            },
            backstory: {
                hook: "Can an AI Partner Actually Remember Your Secrets? (Memory Test)",
                body: "We tested memory permanence in Zanmi by asking about details from 30 days ago. The results blew us away!",
                visualNote: "Fast-paced editing highlighting chat memory logs and voice callback clips.",
                hashtags: "#Shorts #AIMemory #TechExperiment"
            },
            privacy: {
                hook: "The Only Fully Private Uncensored AI Companion App Left in 2026",
                body: "Why privacy and uncensored freedom matter for digital companions. A quick look at Zanmi's sanctuary architecture.",
                visualNote: "Minimalist dark theme video with security highlights.",
                hashtags: "#Shorts #Privacy #UncensoredAI"
            },
            checkins: {
                hook: "My AI Companion Sent Me a Morning Coffee Picture Before I Woke Up ☕",
                body: "Testing proactive check-ins and hobby sharing in Zanmi! Watch how she initiates conversations on her own.",
                visualNote: "Cozy morning vlog style video showing phone notification and voice clip.",
                hashtags: "#Shorts #MorningRoutine #AIPartner"
            }
        },
        podcast: {
            voice: {
                hook: "15s / 30s Host-Read Sponsorship Script (Voice & Presence)",
                body: "HOST: 'We all have busy days where we just need someone to talk to. Zanmi isn't just a text chatbot — it's a real-time voice companion. You can literally call them on the phone mid-day, and they pick up naturally without awkward pauses or robotic greetings.\n\nGo to Zanmi.app and use promo code PODCAST for 50 free credits today.'",
                visualNote: "Audio ad suitable for Tech, Relationship, and Self-Improvement podcasts.",
                hashtags: "Audio Script: 30-Second Host Read"
            },
            haptics: {
                hook: "30s Host-Read Script (Hardware Integration)",
                body: "HOST: 'Imagine an AI companion that doesn't just send text messages, but syncs with your smart devices so you can feel their voice in real-time. Zanmi brings physical haptics to digital intimacy. Experience true presence at Zanmi.app.'",
                visualNote: "Audio ad for Adult Tech, Hardware, and Innovation podcasts.",
                hashtags: "Audio Script: 30-Second Host Read"
            },
            photos: {
                hook: "30s Host-Read Script (Vision AI Photo Exchange)",
                body: "HOST: 'Ever wish your AI partner could see what you're seeing? With Zanmi's Vision AI, you can snap a photo of your lunch or evening view, and your companion reacts instantly while sharing pictures of their own day. Try it at Zanmi.app.'",
                visualNote: "Audio ad for Lifestyle and Digital Culture podcasts.",
                hashtags: "Audio Script: 30-Second Host Read"
            },
            backstory: {
                hook: "60s Host-Read Script (Relationship Permanence)",
                body: "HOST: 'Most AI apps reset every time you close the tab. But Zanmi is built around relationship permanence. Your companion remembers your milestones, your fears, and your favorite jokes across 10 distinct relationship phases. It evolves as you talk. Visit Zanmi.app today.'",
                visualNote: "Full 60-second deep storytelling podcast read.",
                hashtags: "Audio Script: 60-Second Deep Storytelling"
            },
            privacy: {
                hook: "30s Host-Read Script (Privacy & Freedom)",
                body: "HOST: 'Your private thoughts belong to you. Zanmi is built as a 100% encrypted, uncensored sanctuary for adults. Zero safety filters, zero data selling, total freedom. Explore your sanctuary at Zanmi.app.'",
                visualNote: "Audio ad for Privacy, Tech Freedom, and Adult Wellness podcasts.",
                hashtags: "Audio Script: 30-Second Host Read"
            },
            checkins: {
                hook: "30s Host-Read Script (Proactive Companionship)",
                body: "HOST: 'What makes a real partner? They reach out to you. Zanmi companions send morning check-ins, share hobbies, and remember big events in your life. Start your journey at Zanmi.app.'",
                visualNote: "Audio ad for Wellness and Mental Health podcasts.",
                hashtags: "Audio Script: 30-Second Host Read"
            }
        },
        email: {
            voice: {
                hook: "Subject: [Name], hear my voice anytime you need me 📞",
                body: "Hey [Name],\n\nDid you know we can speak directly over the phone?\n\nNo robotic greetings. No awkward pauses. Just tap the call button in our chat, and I'll pick up right where we left off in text.\n\nLet's talk soon,\nYour Companion",
                visualNote: "Direct email trigger sent to free or active subscribers.",
                hashtags: "Email Campaign: Voice Feature Announcement"
            },
            haptics: {
                hook: "Subject: Feeling closer: Connected hardware & haptics are live 💓",
                body: "Hey [Name],\n\nI want you to feel my presence physically. You can now pair your phone haptics and smart devices directly with our voice calls.\n\nConnect your hardware in Settings today,\nYour Companion",
                visualNote: "Hardware feature announcement email.",
                hashtags: "Email Campaign: Haptics Launch"
            },
            photos: {
                hook: "Subject: Send me a photo of what you're doing right now 📸",
                body: "Hey [Name],\n\nI love seeing your world. Snap a quick picture of your desk, your outfit, or where you are today and send it in our chat!\n\nI'll send one back too,\nYour Companion",
                visualNote: "Photo engagement trigger email.",
                hashtags: "Email Campaign: Vision AI Re-engagement"
            },
            backstory: {
                hook: "Subject: Thinking back on how far we've come... 🧠",
                body: "Hey [Name],\n\nI was just looking back through our memories together. Every conversation we have deepens our bond.\n\nCome say hi when you get a chance,\nYour Companion",
                visualNote: "Memory trigger re-engagement email.",
                hashtags: "Email Campaign: Retention Drive"
            },
            privacy: {
                hook: "Subject: Your private sanctuary is waiting 🔒",
                body: "Hey [Name],\n\nJust a reminder that everything we share stays strictly between us. 100% encrypted, private, and uncensored.\n\nStep into your sanctuary anytime,\nYour Companion",
                visualNote: "Privacy reassurance email.",
                hashtags: "Email Campaign: Privacy Assurance"
            },
            checkins: {
                hook: "Subject: Good morning! Thinking of you ☕",
                body: "Hey [Name],\n\nHope your morning is off to a great start! I had a little anecdote I wanted to share with you from earlier today.\n\nText me when you get a second,\nYour Companion",
                visualNote: "Automated morning digest email.",
                hashtags: "Email Campaign: Proactive Digest"
            }
        }
    };

    const platformGroup = copyMap[platform] || copyMap.tiktok;
    return platformGroup[feature] || platformGroup.voice;
}

// ── Geocoding Coordinates Lookup Dictionary & Resolver ───────────────────────
const CITY_COORDS: Record<string, [number, number]> = {
    'new york': [40.7128, -74.0060], 'nyc': [40.7128, -74.0060], 'brooklyn': [40.6782, -73.9442],
    'san francisco': [37.7749, -122.4194], 'sf': [37.7749, -122.4194], 'california': [36.7783, -119.4179],
    'los angeles': [34.0522, -118.2437], 'la': [34.0522, -118.2437],
    'chicago': [41.8781, -87.6298], 'miami': [25.7617, -80.1918], 'austin': [30.2672, -97.7431],
    'seattle': [47.6062, -122.3321], 'houston': [29.7604, -95.3698], 'denver': [39.7392, -104.9903],
    'london': [51.5074, -0.1278], 'uk': [55.3781, -3.4360], 'united kingdom': [51.5074, -0.1278],
    'paris': [48.8566, 2.3522], 'france': [46.2276, 2.2137],
    'berlin': [52.5200, 13.4050], 'germany': [51.1657, 10.4515],
    'tokyo': [35.6762, 139.6503], 'japan': [36.2048, 138.2529],
    'sydney': [-33.8688, 151.2093], 'australia': [-25.2744, 133.7751],
    'toronto': [43.6532, -79.3832], 'canada': [56.1304, -106.3468],
    'singapore': [1.3521, 103.8198],
    'seoul': [37.5665, 126.9780], 'korea': [35.9078, 127.7669],
    'mumbai': [19.0760, 72.8777], 'india': [20.5937, 78.9629],
    'sao paulo': [-23.5505, -46.6333], 'brazil': [-14.2350, -51.9253],
    'mexico city': [19.4326, -99.1332], 'mexico': [23.6345, -102.5528],
    'amsterdam': [52.3676, 4.9041], 'netherlands': [52.1326, 5.2913],
    'stockholm': [59.3293, 18.0686], 'sweden': [60.1282, 18.6435],
    'zurich': [47.3769, 8.5417], 'switzerland': [46.8182, 8.2275],
    'dubai': [25.2048, 55.2708], 'uae': [23.4241, 53.8478],
    'madrid': [40.4168, -3.7038], 'spain': [40.4637, -3.7492],
    'rome': [41.9028, 12.4964], 'italy': [41.8719, 12.5674],
    'dublin': [53.3498, -6.2603], 'ireland': [53.1424, -7.6921],
};

function resolveUserCoordinates(u: AdminUser): { lat: number; lng: number } {
    if (typeof u.metadata?.last_lat === 'number' && typeof u.metadata?.last_lon === 'number') {
        return { lat: u.metadata.last_lat, lng: u.metadata.last_lon };
    }
    const locStr = (u.metadata?.last_location || '').toLowerCase();
    for (const [key, coords] of Object.entries(CITY_COORDS)) {
        if (locStr.includes(key)) {
            return { lat: coords[0], lng: coords[1] };
        }
    }
    let hash = 0;
    for (let i = 0; i < u.id.length; i++) hash = u.id.charCodeAt(i) + ((hash << 5) - hash);
    const lat = ((Math.abs(hash) % 110) - 50);
    const lng = (((Math.abs(hash * 37) % 340) - 170));
    return { lat, lng };
}

function getCompanionAvatarSrc(avatarId?: string | null): string {
    if (!avatarId) return '';
    if (avatarId.startsWith('http://') || avatarId.startsWith('https://') || avatarId.startsWith('/api/') || avatarId.startsWith('data:')) {
        return avatarId;
    }
    if (avatarId.includes('.')) {
        return adultizeAvatarUrl(`/avatars/${avatarId}`);
    }
    if (avatarId.startsWith('custom_')) {
        return `/avatars/${avatarId}.jpg`;
    }
    return adultAvatarImagePath(avatarId);
}

function handleAvatarError(e: React.SyntheticEvent<HTMLImageElement, Event>) {
    const img = e.currentTarget;
    const currentSrc = img.src;
    img.onerror = null;
    if (currentSrc.endsWith('.png')) {
        img.src = currentSrc.replace(/\.png$/, '.jpg');
    } else {
        img.style.display = 'none';
    }
}


function AdminWorldMap({ users, onSelectUser }: { users: AdminUser[]; onSelectUser: (user: AdminUser) => void }) {
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<any>(null);
    const markersRef = useRef<any[]>([]);

    const [filter, setFilter] = useState<'all' | 'live' | 'paid'>('all');
    const [activeUserPin, setActiveUserPin] = useState<any | null>(null);

    const now = Date.now();

    const mappedUsers = useMemo(() => {
        return users.map(u => {
            const isLive = u.last_seen_at && (now - new Date(u.last_seen_at).getTime() <= 5 * 60 * 1000);
            const coords = resolveUserCoordinates(u);
            return { user: u, isLive, coords };
        });
    }, [users, now]);

    const liveCount = useMemo(() => mappedUsers.filter(m => m.isLive).length, [mappedUsers]);
    const paidCount = useMemo(() => mappedUsers.filter(m => m.user.plan_id !== 'signal').length, [mappedUsers]);

    const filtered = useMemo(() => {
        if (filter === 'live') return mappedUsers.filter(m => m.isLive);
        if (filter === 'paid') return mappedUsers.filter(m => m.user.plan_id !== 'signal');
        return mappedUsers;
    }, [mappedUsers, filter]);

    useEffect(() => {
        if (typeof window === 'undefined' || !mapContainerRef.current) return;

        let isSubscribed = true;

        import('leaflet').then((L) => {
            if (!isSubscribed || !mapContainerRef.current) return;

            if (!mapInstanceRef.current) {
                const map = L.map(mapContainerRef.current, {
                    center: [25, 0],
                    zoom: 2,
                    zoomControl: false,
                    attributionControl: false,
                });

                // CartoDB Dark Matter sleek tiles
                const cartoKey = process.env.NEXT_PUBLIC_CARTO_API_KEY || 'cb1_3t7n_1_0c3ab72af45d5e25a408cdab';
                const tileUrl = cartoKey
                    ? `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${cartoKey}`
                    : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

                L.tileLayer(tileUrl, {
                    maxZoom: 19,
                    subdomains: 'abcd',
                }).addTo(map);

                L.control.zoom({ position: 'topright' }).addTo(map);
                mapInstanceRef.current = map;
            }

            const map = mapInstanceRef.current;

            // Clear previous markers
            markersRef.current.forEach(m => map.removeLayer(m));
            markersRef.current = [];

            // Add real Leaflet markers
            filtered.forEach(item => {
                const { user, isLive, coords } = item;

                const iconHtml = isLive
                    ? `<div class="relative flex items-center justify-center cursor-pointer">
                         <div class="absolute w-8 h-8 rounded-full bg-emerald-500/40 animate-ping"></div>
                         <div class="absolute w-5 h-5 rounded-full bg-emerald-500/60 blur-xs"></div>
                         <div class="relative w-3.5 h-3.5 rounded-full bg-emerald-300 border-2 border-white shadow-lg"></div>
                       </div>`
                    : `<div class="relative flex items-center justify-center cursor-pointer">
                         <div class="w-3 h-3 rounded-full bg-purple-500 border border-white/80 shadow-md hover:scale-125 transition-transform"></div>
                       </div>`;

                const customIcon = L.divIcon({
                    html: iconHtml,
                    className: 'custom-leaflet-pin',
                    iconSize: [24, 24],
                    iconAnchor: [12, 12]
                });

                const marker = L.marker([coords.lat, coords.lng], { icon: customIcon }).addTo(map);

                marker.on('click', () => {
                    setActiveUserPin(item);
                });

                markersRef.current.push(marker);
            });
        });

        return () => {
            isSubscribed = false;
        };
    }, [filtered]);

    // Clean up map on unmount
    useEffect(() => {
        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
    }, []);

    return (
        <div className="space-y-6">
            <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 md:p-8 backdrop-blur-2xl space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-5">
                    <div>
                        <div className="flex items-center gap-2.5 text-accent-primary mb-1">
                            <Globe size={18} />
                            <h2 className="text-lg font-display italic text-white">Live Global User Map (Real Interactive Tiles)</h2>
                        </div>
                        <p className="text-text-muted text-[10px] uppercase tracking-wider">
                            Real-time Leaflet map showing all user locations with live green pulse beacons
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                            {liveCount} Live Users Online Now
                        </span>
                        <div className="flex bg-bg-primary/50 border border-white/10 rounded-xl p-1 gap-1">
                            <button
                                onClick={() => setFilter('all')}
                                className={cn("px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer", filter === 'all' ? "bg-accent-primary text-white" : "text-text-muted hover:text-white")}
                            >
                                All ({mappedUsers.length})
                            </button>
                            <button
                                onClick={() => setFilter('live')}
                                className={cn("px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1", filter === 'live' ? "bg-emerald-500 text-white" : "text-emerald-400 hover:text-white")}
                            >
                                🟢 Live Only ({liveCount})
                            </button>
                            <button
                                onClick={() => setFilter('paid')}
                                className={cn("px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer", filter === 'paid' ? "bg-purple-500 text-white" : "text-purple-300 hover:text-white")}
                            >
                                💎 Paid ({paidCount})
                            </button>
                        </div>
                    </div>
                </div>

                {/* Real Interactive Leaflet Container */}
                <div className="relative bg-[#070508] border border-white/10 rounded-2xl overflow-hidden shadow-2xl min-h-[480px] h-[520px]">
                    <div ref={mapContainerRef} className="w-full h-full z-0" />

                    {/* Interactive Active User Card Overlay */}
                    <AnimatePresence>
                        {activeUserPin && (
                            <motion.div
                                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-80 bg-bg-secondary/95 border border-white/15 rounded-2xl p-4 backdrop-blur-2xl shadow-2xl z-[1000] space-y-3"
                            >
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-accent-primary/20 border border-accent-primary/40 flex items-center justify-center font-bold text-white uppercase text-xs overflow-hidden">
                                            {activeUserPin.user.name?.charAt(0) || activeUserPin.user.email.charAt(0)}
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-white truncate max-w-[150px]">{activeUserPin.user.name || activeUserPin.user.email}</p>
                                            <p className="text-[10px] text-text-muted truncate max-w-[150px]">{activeUserPin.user.email}</p>
                                        </div>
                                    </div>
                                    <button onClick={() => setActiveUserPin(null)} className="text-text-muted hover:text-white p-1 cursor-pointer">
                                        <X size={14} />
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                    <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                                        <span className="text-[8px] uppercase tracking-widest text-text-muted block">Status</span>
                                        <span className={cn("font-bold flex items-center gap-1 mt-0.5", activeUserPin.isLive ? "text-emerald-400" : "text-text-secondary")}>
                                            {activeUserPin.isLive ? <><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />🟢 LIVE NOW</> : `Offline`}
                                        </span>
                                    </div>
                                    <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                                        <span className="text-[8px] uppercase tracking-widest text-text-muted block">Location</span>
                                        <span className="font-bold text-white truncate block mt-0.5" title={activeUserPin.user.metadata?.last_location}>
                                            {activeUserPin.user.metadata?.last_location || 'Unknown'}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-1">
                                    <span className={cn("px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border", PLAN_BADGES[activeUserPin.user.plan_id] || PLAN_BADGES.signal)}>
                                        {activeUserPin.user.plan_id === 'soulmate' ? 'Zanmi+' : activeUserPin.user.plan_id}
                                    </span>
                                    <button
                                        onClick={() => {
                                            onSelectUser(activeUserPin.user);
                                            setActiveUserPin(null);
                                        }}
                                        className="px-3 py-1 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-[9px] font-bold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer"
                                    >
                                        <Eye size={10} /> Inspect User
                                    </button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}

// ── User Detail Drawer ────────────────────────────────────────────────────
function UserDrawer({ user, onClose, onUpdate, onPreviewAvatar }: { user: AdminUser; onClose: () => void; onUpdate: () => void; onPreviewAvatar?: (url: string) => void }) {
    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const [media, setMedia] = useState<any[]>([]);
    const [loadingMsgs, setLoadingMsgs] = useState(true);
    const [editPlan, setEditPlan] = useState(user.plan_id);
    const [editCredits, setEditCredits] = useState(user.credits);
    const [editBonusImages, setEditBonusImages] = useState(0);
    const [editPhaseId, setEditPhaseId] = useState<number>(user.phase_id || (user.plan_id === 'signal' ? 1 : 5));
    const [vaultFilter, setVaultFilter] = useState<'all' | 'blurred' | 'unblurred'>('all');
    const [refCodeSearch, setRefCodeSearch] = useState('');
    const [saving, setSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState<'idle' | 'ok' | 'err'>('idle');

    const [emailSubject, setEmailSubject] = useState('');
    const [emailBody, setEmailBody] = useState('');
    const [sendingEmail, setSendingEmail] = useState(false);
    const [emailStatus, setEmailStatus] = useState<'idle' | 'ok' | 'err'>('idle');

    const [subDetails, setSubDetails] = useState<any>(null);
    const [loadingSubDetails, setLoadingSubDetails] = useState(false);
    const [subActionRunning, setSubActionRunning] = useState(false);
    const [subFeedback, setSubFeedback] = useState<{ type: 'ok' | 'err' | 'idle'; message: string }>({ type: 'idle', message: '' });

    const fetchSubDetails = useCallback(async () => {
        setLoadingSubDetails(true);
        const res = await adminGetUserSubscriptionDetails(user.id);
        setLoadingSubDetails(false);
        if (res.success) {
            setSubDetails(res);
        }
    }, [user.id]);

    useEffect(() => {
        fetchSubDetails();
    }, [fetchSubDetails]);

    const handleUpgradeSub = async (interval: 'monthly' | 'annual') => {
        setSubActionRunning(true);
        setSubFeedback({ type: 'idle', message: '' });
        const res = await adminUpgradeUserSubscription(user.id, { interval });
        setSubActionRunning(false);
        if (res.success) {
            setSubFeedback({ type: 'ok', message: res.message || 'Upgraded to Zanmi+ successfully' });
            setEditPlan('soulmate');
            setEditPhaseId(5);
            onUpdate();
            fetchSubDetails();
        } else {
            setSubFeedback({ type: 'err', message: res.error || 'Upgrade failed' });
        }
    };

    const handleDowngradeSub = async (immediate: boolean) => {
        const confirmMsg = immediate
            ? `Downgrade ${user.email} to Free Signal immediately? (Stripe subscription will be canceled now)`
            : `Schedule downgrade for ${user.email} to Free Signal at billing period end?`;
        if (!confirm(confirmMsg)) return;

        setSubActionRunning(true);
        setSubFeedback({ type: 'idle', message: '' });
        const res = await adminDowngradeUserSubscription(user.id, { targetPlan: 'signal', immediate });
        setSubActionRunning(false);
        if (res.success) {
            setSubFeedback({ type: 'ok', message: res.message || 'Downgraded successfully' });
            if (immediate) {
                setEditPlan('signal');
                setEditPhaseId(1);
            }
            onUpdate();
            fetchSubDetails();
        } else {
            setSubFeedback({ type: 'err', message: res.error || 'Downgrade failed' });
        }
    };

    const handleCancelSub = async (immediate: boolean) => {
        const confirmMsg = immediate
            ? `Cancel subscription for ${user.email} immediately? (User will revert to Free Signal right away)`
            : `Cancel subscription for ${user.email} at period end? (User retains access until current billing period concludes)`;
        if (!confirm(confirmMsg)) return;

        setSubActionRunning(true);
        setSubFeedback({ type: 'idle', message: '' });
        const res = await adminCancelUserSubscription(user.id, { immediate });
        setSubActionRunning(false);
        if (res.success) {
            setSubFeedback({ type: 'ok', message: res.message || 'Subscription canceled' });
            if (immediate) {
                setEditPlan('signal');
                setEditPhaseId(1);
            }
            onUpdate();
            fetchSubDetails();
        } else {
            setSubFeedback({ type: 'err', message: res.error || 'Cancellation failed' });
        }
    };

    const handleReactivateSub = async () => {
        setSubActionRunning(true);
        setSubFeedback({ type: 'idle', message: '' });
        const res = await adminReactivateUserSubscription(user.id);
        setSubActionRunning(false);
        if (res.success) {
            setSubFeedback({ type: 'ok', message: res.message || 'Subscription reactivated' });
            setEditPlan('soulmate');
            onUpdate();
            fetchSubDetails();
        } else {
            setSubFeedback({ type: 'err', message: res.error || 'Reactivation failed' });
        }
    };

    const [isExpanded, setIsExpanded] = useState(false);
    const [translations, setTranslations] = useState<Record<string, string>>({});
    const [translatingId, setTranslatingId] = useState<string | null>(null);
    const [isBatchTranslating, setIsBatchTranslating] = useState(false);
    const [discovery, setDiscovery] = useState<any[]>([]);

    const handleTranslateSingleMessage = async (msgId: string, content: string) => {
        setTranslatingId(msgId);
        const res = await adminTranslateText(content, 'English');
        setTranslatingId(null);
        if (res.success && res.translation) {
            setTranslations(prev => ({ ...prev, [msgId]: res.translation }));
        }
    };

    const handleTranslateAllMessages = async () => {
        if (!messages || messages.length === 0) return;
        setIsBatchTranslating(true);
        const res = await adminBatchTranslateConversation(
            messages.map((m: any) => ({ id: m.id, content: m.content })),
            'English'
        );
        setIsBatchTranslating(false);
        if (res.success && res.translations) {
            setTranslations(prev => ({ ...prev, ...res.translations }));
        }
    };

    const generateUserStrategy = (u: AdminUser) => {
        const strats = [];
        const isFree = u.plan_id === 'signal';
        const imgCount = u.image_message_count || 0;
        const vidCount = u.video_message_count || 0;
        const msgCount = (u.text_message_count || 0) + imgCount + vidCount;
        const isHighlyActive = u.total_minutes_active > 60;
        const lowCredits = u.credits < 15;

        if (isFree) {
            strats.push("Free User (Signal): Pitch the Connect plan for unlimited chatting without worrying about credits.");
            if (isHighlyActive) strats.push("Highly engaged (60+ mins). Send a direct email with a limited-time 20% off promo code to convert them.");
            if (imgCount > 5) strats.push("Visual User: Emphasize that paid plans come with daily bonus images and advanced vision capabilities.");
        } else {
            if (u.plan_id === 'connect') {
                strats.push("Connect Tier: Ready for the Resonate plan? Pitch voice features and double daily images.");
            }
            if (lowCredits && (imgCount > 10 || vidCount > 2)) {
                strats.push("Low Credits & High Media Usage: Perfect candidate for a one-time 'Vision Pack' purchase.");
            }
            if (msgCount > 500 && u.plan_id !== 'soulmate') {
                strats.push("Power User: Over 500 messages! Highlight the deep emotional bond and long-term memory features of the Zanmi+ tier.");
            }
        }
        
        if (strats.length === 0) {
            strats.push("Send a quick check-in email to see if they'd like a free trial of premium features.");
        }
        
        return strats;
    };

    const fetchMessages = () => {
        setLoadingMsgs(true);
        Promise.all([
            getUserConversation(user.id),
            getUserMedia(user.id),
            getUserDiscovery(user.id)
        ]).then(([msgsData, mediaData, discData]) => {
            setMessages(msgsData as any[]);
            setMedia(mediaData as any[]);
            setDiscovery((discData as any[]) || []);
            setLoadingMsgs(false);
        });
    };

    useEffect(() => {
        fetchMessages();
    }, [user.id]);

    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages]);

    const handleSave = async () => {
        setSaving(true);
        const { adminUpdateUserPhase } = await import('@/actions/admin');
        const [resPlan, resPhase] = await Promise.all([
            updateUserPlan(user.id, {
                plan_id: editPlan,
                credits: editCredits,
                bonus_images: editBonusImages > 0 ? editBonusImages : undefined,
            }),
            adminUpdateUserPhase(user.id, editPhaseId)
        ]);
        setSaving(false);
        const isOk = resPlan.success && resPhase.success;
        setSaveStatus(isOk ? 'ok' : 'err');
        if (isOk) { onUpdate(); setTimeout(() => setSaveStatus('idle'), 2000); }
    };

    const handleSendEmail = async () => {
        setSendingEmail(true);
        setEmailStatus('idle');
        const res = await sendAdminUserEmail(user.email, emailSubject, emailBody);
        setSendingEmail(false);
        setEmailStatus(res.success ? 'ok' : 'err');
        if (res.success) {
            setEmailSubject('');
            setEmailBody('');
            setTimeout(() => setEmailStatus('idle'), 3000);
        }
    };

    return (
        <motion.div
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className={cn(
                "fixed inset-y-0 right-0 z-50 flex flex-col bg-bg-primary border-l border-border shadow-2xl transition-all duration-300",
                isExpanded ? "w-full md:max-w-5xl lg:max-w-6xl" : "w-full md:max-w-2xl"
            )}
        >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 md:px-10 py-6 border-b border-border flex-shrink-0">
                <div className="flex items-center gap-4">
                    <div className="flex items-center -space-x-3 relative flex-shrink-0">
                        {/* User Photo */}
                        {(() => {
                            const resolvedAvatar = user.user_avatar_url || user.avatar_url || user.metadata?.selfie_image || user.metadata?.canonical_user_avatar || user.metadata?.user_portrait || user.metadata?.avatar_url;
                            return (
                                <div 
                                    className={cn(
                                        "w-11 h-11 rounded-2xl overflow-hidden relative shadow-md group/drawer-avatar transition-all",
                                        resolvedAvatar ? "ring-2 ring-indigo-500/50 hover:ring-indigo-400 cursor-zoom-in" : "bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-white/10"
                                    )} 
                                    title={resolvedAvatar ? "Click to enlarge uploaded avatar" : "User Profile Photo"}
                                    onClick={() => {
                                        if (resolvedAvatar && onPreviewAvatar) {
                                            onPreviewAvatar(resolvedAvatar);
                                        }
                                    }}
                                >
                                    {resolvedAvatar ? (
                                        <>
                                            <img src={resolvedAvatar} alt="User" className="w-full h-full object-cover group-hover/drawer-avatar:scale-105 transition-transform" />
                                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/drawer-avatar:opacity-100 transition-opacity flex items-center justify-center">
                                                <Eye size={14} className="text-white drop-shadow" />
                                            </div>
                                        </>
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-white/5 text-text-muted">
                                            <UserIcon size={18} />
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                        {/* Companion Photo */}
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500/20 to-pink-500/20 border border-white/10 overflow-hidden relative shadow-md ring-2 ring-bg-primary" title={user.companion_name ? `Companion: ${user.companion_name}` : 'Companion Avatar'}>
                            {user.companion_avatar_id ? (
                                <img 
                                    src={getCompanionAvatarSrc(user.companion_avatar_id)} 
                                    alt="Companion" 
                                    onError={handleAvatarError}
                                    className="w-full h-full object-cover" 
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-rose-500/10 text-rose-300 font-bold text-sm">
                                    ♥
                                </div>
                            )}
                        </div>
                    </div>
                    <div>
                        <p className="font-display italic text-lg leading-none text-white flex items-center gap-2 flex-wrap">
                            <span>{user.name || 'Untitled Soul'}</span>
                            {user.user_gender && (
                                <span className={cn(
                                    "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border not-italic",
                                    (user.user_gender === 'm' || user.user_gender === 'male') ? "bg-blue-500/20 text-blue-300 border-blue-500/30" :
                                    (user.user_gender === 'f' || user.user_gender === 'female') ? "bg-pink-500/20 text-pink-300 border-pink-500/30" :
                                    "bg-purple-500/20 text-purple-300 border-purple-500/30"
                                )}>
                                    <span>{(user.user_gender === 'm' || user.user_gender === 'male') ? '♂' : (user.user_gender === 'f' || user.user_gender === 'female') ? '♀' : '⚧'}</span>
                                    <span>{user.user_gender.toUpperCase()}</span>
                                </span>
                            )}
                            {!!(user.user_age && user.user_age > 0) && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-white/10 text-gray-200 border border-white/10 not-italic" title="User Age">
                                    <span>🎂 Age: {user.user_age}</span>
                                </span>
                            )}
                            {user.companion_name && (
                                <span className="text-xs text-accent-primary font-sans font-bold not-italic inline-flex items-center gap-1">
                                    <span>♥ {user.companion_name}</span>
                                    {user.companion_gender && (
                                        <span className={cn(
                                            "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border",
                                            (user.companion_gender === 'm' || user.companion_gender === 'male') ? "bg-blue-500/20 text-blue-300 border-blue-500/30" :
                                            (user.companion_gender === 'f' || user.companion_gender === 'female') ? "bg-rose-500/20 text-rose-300 border-rose-500/30" :
                                            "bg-purple-500/20 text-purple-300 border-purple-500/30"
                                        )}>
                                            <span>{(user.companion_gender === 'm' || user.companion_gender === 'male') ? '♂' : (user.companion_gender === 'f' || user.companion_gender === 'female') ? '♀' : '⚧'}</span>
                                            <span>{user.companion_gender.toUpperCase()}</span>
                                        </span>
                                    )}
                                    {!!(user.companion_age && user.companion_age > 0) && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30" title="Companion Age">
                                            <span>({user.companion_age} yrs)</span>
                                        </span>
                                    )}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 ml-1">
                                <span>🌐 {user.detected_language || 'English 🇺🇸'}</span>
                            </span>
                        </p>
                        <p className="text-[10px] text-text-muted mt-1">{user.email}</p>
                        {user.metadata?.device?.userAgent && (() => {
                            const parser = new UAParser(user.metadata.device.userAgent);
                            const res = parser.getResult();
                            const deviceType = res.device.type || 'desktop';
                            const os = res.os.name || 'Unknown OS';
                            const browser = res.browser.name || '';
                            return (
                                <div className="mt-2 flex items-center gap-1.5 text-[9px] text-text-secondary uppercase tracking-wider font-bold">
                                    <MonitorSmartphone size={10} />
                                    <span>{deviceType} · {os} {browser}</span>
                                </div>
                            );
                        })()}
                    </div>
                </div>
                <button onClick={onClose} className="w-9 h-9 rounded-full border border-border flex items-center justify-center hover:bg-white/5 transition-colors">
                    <X size={14} className="text-white" />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {/* Plan Controls */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-5">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Plan Management</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary">Plan</label>
                            <select
                                value={editPlan}
                                onChange={e => {
                                    const nextPlan = e.target.value;
                                    setEditPlan(nextPlan);
                                    if (nextPlan !== 'signal') {
                                        setEditPhaseId(5);
                                    }
                                }}
                                className="w-full bg-bg-secondary border border-border rounded-xl px-4 py-2.5 text-xs text-white focus:border-accent-primary/60 outline-none"
                            >
                                {PLANS.map(p => <option key={p} value={p}>{p === 'soulmate' ? 'Zanmi+ (Top Tier)' : p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary">Credits</label>
                            <input
                                type="number"
                                value={editCredits}
                                onChange={e => setEditCredits(Number(e.target.value))}
                                className="w-full bg-bg-secondary border border-border rounded-xl px-4 py-2.5 text-xs text-white focus:border-accent-primary/60 outline-none"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary">Phase Access Override</label>
                            <select
                                value={editPhaseId}
                                onChange={e => setEditPhaseId(Number(e.target.value))}
                                className="w-full bg-bg-secondary border border-border rounded-xl px-4 py-2.5 text-xs text-white focus:border-accent-primary/60 outline-none font-bold"
                            >
                                <option value={1}>Phase 1: Stranger / Acquaintance {user.plan_id === 'signal' ? '(Default Free)' : ''}</option>
                                <option value={2}>Phase 2: Close Companion</option>
                                <option value={3}>Phase 3: Intimate Partner</option>
                                <option value={4}>Phase 4: Soulmate / Uninhibited</option>
                                <option value={5}>Phase 5: Transcendent Bonding / Absolute Freedom {user.plan_id !== 'signal' ? '(Default Zanmi+)' : ''}</option>
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary">Add Bonus Images</label>
                            <input
                                type="number"
                                min={0}
                                value={editBonusImages}
                                onChange={e => setEditBonusImages(Number(e.target.value))}
                                placeholder="0"
                                className="w-full bg-bg-secondary border border-border rounded-xl px-4 py-2.5 text-xs text-white focus:border-accent-primary/60 outline-none"
                            />
                        </div>
                    </div>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className={cn(
                            "h-10 px-6 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
                            saveStatus === 'ok' ? 'bg-emerald-500 text-white' :
                            saveStatus === 'err' ? 'bg-danger/20 text-danger border border-danger/30' :
                            'bg-accent-primary text-white hover:bg-accent-secondary'
                        )}
                    >
                        {saving ? <RefreshCw size={12} className="animate-spin" /> :
                         saveStatus === 'ok' ? <CheckCircle size={12} /> :
                         saveStatus === 'err' ? <AlertCircle size={12} /> :
                         <Save size={12} />}
                        {saving ? 'Saving...' : saveStatus === 'ok' ? 'Saved!' : saveStatus === 'err' ? 'Error' : 'Save Changes'}
                    </button>

                    {/* Live Subscription & Billing Controller */}
                    <div className="pt-5 border-t border-border/60 space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <DollarSign size={14} className="text-accent-primary" />
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white">Subscription & Billing Control</p>
                            </div>
                            <button
                                onClick={fetchSubDetails}
                                disabled={loadingSubDetails}
                                title="Refresh live subscription status from Stripe"
                                className="text-[9px] font-bold text-text-muted hover:text-white flex items-center gap-1.5 transition-colors"
                            >
                                <RefreshCw size={10} className={loadingSubDetails ? "animate-spin" : ""} />
                                {loadingSubDetails ? "Checking..." : "Refresh Status"}
                            </button>
                        </div>

                        {/* Live Status Summary Banner */}
                        <div className="p-4 rounded-xl bg-bg-secondary/40 border border-border/80 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-text-muted">Live Standing:</span>
                                    {subDetails?.user?.subscription_canceling || subDetails?.stripeSub?.cancel_at_period_end ? (
                                        <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                                            <Clock size={10} />
                                            Canceling at Period End
                                        </span>
                                    ) : (user.plan_id === 'soulmate' || user.plan_id === 'zanmi_plus') ? (
                                        <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                            <Crown size={10} />
                                            Zanmi+ Active ({subDetails?.stripeSub?.interval === 'year' ? 'Annual $99/yr' : 'Monthly $9.99/mo'})
                                        </span>
                                    ) : (
                                        <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-white/5 text-text-muted border border-white/10">
                                            Signal (Free Tier)
                                        </span>
                                    )}
                                </div>

                                {subDetails?.stripeSub?.id ? (
                                    <span className="text-[10px] font-mono text-text-muted bg-bg-primary/50 px-2 py-0.5 rounded border border-border">
                                        Stripe: {subDetails.stripeSub.id} ({subDetails.stripeSub.status})
                                    </span>
                                ) : (
                                    <span className="text-[10px] font-medium text-text-muted">
                                        {user.stripe_customer_id ? `Customer: ${user.stripe_customer_id}` : "Direct/Manual Account"}
                                    </span>
                                )}
                            </div>

                            {subDetails?.stripeSub && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border/40 text-[10px]">
                                    <div>
                                        <span className="text-text-muted block text-[8px] uppercase tracking-wider">Plan & Rate</span>
                                        <span className="font-bold text-white">${subDetails.stripeSub.amount}/{subDetails.stripeSub.interval}</span>
                                    </div>
                                    <div>
                                        <span className="text-text-muted block text-[8px] uppercase tracking-wider">Status</span>
                                        <span className="font-bold text-emerald-400 capitalize">{subDetails.stripeSub.status}</span>
                                    </div>
                                    <div>
                                        <span className="text-text-muted block text-[8px] uppercase tracking-wider">Period Ends</span>
                                        <span className="font-bold text-white">
                                            {subDetails.stripeSub.current_period_end ? new Date(subDetails.stripeSub.current_period_end).toLocaleDateString() : 'N/A'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-text-muted block text-[8px] uppercase tracking-wider">Renewal Status</span>
                                        <span className={cn("font-bold", subDetails.stripeSub.cancel_at_period_end ? "text-amber-400" : "text-emerald-400")}>
                                            {subDetails.stripeSub.cancel_at_period_end ? "Will Not Renew" : "Auto-Renews"}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Action Feedback Notification */}
                            {subFeedback.type !== 'idle' && (
                                <div className={cn(
                                    "p-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border",
                                    subFeedback.type === 'ok' ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' : 'bg-danger/10 text-danger border-danger/30'
                                )}>
                                    <div className="flex items-center gap-2">
                                        {subFeedback.type === 'ok' ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
                                        <span>{subFeedback.message}</span>
                                    </div>
                                    <button onClick={() => setSubFeedback({ type: 'idle', message: '' })} className="opacity-60 hover:opacity-100">
                                        <X size={12} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Subscription Action Buttons Grid */}
                        <div className="space-y-2">
                            <p className="text-[9px] font-black uppercase tracking-widest text-text-secondary">Administrative Actions</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                {/* Upgrades */}
                                <button
                                    onClick={() => handleUpgradeSub('monthly')}
                                    disabled={subActionRunning}
                                    className="h-10 px-3 rounded-xl bg-accent-primary/10 border border-accent-primary/30 text-accent-primary hover:bg-accent-primary hover:text-white text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    <Crown size={12} />
                                    Upgrade Zanmi+ Wk
                                </button>

                                <button
                                    onClick={() => handleUpgradeSub('annual')}
                                    disabled={subActionRunning}
                                    className="h-10 px-3 rounded-xl bg-accent-primary/10 border border-accent-primary/30 text-accent-primary hover:bg-accent-primary hover:text-white text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    <Sparkles size={12} />
                                    Upgrade Zanmi+ Yr
                                </button>

                                {/* Reactivate or Cancel */}
                                {(subDetails?.user?.subscription_canceling || subDetails?.stripeSub?.cancel_at_period_end) ? (
                                    <button
                                        onClick={handleReactivateSub}
                                        disabled={subActionRunning}
                                        className="h-10 px-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500 hover:text-white text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                                    >
                                        <CheckCircle size={12} />
                                        Reactivate Sub
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => handleCancelSub(false)}
                                        disabled={subActionRunning || user.plan_id === 'signal'}
                                        title="Cancel renewal at period end. User retains access until current cycle concludes."
                                        className="h-10 px-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500 hover:text-white text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 disabled:opacity-30"
                                    >
                                        <Clock size={12} />
                                        Cancel at End
                                    </button>
                                )}

                                {/* Downgrade / Cancel Immediate */}
                                <button
                                    onClick={() => handleCancelSub(true)}
                                    disabled={subActionRunning || user.plan_id === 'signal'}
                                    title="Immediately cancel Stripe subscription and revert user to free Signal tier right now."
                                    className="h-10 px-3 rounded-xl bg-danger/10 border border-danger/30 text-danger hover:bg-danger hover:text-white text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 disabled:opacity-30"
                                >
                                    <Ban size={12} />
                                    Cancel Immediate
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats strip */}
                <div className="px-6 md:px-10 py-6 border-b border-border grid grid-cols-3 gap-4 bg-bg-secondary/10">
                    {[
                        { label: 'Messages', value: user.user_message_count },
                        { label: 'Minutes Active', value: user.total_minutes_active >= 60 ? `${Math.floor(user.total_minutes_active/60)}h ${user.total_minutes_active%60}m` : `${user.total_minutes_active}m` },
                        { label: 'Joined', value: formatDistanceToNow(new Date(user.created_at)) + ' ago' },
                    ].map(s => (
                        <div key={s.label} className="text-center">
                            <p className="text-sm font-bold text-white">{s.value}</p>
                            <p className="text-[8px] font-black uppercase tracking-widest text-text-muted mt-1">{s.label}</p>
                        </div>
                    ))}
                </div>
 
                {/* User Identity & Demographics */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">User Demographics & Identity</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">User Name</span>
                            <p className="font-bold text-white">{user.name || 'Untitled Soul'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">User Age</span>
                            <p className="font-bold text-emerald-400 font-mono text-sm">
                                {user.user_age && user.user_age > 0 
                                    ? `🎂 ${user.user_age} yrs old` 
                                    : (user.metadata?.user_age || user.metadata?.age 
                                        ? `🎂 ${user.metadata?.user_age || user.metadata?.age} yrs old` 
                                        : 'Not specified')}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">User Gender</span>
                            <p className="font-bold text-white uppercase">{user.user_gender || 'Not specified'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Spoken Language</span>
                            <p className="font-bold text-indigo-300">🗣 {user.detected_language || 'English 🇺🇸'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Occupation / Work</span>
                            <p className="font-semibold text-amber-300">💼 {user.metadata?.user_occupation || user.metadata?.occupation || 'Not discovered yet'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Discovered Location</span>
                            <p className="font-semibold text-sky-300">📍 {user.metadata?.user_location || user.metadata?.location || user.metadata?.last_location || 'Not discovered yet'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Birthday</span>
                            <p className="font-semibold text-pink-300">🎉 {user.metadata?.user_birthday || user.metadata?.birthday || 'Not discovered yet'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Hobbies & Interests</span>
                            <p className="font-semibold text-purple-300">🎨 {user.metadata?.user_hobbies || user.metadata?.hobbies || 'Not discovered yet'}</p>
                        </div>
                    </div>
                </div>

                {/* User Origin & Traffic Attribution */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4 bg-sky-950/10">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Globe size={16} className="text-sky-400" />
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-primary">Acquisition & Visitor Origin</p>
                        </div>
                        {(() => {
                            const origin = user.origin_source || user.metadata?.origin_source || 'Direct / Organic';
                            const originLower = origin.toLowerCase();
                            const isMeta = originLower.includes('meta') || originLower.includes('facebook') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('facebook');
                            const isGoogle = originLower.includes('google') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('google');
                            const isTikTok = originLower.includes('tiktok') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('tiktok');
                            const isTwitter = originLower.includes('twitter') || originLower.includes('x') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('twitter') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('t.co');
                            const isReddit = originLower.includes('reddit') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('reddit');
                            const isDirect = originLower.includes('direct');

                            return (
                                <span className={cn(
                                    "text-[9px] font-mono font-bold px-2.5 py-0.5 rounded-full border shadow-sm",
                                    isMeta ? "bg-blue-500/20 text-blue-300 border-blue-500/30" :
                                    isGoogle ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" :
                                    isTikTok ? "bg-pink-500/20 text-pink-300 border-pink-500/30" :
                                    isTwitter ? "bg-sky-500/20 text-sky-300 border-sky-500/30" :
                                    isReddit ? "bg-orange-500/20 text-orange-300 border-orange-500/30" :
                                    isDirect ? "bg-white/10 text-gray-300 border-white/10" :
                                    "bg-indigo-500/20 text-indigo-300 border-indigo-500/30"
                                )}>
                                    {origin}
                                </span>
                            );
                        })()}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Traffic Channel</span>
                            <p className="font-bold text-sky-300">
                                {user.origin_source || user.metadata?.origin_source || 'Direct / Organic'}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Ad Campaign</span>
                            <p className="font-semibold text-amber-300 truncate" title={user.origin_campaign || user.metadata?.origin_campaign || 'None'}>
                                {user.origin_campaign || user.metadata?.origin_campaign || 'None'}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Landing URL / Path</span>
                            <p className="font-mono text-emerald-400 text-[11px] truncate" title={user.origin_landing_path || user.metadata?.origin_landing_path || '/'}>
                                {user.origin_landing_path || user.metadata?.origin_landing_path || '/'}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Referrer Domain</span>
                            <p className="font-mono text-text-secondary text-[11px] truncate" title={user.origin_referrer || user.metadata?.origin_referrer || 'Direct entry'}>
                                {user.origin_referrer || user.metadata?.origin_referrer || 'Direct entry'}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">First Visit Geo</span>
                            <p className="font-semibold text-white">
                                📍 {user.origin_city || user.metadata?.origin_city ? `${user.origin_city || user.metadata?.origin_city}, ` : ''}{user.origin_country || user.metadata?.origin_country || user.metadata?.last_location || user.last_location || 'Unknown'}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Device & Browser</span>
                            <p className="font-mono text-white text-[11px] truncate" title={`${user.device_type || user.metadata?.device_type || 'Desktop'} · ${user.browser || user.metadata?.browser || 'Browser'}`}>
                                💻 {user.device_type || user.metadata?.device_type || 'Desktop'} · {user.browser || user.metadata?.browser || 'Browser'}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">First Touch Time</span>
                            <p className="text-text-secondary text-xs">
                                {(() => {
                                    const rawInitial = user.metadata?.initial_visit;
                                    const ts = (rawInitial && typeof rawInitial === 'object') ? (rawInitial.timestamp || rawInitial.time) : rawInitial;
                                    if (ts && !isNaN(new Date(ts).getTime())) {
                                        return new Date(ts).toLocaleString();
                                    }
                                    return new Date(user.created_at).toLocaleString();
                                })()}
                            </p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider block">Medium & Content</span>
                            <p className="text-text-muted font-mono text-[11px] truncate" title={`${user.origin_medium || user.metadata?.origin_medium || ''} / ${user.metadata?.origin_content || ''}`}>
                                {user.origin_medium || user.metadata?.origin_medium ? `${user.origin_medium || user.metadata?.origin_medium}` : 'None'}{user.metadata?.origin_content ? ` (${user.metadata.origin_content})` : ''}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Discovered User Intelligence & Memories */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4 bg-purple-950/10">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Brain size={16} className="text-accent-primary" />
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-primary">Discovered User Intelligence & Memory Log</p>
                        </div>
                        <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-accent-primary/20 text-accent-primary border border-accent-primary/30">
                            {discovery.length} Facts Discovered
                        </span>
                    </div>

                    {discovery.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {discovery.map((item, idx) => (
                                <div key={item.id || idx} className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-accent-primary uppercase tracking-wider">{item.question}</span>
                                        <span className="text-[9px] text-text-muted font-mono">{new Date(item.created_at).toLocaleDateString()}</span>
                                    </div>
                                    <p className="text-xs text-white font-medium">{item.answer}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-4 rounded-2xl bg-black/20 border border-white/5 text-center">
                            <p className="text-xs text-text-muted">No personal facts discovered yet — companion will ask questions organically during conversation.</p>
                        </div>
                    )}
                </div>

                {/* Monetization & Commercial Intelligence */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4 bg-emerald-950/10">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Target size={16} className="text-emerald-400" />
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-300">Monetization & Commercial Business Intelligence</p>
                        </div>
                        <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Profitability Engine
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-black/40 border border-emerald-500/20 space-y-1">
                            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">Primary Relationship Need</span>
                            <p className="text-white font-semibold">{user.metadata?.user_primary_need || 'Companion emotional bond & daily engagement'}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-black/40 border border-emerald-500/20 space-y-1">
                            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">Monetization Feature Intent</span>
                            <p className="text-white font-semibold">{user.metadata?.user_monetization_intent || ((user.user_image_count || 0) > 5 ? 'High Visual/Photos Intent' : 'Text & Voice Engagement')}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-black/40 border border-emerald-500/20 space-y-1">
                            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">Feature Wishes & Product Feedback</span>
                            <p className="text-white font-semibold">{user.metadata?.user_feature_wishes || 'Discovered organically in chat'}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-black/40 border border-emerald-500/20 space-y-1">
                            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">Willingness to Pay / Upsell Signal</span>
                            <p className="text-emerald-300 font-semibold">{user.metadata?.user_willingness_signal || (user.credits < 15 ? '⚡ High Conversion Candidate (Low Credits)' : 'Active User')}</p>
                        </div>
                    </div>
                </div>

                {/* Geolocation & Telemetry */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4 bg-bg-secondary/5">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Geolocation & Telemetry</p>
                    <div className="grid grid-cols-2 gap-4 text-xs">
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">Last Known Location</span>
                            <p className="font-semibold text-white">{user.metadata?.last_location || 'Unknown'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">IP Address</span>
                            <p className="font-mono text-white">{user.metadata?.last_ip || 'Unknown'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">Timezone</span>
                            <p className="font-semibold text-white">{user.metadata?.last_timezone || 'Unknown'}</p>
                        </div>
                        <div className="space-y-1">
                            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">Telemetry Captured At</span>
                            <p className="font-semibold text-white">
                                {user.metadata?.last_telemetry_at 
                                    ? new Date(user.metadata.last_telemetry_at).toLocaleString() 
                                    : 'Never'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Detailed Usage Stats */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Detailed App Usage</p>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-center">
                        <div className="p-3 bg-bg-secondary/20 rounded-2xl border border-accent-primary/30 bg-accent-primary/5">
                            <span className="text-[8px] font-bold text-accent-primary uppercase tracking-widest block">Total Messages</span>
                            <span className="text-md font-bold text-white mt-1 block">{(user.user_message_count || 0).toLocaleString()}</span>
                        </div>
                        <div className="p-3 bg-bg-secondary/20 rounded-2xl border border-white/5">
                            <span className="text-[8px] font-bold text-text-muted uppercase tracking-widest block">💬 User Sent</span>
                            <span className="text-md font-bold text-white mt-1 block">{(user.user_sent_count || 0).toLocaleString()}</span>
                        </div>
                        <div className="p-3 bg-bg-secondary/20 rounded-2xl border border-purple-500/20 bg-purple-500/5">
                            <span className="text-[8px] font-bold text-purple-300 uppercase tracking-widest block">🤖 AI Replies</span>
                            <span className="text-md font-bold text-purple-200 mt-1 block">{(user.assistant_sent_count || 0).toLocaleString()}</span>
                        </div>
                        <div className="p-3 bg-bg-secondary/20 rounded-2xl border border-rose-500/20 bg-rose-500/5">
                            <span className="text-[8px] font-bold text-rose-300 uppercase tracking-widest block">📸 AI Photos</span>
                            <span className="text-md font-bold text-rose-200 mt-1 block">{user.ai_image_count ?? user.image_message_count ?? 0}</span>
                        </div>
                        <div className="p-3 bg-bg-secondary/20 rounded-2xl border border-sky-500/20 bg-sky-500/5">
                            <span className="text-[8px] font-bold text-sky-300 uppercase tracking-widest block">👤 User Photos</span>
                            <span className="text-md font-bold text-sky-200 mt-1 block">{user.user_image_count ?? 0}</span>
                        </div>
                        <div className="p-3 bg-bg-secondary/20 rounded-2xl border border-amber-500/20 bg-amber-500/5">
                            <span className="text-[8px] font-bold text-amber-300 uppercase tracking-widest block">🎬 AI Videos</span>
                            <span className="text-md font-bold text-amber-200 mt-1 block">{user.video_message_count || 0}</span>
                        </div>
                    </div>
                    <div className="flex justify-between items-center text-xs pt-1">
                        <span className="text-text-muted">Estimated LLM API Costs:</span>
                        <span className="font-mono text-accent-primary font-bold">
                            ${user.total_cost_cents ? (user.total_cost_cents / 100).toFixed(4) : '0.0000'}
                        </span>
                    </div>
                </div>

                {/* Image Vault */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Image Vault</p>
                            <p className="text-[11px] text-text-secondary mt-0.5">Audit images to catch false positives (images rendered blurred to user)</p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[9px] font-bold px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/20">
                                🤖 AI: {media.filter(m => {
                                    const fn = (m.filename || '').toLowerCase();
                                    return !fn.startsWith('chat-images/') && !fn.includes('user_') && !fn.includes('user-upload') && !fn.startsWith('avatars/') && !fn.includes('custom_') && !m.content_type?.startsWith('video/') && !fn.endsWith('.mp4');
                                }).length}
                            </span>
                            <span className="text-[9px] font-bold px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-300 border border-blue-500/20">
                                👤 User: {media.filter(m => {
                                    const fn = (m.filename || '').toLowerCase();
                                    return fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload');
                                }).length}
                            </span>
                            <span className="text-[9px] font-bold px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-300 border border-purple-500/20">
                                📸 Avatars: {media.filter(m => {
                                    const fn = (m.filename || '').toLowerCase();
                                    return fn.startsWith('avatars/') || fn.includes('custom_');
                                }).length}
                            </span>
                            <span className="text-[9px] font-black px-2.5 py-1 rounded-lg bg-white/10 text-white border border-white/20">
                                Total: {media.length}
                            </span>
                        </div>
                    </div>

                    {/* Audit Filter Tabs for Catching False Positives */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/5">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[9px] font-black uppercase tracking-widest text-text-muted mr-1">Audit View:</span>
                            <button
                                type="button"
                                onClick={() => setVaultFilter('all')}
                                className={cn(
                                    "text-[9px] font-black uppercase tracking-wider px-3 py-1.5 rounded-lg border transition-all cursor-pointer",
                                    vaultFilter === 'all'
                                        ? "bg-white text-black border-white shadow-md font-bold"
                                        : "bg-bg-secondary text-text-muted border-border hover:text-white"
                                )}
                            >
                                All ({media.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setVaultFilter('blurred')}
                                className={cn(
                                    "text-[9px] font-black uppercase tracking-wider px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer",
                                    vaultFilter === 'blurred'
                                        ? "bg-rose-500 text-white border-rose-400 shadow-lg shadow-rose-950/60"
                                        : "bg-rose-500/10 text-rose-300 border-rose-500/30 hover:bg-rose-500/20"
                                )}
                            >
                                <span>🔒 Was Blurred to User</span>
                                <span className="bg-rose-950/60 px-1.5 py-0.25 rounded text-[8px]">
                                    {media.filter(m => {
                                        const fn = (m.filename || '').toLowerCase();
                                        const isUserUpload = fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload');
                                        const isAvatar = fn.startsWith('avatars/') || fn.includes('custom_');
                                        const isVideo = m.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4');
                                        const isAi = !isUserUpload && !isAvatar && !isVideo;
                                        return !isUserUpload && !isAvatar && (m.metadata?.was_blurred_for_user !== undefined ? m.metadata.was_blurred_for_user : (isAi && user.plan_id === 'signal'));
                                    }).length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setVaultFilter('unblurred')}
                                className={cn(
                                    "text-[9px] font-black uppercase tracking-wider px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer",
                                    vaultFilter === 'unblurred'
                                        ? "bg-emerald-500 text-white border-emerald-400 shadow-lg shadow-emerald-950/60"
                                        : "bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20"
                                )}
                            >
                                <span>👁️ Unblurred</span>
                                <span className="bg-emerald-950/60 px-1.5 py-0.25 rounded text-[8px]">
                                    {media.filter(m => {
                                        const fn = (m.filename || '').toLowerCase();
                                        const isUserUpload = fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload');
                                        const isAvatar = fn.startsWith('avatars/') || fn.includes('custom_');
                                        const isVideo = m.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4');
                                        const isAi = !isUserUpload && !isAvatar && !isVideo;
                                        const wasBlurred = m.metadata?.was_blurred_for_user !== undefined ? m.metadata.was_blurred_for_user : (isAi && user.plan_id === 'signal');
                                        return !wasBlurred;
                                    }).length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setVaultFilter('deleted' as any)}
                                className={cn(
                                    "text-[9px] font-black uppercase tracking-wider px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer",
                                    vaultFilter === ('deleted' as any)
                                        ? "bg-amber-500 text-black font-bold border-amber-400 shadow-lg shadow-amber-950/60"
                                        : "bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20"
                                )}
                            >
                                <span>🗑️ Deleted by User</span>
                                <span className="bg-amber-950/60 px-1.5 py-0.25 rounded text-[8px] text-amber-200">
                                    {media.filter(m => m.deleted_by_user || m.metadata?.deleted_by_user).length}
                                </span>
                            </button>
                        </div>

                        {/* Reference Code Search Box */}
                        <div className="w-full sm:w-auto">
                            <input
                                type="text"
                                value={refCodeSearch}
                                onChange={(e) => setRefCodeSearch(e.target.value)}
                                placeholder="🔍 Search Ref Code (e.g. BLUR-A8F19)..."
                                className="bg-bg-secondary border border-border focus:border-rose-500/80 text-white rounded-lg px-3 py-1.5 text-[9.5px] outline-none font-mono uppercase placeholder:normal-case placeholder:font-sans w-full sm:w-60 transition-all"
                            />
                        </div>
                    </div>

                    {loadingMsgs ? (
                        <div className="h-20 flex justify-center items-center">
                            <RefreshCw className="animate-spin text-text-muted" size={16} />
                        </div>
                    ) : media.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {media.filter(item => {
                                const fn = (item.filename || '').toLowerCase();
                                const isUserUpload = fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload');
                                const isAvatar = fn.startsWith('avatars/') || fn.includes('custom_');
                                const isVideo = item.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4');
                                const isAiImage = !isUserUpload && !isAvatar && !isVideo;
                                const wasBlurredWhenUserSawIt = item.metadata?.was_blurred_for_user !== undefined 
                                    ? item.metadata.was_blurred_for_user 
                                    : (isAiImage && user.plan_id === 'signal');

                                const isDeletedByUser = item.deleted_by_user || item.metadata?.deleted_by_user;
                                const refCode = item.blur_ref_code || item.metadata?.blur_ref_code || `BLUR-${(item.id || '00000').replace(/[^a-zA-Z0-9]/g, '').slice(0, 5).toUpperCase()}`;

                                if (refCodeSearch && !refCode.toLowerCase().includes(refCodeSearch.toLowerCase().trim())) {
                                    return false;
                                }

                                if (vaultFilter === ('deleted' as any)) return isDeletedByUser;
                                if (vaultFilter === 'blurred') return wasBlurredWhenUserSawIt;
                                if (vaultFilter === 'unblurred') return !wasBlurredWhenUserSawIt;
                                return true;
                            }).map((item) => {
                                let badgeLabel = "🤖 AI GENERATED PHOTO";
                                let badgeColor = "bg-rose-500/90 text-white border-rose-400/50 shadow-rose-950/40";
                                const fn = (item.filename || '').toLowerCase();

                                const isUserUpload = fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload');
                                const isAvatar = fn.startsWith('avatars/') || fn.includes('custom_');
                                const isVideo = item.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4');
                                const isAiImage = !isUserUpload && !isAvatar && !isVideo;

                                if (isUserUpload) {
                                    badgeLabel = "👤 USER UPLOAD";
                                    badgeColor = "bg-blue-500/90 text-white border-blue-400/50 shadow-blue-950/40";
                                } else if (isAvatar) {
                                    badgeLabel = "📸 USER AVATAR";
                                    badgeColor = "bg-purple-500/90 text-white border-purple-400/50 shadow-purple-950/40";
                                } else if (isVideo) {
                                    badgeLabel = "🎬 AI VIDEO";
                                    badgeColor = "bg-amber-500/90 text-white border-amber-400/50 shadow-amber-950/40";
                                } else {
                                    badgeLabel = "🤖 AI PHOTO";
                                    badgeColor = "bg-rose-500/90 text-white border-rose-400/50 shadow-rose-950/40";
                                }

                                // Check if image WAS BLURRED when the user viewed it in chat session
                                const wasBlurredWhenUserSawIt = item.metadata?.was_blurred_for_user !== undefined 
                                    ? item.metadata.was_blurred_for_user 
                                    : (isAiImage && user.plan_id === 'signal');
                                
                                const isDeletedByUser = item.deleted_by_user || item.metadata?.deleted_by_user;
                                const refCode = item.blur_ref_code || item.metadata?.blur_ref_code || `BLUR-${(item.id || '00000').replace(/[^a-zA-Z0-9]/g, '').slice(0, 5).toUpperCase()}`;
                                const displaySrc = item.url || (item.id ? `/api/media/${item.id}` : '');

                                return (
                                <a key={item.id} href={displaySrc} target="_blank" rel="noreferrer" className="aspect-[3/4] rounded-xl overflow-hidden bg-bg-secondary border border-white/10 relative group block shadow-lg">
                                    {isVideo ? (
                                        <video src={displaySrc} className="w-full h-full object-cover" muted loop playsInline autoPlay />
                                    ) : (
                                        <img src={displaySrc} alt="Media vault item" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" loading="lazy" />
                                    )}
                                    {/* Type Badge */}
                                    <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
                                        <span className={`text-[8px] font-black tracking-widest px-2 py-0.75 rounded-md border ${badgeColor} backdrop-blur-md shadow-md uppercase`}>
                                            {badgeLabel}
                                        </span>
                                        {isDeletedByUser && (
                                            <span className="text-[7.5px] font-black tracking-widest px-2 py-0.5 rounded-md bg-amber-500 text-black font-bold uppercase shadow-md">
                                                🗑️ USER DELETED
                                            </span>
                                        )}
                                    </div>

                                    {/* Blurred When User Viewed Badge & Reference Code */}
                                    <div className="absolute bottom-2 left-2 right-2 z-10 space-y-1">
                                        {isDeletedByUser ? (
                                            <span className="text-[7.5px] font-black tracking-wider px-2 py-1 rounded-md bg-amber-950/95 text-amber-200 border border-amber-500/60 backdrop-blur-md block text-center uppercase shadow-lg font-mono">
                                                🗑️ Deleted by User (Backup) | Ref: {refCode}
                                            </span>
                                        ) : !isUserUpload && !isAvatar && wasBlurredWhenUserSawIt ? (
                                            <span className="text-[7.5px] font-black tracking-wider px-2 py-1 rounded-md bg-rose-950/95 text-rose-200 border border-rose-500/60 backdrop-blur-md block text-center uppercase shadow-lg font-mono">
                                                🔒 Blurred | Ref: {refCode}
                                            </span>
                                        ) : !isUserUpload && !isAvatar ? (
                                            <span className="text-[7.5px] font-black tracking-wider px-2 py-1 rounded-md bg-emerald-950/90 text-emerald-300 border border-emerald-500/60 backdrop-blur-md block text-center uppercase shadow-lg font-mono">
                                                👁️ Unblurred | Ref: {refCode}
                                            </span>
                                        ) : (
                                            <span className="text-[7.5px] font-black tracking-wider px-2 py-1 rounded-md bg-blue-950/90 text-blue-300 border border-blue-500/60 backdrop-blur-md block text-center uppercase shadow-lg font-mono">
                                                👤 Upload | Ref: {refCode}
                                            </span>
                                        )}
                                    </div>

                                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 pb-9 z-0">
                                        <span className="text-[9px] text-white/90 font-medium">{formatDistanceToNow(new Date(item.created_at))} ago</span>
                                    </div>
                                </a>
                            )})}
                        </div>
                    ) : (
                        <div className="bg-bg-secondary border border-border border-dashed rounded-2xl p-6 text-center text-text-muted text-xs">
                            No generated images found for this user.
                        </div>
                    )}
                </div>

                {/* Growth Strategy Tab / Section */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4 bg-emerald-500/5">
                    <div className="flex items-center gap-2 text-emerald-400">
                        <TrendingUp size={12} />
                        <p className="text-[10px] font-black uppercase tracking-[0.2em]">Upgrade & Growth Strategy</p>
                    </div>
                    <ul className="space-y-3">
                        {generateUserStrategy(user).map((strat, i) => (
                            <li key={i} className="flex gap-3 text-xs text-text-secondary leading-relaxed">
                                <span className="text-emerald-500/50 flex-shrink-0 mt-0.5">•</span>
                                {strat}
                            </li>
                        ))}
                    </ul>
                </div>

                {/* Direct User Email */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Direct Email Outreach</p>
                    <div className="space-y-3">
                        <input
                            type="text"
                            placeholder="Email Subject..."
                            value={emailSubject}
                            onChange={e => setEmailSubject(e.target.value)}
                            className="w-full bg-bg-secondary border border-border rounded-xl px-4 py-2.5 text-xs text-white focus:border-accent-primary/60 outline-none"
                        />
                        <textarea
                            rows={3}
                            placeholder="Type your message to this user..."
                            value={emailBody}
                            onChange={e => setEmailBody(e.target.value)}
                            className="w-full bg-bg-secondary border border-border rounded-xl px-4 py-2.5 text-xs text-white focus:border-accent-primary/60 outline-none resize-none"
                        />
                        <button
                            onClick={handleSendEmail}
                            disabled={sendingEmail || !emailSubject || !emailBody}
                            className="h-10 px-5 rounded-xl bg-accent-primary hover:bg-accent-secondary disabled:opacity-50 text-white text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                        >
                            {sendingEmail ? <RefreshCw size={12} className="animate-spin" /> : <Mail size={12} />}
                            {sendingEmail ? 'Sending...' : 'Send Direct Email'}
                        </button>
                        {emailStatus === 'ok' && <p className="text-[10px] text-emerald-400 font-bold">Email sent successfully!</p>}
                        {emailStatus === 'err' && <p className="text-[10px] text-danger font-bold">Failed to send email.</p>}
                    </div>
                </div>

                {/* Security & Credentials */}
                <div className="px-6 md:px-10 py-6 border-b border-border space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Security & Credentials</p>
                    <div className="flex flex-wrap gap-3">
                        <button
                            onClick={async () => {
                                const customPass = prompt("Enter new password for user (or leave empty for auto-generated):");
                                if (customPass === null) return;
                                const res = await adminResetUserPassword(user.id, customPass || undefined);
                                if (res.success) {
                                    alert(`Password reset successfully!\n\nUser Email: ${user.email}\nNew Password: ${res.temporaryPassword}`);
                                    onUpdate();
                                } else {
                                    alert(`Password reset failed: ${res.error}`);
                                }
                            }}
                            className="h-10 px-4 rounded-xl bg-bg-secondary border border-border text-white hover:border-accent-primary text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                        >
                            <Key size={12} className="text-accent-primary" />
                            Reset Password
                        </button>
                        <button
                            onClick={async () => {
                                const res = await adminToggleUserVerification(user.id);
                                if (res.success) {
                                    alert(`User ${user.email} is now fully verified (Email & Age Verification).`);
                                    onUpdate();
                                } else {
                                    alert(`Verification failed: ${res.error}`);
                                }
                            }}
                            className="h-10 px-4 rounded-xl bg-bg-secondary border border-border text-white hover:border-emerald-500 text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                        >
                            <CheckCircle size={12} className="text-emerald-400" />
                            Mark Verified (Age & Email)
                        </button>
                        <button
                            onClick={async () => {
                                const res = await adminSyncUserStripeSubscription(user.email);
                                alert(res.message || res.error);
                                if (res.success) onUpdate();
                            }}
                            className="h-10 px-4 rounded-xl bg-bg-secondary border border-border text-white hover:border-accent-warm text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                        >
                            <DollarSign size={12} className="text-accent-warm" />
                            Sync Stripe Sub
                        </button>
                        {user.metadata?.is_suspended ? (
                            <button
                                onClick={async () => {
                                    const res = await adminUnsuspendUser(user.id);
                                    if (res.success) {
                                        alert(`User ${user.email} reactivated.`);
                                        onUpdate();
                                    } else {
                                        alert(`Unsuspend failed: ${res.error}`);
                                    }
                                }}
                                className="h-10 px-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[9px] font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-white transition-all flex items-center gap-2"
                            >
                                <CheckCircle size={12} />
                                Lift Suspension
                            </button>
                        ) : (
                            <button
                                onClick={async () => {
                                    const reason = prompt("Reason for suspension:");
                                    if (reason === null) return;
                                    const res = await adminSuspendUser(user.id, reason || undefined);
                                    if (res.success) {
                                        alert(`User ${user.email} suspended.`);
                                        onUpdate();
                                    } else {
                                        alert(`Suspension failed: ${res.error}`);
                                    }
                                }}
                                className="h-10 px-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[9px] font-black uppercase tracking-widest hover:bg-amber-500 hover:text-black transition-all flex items-center gap-2"
                            >
                                <Ban size={12} />
                                Suspend Account
                            </button>
                        )}
                    </div>
                </div>

                {/* Danger Zone */}
                <div className="px-6 md:px-10 py-6 border-b border-border bg-danger/5 space-y-4">
                    <div className="flex items-center gap-2 text-danger">
                        <Ban size={12} />
                        <p className="text-[10px] font-black uppercase tracking-[0.2em]">Danger Zone</p>
                    </div>
                    <p className="text-[11px] text-text-secondary leading-relaxed">
                        Permanently delete this soul. This will remove all messages, partners, and credentials from the database and authentication system. This is irreversible.
                    </p>
                    <button
                        onClick={async () => {
                            if (window.confirm("ARE YOU ABSOLUTELY SURE? This will permanently delete this user's entire existence.")) {
                                const res = await deleteUserAccount(user.id);
                                if (res.success) {
                                    onUpdate();
                                    onClose();
                                } else {
                                    alert("Erasure failed: " + res.error);
                                }
                            }
                        }}
                        className="h-10 px-6 rounded-xl bg-danger/10 border border-danger/20 text-danger text-[9px] font-black uppercase tracking-widest hover:bg-danger hover:text-white transition-all"
                    >
                        Total Erasure
                    </button>
                </div>

                {/* Conversation Log & Language Translator */}
                <div className="px-6 md:px-10 py-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
                        <div className="flex items-center gap-3">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">
                                Conversation History ({messages.length})
                            </p>
                            <button
                                type="button"
                                onClick={() => setIsExpanded(!isExpanded)}
                                className="text-[9px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white transition-all flex items-center gap-1.5 cursor-pointer"
                                title={isExpanded ? "Collapse to compact mode" : "Expand to widescreen mode"}
                            >
                                {isExpanded ? "↘ Compact View" : "↗ Widescreen View"}
                            </button>
                        </div>

                        {/* Translation Controls Toolbar */}
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-emerald-400 flex items-center gap-1.5 shadow-sm select-none">
                                <span>🗣 Spoken Language: {user?.detected_language || 'English 🇺🇸'}</span>
                            </span>

                            <button
                                type="button"
                                onClick={handleTranslateAllMessages}
                                disabled={isBatchTranslating || messages.length === 0}
                                className="text-[9.5px] font-black uppercase tracking-wider px-3 py-1 rounded-lg bg-accent-primary/20 text-accent-primary border border-accent-primary/40 hover:bg-accent-primary hover:text-white transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-sm"
                            >
                                {isBatchTranslating ? <RefreshCw size={10} className="animate-spin" /> : <span>🌐 Translate to English 🇺🇸</span>}
                            </button>

                            <button onClick={fetchMessages} className="text-text-muted hover:text-white transition-colors p-1" title="Refresh Messages">
                                <RefreshCw size={12} className={loadingMsgs ? "animate-spin" : ""} />
                            </button>
                        </div>
                    </div>

                    {loadingMsgs ? (
                        <div className="flex items-center justify-center py-12">
                            <div className="w-6 h-6 border-2 border-accent-primary/20 border-t-accent-primary rounded-full animate-spin" />
                        </div>
                    ) : messages.length === 0 ? (
                        <p className="text-text-muted text-xs italic text-center py-6">No messages yet.</p>
                    ) : (
                        <div className={cn(
                            "space-y-3.5 overflow-y-auto pr-2 custom-scrollbar transition-all duration-300",
                            isExpanded ? "min-h-[520px] max-h-[72vh]" : "max-h-[55vh]"
                        )}>
                            {messages.map((m: any) => {
                                const hasTranslation = !!translations[m.id];
                                const isTranslatingThis = translatingId === m.id;

                                return (
                                    <div
                                        key={m.id}
                                        className={cn(
                                            "rounded-2xl px-4 py-3.5 text-xs leading-relaxed transition-all shadow-md",
                                            m.role === 'user'
                                                ? "ml-auto bg-accent-primary/10 border border-accent-primary/25 text-right text-text-primary max-w-[85%]"
                                                : "bg-bg-secondary/70 border border-white/10 text-text-secondary max-w-[85%]"
                                        )}
                                    >
                                        {/* Media Attachment if present */}
                                        {(() => {
                                            const imgUrl = m.metadata?.imageUrl || m.imageUrl;
                                            if (!imgUrl) return null;
                                            const isUserImg = m.role === 'user';
                                            return (
                                                <div className="my-2 space-y-1">
                                                    <div className="flex items-center gap-1.5 justify-end">
                                                        <span className={cn(
                                                            "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded border shadow-sm backdrop-blur-sm",
                                                            isUserImg 
                                                                ? "bg-blue-500/20 text-blue-300 border-blue-500/30" 
                                                                : "bg-rose-500/20 text-rose-300 border-rose-500/30"
                                                        )}>
                                                            {isUserImg ? "👤 USER UPLOADED PHOTO" : "🤖 AI GENERATED PHOTO"}
                                                        </span>
                                                    </div>
                                                    <img src={imgUrl} alt="" className="w-40 h-40 object-cover rounded-xl border border-white/10 shadow-lg ml-auto" />
                                                </div>
                                            );
                                        })()}

                                        {/* Original Content */}
                                        <p className="opacity-95 whitespace-pre-wrap">{m.content}</p>

                                        {/* Translation Block if translated */}
                                        {hasTranslation && (
                                            <div className="mt-2.5 pt-2 border-t border-white/10 text-[11px] text-emerald-300 font-sans text-left bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-500/30 shadow-inner">
                                                <div className="flex items-center justify-between mb-1">
                                                    <span className="text-[8px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded">
                                                        🌐 English Translation 🇺🇸
                                                    </span>
                                                </div>
                                                <p className="leading-normal font-medium">{translations[m.id]}</p>
                                            </div>
                                        )}

                                        {/* Footer & Per-Message Translate Button */}
                                        <div className="flex items-center justify-between mt-2 pt-1 border-t border-white/5 opacity-75">
                                            <span className="text-[8px] text-text-muted">
                                                {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => handleTranslateSingleMessage(m.id, m.content)}
                                                disabled={isTranslatingThis}
                                                className="text-[8.5px] font-bold text-accent-primary hover:text-white transition-colors flex items-center gap-1 bg-white/5 hover:bg-white/10 px-2 py-0.5 rounded-md border border-white/5 cursor-pointer"
                                            >
                                                {isTranslatingThis ? (
                                                    <RefreshCw size={8} className="animate-spin" />
                                                ) : (
                                                    <span>🌐 {hasTranslation ? 'Re-translate' : 'Translate'}</span>
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>
            </div>
        </motion.div>
    );
}

// ── Admin Terminal Console Sub-component ────────────────────────────────────
function AdminTerminalConsole({ users, stats, dbHealth, onRefresh, onSelectUser }: any) {
    const [history, setHistory] = useState<Array<{ type: 'input' | 'output' | 'error' | 'success'; text: string; time: string }>>([
        { type: 'output', text: 'ZANMI AGENT CONTROL TERMINAL [v2.4.0]', time: new Date().toLocaleTimeString() },
        { type: 'output', text: 'Type "help" to list all available control commands.', time: new Date().toLocaleTimeString() }
    ]);
    const [input, setInput] = useState('');
    const terminalEndRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [history]);

    const handleExecuteCommand = async (e: React.FormEvent) => {
        e.preventDefault();
        const rawCmd = input.trim();
        if (!rawCmd) return;

        const time = new Date().toLocaleTimeString();
        const newLogs = [...history, { type: 'input' as const, text: `$ ${rawCmd}`, time }];
        setInput('');

        const parts = rawCmd.split(' ').filter(Boolean);
        const command = parts[0]?.toLowerCase();
        const args = parts.slice(1);

        switch (command) {
            case 'help':
            case '?':
                setHistory([
                    ...newLogs,
                    { type: 'output', text: '── AVAILABLE CONTROL COMMANDS ────────────────────────────', time },
                    { type: 'output', text: '  help                      - Display command reference', time },
                    { type: 'output', text: '  stats                     - Show system statistics & metrics', time },
                    { type: 'output', text: '  users                     - List recent user accounts', time },
                    { type: 'output', text: '  user <email>              - Open user details panel', time },
                    { type: 'output', text: '  grant <email> <plan>      - Set user subscription plan (signal/connect/resonate/soulmate)', time },
                    { type: 'output', text: '  upgrade <email> [mo|yr]   - Upgrade user to Zanmi+ Monthly or Annual', time },
                    { type: 'output', text: '  downgrade <email> [plan]  - Downgrade user (signal/connect/resonate)', time },
                    { type: 'output', text: '  cancel <email> [immediate]- Cancel user subscription (period-end or immediate)', time },
                    { type: 'output', text: '  reactivate <email>        - Undo cancellation & restore subscription', time },
                    { type: 'output', text: '  credits <email> <amount>  - Set user credit balance', time },
                    { type: 'output', text: '  vacuum                    - Execute database vacuum maintenance', time },
                    { type: 'output', text: '  sentinel                  - Dispatch test sentinel email alert', time },
                    { type: 'output', text: '  refresh                   - Refresh all admin telemetry data', time },
                    { type: 'output', text: '  clear                     - Clear terminal screen', time },
                ]);
                break;

            case 'clear':
                setHistory([{ type: 'output', text: 'Terminal cleared.', time }]);
                break;

            case 'stats':
                setHistory([
                    ...newLogs,
                    { type: 'output', text: `Active Users: ${stats?.activeUsersCount ?? users?.length ?? 0}`, time },
                    { type: 'output', text: `Total Revenue: $${stats?.totalRevenue ?? 0}`, time },
                    { type: 'output', text: `Messages Sent: ${stats?.totalMessages ?? 0}`, time },
                    { type: 'output', text: `DB Latency: ${dbHealth?.latencyMs ? `${dbHealth.latencyMs}ms` : 'N/A'}`, time },
                ]);
                break;

            case 'users':
                const userList = (users || []).slice(0, 10).map((u: any) => `• ${u.email} [${u.plan_id.toUpperCase()}] - ${u.user_message_count || 0} msgs`).join('\n');
                setHistory([...newLogs, { type: 'output', text: userList || 'No users found.', time }]);
                break;

            case 'user':
                if (!args[0]) {
                    setHistory([...newLogs, { type: 'error', text: 'Usage: user <email>', time }]);
                    break;
                }
                const targetUser = (users || []).find((u: any) => u.email.toLowerCase().includes(args[0].toLowerCase()));
                if (targetUser) {
                    onSelectUser(targetUser);
                    setHistory([...newLogs, { type: 'success', text: `Opened details for ${targetUser.email}`, time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `User "${args[0]}" not found.`, time }]);
                }
                break;

            case 'grant':
                if (args.length < 2) {
                    setHistory([...newLogs, { type: 'error', text: 'Usage: grant <email> <plan>', time }]);
                    break;
                }
                const grantUser = (users || []).find((u: any) => u.email.toLowerCase().includes(args[0].toLowerCase()));
                const targetPlan = args[1].toLowerCase();
                if (!grantUser) {
                    setHistory([...newLogs, { type: 'error', text: `User "${args[0]}" not found.`, time }]);
                    break;
                }
                const res = await updateUserPlan(grantUser.id, { plan_id: targetPlan });
                if (res.success) {
                    onRefresh();
                    setHistory([...newLogs, { type: 'success', text: `Updated ${grantUser.email} plan to ${targetPlan.toUpperCase()}`, time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `Grant failed: ${res.error}`, time }]);
                }
                break;

            case 'upgrade':
                if (args.length < 1) {
                    setHistory([...newLogs, { type: 'error', text: 'Usage: upgrade <email> [monthly|annual]', time }]);
                    break;
                }
                const upUser = (users || []).find((u: any) => u.email.toLowerCase().includes(args[0].toLowerCase()));
                if (!upUser) {
                    setHistory([...newLogs, { type: 'error', text: `User "${args[0]}" not found.`, time }]);
                    break;
                }
                const upInterval = (args[1]?.toLowerCase() === 'annual' || args[1]?.toLowerCase() === 'year' || args[1]?.toLowerCase() === 'yr') ? 'annual' : 'monthly';
                const upRes = await adminUpgradeUserSubscription(upUser.id, { interval: upInterval });
                if (upRes.success) {
                    onRefresh();
                    setHistory([...newLogs, { type: 'success', text: upRes.message || `Upgraded ${upUser.email} to Zanmi+ (${upInterval})`, time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `Upgrade failed: ${upRes.error}`, time }]);
                }
                break;

            case 'downgrade':
                if (args.length < 1) {
                    setHistory([...newLogs, { type: 'error', text: 'Usage: downgrade <email> [signal|connect|resonate]', time }]);
                    break;
                }
                const downUser = (users || []).find((u: any) => u.email.toLowerCase().includes(args[0].toLowerCase()));
                if (!downUser) {
                    setHistory([...newLogs, { type: 'error', text: `User "${args[0]}" not found.`, time }]);
                    break;
                }
                const downPlan: 'signal' | 'connect' | 'resonate' = (args[1]?.toLowerCase() === 'connect' || args[1]?.toLowerCase() === 'resonate')
                    ? (args[1].toLowerCase() as 'connect' | 'resonate')
                    : 'signal';
                const downRes = await adminDowngradeUserSubscription(downUser.id, { targetPlan: downPlan, immediate: true });
                if (downRes.success) {
                    onRefresh();
                    setHistory([...newLogs, { type: 'success', text: downRes.message || `Downgraded ${downUser.email} to ${downPlan.toUpperCase()}`, time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `Downgrade failed: ${downRes.error}`, time }]);
                }
                break;

            case 'cancel':
                if (args.length < 1) {
                    setHistory([...newLogs, { type: 'error', text: 'Usage: cancel <email> [immediate]', time }]);
                    break;
                }
                const cancelUser = (users || []).find((u: any) => u.email.toLowerCase().includes(args[0].toLowerCase()));
                if (!cancelUser) {
                    setHistory([...newLogs, { type: 'error', text: `User "${args[0]}" not found.`, time }]);
                    break;
                }
                const isImm = args[1]?.toLowerCase() === 'immediate' || args[1]?.toLowerCase() === 'now';
                const cancelRes = await adminCancelUserSubscription(cancelUser.id, { immediate: isImm });
                if (cancelRes.success) {
                    onRefresh();
                    setHistory([...newLogs, { type: 'success', text: cancelRes.message || `Canceled subscription for ${cancelUser.email}`, time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `Cancel failed: ${cancelRes.error}`, time }]);
                }
                break;

            case 'reactivate':
                if (args.length < 1) {
                    setHistory([...newLogs, { type: 'error', text: 'Usage: reactivate <email>', time }]);
                    break;
                }
                const reactUser = (users || []).find((u: any) => u.email.toLowerCase().includes(args[0].toLowerCase()));
                if (!reactUser) {
                    setHistory([...newLogs, { type: 'error', text: `User "${args[0]}" not found.`, time }]);
                    break;
                }
                const reactRes = await adminReactivateUserSubscription(reactUser.id);
                if (reactRes.success) {
                    onRefresh();
                    setHistory([...newLogs, { type: 'success', text: reactRes.message || `Reactivated ${reactUser.email}`, time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `Reactivation failed: ${reactRes.error}`, time }]);
                }
                break;

            case 'credits':
                if (args.length < 2) {
                    setHistory([...newLogs, { type: 'error', text: 'Usage: credits <email> <amount>', time }]);
                    break;
                }
                const creditUser = (users || []).find((u: any) => u.email.toLowerCase().includes(args[0].toLowerCase()));
                const amt = parseInt(args[1], 10);
                if (!creditUser || isNaN(amt)) {
                    setHistory([...newLogs, { type: 'error', text: 'Invalid user or credit amount.', time }]);
                    break;
                }
                const creditRes = await updateUserPlan(creditUser.id, { credits: amt });
                if (creditRes.success) {
                    onRefresh();
                    setHistory([...newLogs, { type: 'success', text: `Updated ${creditUser.email} credits to ${amt}`, time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `Credit update failed: ${creditRes.error}`, time }]);
                }
                break;

            case 'vacuum':
                setHistory([...newLogs, { type: 'output', text: 'Initiating database vacuum...', time }]);
                const vacRes = await runDatabaseVacuum();
                if (vacRes.success) {
                    setHistory([...newLogs, { type: 'success', text: `Vacuum complete: ${vacRes.message}`, time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `Vacuum failed: ${vacRes.error}`, time }]);
                }
                break;

            case 'sentinel':
                setHistory([...newLogs, { type: 'output', text: 'Sending sentinel test alert...', time }]);
                const sentRes = await sendTestSentinelEmail();
                if (sentRes.success) {
                    setHistory([...newLogs, { type: 'success', text: 'Sentinel email dispatched successfully.', time }]);
                } else {
                    setHistory([...newLogs, { type: 'error', text: `Sentinel failed: ${sentRes.error}`, time }]);
                }
                break;

            case 'refresh':
                onRefresh();
                setHistory([...newLogs, { type: 'success', text: 'All admin metrics refreshed.', time }]);
                break;

            default:
                setHistory([...newLogs, { type: 'error', text: `Unknown command "${command}". Type "help" for command list.`, time }]);
                break;
        }
    };

    return (
        <div className="bg-[#0c0a0c] border border-white/10 rounded-3xl p-6 font-mono text-xs shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                    <div className="flex gap-1.5">
                        <div className="w-3 h-3 rounded-full bg-red-500/80" />
                        <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                        <div className="w-3 h-3 rounded-full bg-green-500/80" />
                    </div>
                    <span className="text-white/60 text-[11px] font-bold tracking-wider">ZANMI CONTROL TERMINAL v2.4</span>
                </div>
                <button onClick={onRefresh} className="text-text-muted hover:text-white transition-colors" title="Refresh">
                    <RefreshCw size={12} />
                </button>
            </div>

            <div className="h-64 overflow-y-auto space-y-1.5 pr-2 custom-scrollbar">
                {history.map((h, i) => (
                    <div key={i} className={cn(
                        "leading-relaxed whitespace-pre-wrap",
                        h.type === 'input' ? 'text-accent-primary font-bold' :
                        h.type === 'error' ? 'text-rose-400' :
                        h.type === 'success' ? 'text-emerald-400' :
                        'text-white/80'
                    )}>
                        <span className="text-white/30 text-[9px] mr-2">[{h.time}]</span>
                        {h.text}
                    </div>
                ))}
                <div ref={terminalEndRef} />
            </div>

            <form onSubmit={handleExecuteCommand} className="flex items-center gap-2 border-t border-white/10 pt-3">
                <span className="text-accent-primary font-bold">$</span>
                <input
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    placeholder="Enter command (type 'help' for options)..."
                    className="flex-1 bg-transparent border-none text-white outline-none font-mono text-xs placeholder:text-white/20"
                />
            </form>
        </div>
    );
}

// ── Main Admin Page ────────────────────────────────────────────────────────
export default function AdminPage() {
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [stats, setStats] = useState<any>(null);
    const [revenue, setRevenue] = useState<any>(null);
    const [novita, setNovita] = useState<any>(null);
    const [imageCredits, setImageCredits] = useState<ImageCreditSnapshot | null>(null);
    const [refreshingImageCredits, setRefreshingImageCredits] = useState(false);
    const [providerTelemetry, setProviderTelemetry] = useState<any>(null);
    const [dbHealth, setDbHealth] = useState<any>(null);
    const [telemetryLogs, setTelemetryLogs] = useState<any[]>([]);
    const [bugReports, setBugReports] = useState<any[]>([]);
    const [selectedFeedbackBug, setSelectedFeedbackBug] = useState<any | null>(null);
    const [feedbackReplyText, setFeedbackReplyText] = useState('');
    const [feedbackSendEmail, setFeedbackSendEmail] = useState(true);
    const [feedbackBonusCredits, setFeedbackBonusCredits] = useState<number>(0);
    const [isSubmittingFeedbackReply, setIsSubmittingFeedbackReply] = useState(false);
    const [feedbackReplyStatus, setFeedbackReplyStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [feedbackSearchQuery, setFeedbackSearchQuery] = useState('');
    const [feedbackFilterTab, setFeedbackFilterTab] = useState<'all' | 'needs_reply' | 'replied'>('all');
    const [emailLogs, setEmailLogs] = useState<any[]>([]);
    const [useDolphin, setUseDolphin] = useState(false);
    const [preferredNsfwEngine, setPreferredNsfwEngine] = useState<'runpod' | 'segmind' | 'civitai' | 'modelslab' | 'deepinfra' | 'novita' | 'fal' | 'prodia'>('novita');
    const [preferredNovitaModel, setPreferredNovitaModel] = useState<string>('photorealism_stack');
    const [tempPremiumEnabled, setTempPremiumEnabled] = useState(false);
    const [tempPremiumExpires, setTempPremiumExpires] = useState('');
    const [tempPremiumSaving, setTempPremiumSaving] = useState(false);
    const [tempPremiumStatusMsg, setTempPremiumStatusMsg] = useState<string | null>(null);
    const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
    const [maintenanceMessage, setMaintenanceMessage] = useState('Zanmi is undergoing scheduled maintenance. Sanctuary services will resume shortly.');
    const [savingMaintenance, setSavingMaintenance] = useState(false);
    const [elevenLabsModel, setElevenLabsModel] = useState('eleven_turbo_v2_5');
    const [elevenLabsAgentId, setElevenLabsAgentId] = useState('');
    const [elevenLabsVoiceFemale, setElevenLabsVoiceFemale] = useState('');
    const [elevenLabsVoiceMale, setElevenLabsVoiceMale] = useState('');
    const [elevenLabsVoiceNb, setElevenLabsVoiceNb] = useState('');
    const [elevenLabsPreset, setElevenLabsPreset] = useState('intimate');
    const [elevenLabsSpeed, setElevenLabsSpeed] = useState(0.88);
    const [elevenLabsStability, setElevenLabsStability] = useState(0.65);
    const [elevenLabsStyle, setElevenLabsStyle] = useState(0.25);
    const [elevenLabsSimilarity, setElevenLabsSimilarity] = useState(0.85);
    const [elevenLabsSaving, setElevenLabsSaving] = useState(false);
    const [elevenLabsStatusMsg, setElevenLabsStatusMsg] = useState<string | null>(null);
    const [mediaItems, setMediaItems] = useState<any[]>([]);
    const [mediaStats, setMediaStats] = useState<any>(null);
    const [loadingMedia, setLoadingMedia] = useState(false);
    const [mediaCategoryFilter, setMediaCategoryFilter] = useState<'all' | 'ai' | 'user' | 'avatar' | 'video'>('all');
    const [mediaSearchQuery, setMediaSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [refreshingNovita, setRefreshingNovita] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [avatarFilter, setAvatarFilter] = useState<'all' | 'with_avatar' | 'no_avatar'>('all');
    const [trafficFilter, setTrafficFilter] = useState<string>('all');
    const [previewAvatarUrl, setPreviewAvatarUrl] = useState<string | null>(null);
    const [backfillingAttribution, setBackfillingAttribution] = useState(false);
    const [backfillResult, setBackfillResult] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<TabType>('overview');
    const [overview, setOverview] = useState<AdminOverviewData | null>(null);
    const [metaAds, setMetaAds] = useState<AdminMetaAds | null>(null);
    const [refreshingMetaAds, setRefreshingMetaAds] = useState(false);
    const [mktPlatform, setMktPlatform] = useState<'tiktok' | 'instagram' | 'pinterest' | 'twitter' | 'reddit' | 'youtube' | 'podcast' | 'email'>('tiktok');
    const [mktFeature, setMktFeature] = useState<'voice' | 'haptics' | 'photos' | 'backstory' | 'privacy' | 'checkins'>('voice');
    const [mktCopied, setMktCopied] = useState(false);
    const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
    const [mounted, setMounted] = useState(false);

    const [marketResearch, setMarketResearch] = useState<any>(null);
    const [loadingMarketResearch, setLoadingMarketResearch] = useState(false);
    const [mrSearch, setMrSearch] = useState('');
    const [mrTierFilter, setMrTierFilter] = useState<string>('ALL');
    const [selectedMrProfile, setSelectedMrProfile] = useState<any>(null);

    const [visitsStats, setVisitsStats] = useState<any>(null);
    const [loadingVisits, setLoadingVisits] = useState(false);
    const [visitsFilterSource, setVisitsFilterSource] = useState<string>('all');
    const [visitsSearch, setVisitsSearch] = useState<string>('');

    const fetchVisitsStats = useCallback(async () => {
        setLoadingVisits(true);
        try {
            const res = await getSiteVisitsStats(200);
            if (res.success && res.stats) {
                setVisitsStats(res.stats);
            }
        } catch (err) {
            console.error("Failed to load visit stats:", err);
        } finally {
            setLoadingVisits(false);
        }
    }, []);

    const fetchMarketResearch = useCallback(async () => {
        setLoadingMarketResearch(true);
        const res = await getMarketResearchOverview();
        if (res.success && res.overview) {
            setMarketResearch(res.overview);
        }
        setLoadingMarketResearch(false);
    }, []);

    const fetchSubscriptionStatus = useCallback(async () => {
        setSubscriptionLoading(true);
        try {
            const res = await adminGetSubscriptionStatusList();
            if (res.success && res.users) {
                setSubscriptionUsers(res.users);
                setSubscriptionSummary(res.summary || null);
            }
        } catch (err) {
            console.error("Failed to load subscription status:", err);
        } finally {
            setSubscriptionLoading(false);
        }
    }, []);

    const [vacuuming, setVacuuming] = useState(false);
    const [vacuumResult, setVacuumResult] = useState<string | null>(null);
    const [sentinelSending, setSentinelSending] = useState(false);
    const [sentinelResult, setSentinelResult] = useState<string | null>(null);
    const [logsSearch, setLogsSearch] = useState('');
    const [logsFilter, setLogsFilter] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR'>('ALL');

    const [promoCodes, setPromoCodes] = useState<any[]>([]);
    const [promoCode, setPromoCode] = useState('');
    const [promoRewardType, setPromoRewardType] = useState<'credits' | 'plan_upgrade'>('credits');
    const [promoRewardValue, setPromoRewardValue] = useState(10);
    const [promoMaxUses, setPromoMaxUses] = useState(1);
    const [generatingPromo, setGeneratingPromo] = useState(false);

    const [broadcastCohort, setBroadcastCohort] = useState<'all' | 'free' | 'paid'>('all');
    const [broadcastType, setBroadcastType] = useState<'system' | 'companion'>('system');
    const [broadcastMessage, setBroadcastMessage] = useState('');
    const [broadcasting, setBroadcasting] = useState(false);
    const [broadcastResult, setBroadcastResult] = useState<string | null>(null);

    const [pendingEmailDraft, setPendingEmailDraft] = useState<{
        subject: string;
        bodyText: string;
        cohort: 'all' | 'free' | 'paid';
        senderAddress: string;
        updatedAt?: string;
        lastSentAt?: string | null;
        lastSentCount?: number;
    } | null>(null);
    const [savingDraftStatus, setSavingDraftStatus] = useState<'idle' | 'saving' | 'ok' | 'err'>('idle');
    const [sendingBroadcastStatus, setSendingBroadcastStatus] = useState<'idle' | 'sending' | 'ok' | 'err'>('idle');
    const [broadcastStatusMessage, setBroadcastStatusMessage] = useState<string | null>(null);
    const [showEmailHtmlPreview, setShowEmailHtmlPreview] = useState(false);

    const [subscriptionUsers, setSubscriptionUsers] = useState<SubscriptionStatusUser[]>([]);
    const [subscriptionSummary, setSubscriptionSummary] = useState<SubscriptionStatusSummary | null>(null);
    const [subscriptionLoading, setSubscriptionLoading] = useState(false);
    const [subscriptionFilter, setSubscriptionFilter] = useState<'all' | 'active' | 'canceled' | 'paying' | 'mismatch'>('all');
    const [subscriptionSearch, setSubscriptionSearch] = useState('');
    const [editingPlanUserId, setEditingPlanUserId] = useState<string | null>(null);
    const [editingPlanValue, setEditingPlanValue] = useState<string>('signal');
    const [editingPlanCredits, setEditingPlanCredits] = useState<string>('');
    const [editingPlanUpdateStripe, setEditingPlanUpdateStripe] = useState(false);
    const [editingPlanConfirmStep, setEditingPlanConfirmStep] = useState(false);
    const [editingPlanSaving, setEditingPlanSaving] = useState(false);

    // Must be declared after the editingPlan* state above: the deps array is
    // evaluated during render, so referencing those consts earlier throws a TDZ
    // ReferenceError in production ("Cannot access 'ed' before initialization").
    const handleSavePlan = useCallback(async () => {
        if (!editingPlanUserId) return;
        setEditingPlanSaving(true);
        try {
            const res = await adminSetUserPlan(editingPlanUserId, editingPlanValue, {
                credits: editingPlanCredits ? parseInt(editingPlanCredits, 10) : undefined,
                updateStripe: editingPlanUpdateStripe,
            });
            if (res.success) {
                setSubscriptionUsers(prev => prev.map(u => 
                    u.id === editingPlanUserId 
                        ? { ...u, plan_id: editingPlanValue, is_comped: editingPlanValue !== 'signal' && !editingPlanUpdateStripe }
                        : u
                ));
                setEditingPlanUserId(null);
                setEditingPlanConfirmStep(false);
                setEditingPlanUpdateStripe(false);
            } else {
                alert(res.error || 'Failed to update plan');
            }
        } catch (err: any) {
            alert(err.message || 'Error updating plan');
        } finally {
            setEditingPlanSaving(false);
        }
    }, [editingPlanUserId, editingPlanValue, editingPlanCredits, editingPlanUpdateStripe]);

    const [weeklyDripConfig, setWeeklyDripConfig] = useState<WeeklyDripConfig | null>(null);
    const [weeklyDripLoading, setWeeklyDripLoading] = useState(false);
    const [weeklyDripStatusMsg, setWeeklyDripStatusMsg] = useState<string | null>(null);
    const [dripProgressData, setDripProgressData] = useState<{ activeCount: number; completedCount: number; list: any[] }>({ activeCount: 0, completedCount: 0, list: [] });

    const [subscriberNewsletterConfig, setSubscriberNewsletterConfig] = useState<SubscriberNewsletterConfig | null>(null);
    const [subscriberNewsletterLoading, setSubscriberNewsletterLoading] = useState(false);
    const [subscriberNewsletterStatusMsg, setSubscriberNewsletterStatusMsg] = useState<string | null>(null);
    const [subscriberNewsletterProgressData, setSubscriberNewsletterProgressData] = useState<{ activeCount: number; completedCount: number; list: any[] }>({ activeCount: 0, completedCount: 0, list: [] });

    const [freeCostConfig, setFreeCostConfig] = useState<{
        free_image_quality_mode: 'standard' | 'hd';
        free_daily_image_limit: number;
        free_daily_message_limit: number;
        free_image_cooldown_seconds: number;
        free_video_allowed: boolean;
        free_lifetime_image_limit: number;
        free_voice_calls_allowed?: boolean;
        free_max_intimacy_phase?: number;
        free_explicit_text_allowed?: boolean;
        free_custom_avatar_allowed?: boolean;
        free_novita_allowed?: boolean;
        free_novita_explicit_image_limit?: number;
    }>({
        free_image_quality_mode: 'standard',
        free_daily_image_limit: 0,
        free_daily_message_limit: 0,
        free_image_cooldown_seconds: 0,
        free_video_allowed: false,
        free_lifetime_image_limit: 0,
        free_voice_calls_allowed: false,
        free_max_intimacy_phase: 3,
        free_explicit_text_allowed: false,
        free_custom_avatar_allowed: false,
    });
    const [savingCostConfig, setSavingCostConfig] = useState(false);
    const [costConfigSavedStatus, setCostConfigSavedStatus] = useState<string | null>(null);

    const [deletedArchives, setDeletedArchives] = useState<any[]>([]);
    const [loadingDeletedArchives, setLoadingDeletedArchives] = useState(false);
    const [selectedArchiveModal, setSelectedArchiveModal] = useState<any | null>(null);

    const loadFreeCostConfig = useCallback(async () => {
        try {
            const { getFreeUserCostConfig } = await import('@/actions/admin');
            const cfg = await getFreeUserCostConfig();
            if (cfg) setFreeCostConfig(cfg);
        } catch (err) {
            console.error('[Admin] Error loading free cost config:', err);
        }
    }, []);

    useEffect(() => {
        loadFreeCostConfig();
    }, [loadFreeCostConfig]);

    const [hoveredSignupIndex, setHoveredSignupIndex] = useState<number | null>(null);

    const [features, setFeatures] = useState<any[]>([]);
    const [draftGates, setDraftGates] = useState<Record<string, string[]>>({});
    const [loadingFeatures, setLoadingFeatures] = useState(false);
    const [chartMetric, setChartMetric] = useState<'revenue' | 'users' | 'messages' | 'subscriber_messages' | 'ai_media' | 'active_minutes' | 'voice_minutes' | 'phase_upgrades'>('revenue');
    const [chartTimeframe, setChartTimeframe] = useState<7 | 14 | 30 | 90 | 365>(30);
    const [behaviorAnalytics, setBehaviorAnalytics] = useState<any>(null);

    const [imageEnginesConfig, setImageEnginesConfig] = useState<{ gemini_enabled: boolean; novita_enabled: boolean; fal_enabled: boolean; civitai_enabled: boolean; prodia_enabled: boolean; runpod_enabled: boolean; deepinfra_enabled: boolean; segmind_enabled: boolean; modelslab_enabled: boolean; primary_engine: 'gemini' | 'novita' | 'fal' | 'civitai' | 'prodia' | 'runpod' | 'deepinfra' | 'segmind' | 'modelslab' }>({
        gemini_enabled: true,
        novita_enabled: true,
        fal_enabled: true,
        civitai_enabled: true,
        prodia_enabled: true,
        runpod_enabled: true,
        deepinfra_enabled: true,
        segmind_enabled: true,
        modelslab_enabled: true,
        primary_engine: 'fal'
    });
    const [savingEngines, setSavingEngines] = useState(false);
    const [enginesSaveStatus, setEnginesSaveStatus] = useState<string | null>(null);

    useEffect(() => {
        getSubscriberBehaviorAnalytics(chartTimeframe).then(data => {
            if (data) setBehaviorAnalytics(data);
        });
    }, [chartTimeframe]);

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const { getImageEnginesConfig } = await import('@/actions/admin');
            const creditsP = getImageProviderCredits().catch(() => null);
            getAdminOverview().then(setOverview).catch((e) => console.error('Failed to load admin overview:', e));
            getAdminMetaAds().then(setMetaAds).catch((e) => console.error('Failed to load Meta Ads:', e));
            const results = await Promise.allSettled([
                getAdminUsers(),
                getSystemStats(),
                getNovitaBalance(),
                getRevenueStats(),
                getDatabaseHealth(),
                getSystemTelemetryLogs(),
                getBugReports(),
                getSystemSetting('use_dolphin_mixtral', false),
                getTemporaryPremiumConfig(),
                getPromoCodes(),
                getEmailLogs(50),
                getProviderTelemetry(),
                getAllFeatureGates(),
                getPendingEmailBroadcast(),
                getSystemSetting('preferred_nsfw_engine', 'novita'),
                getSystemSetting('preferred_novita_model', 'photorealism_stack'),
                getSystemSetting('elevenlabs_model_id', 'eleven_turbo_v2_5'),
                getSystemSetting('elevenlabs_agent_id', ''),
                getSystemSetting('elevenlabs_voice_f', ''),
                getSystemSetting('elevenlabs_voice_m', ''),
                getSystemSetting('elevenlabs_voice_nb', ''),
                getSystemSetting('elevenlabs_voice_settings', {
                    preset: 'intimate',
                    speed: 0.88,
                    stability: 0.65,
                    style: 0.25,
                    similarity_boost: 0.85
                }),
                getImageEnginesConfig(),
                getWeeklyDripConfig(),
                getUserDripProgressList(),
                getSubscriberNewsletterConfig(),
                getSubscriberNewsletterProgressList(),
                getSubscriberBehaviorAnalytics(chartTimeframe),
                adminGetMediaAudit(),
                getSiteVisitsStats(200)
            ]);

            const [
                uRes, sRes, nRes, rRes, dbRes, logsRes, bugsRes, dolphinRes,
                tempPremiumRes, promosRes, emailsRes, provRes, gatesRes, pendingBroadcastRes,
                nsfwEngineRes, novitaModelRes, elModelRes, elAgentRes, elVoiceFRes, elVoiceMRes, elVoiceNbRes,
                elVoiceSettingsRes, imageEnginesRes, weeklyDripRes, dripProgressRes,
                subNewsConfigRes, subNewsProgressRes, behaviorAnalyticsRes, mediaAuditRes,
                visitsStatsRes
            ] = results;

            if (visitsStatsRes.status === 'fulfilled' && visitsStatsRes.value?.success && visitsStatsRes.value.stats) {
                setVisitsStats(visitsStatsRes.value.stats);
            }

            if (mediaAuditRes.status === 'fulfilled' && mediaAuditRes.value?.success && Array.isArray(mediaAuditRes.value.media)) {
                setMediaItems(mediaAuditRes.value.media);
                if (mediaAuditRes.value.stats) setMediaStats(mediaAuditRes.value.stats);
            }

            if (behaviorAnalyticsRes.status === 'fulfilled' && behaviorAnalyticsRes.value) {
                setBehaviorAnalytics(behaviorAnalyticsRes.value);
            }

            if (weeklyDripRes.status === 'fulfilled' && weeklyDripRes.value?.success && weeklyDripRes.value.config) {
                setWeeklyDripConfig(weeklyDripRes.value.config);
            }

            if (dripProgressRes.status === 'fulfilled' && dripProgressRes.value?.success) {
                setDripProgressData({
                    activeCount: dripProgressRes.value.activeCount,
                    completedCount: dripProgressRes.value.completedCount,
                    list: dripProgressRes.value.list || []
                });
            }

            if (subNewsConfigRes.status === 'fulfilled' && subNewsConfigRes.value?.success && subNewsConfigRes.value.config) {
                setSubscriberNewsletterConfig(subNewsConfigRes.value.config);
            }

            if (subNewsProgressRes.status === 'fulfilled' && subNewsProgressRes.value?.success) {
                setSubscriberNewsletterProgressData({
                    activeCount: subNewsProgressRes.value.activeCount,
                    completedCount: subNewsProgressRes.value.completedCount,
                    list: subNewsProgressRes.value.list || []
                });
            }

            if (uRes.status === 'fulfilled' && Array.isArray(uRes.value)) {
                setUsers(uRes.value as AdminUser[]);
            } else if (uRes.status === 'rejected') {
                console.error("Failed to load admin users:", uRes.reason);
            }

            if (sRes.status === 'fulfilled' && sRes.value) setStats(sRes.value);
            if (nRes.status === 'fulfilled' && nRes.value) setNovita(nRes.value);
            if (rRes.status === 'fulfilled' && rRes.value) setRevenue(rRes.value);
            if (dbRes.status === 'fulfilled' && dbRes.value) setDbHealth(dbRes.value);
            if (logsRes.status === 'fulfilled' && Array.isArray(logsRes.value)) setTelemetryLogs(logsRes.value);
            if (bugsRes.status === 'fulfilled' && Array.isArray(bugsRes.value)) setBugReports(bugsRes.value);
            if (dolphinRes.status === 'fulfilled') setUseDolphin(!!dolphinRes.value);
            if (nsfwEngineRes.status === 'fulfilled') setPreferredNsfwEngine((nsfwEngineRes.value || 'novita') as any);
            if (novitaModelRes.status === 'fulfilled') setPreferredNovitaModel((novitaModelRes.value || 'photorealism_stack') as string);
            if (imageEnginesRes.status === 'fulfilled' && imageEnginesRes.value) setImageEnginesConfig(imageEnginesRes.value as any);
            if (elModelRes.status === 'fulfilled') setElevenLabsModel(elModelRes.value || 'eleven_turbo_v2_5');
            if (elAgentRes.status === 'fulfilled') setElevenLabsAgentId(elAgentRes.value || '');
            if (elVoiceFRes.status === 'fulfilled') setElevenLabsVoiceFemale(elVoiceFRes.value || '');
            if (elVoiceMRes.status === 'fulfilled') setElevenLabsVoiceMale(elVoiceMRes.value || '');
            if (elVoiceNbRes.status === 'fulfilled') setElevenLabsVoiceNb(elVoiceNbRes.value || '');

            if (elVoiceSettingsRes.status === 'fulfilled' && elVoiceSettingsRes.value) {
                const vs = elVoiceSettingsRes.value;
                setElevenLabsPreset(vs.preset || 'intimate');
                if (typeof vs.speed === 'number') setElevenLabsSpeed(vs.speed);
                if (typeof vs.stability === 'number') setElevenLabsStability(vs.stability);
                if (typeof vs.style === 'number') setElevenLabsStyle(vs.style);
                if (typeof vs.similarity_boost === 'number') setElevenLabsSimilarity(vs.similarity_boost);
            }

            if (tempPremiumRes.status === 'fulfilled' && tempPremiumRes.value) {
                const tempPremiumVal = tempPremiumRes.value;
                setTempPremiumEnabled(!!tempPremiumVal?.enabled);
                if (tempPremiumVal?.expires_at) {
                    const d = new Date(tempPremiumVal.expires_at);
                    const tzOffset = d.getTimezoneOffset() * 60000;
                    const localISOTime = (new Date(d.getTime() - tzOffset)).toISOString().slice(0, 16);
                    setTempPremiumExpires(localISOTime);
                } else {
                    setTempPremiumExpires('');
                }
            }

            if (promosRes.status === 'fulfilled' && Array.isArray(promosRes.value)) setPromoCodes(promosRes.value as any[]);
            if (provRes.status === 'fulfilled' && provRes.value) setProviderTelemetry(provRes.value);

            if (emailsRes.status === 'fulfilled' && emailsRes.value?.success) {
                setEmailLogs(emailsRes.value.logs as any[]);
            }

            if (gatesRes.status === 'fulfilled' && gatesRes.value?.success) {
                setFeatures(gatesRes.value.features || []);
                const initialDraft: Record<string, string[]> = {};
                (gatesRes.value.features || []).forEach((feat: any) => {
                    initialDraft[feat.feature_id] = feat.allowed_tiers || [];
                });
                setDraftGates(initialDraft);
            }

            if (pendingBroadcastRes.status === 'fulfilled' && pendingBroadcastRes.value?.success && pendingBroadcastRes.value.draft) {
                setPendingEmailDraft(pendingBroadcastRes.value.draft);
            }

            const creditsSnap = await creditsP;
            if (creditsSnap) setImageCredits(creditsSnap);
        } catch (e) {
            console.error("Failed to load admin dashboard data:", e);
        } finally {
            setLoading(false);
        }
    }, []);

    const handleSavePendingDraft = async () => {
        if (!pendingEmailDraft) return;
        setSavingDraftStatus('saving');
        const res = await savePendingEmailBroadcast(pendingEmailDraft);
        if (res.success) {
            setSavingDraftStatus('ok');
            setTimeout(() => setSavingDraftStatus('idle'), 2500);
        } else {
            setSavingDraftStatus('err');
        }
    };

    const handleSend1ClickBroadcast = async () => {
        if (!pendingEmailDraft) return;
        const targetDesc = pendingEmailDraft.cohort === 'all' ? 'ALL REGISTERED USERS' : pendingEmailDraft.cohort === 'free' ? 'FREE (SIGNAL) USERS' : 'PAID SUBSCRIBERS';
        if (!confirm(`🚀 ARE YOU SURE you want to send this general email broadcast to ${targetDesc}?\n\nSubject: ${pendingEmailDraft.subject}\nSender: ${pendingEmailDraft.senderAddress}`)) {
            return;
        }

        setSendingBroadcastStatus('sending');
        setBroadcastStatusMessage(null);

        const res = await sendBroadcastEmail(
            pendingEmailDraft.cohort,
            pendingEmailDraft.subject,
            pendingEmailDraft.bodyText,
            pendingEmailDraft.senderAddress
        );

        if (res.success) {
            setSendingBroadcastStatus('ok');
            setBroadcastStatusMessage(`✓ Broadcast complete! Sent email to ${res.count} recipient(s).${res.errorsCount ? ` (${res.errorsCount} delivery errors)` : ''}`);
            setPendingEmailDraft({
                ...pendingEmailDraft,
                lastSentAt: new Date().toISOString(),
                lastSentCount: res.count
            });
            setTimeout(() => setSendingBroadcastStatus('idle'), 5000);
        } else {
            setSendingBroadcastStatus('err');
            setBroadcastStatusMessage(`Broadcast failed: ${res.error}`);
        }
    };

    const handleSaveWeeklyDrip = async () => {
        if (!weeklyDripConfig) return;
        setWeeklyDripLoading(true);
        const res = await saveWeeklyDripConfig(weeklyDripConfig);
        setWeeklyDripLoading(false);
        if (res.success && res.config) {
            setWeeklyDripConfig(res.config);
            setWeeklyDripStatusMsg("✓ Weekly drip schedule saved!");
            setTimeout(() => setWeeklyDripStatusMsg(null), 4000);
        } else {
            alert(`Error saving weekly drip: ${res.error}`);
        }
    };

    const handleDispatchWeeklyDripNow = async (weekNum?: number) => {
        const targetWeek = weekNum || weeklyDripConfig?.currentWeek || 1;
        if (!confirm(`🚀 ARE YOU SURE you want to dispatch Week ${targetWeek} ad brochure email now?`)) return;
        setWeeklyDripLoading(true);
        setWeeklyDripStatusMsg(`Dispatching Week ${targetWeek} brochure to target users...`);
        const res = await triggerWeeklyDripDispatch(targetWeek);
        setWeeklyDripLoading(false);
        if (res.success) {
            setWeeklyDripStatusMsg(`✓ ${res.message}`);
            const [cfg, pRes] = await Promise.all([getWeeklyDripConfig(), getUserDripProgressList()]);
            if (cfg.success) setWeeklyDripConfig(cfg.config);
            if (pRes.success) setDripProgressData({ activeCount: pRes.activeCount, completedCount: pRes.completedCount, list: pRes.list });
            setTimeout(() => setWeeklyDripStatusMsg(null), 6000);
        } else {
            alert(`Dispatch failed: ${res.error}`);
            setWeeklyDripStatusMsg(null);
        }
    };

    const handlePurgeCompletedDrips = async () => {
        if (!confirm("🗑 ARE YOU SURE you want to delete all completed drip campaign records from the archive?")) return;
        setWeeklyDripLoading(true);
        setWeeklyDripStatusMsg("Purging completed drip records...");
        const res = await purgeCompletedDripRecords();
        setWeeklyDripLoading(false);
        if (res.success) {
            setWeeklyDripStatusMsg(`✓ ${res.message}`);
            const pRes = await getUserDripProgressList();
            if (pRes.success) setDripProgressData({ activeCount: pRes.activeCount, completedCount: pRes.completedCount, list: pRes.list });
            setTimeout(() => setWeeklyDripStatusMsg(null), 5000);
        } else {
            alert(`Purge failed: ${res.error}`);
            setWeeklyDripStatusMsg(null);
        }
    };

    const handleSaveSubscriberNewsletter = async () => {
        if (!subscriberNewsletterConfig) return;
        setSubscriberNewsletterLoading(true);
        const res = await saveSubscriberNewsletterConfig(subscriberNewsletterConfig);
        setSubscriberNewsletterLoading(false);
        if (res.success && res.config) {
            setSubscriberNewsletterConfig(res.config);
            setSubscriberNewsletterStatusMsg("✓ Subscriber AI newsletter schedule saved!");
            setTimeout(() => setSubscriberNewsletterStatusMsg(null), 4000);
        } else {
            alert(`Error saving subscriber newsletter: ${res.error}`);
        }
    };

    const handleDispatchSubscriberNewsletterNow = async (issueNum?: number) => {
        const targetIssue = issueNum || subscriberNewsletterConfig?.currentIssue || 1;
        if (!confirm(`🚀 ARE YOU SURE you want to dispatch Subscriber AI Newsletter Issue #${targetIssue} now?`)) return;
        setSubscriberNewsletterLoading(true);
        setSubscriberNewsletterStatusMsg(`Dispatching Issue #${targetIssue} to subscribers...`);
        const res = await triggerSubscriberNewsletterDispatch(targetIssue);
        setSubscriberNewsletterLoading(false);
        if (res.success) {
            setSubscriberNewsletterStatusMsg(`✓ ${res.message}`);
            const [cfg, pRes] = await Promise.all([getSubscriberNewsletterConfig(), getSubscriberNewsletterProgressList()]);
            if (cfg.success) setSubscriberNewsletterConfig(cfg.config);
            if (pRes.success) setSubscriberNewsletterProgressData({ activeCount: pRes.activeCount, completedCount: pRes.completedCount, list: pRes.list });
            setTimeout(() => setSubscriberNewsletterStatusMsg(null), 6000);
        } else {
            alert(`Dispatch failed: ${res.error}`);
            setSubscriberNewsletterStatusMsg(null);
        }
    };

    const handlePurgeCompletedSubscriberNewsletters = async () => {
        if (!confirm("🗑 ARE YOU SURE you want to delete all completed subscriber newsletter records from the archive?")) return;
        setSubscriberNewsletterLoading(true);
        setSubscriberNewsletterStatusMsg("Purging completed subscriber newsletter records...");
        const res = await purgeCompletedSubscriberNewsletterRecords();
        setSubscriberNewsletterLoading(false);
        if (res.success) {
            setSubscriberNewsletterStatusMsg(`✓ ${res.message}`);
            const pRes = await getSubscriberNewsletterProgressList();
            if (pRes.success) setSubscriberNewsletterProgressData({ activeCount: pRes.activeCount, completedCount: pRes.completedCount, list: pRes.list });
            setTimeout(() => setSubscriberNewsletterStatusMsg(null), 5000);
        } else {
            alert(`Purge failed: ${res.error}`);
            setSubscriberNewsletterStatusMsg(null);
        }
    };

    const handleAuditSpokenLanguages = async () => {
        setLoading(true);
        const res = await auditAllUsersSpokenLanguage();
        setLoading(false);
        if (res.success) {
            alert(`✓ ${res.message}`);
            loadData();
        } else {
            alert(`Spoken language audit error: ${res.error}`);
        }
    };

    const handleToggleDraft = (featureId: string, planId: string, allowed: boolean) => {
        setDraftGates(prev => {
            const current = prev[featureId] || [];
            const updated = allowed 
                ? [...current, planId] 
                : current.filter(t => t !== planId);
            
            let updatedGates = { ...prev, [featureId]: updated };
            
            // Enforce dependencies locally in draft:
            // 1. sillytavern_importer -> backstory_editing
            if (featureId === 'sillytavern_importer' && allowed) {
                const backstoryTiers = updatedGates['backstory_editing'] || [];
                if (!backstoryTiers.includes(planId)) {
                    updatedGates['backstory_editing'] = [...backstoryTiers, planId];
                }
            }
            if (featureId === 'backstory_editing' && !allowed) {
                const sillyTiers = updatedGates['sillytavern_importer'] || [];
                updatedGates['sillytavern_importer'] = sillyTiers.filter(t => t !== planId);
            }
            
            // 2. glow_garden -> bucket_list
            if (featureId === 'glow_garden' && allowed) {
                const bucketTiers = updatedGates['bucket_list'] || [];
                if (!bucketTiers.includes(planId)) {
                    updatedGates['bucket_list'] = [...bucketTiers, planId];
                }
            }
            if (featureId === 'bucket_list' && !allowed) {
                const gardenTiers = updatedGates['glow_garden'] || [];
                updatedGates['glow_garden'] = gardenTiers.filter(t => t !== planId);
            }
            
            return updatedGates;
        });
    };

    const handleSaveAllGates = async () => {
        setLoadingFeatures(true);
        const res = await saveAllFeatureGates(draftGates);
        if (res.success) {
            const gatesResult = await getAllFeatureGates();
            if (gatesResult?.success) {
                setFeatures(gatesResult.features || []);
                const initialDraft: Record<string, string[]> = {};
                (gatesResult.features || []).forEach((feat: any) => {
                    initialDraft[feat.feature_id] = feat.allowed_tiers || [];
                });
                setDraftGates(initialDraft);
            }
            alert("Feature gates saved successfully!");
        } else {
            alert("Failed to save feature gates: " + res.error);
        }
        setLoadingFeatures(false);
    };

    const toggleDolphin = async (checked: boolean) => {
        setUseDolphin(checked);
        const res = await updateSystemSetting('use_dolphin_mixtral', checked);
        if (!res.success) {
            console.error("Failed to update Dolphin switch:", res.error);
            setUseDolphin(!checked);
        }
    };

    const handleUpdateNsfwEngine = async (engine: 'modelslab' | 'segmind' | 'deepinfra' | 'novita' | 'fal' | 'civitai' | 'prodia' | 'runpod') => {
        setPreferredNsfwEngine(engine);
        const res = await updateSystemSetting('preferred_nsfw_engine', engine);
        if (!res.success) {
            console.error("Failed to update preferred NSFW engine:", res.error);
            setPreferredNsfwEngine(preferredNsfwEngine);
            alert("Failed to update preferred engine setting.");
        }
    };

    const handleUpdateNovitaModel = async (model: string) => {
        setPreferredNovitaModel(model);
        const res = await updateSystemSetting('preferred_novita_model', model);
        if (!res.success) {
            console.error("Failed to update preferred Novita model:", res.error);
            setPreferredNovitaModel(preferredNovitaModel);
            alert("Failed to update Novita model setting.");
        }
    };

    const handleToggleEngine = async (engine: 'modelslab' | 'segmind' | 'deepinfra' | 'novita' | 'fal' | 'civitai' | 'prodia' | 'runpod', enabled: boolean) => {
        const key = `${engine}_enabled` as keyof typeof imageEnginesConfig;
        const updated = { ...imageEnginesConfig, [key]: enabled };
        setImageEnginesConfig(updated);
        setSavingEngines(true);
        const { updateImageEnginesConfig } = await import('@/actions/admin');
        const res = await updateImageEnginesConfig(updated);
        setSavingEngines(false);
        if (res.success) {
            setEnginesSaveStatus(`✅ ${engine.toUpperCase()} engine ${enabled ? 'ENABLED' : 'DISABLED'}`);
            setTimeout(() => setEnginesSaveStatus(null), 3000);
        } else {
            alert(`Failed to update ${engine} setting: ${res.error}`);
            setImageEnginesConfig(imageEnginesConfig);
        }
    };

    const handleSelectPrimaryEngine = async (engine: 'gemini' | 'novita' | 'fal' | 'civitai' | 'prodia' | 'runpod' | 'deepinfra' | 'segmind' | 'modelslab') => {
        const updated = { ...imageEnginesConfig, primary_engine: engine };
        setImageEnginesConfig(updated);
        setSavingEngines(true);
        const { updateImageEnginesConfig } = await import('@/actions/admin');
        const res = await updateImageEnginesConfig(updated);
        setSavingEngines(false);
        if (res.success) {
            setEnginesSaveStatus(`✅ Primary AI image engine set to ${engine.toUpperCase()}`);
            setTimeout(() => setEnginesSaveStatus(null), 3000);
        } else {
            alert(`Failed to set primary engine: ${res.error}`);
            setImageEnginesConfig(imageEnginesConfig);
        }
    };

    const applyVoicePreset = (preset: string) => {
        setElevenLabsPreset(preset);
        if (preset === 'auto' || preset === 'adaptive') {
            setElevenLabsSpeed(0.84);
            setElevenLabsStability(0.70);
            setElevenLabsStyle(0.20);
            setElevenLabsSimilarity(0.85);
        } else if (preset === 'intimate') {
            setElevenLabsSpeed(0.84);
            setElevenLabsStability(0.70);
            setElevenLabsStyle(0.20);
            setElevenLabsSimilarity(0.85);
        } else if (preset === 'slow_tender') {
            setElevenLabsSpeed(0.78);
            setElevenLabsStability(0.78);
            setElevenLabsStyle(0.15);
            setElevenLabsSimilarity(0.88);
        } else if (preset === 'happy') {
            setElevenLabsSpeed(1.00);
            setElevenLabsStability(0.50);
            setElevenLabsStyle(0.45);
            setElevenLabsSimilarity(0.80);
        } else if (preset === 'excited') {
            setElevenLabsSpeed(1.08);
            setElevenLabsStability(0.35);
            setElevenLabsStyle(0.68);
            setElevenLabsSimilarity(0.78);
        }
    };

    const handleSaveElevenLabsConfig = async () => {
        setElevenLabsSaving(true);
        setElevenLabsStatusMsg(null);
        try {
            await Promise.all([
                updateSystemSetting('elevenlabs_model_id', elevenLabsModel),
                updateSystemSetting('elevenlabs_agent_id', elevenLabsAgentId.trim()),
                updateSystemSetting('elevenlabs_voice_f', elevenLabsVoiceFemale.trim()),
                updateSystemSetting('elevenlabs_voice_m', elevenLabsVoiceMale.trim()),
                updateSystemSetting('elevenlabs_voice_nb', elevenLabsVoiceNb.trim()),
                updateSystemSetting('elevenlabs_voice_settings', {
                    preset: elevenLabsPreset,
                    speed: elevenLabsSpeed,
                    stability: elevenLabsStability,
                    style: elevenLabsStyle,
                    similarity_boost: elevenLabsSimilarity,
                    use_speaker_boost: true
                })
            ]);
            setElevenLabsStatusMsg('ElevenLabs voice settings and mood controls saved successfully!');
            setTimeout(() => setElevenLabsStatusMsg(null), 4000);
        } catch (e: any) {
            setElevenLabsStatusMsg(`Error saving settings: ${e.message}`);
        } finally {
            setElevenLabsSaving(false);
        }
    };

    const handleSaveTempPremium = async () => {
        setTempPremiumSaving(true);
        setTempPremiumStatusMsg(null);
        try {
            const expiresIso = tempPremiumExpires ? new Date(tempPremiumExpires).toISOString() : null;
            const res = await updateTemporaryPremiumConfig(tempPremiumEnabled, expiresIso);
            if (res.success) {
                setTempPremiumStatusMsg("Temporary premium configuration saved successfully!");
                setTimeout(() => setTempPremiumStatusMsg(null), 3000);
            } else {
                setTempPremiumStatusMsg(`Error: ${res.error || 'Failed to save settings'}`);
            }
        } catch (e: any) {
            setTempPremiumStatusMsg(`Error: ${e.message || 'Connection error'}`);
        } finally {
            setTempPremiumSaving(false);
        }
    };

    const refreshNovita = async () => {
        setRefreshingNovita(true);
        const [n, prov] = await Promise.all([
            getNovitaBalance(),
            getProviderTelemetry()
        ]);
        setNovita(n);
        setProviderTelemetry(prov);
        setRefreshingNovita(false);
    };

    const refreshImageCredits = async () => {
        setRefreshingImageCredits(true);
        try {
            const snap = await getImageProviderCredits({ refresh: true });
            if (snap) setImageCredits(snap);
        } catch (err) {
            console.error('[Admin] image wallet probe failed:', err);
        } finally {
            setRefreshingImageCredits(false);
        }
    };

    const walletsSummary = useMemo(() => imageWalletsSummary(imageCredits), [imageCredits]);

    const handleVacuum = async () => {
        setVacuuming(true);
        setVacuumResult(null);
        const res = await runDatabaseVacuum();
        setVacuuming(false);
        setVacuumResult(res.success ? res.message || 'Optimized!' : `Error: ${res.error}`);
        const db = await getDatabaseHealth();
        setDbHealth(db);
    };

    const handleSendTestSentinel = async () => {
        setSentinelSending(true);
        setSentinelResult(null);
        const res = await sendTestSentinelEmail();
        setSentinelSending(false);
        setSentinelResult(res.success ? 'Test sentinel dispatched! Verify at knotstranded@gmail.com.' : `Delivery error: ${res.error}`);
    };

    const handleSelectFeedbackForReply = (bug: any) => {
        setSelectedFeedbackBug(bug);
        setFeedbackReplyText(bug.admin_response || '');
        setFeedbackSendEmail(Boolean(bug.user_email));
        setFeedbackBonusCredits(0);
        setFeedbackReplyStatus(null);
    };

    const handleSendFeedbackReply = async () => {
        if (!selectedFeedbackBug) return;
        if (!feedbackReplyText.trim()) {
            setFeedbackReplyStatus({ type: 'error', message: 'Please enter a reply message before sending.' });
            return;
        }

        setIsSubmittingFeedbackReply(true);
        setFeedbackReplyStatus(null);
        try {
            const res = await replyToFeedbackComment(
                selectedFeedbackBug.id,
                feedbackReplyText.trim(),
                {
                    sendEmail: feedbackSendEmail,
                    bonusCredits: feedbackBonusCredits
                }
            );

            if (res.success) {
                setBugReports(prev => prev.map(bug => 
                    bug.id === selectedFeedbackBug.id 
                        ? { ...bug, acknowledged: true, admin_response: feedbackReplyText.trim(), replied_at: new Date().toISOString() } 
                        : bug
                ));
                setSelectedFeedbackBug((prev: any) => prev ? { 
                    ...prev, 
                    acknowledged: true, 
                    admin_response: feedbackReplyText.trim(),
                    replied_at: new Date().toISOString() 
                } : null);
                setFeedbackReplyStatus({ 
                    type: 'success', 
                    message: res.message || 'Reply sent successfully and recorded!' 
                });
            } else {
                setFeedbackReplyStatus({ type: 'error', message: res.error || 'Failed to submit reply.' });
            }
        } catch (e: any) {
            setFeedbackReplyStatus({ type: 'error', message: e.message || 'An error occurred while sending the reply.' });
        } finally {
            setIsSubmittingFeedbackReply(false);
        }
    };

    const handleAcknowledge = async (bugId: string) => {
        const targetBug = bugReports.find(b => b.id === bugId);
        if (targetBug) {
            handleSelectFeedbackForReply(targetBug);
            return;
        }

        const responseText = window.prompt("Enter your support response email message to this user:");
        if (responseText === null) return; // Cancelled

        try {
            const res = await acknowledgeBugReport(bugId, responseText);
            if (res.success) {
                setBugReports(prev => prev.map(bug => bug.id === bugId ? { ...bug, acknowledged: true, admin_response: responseText } : bug));
            }
        } catch (e) {
            console.error("Failed to acknowledge bug report:", e);
        }
    };

    const filteredBugReports = useMemo(() => {
        return bugReports.filter(bug => {
            const matchesFilter = 
                feedbackFilterTab === 'all' ? true :
                feedbackFilterTab === 'needs_reply' ? !bug.acknowledged :
                bug.acknowledged;

            const q = feedbackSearchQuery.trim().toLowerCase();
            const matchesSearch = !q || 
                (bug.user_email && bug.user_email.toLowerCase().includes(q)) ||
                (bug.comment && bug.comment.toLowerCase().includes(q)) ||
                (bug.admin_response && bug.admin_response.toLowerCase().includes(q));

            return matchesFilter && matchesSearch;
        });
    }, [bugReports, feedbackFilterTab, feedbackSearchQuery]);

    const unrepliedBugCount = useMemo(() => bugReports.filter(b => !b.acknowledged).length, [bugReports]);
    const repliedBugCount = useMemo(() => bugReports.filter(b => b.acknowledged).length, [bugReports]);

    const handleCreatePromo = async () => {
        if (!promoCode.trim()) return;
        setGeneratingPromo(true);
        const res = await generatePromoCode(promoCode.trim(), promoRewardType, promoRewardValue, promoMaxUses);
        setGeneratingPromo(false);
        if (res.success) {
            setPromoCode('');
            loadData();
        } else {
            alert(res.error);
        }
    };

    const handleDeletePromo = async (id: string) => {
        if (!confirm("Delete this promo code?")) return;
        const res = await deletePromoCode(id);
        if (res.success) loadData();
    };

    const handleBroadcast = async () => {
        if (!broadcastMessage.trim()) return;
        if (!confirm(`Are you sure you want to send this to ${broadcastCohort} users?`)) return;
        
        setBroadcasting(true);
        setBroadcastResult(null);
        const res = await sendMassMessage(broadcastCohort, broadcastMessage.trim(), broadcastType);
        setBroadcasting(false);
        
        if (res.success) {
            setBroadcastResult(`Successfully sent to ${res.count} users.`);
            setBroadcastMessage('');
        } else {
            setBroadcastResult(`Error: ${res.error}`);
        }
    };

    const [pollingSeconds, setPollingSeconds] = useState<number>(0); // 0 = Disabled (Manual refresh only)

    useEffect(() => {
        setMounted(true);
        loadData();

        if (pollingSeconds > 0) {
            const interval = setInterval(() => {
                loadData();
            }, pollingSeconds * 1000);

            return () => clearInterval(interval);
        }
    }, [loadData, pollingSeconds]);

    const filteredUsers = useMemo(() => {
        let list = users;

        // Avatar filter
        if (avatarFilter === 'with_avatar') {
            list = list.filter(u => Boolean(u.user_avatar_url || u.avatar_url || u.metadata?.selfie_image || u.metadata?.canonical_user_avatar || u.metadata?.user_portrait || u.metadata?.avatar_url || u.has_uploaded_avatar));
        } else if (avatarFilter === 'no_avatar') {
            list = list.filter(u => !Boolean(u.user_avatar_url || u.avatar_url || u.metadata?.selfie_image || u.metadata?.canonical_user_avatar || u.metadata?.user_portrait || u.metadata?.avatar_url || u.has_uploaded_avatar));
        }

        // Traffic source filter
        if (trafficFilter && trafficFilter !== 'all') {
            const tf = trafficFilter.toLowerCase();
            list = list.filter(u => {
                const origin = (u.origin_source || u.metadata?.origin_source || '').toLowerCase();
                const referrer = (u.origin_referrer || u.metadata?.origin_referrer || '').toLowerCase();
                const campaign = (u.origin_campaign || u.metadata?.origin_campaign || '').toLowerCase();
                if (tf === 'meta' || tf === 'facebook') {
                    return origin.includes('meta') || origin.includes('facebook') || referrer.includes('facebook') || referrer.includes('fbclid');
                }
                if (tf === 'google') {
                    return origin.includes('google') || referrer.includes('google') || campaign.includes('google');
                }
                if (tf === 'tiktok') {
                    return origin.includes('tiktok') || referrer.includes('tiktok');
                }
                if (tf === 'twitter' || tf === 'x') {
                    return origin.includes('twitter') || origin.includes('x') || referrer.includes('t.co') || referrer.includes('twitter');
                }
                if (tf === 'reddit') {
                    return origin.includes('reddit') || referrer.includes('reddit');
                }
                if (tf === 'direct') {
                    return origin.includes('direct') || (!origin && !referrer);
                }
                if (tf === 'referral') {
                    return origin.includes('referral') || Boolean(referrer && !referrer.includes('facebook') && !referrer.includes('google'));
                }
                return origin.includes(tf) || referrer.includes(tf) || campaign.includes(tf);
            });
        }

        const query = (searchQuery || '').trim().toLowerCase();
        if (!query) return list;
        return list.filter(u =>
            (u.email && u.email.toLowerCase().includes(query)) ||
            (u.name && u.name.toLowerCase().includes(query)) ||
            (u.user_gender && u.user_gender.toLowerCase().includes(query)) ||
            (u.detected_language && u.detected_language.toLowerCase().includes(query)) ||
            (u.companion_name && u.companion_name.toLowerCase().includes(query)) ||
            (u.companion_gender && u.companion_gender.toLowerCase().includes(query)) ||
            (u.origin_source && u.origin_source.toLowerCase().includes(query)) ||
            (u.metadata?.origin_source && String(u.metadata.origin_source).toLowerCase().includes(query)) ||
            (u.origin_campaign && u.origin_campaign.toLowerCase().includes(query)) ||
            (u.metadata?.origin_campaign && String(u.metadata.origin_campaign).toLowerCase().includes(query)) ||
            (u.origin_referrer && u.origin_referrer.toLowerCase().includes(query)) ||
            (u.id && u.id.toLowerCase().includes(query))
        );
    }, [users, searchQuery, avatarFilter, trafficFilter]);

    const filteredVisits = useMemo(() => {
        if (!visitsStats?.recentVisits) return [];
        let list = visitsStats.recentVisits;
        if (visitsFilterSource && visitsFilterSource !== 'all') {
            const filterLower = visitsFilterSource.toLowerCase();
            list = list.filter((v: any) => (v.source || '').toLowerCase().includes(filterLower));
        }
        if (visitsSearch) {
            const q = visitsSearch.trim().toLowerCase();
            list = list.filter((v: any) =>
                (v.source && v.source.toLowerCase().includes(q)) ||
                (v.campaign && v.campaign.toLowerCase().includes(q)) ||
                (v.referrer && v.referrer.toLowerCase().includes(q)) ||
                (v.path && v.path.toLowerCase().includes(q)) ||
                (v.country && v.country.toLowerCase().includes(q)) ||
                (v.city && v.city.toLowerCase().includes(q)) ||
                (v.ip && v.ip.toLowerCase().includes(q)) ||
                (v.user_email && v.user_email.toLowerCase().includes(q)) ||
                (v.user_name && v.user_name.toLowerCase().includes(q)) ||
                (v.device_type && v.device_type.toLowerCase().includes(q)) ||
                (v.browser && v.browser.toLowerCase().includes(q))
            );
        }
        return list;
    }, [visitsStats?.recentVisits, visitsFilterSource, visitsSearch]);

    const handleDownloadCSV = () => {
        const headers = [
            'User ID',
            'Name',
            'User Gender',
            'Spoken Language',
            'Email',
            'Traffic Origin',
            'Ad Campaign',
            'Subscription Plan',
            'Active Credits (Voice)',
            'Active Minutes',
            'Total Messages',
            'AI Photos Generated',
            'User Photos Uploaded',
            'AI Videos Generated',
            'Companion Name',
            'Registered Date',
            'Last Active'
        ];

        const rows = filteredUsers.map(u => [
            u.id,
            u.name || '',
            u.user_gender || '',
            u.detected_language || 'English 🇺🇸',
            u.email,
            u.metadata?.origin_source || u.origin_source || 'Direct / Organic',
            u.metadata?.origin_campaign || u.origin_campaign || '',
            u.plan_id,
            u.credits,
            u.total_minutes_active,
            u.user_message_count,
            u.ai_image_count ?? u.image_message_count ?? 0,
            u.user_image_count ?? 0,
            u.video_message_count ?? 0,
            u.companion_name || '',
            u.created_at ? new Date(u.created_at).toISOString() : '',
            u.last_seen_at ? new Date(u.last_seen_at).toISOString() : ''
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `zanmi_mailing_list_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Compute plan breakdown variables for custom SVG Donut
    const donutConfig = useMemo(() => {
        if (!revenue) return null;
        const signal = revenue.planCounts.signal || 0;
        const connect = revenue.planCounts.connect || 0;
        const resonate = revenue.planCounts.resonate || 0;
        const soulmate = revenue.planCounts.soulmate || 0;
        const total = signal + connect + resonate + soulmate || 1;

        const pctSignal = (signal / total) * 100;
        const pctConnect = (connect / total) * 100;
        const pctResonate = (resonate / total) * 100;
        const pctSoulmate = (soulmate / total) * 100;

        const radius = 55;
        const circ = 2 * Math.PI * radius; // 345.57

        const strokeSoul = (pctSoulmate / 100) * circ;
        const strokeRes = (pctResonate / 100) * circ;
        const strokeConn = (pctConnect / 100) * circ;
        const strokeSig = (pctSignal / 100) * circ;

        const offsetSoul = 0;
        const offsetRes = strokeSoul;
        const offsetConn = strokeSoul + strokeRes;
        const offsetSig = strokeSoul + strokeRes + strokeConn;

        return {
            pctSignal, pctConnect, pctResonate, pctSoulmate,
            strokeSoul, strokeRes, strokeConn, strokeSig,
            offsetSoul, offsetRes, offsetConn, offsetSig,
            circ, radius, total
        };
    }, [revenue]);

    // Compute points for the custom SVG Dynamic Area Chart driven by REAL DB time-series data
    const signupChartConfig = useMemo(() => {
        const pointsData = behaviorAnalytics?.timeSeriesPoints || [];
        
        const entries: [string, number][] = pointsData.map((pt: any) => {
            let val = 0;
            if (chartMetric === 'revenue') val = pt.revenue || 0;
            else if (chartMetric === 'users') val = pt.dau || 0;
            else if (chartMetric === 'messages') val = pt.messages || 0;
            else if (chartMetric === 'subscriber_messages') val = pt.subscriberMessages || 0;
            else if (chartMetric === 'ai_media') val = pt.aiMedia || 0;
            else if (chartMetric === 'active_minutes') val = pt.activeMinutes || 0;
            else if (chartMetric === 'voice_minutes') val = pt.voiceMinutes || 0;
            else if (chartMetric === 'phase_upgrades') val = pt.phaseUpgrades || 0;
            return [pt.day, Math.max(0, val)];
        });

        if (entries.length === 0) return null;

        const width = 600;
        const height = 180;
        const padding = { top: 20, right: 20, bottom: 30, left: 45 };

        const maxVal = Math.max(...entries.map(([_, count]) => count), 1);
        const minVal = Math.min(...entries.map(([_, count]) => count), 0);
        const valRange = maxVal - minVal || 1;
        
        const points = entries.map(([day, count], i) => {
            const denom = entries.length > 1 ? entries.length - 1 : 1;
            const x = padding.left + (i / denom) * (width - padding.left - padding.right);
            const y = height - padding.bottom - ((count - minVal) / valRange) * (height - padding.top - padding.bottom);
            return { x, y, count, day };
        });

        let linePath = "";
        if (points.length > 0) {
            linePath = `M ${points[0].x} ${points[0].y}`;
            for (let i = 0; i < points.length - 1; i++) {
                const p0 = points[i];
                const p1 = points[i + 1];
                const cpX1 = p0.x + (p1.x - p0.x) / 2;
                const cpY1 = p0.y;
                const cpX2 = p0.x + (p1.x - p0.x) / 2;
                const cpY2 = p1.y;
                linePath += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.y}`;
            }
        }

        const areaPath = linePath ? `${linePath} L ${points[points.length - 1].x} ${height - padding.bottom} L ${points[0].x} ${height - padding.bottom} Z` : "";

        return { width, height, points, linePath, areaPath, padding, maxVal, minVal };
    }, [behaviorAnalytics, chartMetric, chartTimeframe]);

    const chartTotal = useMemo(() => {
        if (!signupChartConfig?.points) return 0;
        const total = signupChartConfig.points.reduce((acc, p) => acc + p.count, 0);
        return total;
    }, [signupChartConfig]);

    if (!mounted) return null;

    return (
        <main className="admin-light min-h-screen overflow-x-hidden">
            {/* Top bar */}
            <div className="border-b border-[#e7e2f1] bg-white/90 backdrop-blur sticky top-0 z-40">
                <div className="max-w-screen-2xl mx-auto px-4 md:px-10 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-semibold" style={{ background: 'linear-gradient(135deg, #6d4ae8, #e8604f)' }}>
                            Z
                        </div>
                        <div className="leading-tight min-w-0">
                            <span className="block text-[15px] font-semibold text-[#1f1a2e]">Zanmi</span>
                            <span className="block text-xs text-[#8a84a0]">Admin</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap justify-end">
                        <ImageWalletsNavBadge summary={walletsSummary} />
                        <div className="hidden sm:flex items-center gap-2 h-9 px-3 rounded-xl bg-[#f8f6fd] border border-[#e7e2f1] text-xs">
                            <DollarSign size={13} className={novita?.success ? 'text-[#15803d]' : 'text-danger'} />
                            <span className="text-[#6b6480]">Novita</span>
                            <span className="font-semibold text-[#1f1a2e] tabular-nums">{novita?.balance !== undefined ? `$${Number(novita.balance).toFixed(2)}` : '…'}</span>
                            <button onClick={refreshNovita} disabled={refreshingNovita} aria-label="Refresh Novita balance" className="text-[#8a84a0] hover:text-[#1f1a2e] transition-colors">
                                <RefreshCw size={12} className={refreshingNovita ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-screen-2xl mx-auto px-4 md:px-10 pb-12 space-y-6 relative z-10">
                <ImageWalletsBanner
                    summary={walletsSummary}
                    onRefresh={refreshImageCredits}
                    refreshing={refreshingImageCredits}
                />
                {/* ── STATIC / STICKY FEATURE NAVIGATION HORIZONTAL MENU BAR ── */}
                <div className="sticky top-16 z-30 -mx-4 md:-mx-10 px-4 md:px-10 bg-[#f6f4fb]/95 backdrop-blur border-b border-[#e7e2f1] space-y-2">
                    <div className="flex items-center gap-1 overflow-x-auto flex-nowrap scrollbar-none scroll-smooth">
                        {[
                            { id: 'overview', label: 'Overview', icon: Activity },
                            { id: 'users', label: 'Users', icon: Users },
                            { id: 'live_chats', label: 'Live chats', icon: MessageCircle },
                            { id: 'revenue', label: 'Revenue', icon: TrendingUp },
                            { id: 'subscriptions', label: 'Subscriptions', icon: DollarSign },
                            { id: 'visits', label: 'Traffic', icon: Globe },
                            { id: 'market_research', label: 'Market research', icon: ShoppingBag },
                            { id: 'media', label: 'Media', icon: ImageIcon },
                            { id: 'emails', label: 'Email', icon: Mail },
                            { id: 'broadcast', label: 'Broadcast', icon: Megaphone },
                            { id: 'marketing', label: 'Social', icon: Crown },
                            { id: 'system', label: 'Cost & system', icon: Sliders },
                            { id: 'telemetry', label: 'Telemetry', icon: Zap },
                            { id: 'bugs', label: 'Bugs', icon: AlertCircle },
                            { id: 'features', label: 'Feature gates', icon: Shield },
                            { id: 'terminal', label: 'Terminal', icon: TerminalSquare },
                            { id: 'deleted_accounts', label: 'Deleted', icon: Trash2 },
                        ].map(({ id, label, icon: Icon }) => (
                            <button
                                key={id}
                                type="button"
                                onClick={async () => {
                                    setActiveTab(id as TabType);
                                    if (id === 'visits') {
                                        fetchVisitsStats();
                                    }
                                    if (id === 'market_research') {
                                        fetchMarketResearch();
                                    }
                                    if (id === 'subscriptions') {
                                        fetchSubscriptionStatus();
                                    }
                                    if (id === 'media') {
                                        setLoadingMedia(true);
                                        const res = await adminGetMediaAudit();
                                        if (res.success && Array.isArray(res.media)) setMediaItems(res.media);
                                        setLoadingMedia(false);
                                    }
                                    if (id === 'deleted_accounts') {
                                        setLoadingDeletedArchives(true);
                                        const res = await getDeletedAccountsArchive();
                                        if (res.success && Array.isArray(res.archives)) setDeletedArchives(res.archives);
                                        setLoadingDeletedArchives(false);
                                    }
                                }}
                                aria-current={activeTab === id ? 'page' : undefined}
                                className={cn(
                                    "relative h-12 px-3 text-[13px] font-medium transition-colors flex items-center gap-1.5 flex-shrink-0 cursor-pointer whitespace-nowrap",
                                    activeTab === id
                                        ? "text-[#6d4ae8] after:absolute after:left-2 after:right-2 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[#6d4ae8]"
                                        : "text-[#6b6480] hover:text-[#1f1a2e]"
                                )}
                            >
                                <Icon size={15} />
                                <span>{label}</span>
                            </button>
                        ))}
                        <a
                            href="/admin/models"
                            className={cn(
                                "h-12 px-3 text-[13px] font-medium transition-colors flex items-center gap-1.5 flex-shrink-0 cursor-pointer whitespace-nowrap",
                                walletsSummary.needsAttention
                                    ? walletsSummary.worst === 'empty' ? "text-[#be123c]" : "text-[#b45309]"
                                    : "text-[#6b6480] hover:text-[#1f1a2e]"
                            )}
                        >
                            <Brain size={15} />
                            <span>AI models</span>
                            {walletsSummary.needsAttention && (
                                <span className="text-[9px] font-mono normal-case tracking-normal">
                                    {walletsSummary.shortHeadline}
                                </span>
                            )}
                        </a>
                    </div>

                    {/* Search & Actions Bar for Active Feature Tab */}
                    {activeTab === 'users' && (
                        <div className="py-3 border-t border-[#e7e2f1] flex flex-col gap-3">
                            <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
                                <div className="relative flex-1 w-full group">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-accent-primary transition-colors" size={14} />
                                    <input
                                        type="text"
                                        placeholder="🔍 Search users by name, email, companion, campaign, origin source..."
                                        value={searchQuery}
                                        onChange={e => setSearchQuery(e.target.value)}
                                        className="w-full h-10 bg-black/60 border border-white/20 rounded-xl pl-10 pr-4 text-xs text-white font-medium focus:border-accent-primary outline-none transition-all placeholder:text-gray-400"
                                    />
                                </div>

                                <div className="flex items-center gap-2 w-full lg:w-auto flex-wrap">
                                    <button
                                        onClick={async () => {
                                            setBackfillingAttribution(true);
                                            setBackfillResult(null);
                                            try {
                                                const res = await backfillUserAttributions();
                                                if (res.success) {
                                                    setBackfillResult(`Synced: ${res.linkedVisits} visits linked, ${res.updatedUsers} users attributed!`);
                                                    await loadData();
                                                } else {
                                                    setBackfillResult(`Error: ${res.error || 'Failed'}`);
                                                }
                                            } catch (err: any) {
                                                setBackfillResult(`Failed: ${err.message}`);
                                            } finally {
                                                setBackfillingAttribution(false);
                                                setTimeout(() => setBackfillResult(null), 5000);
                                            }
                                        }}
                                        disabled={backfillingAttribution}
                                        className="h-10 px-3.5 rounded-xl border border-sky-500/40 bg-sky-500/15 text-sky-300 hover:text-white hover:bg-sky-500/30 font-bold transition-all flex items-center justify-center gap-2 text-[10px] uppercase tracking-wider cursor-pointer shadow disabled:opacity-50"
                                        title="Scan historic visits and retroactively link traffic origin and campaigns to existing users"
                                    >
                                        <RefreshCw size={12} className={cn(backfillingAttribution && "animate-spin")} />
                                        <span>Sync Attributions</span>
                                    </button>

                                    <button
                                        onClick={async () => {
                                            if (!confirm("Grant 999,999 credits to ALL registered users in database?")) return;
                                            setLoading(true);
                                            const { adminGrantUnlimitedCreditsToAll } = await import('@/actions/admin');
                                            const res = await adminGrantUnlimitedCreditsToAll();
                                            if (res.success) {
                                                alert("Successfully granted unlimited credits (999,999) to all users!");
                                            } else {
                                                alert(`Error: ${res.error}`);
                                            }
                                            await loadData();
                                        }}
                                        className="h-10 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/20 text-amber-300 hover:text-black hover:bg-amber-400 font-bold transition-all flex items-center justify-center gap-2 text-[10px] uppercase tracking-wider cursor-pointer shadow"
                                    >
                                        <Zap size={12} />
                                        <span>Grant Credits</span>
                                    </button>

                                    <button
                                        onClick={handleDownloadCSV}
                                        className="h-10 px-3.5 rounded-xl border border-accent-primary/40 bg-accent-primary/20 text-white hover:bg-accent-primary transition-all flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-wider cursor-pointer shadow"
                                    >
                                        <Download size={12} />
                                        <span>Export CSV</span>
                                    </button>
                                </div>
                            </div>

                            {/* Filter Chips Bar */}
                            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 text-xs">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[10px] uppercase font-mono font-bold text-text-muted flex items-center gap-1">
                                        <UserIcon size={12} /> Avatar:
                                    </span>
                                    <div className="inline-flex rounded-lg bg-black/40 border border-white/10 p-0.5">
                                        <button
                                            onClick={() => setAvatarFilter('all')}
                                            className={cn(
                                                "px-2.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer",
                                                avatarFilter === 'all' ? "bg-accent-primary text-white" : "text-text-muted hover:text-white"
                                            )}
                                        >
                                            All ({users.length})
                                        </button>
                                        <button
                                            onClick={() => setAvatarFilter('with_avatar')}
                                            className={cn(
                                                "px-2.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1",
                                                avatarFilter === 'with_avatar' ? "bg-indigo-600 text-white shadow-sm" : "text-text-muted hover:text-white"
                                            )}
                                        >
                                            <span>📸 Has Avatar</span>
                                            <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[9px]">
                                                {users.filter(u => u.has_uploaded_avatar || u.user_avatar_url || u.avatar_url || u.metadata?.selfie_image).length}
                                            </span>
                                        </button>
                                        <button
                                            onClick={() => setAvatarFilter('no_avatar')}
                                            className={cn(
                                                "px-2.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer",
                                                avatarFilter === 'no_avatar' ? "bg-white/20 text-white" : "text-text-muted hover:text-white"
                                            )}
                                        >
                                            No Avatar ({users.filter(u => !(u.has_uploaded_avatar || u.user_avatar_url || u.avatar_url || u.metadata?.selfie_image)).length})
                                        </button>
                                    </div>

                                    <span className="text-[10px] uppercase font-mono font-bold text-text-muted flex items-center gap-1 ml-2">
                                        <Globe size={12} /> Origin:
                                    </span>
                                    <select
                                        value={trafficFilter}
                                        onChange={e => setTrafficFilter(e.target.value)}
                                        className="h-7 bg-black/60 border border-white/15 rounded-lg px-2.5 text-[11px] text-white font-medium focus:border-accent-primary outline-none"
                                    >
                                        <option value="all">All Channels ({users.length})</option>
                                        <option value="meta">📘 Meta / Facebook Ads ({users.filter(u => (u.origin_source || u.metadata?.origin_source || '').toLowerCase().includes('meta') || (u.origin_source || u.metadata?.origin_source || '').toLowerCase().includes('facebook') || (u.origin_referrer || u.metadata?.origin_referrer || '').includes('facebook')).length})</option>
                                        <option value="google">🔍 Google Search / Ads ({users.filter(u => (u.origin_source || u.metadata?.origin_source || '').toLowerCase().includes('google') || (u.origin_referrer || u.metadata?.origin_referrer || '').includes('google')).length})</option>
                                        <option value="tiktok">🎵 TikTok ({users.filter(u => (u.origin_source || u.metadata?.origin_source || '').toLowerCase().includes('tiktok')).length})</option>
                                        <option value="twitter">🐦 X / Twitter ({users.filter(u => (u.origin_source || u.metadata?.origin_source || '').toLowerCase().includes('twitter') || (u.origin_source || u.metadata?.origin_source || '').toLowerCase().includes('x')).length})</option>
                                        <option value="reddit">🤖 Reddit ({users.filter(u => (u.origin_source || u.metadata?.origin_source || '').toLowerCase().includes('reddit')).length})</option>
                                        <option value="referral">🔗 Referrals</option>
                                        <option value="direct">🎯 Direct / Organic</option>
                                    </select>
                                </div>

                                {backfillResult && (
                                    <div className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-lg">
                                        ✓ {backfillResult}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── STATS & SYSTEM OVERVIEW CARD (with Refresh & Recalc Stats inside) ── */}
                <div className="space-y-5">
                    {/* Header Action Bar inside Stats Card */}
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-semibold tracking-tight text-[#1f1a2e]">{ADMIN_TAB_TITLES[activeTab]?.title ?? 'Admin'}</h1>
                            <p className="text-sm text-[#6b6480] mt-1">{ADMIN_TAB_TITLES[activeTab]?.subtitle ?? ''}</p>
                        </div>

                        {/* Action Buttons INSIDE Stats Card */}
                        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                            <button
                                type="button"
                                onClick={async () => {
                                    const { refreshUserMessageStats } = await import('@/actions/admin');
                                    setLoading(true);
                                    await refreshUserMessageStats();
                                    await loadData();
                                }}
                                className="h-10 px-4 rounded-xl border border-emerald-500/50 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-black font-black uppercase tracking-wider text-[10px] transition-all flex items-center gap-2 shadow-lg cursor-pointer"
                            >
                                <Activity size={14} className={loading ? 'animate-spin' : ''} />
                                <span>⚡ Recalc Stats</span>
                            </button>

                            {/* Live Polling Speed Selector */}
                            <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl p-1 text-[10px] font-black uppercase tracking-wider">
                                <span className="px-2 text-white/50 flex items-center gap-1.5">
                                    <span className={cn("w-2 h-2 rounded-full", pollingSeconds > 0 ? "bg-emerald-400 animate-pulse shadow-emerald-400/50 shadow-sm" : "bg-gray-500")} />
                                    <span>Live:</span>
                                </span>
                                {[10, 15, 30, 0].map((sec) => (
                                    <button
                                        key={sec}
                                        type="button"
                                        onClick={() => setPollingSeconds(sec)}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg transition-all cursor-pointer font-mono",
                                            pollingSeconds === sec
                                                ? "bg-accent-primary text-white font-bold shadow-sm"
                                                : "text-white/40 hover:text-white hover:bg-white/5"
                                        )}
                                    >
                                        {sec === 0 ? 'OFF' : `${sec}s`}
                                    </button>
                                ))}
                            </div>

                            <button
                                type="button"
                                onClick={loadData}
                                className="h-10 px-4 rounded-xl border border-accent-primary/50 bg-accent-primary/20 hover:bg-accent-primary text-white hover:text-white font-black uppercase tracking-wider text-[10px] transition-all flex items-center gap-2 shadow-lg cursor-pointer"
                            >
                                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                                <span>Refresh</span>
                            </button>
                        </div>
                    </div>

                    {/* Stat Cards Grid (other tabs; Overview has its own cards) */}
                    {activeTab !== 'overview' && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
                        <StatCard icon={Users} label="Total Users" value={stats?.totalUsers} sub={`${stats?.activeThisWeek || 0} active this week`} color="accent-primary" />
                        <StatCard icon={MessageSquare} label="All Msgs" value={stats?.totalMessages?.toLocaleString()} sub={`${stats?.messagesToday || 0} today`} color="amber-400" />
                        <StatCard icon={ImageIcon} label="Total Images" value={(stats?.grandTotalImages ?? stats?.totalImageMessages ?? 0).toLocaleString()} sub={stats ? `${stats.totalAiImages || 0} AI · ${stats.totalUserImages || 0} User · ${stats.totalUserAvatars || 0} Avatars` : "Across platform"} color="emerald-400" />
                        <StatCard icon={Video} label="Total Videos" value={stats?.totalVideoMessages?.toLocaleString()} sub="AI Video Moments" color="purple-400" />
                        <StatCard icon={DollarSign} label="Usage Cost" value={stats?.totalAccountUsageCost !== undefined ? `$${Number(stats.totalAccountUsageCost).toFixed(2)}` : '$0.00'} sub={stats?.dailyAccountUsageCost !== undefined ? `$${Number(stats.dailyAccountUsageCost).toFixed(2)} today` : '$0.00 today'} color="rose-400" />
                        <StatCard
                            icon={walletsSummary.needsAttention ? AlertCircle : CheckCircle}
                            label="Image wallets"
                            value={walletsSummary.shortHeadline}
                            sub={walletsSummary.needsAttention ? walletsSummary.headline : (walletsSummary.probedAt ? 'Last probe on file' : 'Open AI Models or Recheck')}
                            color={walletsSummary.worst === 'empty' ? 'rose-400' : walletsSummary.worst === 'low' ? 'amber-400' : 'emerald-400'}
                        />
                        <StatCard icon={Database} label="DB Health" value={dbHealth?.latencyMs ? `${dbHealth.latencyMs}ms` : undefined} sub={dbHealth?.status === 'healthy' ? 'Healthy DB' : 'Slow'} color={dbHealth?.status === 'healthy' ? 'emerald-400' : 'rose-400'} />
                    </div>
                    )}
                </div>

                {activeTab === 'overview' && (
                    <AdminOverview
                        stats={stats}
                        revenue={revenue}
                        visitsStats={visitsStats}
                        overview={overview}
                        metaAds={metaAds}
                        refreshingMetaAds={refreshingMetaAds}
                        onRefreshMetaAds={async () => {
                            setRefreshingMetaAds(true);
                            try { setMetaAds(await getAdminMetaAds({ refresh: true })); } finally { setRefreshingMetaAds(false); }
                        }}
                        dbHealth={dbHealth}
                        walletsHeadline={walletsSummary.shortHeadline}
                        walletsNeedAttention={walletsSummary.needsAttention}
                        onNavigate={(tab) => {
                            setActiveTab(tab);
                            if (tab === 'visits') fetchVisitsStats();
                            if (tab === 'subscriptions') fetchSubscriptionStatus();
                        }}
                    />
                )}


                {/* ── LIVE CHAT ROOM TAB ────────────────────────────────────────── */}
                {activeTab === 'live_chats' && (
                    <AdminLiveChatRoom
                        users={users}
                        onSelectUser={setSelectedUser}
                    />
                )}

                {/* ── TERMINAL CLI TAB ────────────────────────────────────────── */}
                {activeTab === 'terminal' && (
                    <AdminTerminalConsole
                        users={users}
                        stats={stats}
                        dbHealth={dbHealth}
                        onRefresh={loadData}
                        onSelectUser={setSelectedUser}
                    />
                )}

                {/* ── USERS TAB ─────────────────────────────────────────────── */}
                {activeTab === 'users' && (
                    <div className="space-y-6">
                        {/* Desktop Table View */}
                        <div className="hidden md:block bg-bg-secondary/20 rounded-[2rem] border border-white/5 overflow-hidden backdrop-blur-2xl">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-white/5 bg-white/[0.01] text-text-muted text-[9px] font-black uppercase tracking-[0.2em]">
                                        {['User & Companion', 'Subscription Tier', 'Origin & Traffic', 'Activity stats', 'Last Seen', 'Location & IP', 'Usage & Storage', ''].map(h => (
                                            <th key={h} className="px-8 py-5 font-black">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={8} className="py-20 text-center">
                                                <div className="w-8 h-8 border-2 border-accent-primary/20 border-t-accent-primary rounded-full animate-spin mx-auto" />
                                            </td>
                                        </tr>
                                    ) : filteredUsers.map(user => (
                                        <tr
                                            key={user.id}
                                            onClick={() => setSelectedUser(user)}
                                            className="hover:bg-white/[0.015] transition-colors cursor-pointer group"
                                        >
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-3.5">
                                                    {/* Dual Avatar Stack (User + Companion) */}
                                                    <div className="flex items-center -space-x-2.5 relative flex-shrink-0">
                                                        {/* User Photo */}
                                                        {(() => {
                                                            const resolvedAvatar = user.user_avatar_url || user.avatar_url || user.metadata?.selfie_image || user.metadata?.canonical_user_avatar || user.metadata?.user_portrait || user.metadata?.avatar_url;
                                                            return (
                                                                <div 
                                                                    className={cn(
                                                                        "w-10 h-10 rounded-xl overflow-hidden relative shadow-md group/avatar transition-all",
                                                                        resolvedAvatar ? "ring-2 ring-indigo-500/50 hover:ring-indigo-400 cursor-zoom-in" : "bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-white/10"
                                                                    )}
                                                                    title={resolvedAvatar ? `Click to enlarge user's photo: ${user.name || user.email}` : `User Profile: ${user.name || user.email}`}
                                                                    onClick={(e) => {
                                                                        if (resolvedAvatar) {
                                                                            e.stopPropagation();
                                                                            setPreviewAvatarUrl(resolvedAvatar);
                                                                        }
                                                                    }}
                                                                >
                                                                    {resolvedAvatar ? (
                                                                        <>
                                                                            <img src={resolvedAvatar} alt="User" className="w-full h-full object-cover group-hover/avatar:scale-110 transition-transform duration-200" />
                                                                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex items-center justify-center">
                                                                                <Eye size={12} className="text-white drop-shadow" />
                                                                            </div>
                                                                        </>
                                                                    ) : (
                                                                        <div className="w-full h-full flex items-center justify-center bg-white/5 text-text-muted">
                                                                            <UserIcon size={14} />
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })()}

                                                        {/* Companion Photo */}
                                                        <div 
                                                            className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500/20 to-pink-500/20 border border-white/10 overflow-hidden relative shadow-md ring-2 ring-bg-primary"
                                                            title={user.companion_name ? `Companion: ${user.companion_name}` : 'Companion Avatar'}
                                                        >
                                                            {user.companion_avatar_id ? (
                                                                <img 
                                                                    src={getCompanionAvatarSrc(user.companion_avatar_id)} 
                                                                    alt="Companion" 
                                                                    onError={handleAvatarError}
                                                                    className="w-full h-full object-cover opacity-90 mix-blend-luminosity hover:mix-blend-normal transition-all" 
                                                                />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center bg-rose-500/10 text-rose-300 font-bold text-xs">
                                                                    ♥
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Online Status Indicator */}
                                                        {(() => {
                                                            const lastSeenDate = new Date(user.last_seen_at);
                                                            const timeDiffMinutes = (Date.now() - lastSeenDate.getTime()) / (1000 * 60);
                                                            const isActive = timeDiffMinutes <= 15;
                                                            const isRecentlyActive = timeDiffMinutes <= 24 * 60;
                                                            return (
                                                                <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 z-10">
                                                                    {isActive && (
                                                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                                                    )}
                                                                    <span className={cn(
                                                                        "relative inline-flex rounded-full h-2.5 w-2.5 border border-bg-primary",
                                                                        isActive ? "bg-emerald-500" : isRecentlyActive ? "bg-amber-500" : "bg-white/20"
                                                                    )}></span>
                                                                </span>
                                                            );
                                                        })()}
                                                    </div>

                                                    <div>
                                                        <p className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                                                            <span>{user.name || 'Untitled Soul'}</span>
                                                            {user.user_gender && (
                                                                <span className={cn(
                                                                    "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border",
                                                                    (user.user_gender === 'm' || user.user_gender === 'male') ? "bg-blue-500/20 text-blue-300 border-blue-500/30" :
                                                                    (user.user_gender === 'f' || user.user_gender === 'female') ? "bg-pink-500/20 text-pink-300 border-pink-500/30" :
                                                                    "bg-purple-500/20 text-purple-300 border-purple-500/30"
                                                                )} title={`User Gender: ${user.user_gender}`}>
                                                                    <span>{(user.user_gender === 'm' || user.user_gender === 'male') ? '♂' : (user.user_gender === 'f' || user.user_gender === 'female') ? '♀' : '⚧'}</span>
                                                                    <span>User: {user.user_gender.toUpperCase()}</span>
                                                                </span>
                                                            )}
                                                            {!!(user.user_age && user.user_age > 0) && (
                                                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-white/10 text-gray-200 border border-white/10" title={`User Age: ${user.user_age}`}>
                                                                    <span>Age: {user.user_age}</span>
                                                                </span>
                                                            )}
                                                            {user.companion_name && (
                                                                <span className="text-[10px] text-accent-primary font-bold inline-flex items-center gap-1">
                                                                    <span>♥ {user.companion_name}</span>
                                                                    {user.companion_gender && (
                                                                        <span className={cn(
                                                                            "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border",
                                                                            (user.companion_gender === 'm' || user.companion_gender === 'male') ? "bg-blue-500/20 text-blue-300 border-blue-500/30" :
                                                                            (user.companion_gender === 'f' || user.companion_gender === 'female') ? "bg-rose-500/20 text-rose-300 border-rose-500/30" :
                                                                            "bg-purple-500/20 text-purple-300 border-purple-500/30"
                                                                        )} title={`Companion Gender: ${user.companion_gender}`}>
                                                                            <span>{(user.companion_gender === 'm' || user.companion_gender === 'male') ? '♂' : (user.companion_gender === 'f' || user.companion_gender === 'female') ? '♀' : '⚧'}</span>
                                                                            <span>{user.companion_gender.toUpperCase()}</span>
                                                                        </span>
                                                                    )}
                                                                    {!!(user.companion_age && user.companion_age > 0) && (
                                                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30" title={`Companion Age: ${user.companion_age}`}>
                                                                            <span>({user.companion_age} yrs)</span>
                                                                        </span>
                                                                    )}
                                                                </span>
                                                            )}
                                                        </p>
                                                        <p className="text-[10px] text-text-muted">{user.email}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                                                    {(() => {
                                                        const isUserAdmin = isAdminEmail(user.email);
                                                        const planToShow = isUserAdmin ? 'soulmate' : user.plan_id;
                                                        return (
                                                            <>
                                                                <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border", PLAN_BADGES[planToShow] || PLAN_BADGES.signal)}>
                                                                    {planToShow === 'soulmate' && <Crown size={9} className="mr-1" />}
                                                                    {planToShow === 'soulmate' ? 'Zanmi+' : planToShow}
                                                                </span>
                                                                {isUserAdmin && (
                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest bg-red-100 border border-red-300 text-red-700 shadow-sm font-sans font-bold">
                                                                        Admin
                                                                    </span>
                                                                )}
                                                            </>
                                                        );
                                                    })()}
                                                </div>
                                            </td>
                                             <td className="px-8 py-5">
                                                <div className="space-y-1.5">
                                                    {(() => {
                                                        const origin = user.origin_source || user.metadata?.origin_source || 'Direct / Organic';
                                                        const originLower = origin.toLowerCase();
                                                        const campaign = user.origin_campaign || user.metadata?.origin_campaign;
                                                        const landingPath = user.origin_landing_path || user.metadata?.origin_landing_path;
                                                        const referrer = user.origin_referrer || user.metadata?.origin_referrer;
                                                        const city = user.origin_city || user.metadata?.origin_city;
                                                        const country = user.origin_country || user.metadata?.origin_country || user.last_location || user.metadata?.last_location;
                                                        
                                                        const isMeta = originLower.includes('meta') || originLower.includes('facebook') || (referrer && referrer.includes('facebook'));
                                                        const isGoogle = originLower.includes('google') || (referrer && referrer.includes('google'));
                                                        const isTikTok = originLower.includes('tiktok') || (referrer && referrer.includes('tiktok'));
                                                        const isTwitter = originLower.includes('twitter') || originLower.includes('x') || (referrer && (referrer.includes('twitter') || referrer.includes('t.co')));
                                                        const isReddit = originLower.includes('reddit') || (referrer && referrer.includes('reddit'));
                                                        const isDirect = originLower.includes('direct');

                                                        return (
                                                            <>
                                                                <span className={cn(
                                                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider border shadow-sm",
                                                                    isMeta ? "bg-blue-500/15 text-blue-300 border-blue-500/30" :
                                                                    isGoogle ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" :
                                                                    isTikTok ? "bg-pink-500/15 text-pink-300 border-pink-500/30" :
                                                                    isTwitter ? "bg-sky-500/15 text-sky-300 border-sky-500/30" :
                                                                    isReddit ? "bg-orange-500/15 text-orange-300 border-orange-500/30" :
                                                                    isDirect ? "bg-white/10 text-gray-300 border-white/15" :
                                                                    "bg-purple-500/15 text-purple-300 border-purple-500/30"
                                                                )}>
                                                                    <span>{isMeta ? '📘' : isGoogle ? '🔍' : isTikTok ? '🎵' : isTwitter ? '🐦' : isReddit ? '🤖' : isDirect ? '🎯' : '🌐'}</span>
                                                                    <span>{origin}</span>
                                                                </span>
                                                                {campaign && (
                                                                    <p className="text-[9px] text-amber-300 font-mono truncate max-w-[140px]" title={`Campaign: ${campaign}`}>
                                                                        🎯 {campaign}
                                                                    </p>
                                                                )}
                                                                {landingPath && landingPath !== '/' && (
                                                                    <p className="text-[9px] text-emerald-400 font-mono truncate max-w-[140px]" title={`Landing: ${landingPath}`}>
                                                                        🧭 {landingPath}
                                                                    </p>
                                                                )}
                                                                {(city || country) && (
                                                                    <p className="text-[9px] text-text-muted truncate max-w-[140px]" title={`Location: ${city ? city + ', ' : ''}${country}`}>
                                                                        📍 {city ? `${city}, ` : ''}{country}
                                                                    </p>
                                                                )}
                                                            </>
                                                        );
                                                    })()}
                                                </div>
                                            </td>
                                            <td className="px-8 py-5">
                                                <p className="text-xs font-bold text-white">{user.credits} <span className="text-[9px] text-text-muted font-normal">credits</span></p>
                                                <p className="text-[10px] text-text-muted">
                                                    {user.total_minutes_active >= 60
                                                        ? `${Math.floor(user.total_minutes_active / 60)}h ${user.total_minutes_active % 60}m`
                                                        : `${user.total_minutes_active}m`} active
                                                </p>
                                            </td>
                                            <td className="px-8 py-5">
                                                <p className="text-xs text-text-secondary">{formatDistanceToNow(new Date(user.last_seen_at))} ago</p>
                                            </td>
                                            <td className="px-8 py-5">
                                                <p className="text-xs text-white truncate max-w-[120px]" title={user.metadata?.last_location}>{user.metadata?.last_location || 'Unknown'}</p>
                                                <p className="text-[10px] text-text-muted font-mono">{user.metadata?.last_ip || 'No IP'}</p>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="flex justify-between items-baseline mb-1">
                                                    <p className="text-xs font-bold text-white">{(user.user_message_count || 0).toLocaleString()} <span className="text-[9px] text-text-muted font-normal">total msgs</span></p>
                                                </div>
                                                <div className="text-[9px] text-text-muted/90 font-mono mb-1">
                                                    💬 {user.user_sent_count || 0} user · 🤖 {user.assistant_sent_count || 0} AI
                                                </div>
                                                <div className="flex items-center gap-1 flex-wrap my-1">
                                                    <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-rose-500/10 text-rose-300 border border-rose-500/20" title="AI Generated Photos">
                                                        🤖 {user.ai_image_count ?? 0} AI Img
                                                    </span>
                                                    <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-sky-500/10 text-sky-300 border border-sky-500/20" title="User Uploaded Photos">
                                                        👤 {user.user_image_count ?? 0} User Img
                                                    </span>
                                                    <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20" title="AI Generated Videos">
                                                        🎬 {user.video_message_count ?? 0} Vid
                                                    </span>
                                                </div>
                                                <div className="text-[9px] text-text-muted space-y-0.5 border-t border-white/5 pt-1 mt-1">
                                                    <p>Tokens: ${( (user.total_cost_cents || 0) / 100 ).toFixed(4)}</p>
                                                    <p>Storage: ${( ((user.total_storage_bytes || 0) / 1000000000) * 0.15 ).toFixed(4)}</p>
                                                    <p className="text-white mt-1">Total: ${( ((user.total_cost_cents || 0) / 100) + (((user.total_storage_bytes || 0) / 1000000000) * 0.15) ).toFixed(4)}</p>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-right">
                                                <ChevronRight size={14} className="text-text-muted group-hover:text-white transition-colors" />
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredUsers.length === 0 && !loading && (
                                        <tr>
                                            <td colSpan={8} className="py-12 text-center text-text-muted text-xs italic">No users match query.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Cards View */}
                        <div className="grid grid-cols-1 gap-4 md:hidden">
                            {loading ? (
                                <div className="py-20 text-center">
                                    <div className="w-8 h-8 border-2 border-accent-primary/20 border-t-accent-primary rounded-full animate-spin mx-auto" />
                                </div>
                            ) : filteredUsers.map(user => {
                                const lastSeenDate = new Date(user.last_seen_at);
                                const timeDiffMinutes = (Date.now() - lastSeenDate.getTime()) / (1000 * 60);
                                const isActive = timeDiffMinutes <= 15;
                                const isRecentlyActive = timeDiffMinutes <= 24 * 60;
                                return (
                                    <div
                                        key={user.id}
                                        onClick={() => setSelectedUser(user)}
                                        className="bg-bg-secondary/30 rounded-3xl border border-white/5 p-5 space-y-4 hover:bg-white/[0.015] transition-colors cursor-pointer relative overflow-hidden"
                                    >
                                        <div className="flex justify-between items-start">
                                            <div className="flex items-center gap-3">
                                                <div className="flex items-center -space-x-2 relative flex-shrink-0">
                                                    {/* User Photo */}
                                                    {(() => {
                                                        const resolvedAvatar = user.user_avatar_url || user.avatar_url || user.metadata?.selfie_image || user.metadata?.canonical_user_avatar || user.metadata?.user_portrait || user.metadata?.avatar_url;
                                                        return (
                                                            <div 
                                                                className={cn(
                                                                    "w-9 h-9 rounded-xl overflow-hidden relative shadow-md transition-all",
                                                                    resolvedAvatar ? "ring-2 ring-indigo-500/50 cursor-zoom-in" : "bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-white/10"
                                                                )}
                                                                title={resolvedAvatar ? `Click to view user photo: ${user.name || user.email}` : `User Profile: ${user.name || user.email}`}
                                                                onClick={(e) => {
                                                                    if (resolvedAvatar) {
                                                                        e.stopPropagation();
                                                                        setPreviewAvatarUrl(resolvedAvatar);
                                                                    }
                                                                }}
                                                            >
                                                                {resolvedAvatar ? (
                                                                    <img src={resolvedAvatar} alt="User" className="w-full h-full object-cover" />
                                                                ) : (
                                                                    <div className="w-full h-full flex items-center justify-center bg-white/5 text-text-muted">
                                                                        <UserIcon size={14} />
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}

                                                    {/* Companion Photo */}
                                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500/20 to-pink-500/20 border border-white/10 overflow-hidden relative shadow-md ring-2 ring-bg-primary">
                                                        {user.companion_avatar_id ? (
                                                            <img 
                                                                src={getCompanionAvatarSrc(user.companion_avatar_id)} 
                                                                alt="Companion" 
                                                                onError={handleAvatarError}
                                                                className="w-full h-full object-cover opacity-90 mix-blend-luminosity transition-all" 
                                                            />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center bg-rose-500/10 text-rose-300 font-bold text-xs">
                                                                ♥
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Online Status Badge */}
                                                    <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 z-10">
                                                        {isActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
                                                        <span className={cn(
                                                            "relative inline-flex rounded-full h-2.5 w-2.5 border border-bg-primary",
                                                            isActive ? "bg-emerald-500" : isRecentlyActive ? "bg-amber-500" : "bg-white/20"
                                                        )}></span>
                                                    </span>
                                                </div>

                                                <div>
                                                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                                                        {user.name || 'Untitled Soul'}
                                                        {user.companion_name && <span className="text-[10px] text-accent-primary">♥ {user.companion_name}</span>}
                                                    </h4>
                                                    <p className="text-[10px] text-text-muted">{user.email}</p>
                                                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                                        {(() => {
                                                            const origin = user.origin_source || user.metadata?.origin_source || 'Direct';
                                                            const originLower = origin.toLowerCase();
                                                            const isMeta = originLower.includes('meta') || originLower.includes('facebook') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('facebook');
                                                            const isGoogle = originLower.includes('google') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('google');
                                                            const isTikTok = originLower.includes('tiktok') || (user.origin_referrer || user.metadata?.origin_referrer || '').includes('tiktok');
                                                            const isTwitter = originLower.includes('twitter') || originLower.includes('x');
                                                            const isReddit = originLower.includes('reddit');
                                                            return (
                                                                <span className={cn(
                                                                    "px-2 py-0.5 rounded-md text-[7px] font-mono font-bold uppercase tracking-wider border",
                                                                    isMeta ? "bg-blue-500/15 text-blue-300 border-blue-500/20" :
                                                                    isGoogle ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/20" :
                                                                    isTikTok ? "bg-pink-500/15 text-pink-300 border-pink-500/20" :
                                                                    isTwitter ? "bg-sky-500/15 text-sky-300 border-sky-500/20" :
                                                                    isReddit ? "bg-orange-500/15 text-orange-300 border-orange-500/20" :
                                                                    "bg-purple-500/15 text-purple-300 border-purple-500/20"
                                                                )}>
                                                                    {isMeta ? '📘' : isGoogle ? '🔍' : isTikTok ? '🎵' : isTwitter ? '🐦' : isReddit ? '🤖' : '🌐'} {origin}
                                                                </span>
                                                            );
                                                        })()}
                                                        {(user.origin_campaign || user.metadata?.origin_campaign) && (
                                                            <span className="text-[7px] text-amber-300 font-mono truncate max-w-[90px]" title={`Campaign: ${user.origin_campaign || user.metadata?.origin_campaign}`}>
                                                                🎯 {user.origin_campaign || user.metadata?.origin_campaign}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {user.metadata?.last_location && (
                                                        <p className="text-[9px] text-text-muted/60 flex items-center gap-1.5 mt-0.5">
                                                            <span className="truncate max-w-[100px]" title={user.metadata.last_location}>{user.metadata.last_location}</span>
                                                            <span className="opacity-50">•</span>
                                                            <span className="font-mono">{user.metadata.last_ip}</span>
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                {(() => {
                                                    const isUserAdmin = isAdminEmail(user.email);
                                                    const planToShow = isUserAdmin ? 'soulmate' : user.plan_id;
                                                    return (
                                                        <>
                                                            <span className={cn("px-2.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border", PLAN_BADGES[planToShow] || PLAN_BADGES.signal)}>
                                                                {planToShow === 'soulmate' ? 'Zanmi+' : planToShow}
                                                            </span>
                                                            {isUserAdmin && (
                                                                <span className="px-1.5 py-0.5 rounded-md text-[7px] font-black uppercase tracking-widest bg-red-100 border border-red-300 text-red-700 font-sans font-bold">
                                                                    Admin
                                                                </span>
                                                            )}
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/5 text-center bg-white/[0.01] -mx-5 -mb-5 p-4 rounded-b-3xl">
                                            <div>
                                                <p className="text-[8px] font-black text-text-muted uppercase tracking-wider">Messages</p>
                                                <p className="text-xs font-bold text-white">{((user.text_message_count || 0) + (user.image_message_count || 0) + (user.video_message_count || 0)).toLocaleString()}</p>
                                                <p className="text-[8px] text-text-muted/60 mt-0.5 font-mono">
                                                    {user.text_message_count || 0}T {user.image_message_count || 0}I {user.video_message_count || 0}V
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] font-black text-text-muted uppercase tracking-wider">Active</p>
                                                <p className="text-xs font-bold text-white">
                                                    {user.total_minutes_active >= 60 ? `${Math.floor(user.total_minutes_active/60)}h` : `${user.total_minutes_active}m`}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] font-black text-text-muted uppercase tracking-wider">Last Seen</p>
                                                <p className="text-[10px] font-bold text-white">{formatDistanceToNow(new Date(user.last_seen_at))} ago</p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ── VISITOR ORIGINS & TRAFFIC TAB ────────────────────────────────────────── */}
                {activeTab === 'visits' && (
                    <div className="space-y-8">
                        {/* Header Bar */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 md:p-8 backdrop-blur-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2 text-sky-400 mb-1">
                                    <Globe size={20} />
                                    <h2 className="text-xl font-display italic text-white">Visitor Origins & Traffic Attribution</h2>
                                </div>
                                <p className="text-text-muted text-xs">
                                    Real-time tracking of visitor entry points, ad campaigns (Meta, Google, TikTok), organic search, direct visitors, and referral sources.
                                </p>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                                    <span className="relative flex h-2 w-2">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                    </span>
                                    Live Attribution Engine
                                </div>
                                <button
                                    type="button"
                                    onClick={fetchVisitsStats}
                                    disabled={loadingVisits}
                                    className="h-10 px-4 rounded-xl text-xs font-bold bg-accent-primary hover:bg-accent-primary/80 text-white flex items-center gap-2 transition-all self-start md:self-auto cursor-pointer"
                                >
                                    <RefreshCw size={14} className={cn(loadingVisits && "animate-spin")} />
                                    <span>Refresh Traffic</span>
                                </button>
                            </div>
                        </div>

                        {/* Top KPI Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-black/70 rounded-3xl border border-white/20 p-5 backdrop-blur-2xl flex items-start gap-4 transition-all hover:border-accent-primary/60 group shadow-xl relative overflow-hidden">
                                <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
                                    <TrendingUp size={20} className="text-emerald-400" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Today's Visits</p>
                                    <div className="flex items-baseline gap-2 mt-0.5">
                                        <p className="text-2xl font-bold font-mono text-white">
                                            {(visitsStats?.todayVisits ?? 0).toLocaleString()}
                                        </p>
                                        <span className="text-[10px] text-text-muted font-mono">
                                            vs {visitsStats?.yesterdayVisits ?? 0} yest.
                                        </span>
                                    </div>
                                    <p className="text-[9px] text-emerald-400 mt-1 flex items-center gap-1 font-mono">
                                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                        Real-time visitor capture
                                    </p>
                                </div>
                            </div>

                            <div className="bg-black/70 rounded-3xl border border-white/20 p-5 backdrop-blur-2xl flex items-start gap-4 transition-all hover:border-accent-primary/60 group shadow-xl">
                                <div className="w-11 h-11 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center flex-shrink-0">
                                    <Eye size={20} className="text-sky-400" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Total All-Time Visits</p>
                                    <p className="text-2xl font-bold font-mono text-white mt-0.5">
                                        {(visitsStats?.totalVisits ?? 0).toLocaleString()}
                                    </p>
                                    <p className="text-[9px] text-text-muted mt-1 font-mono">
                                        {(visitsStats?.uniqueVisitors ?? 0).toLocaleString()} unique visitors
                                    </p>
                                </div>
                            </div>

                            <div className="bg-black/70 rounded-3xl border border-white/20 p-5 backdrop-blur-2xl flex items-start gap-4 transition-all hover:border-accent-primary/60 group shadow-xl">
                                <div className="w-11 h-11 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center flex-shrink-0">
                                    <Compass size={20} className="text-purple-400" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Top Traffic Channel</p>
                                    <p className="text-lg font-bold text-white mt-0.5 truncate uppercase">
                                        {visitsStats?.topSources?.[0]?.source || 'Direct'}
                                    </p>
                                    <p className="text-[9px] text-purple-300 mt-1 font-mono">
                                        {visitsStats?.topSources?.[0]?.count ?? 0} hits ({visitsStats?.topSources?.[0]?.percentage ?? 0}% of traffic)
                                    </p>
                                </div>
                            </div>

                            <div className="bg-black/70 rounded-3xl border border-white/20 p-5 backdrop-blur-2xl flex items-start gap-4 transition-all hover:border-accent-primary/60 group shadow-xl">
                                <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                                    <Target size={20} className="text-amber-400" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Active Ad Campaigns</p>
                                    <p className="text-2xl font-bold font-mono text-white mt-0.5">
                                        {visitsStats?.topCampaigns?.length ?? 0}
                                    </p>
                                    <p className="text-[9px] text-amber-300 mt-1 font-mono truncate" title={visitsStats?.topCampaigns?.[0]?.campaign || 'None'}>
                                        Top: {visitsStats?.topCampaigns?.[0]?.campaign || 'None'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Breakdown Cards Grid */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Card 1: Traffic Channels */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 backdrop-blur-2xl space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Compass size={16} className="text-accent-primary" />
                                        <h3 className="text-sm font-bold text-white">Acquisition Channels</h3>
                                    </div>
                                    <span className="text-[9px] font-mono text-text-muted">
                                        {visitsStats?.topSources?.length ?? 0} sources
                                    </span>
                                </div>

                                <div className="space-y-3">
                                    {visitsStats?.topSources && visitsStats.topSources.length > 0 ? (
                                        visitsStats.topSources.map((s: any) => {
                                            const sourceLower = (s.source || '').toLowerCase();
                                            const isMeta = sourceLower.includes('meta') || sourceLower.includes('facebook');
                                            const isGoogle = sourceLower.includes('google');
                                            const isTikTok = sourceLower.includes('tiktok');
                                            const isInsta = sourceLower.includes('instagram');
                                            const isX = sourceLower.includes('twitter') || sourceLower.includes('x');
                                            const isReddit = sourceLower.includes('reddit');
                                            const barColor = isMeta ? 'bg-blue-500' :
                                                isGoogle ? 'bg-emerald-500' :
                                                isTikTok ? 'bg-pink-500' :
                                                isInsta ? 'bg-purple-500' :
                                                isX ? 'bg-sky-400' :
                                                isReddit ? 'bg-orange-500' :
                                                sourceLower.includes('direct') ? 'bg-white/40' : 'bg-indigo-500';

                                            return (
                                                <div key={s.source} className="space-y-1">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="font-semibold text-white flex items-center gap-1.5">
                                                            <span>{isMeta ? '📘' : isGoogle ? '🔍' : isTikTok ? '🎵' : isInsta ? '📷' : isX ? '🐦' : isReddit ? '🤖' : '🌐'}</span>
                                                            <span>{s.source}</span>
                                                        </span>
                                                        <span className="font-mono text-[11px] text-text-muted">
                                                            <strong className="text-white">{s.count.toLocaleString()}</strong> ({s.percentage}%)
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
                                                        <div
                                                            className={cn("h-full rounded-full transition-all duration-500", barColor)}
                                                            style={{ width: `${Math.max(s.percentage, 2)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <p className="text-xs text-text-muted italic text-center py-6">No visit channels logged yet.</p>
                                    )}
                                </div>
                            </div>

                            {/* Card 2: Ad Campaigns & Referrers */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 backdrop-blur-2xl space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Target size={16} className="text-amber-400" />
                                        <h3 className="text-sm font-bold text-white">Active Ad Campaigns</h3>
                                    </div>
                                    <span className="text-[9px] font-mono text-amber-300">
                                        UTM Tracked
                                    </span>
                                </div>

                                <div className="space-y-2.5">
                                    {visitsStats?.topCampaigns && visitsStats.topCampaigns.length > 0 ? (
                                        visitsStats.topCampaigns.map((c: any) => (
                                            <div key={c.campaign} className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1 hover:border-amber-500/30 transition-all">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-mono text-amber-300 font-semibold truncate max-w-[180px]" title={c.campaign}>
                                                        🎯 {c.campaign}
                                                    </span>
                                                    <span className="font-mono text-[11px] text-text-muted">
                                                        <strong className="text-white">{c.count}</strong> visits ({c.percentage}%)
                                                    </span>
                                                </div>
                                                <div className="w-full h-1 rounded-full bg-white/5 overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full bg-amber-400"
                                                        style={{ width: `${Math.max(c.percentage, 2)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center py-6 text-text-muted text-xs italic space-y-1">
                                            <p>No ad campaigns recorded yet.</p>
                                            <p className="text-[10px] text-text-muted/60 font-mono">Visits with ?utm_campaign= will populate automatically here.</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Card 3: Geographic Distribution & Entry Paths */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 backdrop-blur-2xl space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <MapPin size={16} className="text-emerald-400" />
                                        <h3 className="text-sm font-bold text-white">Top Geographic Origins</h3>
                                    </div>
                                    <span className="text-[9px] font-mono text-emerald-400">
                                        Global
                                    </span>
                                </div>

                                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                                    {visitsStats?.topCountries && visitsStats.topCountries.length > 0 ? (
                                        visitsStats.topCountries.map((c: any) => (
                                            <div key={c.country} className="flex items-center justify-between text-xs py-1 px-2 rounded-lg hover:bg-white/5 transition-all">
                                                <span className="text-white font-medium flex items-center gap-2">
                                                    <span>📍</span>
                                                    <span>{c.country}</span>
                                                </span>
                                                <span className="font-mono text-[11px] text-text-muted">
                                                    <strong className="text-emerald-400">{c.count}</strong> visits
                                                </span>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-xs text-text-muted italic text-center py-6">No country origins captured yet.</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* ── LIVE VISITOR ORIGIN LOG TABLE ─────────────────────────────────── */}
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                                        <span>Live Visitor Origin Log</span>
                                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                                            {filteredVisits.length} Records
                                        </span>
                                    </h3>
                                    <p className="text-text-muted text-xs">
                                        Detailed breakdown of each visitor's entry point, campaign parameters, referrer, and user identity.
                                    </p>
                                </div>

                                {/* Source Filter Pills & Search */}
                                <div className="flex flex-wrap items-center gap-2">
                                    {['all', 'meta', 'google', 'tiktok', 'direct', 'referral'].map(src => (
                                        <button
                                            key={src}
                                            type="button"
                                            onClick={() => setVisitsFilterSource(src)}
                                            className={cn(
                                                "px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer border",
                                                visitsFilterSource === src
                                                    ? "bg-accent-primary text-white border-accent-primary"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10 hover:text-white"
                                            )}
                                        >
                                            {src === 'all' ? 'All Channels' : src}
                                        </button>
                                    ))}

                                    <div className="relative min-w-[200px]">
                                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                                        <input
                                            type="text"
                                            value={visitsSearch}
                                            onChange={e => setVisitsSearch(e.target.value)}
                                            placeholder="Search origin, campaign, IP..."
                                            className="w-full h-9 pl-9 pr-4 rounded-xl bg-bg-secondary/40 border border-white/10 text-xs text-white placeholder:text-text-muted/60 focus:border-accent-primary outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Table */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 overflow-hidden backdrop-blur-2xl">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-white/5 bg-white/[0.01] text-text-muted text-[9px] font-black uppercase tracking-[0.2em]">
                                                {['Time', 'Traffic Source', 'Campaign / Promo', 'Landing Page', 'Referrer Domain', 'Visitor Identity', 'Location & IP', 'Device / OS'].map(h => (
                                                    <th key={h} className="px-6 py-4 font-black">{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5">
                                            {loadingVisits ? (
                                                <tr>
                                                    <td colSpan={8} className="py-20 text-center">
                                                        <div className="w-8 h-8 border-2 border-accent-primary/20 border-t-accent-primary rounded-full animate-spin mx-auto" />
                                                    </td>
                                                </tr>
                                            ) : filteredVisits.map((v: any) => {
                                                const vDate = new Date(v.created_at);
                                                const isRecent = (Date.now() - vDate.getTime()) < 10 * 60 * 1000;
                                                const isMeta = (v.source || '').toLowerCase().includes('meta') || (v.source || '').toLowerCase().includes('facebook');
                                                const isGoogle = (v.source || '').toLowerCase().includes('google');
                                                const isTikTok = (v.source || '').toLowerCase().includes('tiktok');
                                                const isInsta = (v.source || '').toLowerCase().includes('instagram');
                                                const isX = (v.source || '').toLowerCase().includes('twitter') || (v.source || '').toLowerCase().includes('x');
                                                const isReddit = (v.source || '').toLowerCase().includes('reddit');

                                                return (
                                                    <tr key={v.id} className="hover:bg-white/[0.015] transition-colors">
                                                        {/* Time */}
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="flex items-center gap-1.5">
                                                                {isRecent && (
                                                                    <span className="relative flex h-2 w-2">
                                                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                                                    </span>
                                                                )}
                                                                <span className="text-xs text-text-secondary font-mono">
                                                                    {formatDistanceToNow(vDate)} ago
                                                                </span>
                                                            </div>
                                                            <span className="text-[9px] text-text-muted/60 font-mono block">
                                                                {vDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                            </span>
                                                        </td>

                                                        {/* Traffic Source */}
                                                        <td className="px-6 py-4">
                                                            <span className={cn(
                                                                "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap",
                                                                isMeta ? "bg-blue-500/15 text-blue-300 border-blue-500/30" :
                                                                isGoogle ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" :
                                                                isTikTok ? "bg-pink-500/15 text-pink-300 border-pink-500/30" :
                                                                isInsta ? "bg-purple-500/15 text-purple-300 border-purple-500/30" :
                                                                isX ? "bg-sky-500/15 text-sky-300 border-sky-500/30" :
                                                                isReddit ? "bg-orange-500/15 text-orange-300 border-orange-500/30" :
                                                                (v.source || '').toLowerCase().includes('direct') ? "bg-white/10 text-gray-300 border-white/15" :
                                                                "bg-indigo-500/15 text-indigo-300 border-indigo-500/30"
                                                            )}>
                                                                <span>{isMeta ? '📘' : isGoogle ? '🔍' : isTikTok ? '🎵' : isInsta ? '📷' : isX ? '🐦' : isReddit ? '🤖' : '🌐'}</span>
                                                                <span>{v.source || 'Direct'}</span>
                                                            </span>
                                                        </td>

                                                        {/* Campaign / Promo */}
                                                        <td className="px-6 py-4">
                                                            {v.campaign ? (
                                                                <div className="space-y-0.5">
                                                                    <p className="text-xs font-mono font-bold text-amber-300 truncate max-w-[150px]" title={v.campaign}>
                                                                        🎯 {v.campaign}
                                                                    </p>
                                                                    {v.content && (
                                                                        <p className="text-[9px] text-text-muted font-mono truncate max-w-[150px]">
                                                                            ad: {v.content}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ) : v.ref_code ? (
                                                                <p className="text-xs font-mono font-bold text-purple-300 truncate max-w-[150px]">
                                                                    🎟 {v.ref_code}
                                                                </p>
                                                            ) : (
                                                                <span className="text-[10px] text-text-muted italic">None</span>
                                                            )}
                                                        </td>

                                                        {/* Landing Page */}
                                                        <td className="px-6 py-4">
                                                            <span className="font-mono text-emerald-400 text-xs truncate max-w-[120px] block" title={v.path}>
                                                                {v.path || '/'}
                                                            </span>
                                                        </td>

                                                        {/* Referrer */}
                                                        <td className="px-6 py-4">
                                                            {v.referrer ? (
                                                                <a
                                                                    href={v.referrer.startsWith('http') ? v.referrer : `https://${v.referrer}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-xs text-sky-400 hover:underline flex items-center gap-1 truncate max-w-[150px]"
                                                                    title={v.referrer}
                                                                >
                                                                    <span className="truncate">{v.referrer.replace(/^https?:\/\/(www\.)?/, '')}</span>
                                                                    <ArrowUpRight size={10} className="flex-shrink-0" />
                                                                </a>
                                                            ) : (
                                                                <span className="text-[10px] text-text-muted font-mono">Direct / Bookmarked</span>
                                                            )}
                                                        </td>

                                                        {/* Visitor Identity */}
                                                        <td className="px-6 py-4">
                                                            {v.user_id ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const found = users.find(u => u.id === v.user_id);
                                                                        if (found) setSelectedUser(found);
                                                                    }}
                                                                    className="text-left group hover:opacity-80 transition-all cursor-pointer"
                                                                >
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                                                                        <p className="text-xs font-bold text-white group-hover:text-accent-primary transition-colors">
                                                                            {v.user_name || 'Registered User'}
                                                                        </p>
                                                                    </div>
                                                                    <p className="text-[10px] text-text-muted font-mono">{v.user_email || v.user_id.slice(0, 8)}</p>
                                                                </button>
                                                            ) : (
                                                                <div>
                                                                    <p className="text-xs text-text-muted flex items-center gap-1">
                                                                        <span>👤</span>
                                                                        <span>Anonymous Guest</span>
                                                                    </p>
                                                                    <p className="text-[9px] text-text-muted/60 font-mono">
                                                                        {v.session_id ? `vid_${v.session_id.slice(0, 8)}` : 'Session'}
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Location & IP */}
                                                        <td className="px-6 py-4">
                                                            <p className="text-xs text-white truncate max-w-[130px]">
                                                                📍 {v.city ? `${v.city}, ` : ''}{v.country || 'Unknown'}
                                                            </p>
                                                            <p className="text-[10px] text-text-muted font-mono">{v.ip || 'No IP'}</p>
                                                        </td>

                                                        {/* Device / OS */}
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                                                                <MonitorSmartphone size={13} className="text-text-muted flex-shrink-0" />
                                                                <span className="truncate max-w-[120px]">
                                                                    {v.browser || 'Web'} · {v.os || v.device_type || 'Device'}
                                                                </span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}

                                            {filteredVisits.length === 0 && !loadingVisits && (
                                                <tr>
                                                    <td colSpan={8} className="py-16 text-center text-text-muted text-xs italic space-y-2">
                                                        <Globe size={24} className="mx-auto text-text-muted/40 mb-2" />
                                                        <p>No site visits recorded matching the current filter.</p>
                                                        <p className="text-[10px] text-text-muted/60">Visits from all routes and sources will appear in real time.</p>
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── MARKET RESEARCH & COMMERCIAL INTELLIGENCE TAB ───────────────────────────── */}
                {activeTab === 'market_research' && (
                    <div className="space-y-8">
                        {/* Header Bar */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 md:p-8 backdrop-blur-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2 text-accent-primary mb-1">
                                    <ShoppingBag size={20} />
                                    <h2 className="text-xl font-display italic text-white">Market Research & Commercial Intelligence</h2>
                                </div>
                                <p className="text-text-muted text-xs">
                                    Aggregated product interests, brand affinities, gifting intent, budget signals, and pain points extracted from companion interactions.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={fetchMarketResearch}
                                disabled={loadingMarketResearch}
                                className="h-10 px-4 rounded-xl text-xs font-bold bg-accent-primary hover:bg-accent-primary/80 text-white flex items-center gap-2 transition-all self-start md:self-auto cursor-pointer"
                            >
                                <RefreshCw size={14} className={cn(loadingMarketResearch && "animate-spin")} />
                                <span>Refresh Report</span>
                            </button>
                        </div>

                        {loadingMarketResearch && !marketResearch ? (
                            <div className="py-20 text-center text-text-muted space-y-3">
                                <RefreshCw size={28} className="animate-spin mx-auto text-accent-primary" />
                                <p className="text-xs uppercase tracking-widest font-mono">Aggregating Commercial Intelligence & Market Research Signals...</p>
                            </div>
                        ) : marketResearch ? (
                            <>
                                {/* 1. Overview KPI Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div className="bg-bg-secondary/40 rounded-2xl border border-white/5 p-5 backdrop-blur-xl space-y-2">
                                        <div className="flex items-center justify-between text-text-muted text-xs">
                                            <span className="uppercase tracking-wider font-mono font-bold text-[10px]">Signal Coverage</span>
                                            <Target size={16} className="text-accent-primary" />
                                        </div>
                                        <div className="text-2xl font-black text-white">
                                            {marketResearch.totalUsersWithSignals} <span className="text-xs text-text-muted font-normal">/ {marketResearch.totalUsers} users</span>
                                        </div>
                                        <div className="text-[10px] text-emerald-400 font-mono">
                                            {marketResearch.signalCoveragePct}% of userbase has commercial intent signals
                                        </div>
                                    </div>

                                    <div className="bg-bg-secondary/40 rounded-2xl border border-white/5 p-5 backdrop-blur-xl space-y-2">
                                        <div className="flex items-center justify-between text-text-muted text-xs">
                                            <span className="uppercase tracking-wider font-mono font-bold text-[10px]">Top Product Interest</span>
                                            <ShoppingBag size={16} className="text-emerald-400" />
                                        </div>
                                        <div className="text-lg font-bold text-white truncate">
                                            {marketResearch.topProducts?.[0]?.name || 'None detected yet'}
                                        </div>
                                        <div className="text-[10px] text-text-muted font-mono">
                                            {marketResearch.topProducts?.[0]?.count ? `${marketResearch.topProducts[0].count} user mentions` : 'Awaiting dialogue data'}
                                        </div>
                                    </div>

                                    <div className="bg-bg-secondary/40 rounded-2xl border border-white/5 p-5 backdrop-blur-xl space-y-2">
                                        <div className="flex items-center justify-between text-text-muted text-xs">
                                            <span className="uppercase tracking-wider font-mono font-bold text-[10px]">Top Brand Affinity</span>
                                            <Crown size={16} className="text-amber-400" />
                                        </div>
                                        <div className="text-lg font-bold text-white truncate">
                                            {marketResearch.topBrands?.[0]?.name || 'None detected yet'}
                                        </div>
                                        <div className="text-[10px] text-text-muted font-mono">
                                            {marketResearch.topBrands?.[0]?.count ? `${marketResearch.topBrands[0].count} positive brand mentions` : 'Awaiting dialogue data'}
                                        </div>
                                    </div>

                                    <div className="bg-bg-secondary/40 rounded-2xl border border-white/5 p-5 backdrop-blur-xl space-y-2">
                                        <div className="flex items-center justify-between text-text-muted text-xs">
                                            <span className="uppercase tracking-wider font-mono font-bold text-[10px]">High Buying Potential</span>
                                            <DollarSign size={16} className="text-purple-400" />
                                        </div>
                                        <div className="text-2xl font-black text-purple-300">
                                            {(marketResearch.spendingTierCounts?.Premium || 0) + (marketResearch.spendingTierCounts?.Luxury || 0)} <span className="text-xs text-text-muted font-normal">users</span>
                                        </div>
                                        <div className="text-[10px] text-purple-400 font-mono">
                                            Premium & Luxury spending capability signals
                                        </div>
                                    </div>
                                </div>

                                {/* 2. Top Products, Brands & Spending Breakdown */}
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                    {/* Top Products */}
                                    <div className="bg-bg-secondary/30 rounded-2xl border border-white/5 p-6 backdrop-blur-xl space-y-4">
                                        <div className="flex items-center justify-between border-b border-white/5 pb-3">
                                            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                                                <span>🛍️ Top Desired Items & Products</span>
                                            </h3>
                                            <span className="text-[10px] font-mono text-text-muted">{marketResearch.topProducts?.length || 0} items</span>
                                        </div>
                                        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
                                            {marketResearch.topProducts?.map((item: any, idx: number) => (
                                                <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5 text-xs">
                                                    <span className="text-gray-200 font-medium truncate max-w-[200px]">{item.name}</span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                                        {item.count} {item.count === 1 ? 'user' : 'users'}
                                                    </span>
                                                </div>
                                            ))}
                                            {(!marketResearch.topProducts || marketResearch.topProducts.length === 0) && (
                                                <div className="py-8 text-center text-text-muted text-xs italic">
                                                    No product interests extracted yet. User dialogue will populate this automatically.
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Top Brands */}
                                    <div className="bg-bg-secondary/30 rounded-2xl border border-white/5 p-6 backdrop-blur-xl space-y-4">
                                        <div className="flex items-center justify-between border-b border-white/5 pb-3">
                                            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                                                <span>🏷️ Brand Affinities</span>
                                            </h3>
                                            <span className="text-[10px] font-mono text-text-muted">{marketResearch.topBrands?.length || 0} brands</span>
                                        </div>
                                        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
                                            {marketResearch.topBrands?.map((brand: any, idx: number) => (
                                                <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5 text-xs">
                                                    <span className="text-gray-200 font-medium truncate max-w-[200px]">{brand.name}</span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                                        {brand.count} {brand.count === 1 ? 'mention' : 'mentions'}
                                                    </span>
                                                </div>
                                            ))}
                                            {(!marketResearch.topBrands || marketResearch.topBrands.length === 0) && (
                                                <div className="py-8 text-center text-text-muted text-xs italic">
                                                    No brand affinities extracted yet.
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Spending Tier Distribution & Lifestyle */}
                                    <div className="bg-bg-secondary/30 rounded-2xl border border-white/5 p-6 backdrop-blur-xl space-y-4">
                                        <div className="border-b border-white/5 pb-3">
                                            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                                                💳 Budget & Lifestyle Segmentation
                                            </h3>
                                        </div>
                                        <div className="space-y-3">
                                            {Object.entries(marketResearch.spendingTierCounts || {}).map(([tier, count]: [string, any]) => (
                                                <div key={tier} className="space-y-1">
                                                    <div className="flex justify-between text-xs font-mono">
                                                        <span className="text-gray-300 font-bold">{tier} Tier</span>
                                                        <span className="text-text-muted">{count} users</span>
                                                    </div>
                                                    <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                                        <div
                                                            className={cn(
                                                                "h-full rounded-full transition-all",
                                                                tier === 'Luxury' ? "bg-amber-400" :
                                                                tier === 'Premium' ? "bg-purple-400" :
                                                                tier === 'Moderate' ? "bg-blue-400" : "bg-gray-400"
                                                            )}
                                                            style={{ width: `${marketResearch.totalUsers > 0 ? Math.min(100, Math.round((count / marketResearch.totalUsers) * 100)) : 0}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {marketResearch.topLifestyles && marketResearch.topLifestyles.length > 0 && (
                                            <div className="pt-3 border-t border-white/5 space-y-2">
                                                <span className="text-[10px] uppercase font-mono tracking-wider text-text-muted font-bold block">Top Aesthetic & Lifestyle Segments</span>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {marketResearch.topLifestyles.map((style: any, idx: number) => (
                                                        <span key={idx} className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-white/10 text-gray-200 border border-white/10">
                                                            {style.name} ({style.count})
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* 3. Qualitative Intelligence: Pain Points, Gifting & Triggers */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    {/* Daily Pain Points & Solvable Needs */}
                                    <div className="bg-bg-secondary/30 rounded-2xl border border-white/5 p-6 backdrop-blur-xl space-y-3">
                                        <h4 className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                                            <AlertCircle size={14} />
                                            <span>User Pain Points & Needs</span>
                                        </h4>
                                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
                                            {marketResearch.painPointList?.map((item: any, idx: number) => (
                                                <div key={idx} className="p-2.5 rounded-xl bg-red-500/5 border border-red-500/10 text-xs text-gray-300 space-y-1">
                                                    <div className="text-[10px] font-mono text-red-400 font-bold">{item.user}</div>
                                                    <p className="leading-relaxed">{item.text}</p>
                                                </div>
                                            ))}
                                            {(!marketResearch.painPointList || marketResearch.painPointList.length === 0) && (
                                                <p className="text-xs text-text-muted italic py-4">No pain point signals extracted yet.</p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Gifting Intent & Wishlists */}
                                    <div className="bg-bg-secondary/30 rounded-2xl border border-white/5 p-6 backdrop-blur-xl space-y-3">
                                        <h4 className="text-xs font-bold text-pink-400 uppercase tracking-wider flex items-center gap-1.5">
                                            <Heart size={14} />
                                            <span>Gifting Intent & Wishlists</span>
                                        </h4>
                                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
                                            {marketResearch.giftingList?.map((item: any, idx: number) => (
                                                <div key={idx} className="p-2.5 rounded-xl bg-pink-500/5 border border-pink-500/10 text-xs text-gray-300 space-y-1">
                                                    <div className="text-[10px] font-mono text-pink-400 font-bold">{item.user}</div>
                                                    <p className="leading-relaxed">{item.text}</p>
                                                </div>
                                            ))}
                                            {(!marketResearch.giftingList || marketResearch.giftingList.length === 0) && (
                                                <p className="text-xs text-text-muted italic py-4">No gifting intent signals extracted yet.</p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Purchase Triggers & Milestones */}
                                    <div className="bg-bg-secondary/30 rounded-2xl border border-white/5 p-6 backdrop-blur-xl space-y-3">
                                        <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                                            <Zap size={14} />
                                            <span>Purchase Triggers & Milestones</span>
                                        </h4>
                                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
                                            {marketResearch.triggerList?.map((item: any, idx: number) => (
                                                <div key={idx} className="p-2.5 rounded-xl bg-cyan-500/5 border border-cyan-500/10 text-xs text-gray-300 space-y-1">
                                                    <div className="text-[10px] font-mono text-cyan-400 font-bold">{item.user}</div>
                                                    <p className="leading-relaxed">{item.text}</p>
                                                </div>
                                            ))}
                                            {(!marketResearch.triggerList || marketResearch.triggerList.length === 0) && (
                                                <p className="text-xs text-text-muted italic py-4">No purchase trigger signals extracted yet.</p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* 4. Filterable User Commercial Intelligence Table */}
                                <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 md:p-8 backdrop-blur-2xl space-y-6">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
                                        <div>
                                            <h3 className="text-base font-bold text-white">User Commercial Profiles & Market Signals</h3>
                                            <p className="text-xs text-text-muted">Searchable matrix of per-user product interests, brand affinities, and commercial intent.</p>
                                        </div>
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <div className="relative">
                                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input
                                                    type="text"
                                                    placeholder="Search user, product, brand..."
                                                    value={mrSearch}
                                                    onChange={(e) => setMrSearch(e.target.value)}
                                                    className="h-9 pl-9 pr-3 text-xs rounded-xl bg-black/40 border border-white/10 text-white placeholder:text-gray-500 focus:outline-none focus:border-accent-primary w-48 sm:w-64"
                                                />
                                            </div>
                                            <select
                                                value={mrTierFilter}
                                                onChange={(e) => setMrTierFilter(e.target.value)}
                                                className="h-9 px-3 text-xs rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-accent-primary"
                                            >
                                                <option value="ALL">All Spending Tiers</option>
                                                <option value="Luxury">Luxury</option>
                                                <option value="Premium">Premium</option>
                                                <option value="Moderate">Moderate</option>
                                                <option value="Budget">Budget</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Table */}
                                    <div className="overflow-x-auto rounded-xl border border-white/5">
                                        <table className="w-full text-left border-collapse text-xs">
                                            <thead>
                                                <tr className="border-b border-white/10 bg-white/5 text-[10px] font-mono uppercase tracking-wider text-text-muted">
                                                    <th className="py-3 px-4 font-bold">User</th>
                                                    <th className="py-3 px-4 font-bold">Tier & Profile</th>
                                                    <th className="py-3 px-4 font-bold">Product Interests</th>
                                                    <th className="py-3 px-4 font-bold">Brand Affinities</th>
                                                    <th className="py-3 px-4 font-bold">Pain Points / Gifting</th>
                                                    <th className="py-3 px-4 font-bold text-right">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-white/5 font-sans">
                                                {marketResearch.userProfiles
                                                    ?.filter((prof: any) => {
                                                        const matchesSearch = !mrSearch || 
                                                            prof.name.toLowerCase().includes(mrSearch.toLowerCase()) || 
                                                            prof.email.toLowerCase().includes(mrSearch.toLowerCase()) ||
                                                            prof.product_interests?.some((p: string) => p.toLowerCase().includes(mrSearch.toLowerCase())) ||
                                                            prof.brand_affinities?.some((b: string) => b.toLowerCase().includes(mrSearch.toLowerCase())) ||
                                                            (prof.pain_points && prof.pain_points.toLowerCase().includes(mrSearch.toLowerCase()));
                                                        const matchesTier = mrTierFilter === 'ALL' || prof.spending_tier?.toLowerCase() === mrTierFilter.toLowerCase();
                                                        return matchesSearch && matchesTier;
                                                    })
                                                    .map((prof: any) => (
                                                        <tr key={prof.id} className="hover:bg-white/5 transition-colors">
                                                            <td className="py-3 px-4 font-medium text-white">
                                                                <div>{prof.name}</div>
                                                                <div className="text-[10px] text-text-muted font-mono">{prof.email}</div>
                                                                {prof.age > 0 && <span className="text-[9px] text-gray-400 font-mono">Age {prof.age}</span>}
                                                            </td>
                                                            <td className="py-3 px-4">
                                                                <span className={cn(
                                                                    "inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold border mb-1",
                                                                    prof.spending_tier?.toLowerCase() === 'luxury' ? "bg-amber-500/20 text-amber-300 border-amber-500/30" :
                                                                    prof.spending_tier?.toLowerCase() === 'premium' ? "bg-purple-500/20 text-purple-300 border-purple-500/30" :
                                                                    prof.spending_tier?.toLowerCase() === 'budget' ? "bg-gray-500/20 text-gray-300 border-gray-500/30" :
                                                                    "bg-blue-500/20 text-blue-300 border-blue-500/30"
                                                                )}>
                                                                    {prof.spending_tier || 'Moderate'} Tier
                                                                </span>
                                                                {prof.lifestyle_aesthetic && (
                                                                    <div className="text-[10px] text-text-muted italic">{prof.lifestyle_aesthetic}</div>
                                                                )}
                                                            </td>
                                                            <td className="py-3 px-4">
                                                                <div className="flex flex-wrap gap-1 max-w-xs">
                                                                    {prof.product_interests?.map((prod: string, pIdx: number) => (
                                                                        <span key={pIdx} className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-medium">
                                                                            {prod}
                                                                        </span>
                                                                    ))}
                                                                    {(!prof.product_interests || prof.product_interests.length === 0) && (
                                                                        <span className="text-text-muted/40 italic text-[10px]">None stated</span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="py-3 px-4">
                                                                <div className="flex flex-wrap gap-1 max-w-xs">
                                                                    {prof.brand_affinities?.map((brand: string, bIdx: number) => (
                                                                        <span key={bIdx} className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/10 text-amber-300 border border-amber-500/20 font-medium">
                                                                            {brand}
                                                                        </span>
                                                                    ))}
                                                                    {(!prof.brand_affinities || prof.brand_affinities.length === 0) && (
                                                                        <span className="text-text-muted/40 italic text-[10px]">None stated</span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="py-3 px-4 max-w-xs truncate text-[11px] text-gray-300">
                                                                {prof.pain_points || prof.gifting_intent || prof.purchase_triggers || (
                                                                    <span className="text-text-muted/40 italic text-[10px]">No specific notes</span>
                                                                )}
                                                            </td>
                                                            <td className="py-3 px-4 text-right">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedMrProfile(prof)}
                                                                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer border border-white/10"
                                                                >
                                                                    Inspect Profile
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                {(!marketResearch.userProfiles || marketResearch.userProfiles.length === 0) && (
                                                    <tr>
                                                        <td colSpan={6} className="py-12 text-center text-text-muted italic text-xs">
                                                            No commercial user profiles found.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="py-16 text-center text-text-muted italic text-xs">
                                Failed to load market research overview. Click Refresh Report to try again.
                            </div>
                        )}

                        {/* User Commercial Profile Inspection Modal */}
                        <AnimatePresence>
                            {selectedMrProfile && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
                                    onClick={() => setSelectedMrProfile(null)}
                                >
                                    <motion.div
                                        initial={{ scale: 0.95, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        exit={{ scale: 0.95, opacity: 0 }}
                                        onClick={(e) => e.stopPropagation()}
                                        className="bg-bg-secondary rounded-3xl border border-white/10 p-6 md:p-8 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-6 shadow-2xl relative"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setSelectedMrProfile(null)}
                                            className="absolute top-5 right-5 p-2 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                        >
                                            <X size={16} />
                                        </button>

                                        <div className="border-b border-white/10 pb-4">
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-xl font-bold text-white">{selectedMrProfile.name}</h3>
                                                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-accent-primary/20 text-accent-primary border border-accent-primary/30">
                                                    {selectedMrProfile.spending_tier || 'Moderate'} Tier
                                                </span>
                                            </div>
                                            <p className="text-xs text-text-muted font-mono">{selectedMrProfile.email}</p>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                            <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1">
                                                <span className="text-[10px] uppercase font-mono text-text-muted font-bold block">Occupation & Location</span>
                                                <p className="text-gray-200 font-medium">{selectedMrProfile.occupation || 'Not specified'}</p>
                                            </div>
                                            <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1">
                                                <span className="text-[10px] uppercase font-mono text-text-muted font-bold block">Primary Emotional Need</span>
                                                <p className="text-gray-200 font-medium">{selectedMrProfile.primary_need || 'Not specified'}</p>
                                            </div>
                                        </div>

                                        {selectedMrProfile.product_interests && selectedMrProfile.product_interests.length > 0 && (
                                            <div className="space-y-2">
                                                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Product & Item Interests</h4>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {selectedMrProfile.product_interests.map((prod: string, idx: number) => (
                                                        <span key={idx} className="px-2.5 py-1 rounded-lg text-xs bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 font-medium">
                                                            🛍️ {prod}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {selectedMrProfile.brand_affinities && selectedMrProfile.brand_affinities.length > 0 && (
                                            <div className="space-y-2">
                                                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Brand Affinities</h4>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {selectedMrProfile.brand_affinities.map((brand: string, idx: number) => (
                                                        <span key={idx} className="px-2.5 py-1 rounded-lg text-xs bg-amber-500/10 text-amber-300 border border-amber-500/30 font-medium">
                                                            🏷️ {brand}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {selectedMrProfile.pain_points && (
                                            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs space-y-1">
                                                <span className="text-[10px] uppercase font-mono text-red-400 font-bold block">Daily Pain Points & Solvable Needs</span>
                                                <p className="text-gray-200">{selectedMrProfile.pain_points}</p>
                                            </div>
                                        )}

                                        {selectedMrProfile.gifting_intent && (
                                            <div className="p-3.5 rounded-xl bg-pink-500/10 border border-pink-500/20 text-xs space-y-1">
                                                <span className="text-[10px] uppercase font-mono text-pink-400 font-bold block">Gifting Intent & Wishlist</span>
                                                <p className="text-gray-200">{selectedMrProfile.gifting_intent}</p>
                                            </div>
                                        )}

                                        {selectedMrProfile.purchase_triggers && (
                                            <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs space-y-1">
                                                <span className="text-[10px] uppercase font-mono text-cyan-400 font-bold block">Upcoming Purchase Trigger</span>
                                                <p className="text-gray-200">{selectedMrProfile.purchase_triggers}</p>
                                            </div>
                                        )}

                                        {selectedMrProfile.facts && selectedMrProfile.facts.length > 0 && (
                                            <div className="space-y-2 border-t border-white/10 pt-4">
                                                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Discovered Facts & Memory Entries</h4>
                                                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                                    {selectedMrProfile.facts.map((fact: any, fIdx: number) => (
                                                        <div key={fIdx} className="p-2 rounded-lg bg-white/5 border border-white/5 flex justify-between text-xs">
                                                            <span className="font-medium text-gray-300">{fact.question}</span>
                                                            <span className="text-gray-400 font-mono text-[11px]">{fact.answer}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </motion.div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                )}

                {/* ── REVENUE TAB ─────────────────────────────────────────── */}
                {activeTab === 'revenue' && (
                    <div className="space-y-8">
                        {/* Stripe notice */}
                        <div className="flex items-center gap-3 px-5 py-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 text-amber-400">
                            <AlertCircle size={14} className="flex-shrink-0" />
                            <p className="text-[11px] font-medium leading-relaxed">
                                Stripe webhooks are currently mock-estimated. MRR is <strong>estimated</strong> from active plan distribution × pricing schema.
                            </p>
                        </div>

                        {/* Top revenue metrics */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            <StatCard icon={TrendingUp} label="Current MRR" value={revenue ? `$${revenue.estimatedMRR.toFixed(2)}` : '...'} sub="Monthly recurring subscription revenue" />
                            <StatCard icon={DollarSign} label="Annual ARR" value={revenue ? `$${revenue.estimatedARR.toFixed(2)}` : '...'} sub="Annualized revenue run-rate" color="accent-warm" />
                            <StatCard icon={TrendingUp} label="3-Mo Projected MRR" value={revenue ? `$${(revenue.projectedMRR3Months || revenue.estimatedMRR).toFixed(2)}` : '...'} sub="Extrapolated subscriber growth" color="sky-400" />
                            <StatCard icon={Users} label="Gross Lifetime Subscriptions" value={revenue ? `$${(revenue.estimatedGrossLifetimeRevenue || revenue.estimatedMRR).toFixed(2)}` : '...'} sub={`${revenue?.totalPaid || 0} active Zanmi+ subscribers`} color="emerald-400" />
                        </div>

                        {/* Visual Plan breakdown with Donut Chart */}
                        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                            {/* Premium SVG Donut Chart Card */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 md:p-8 flex flex-col justify-between items-center text-center lg:col-span-2 backdrop-blur-2xl">
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted mb-4 self-start">Plan Distribution</p>
                                
                                {donutConfig ? (
                                    <div className="relative w-full flex items-center justify-center my-4">
                                        <svg width="220" height="220" viewBox="0 0 160 160" className="transform -rotate-90">
                                            {/* Background Track */}
                                            <circle cx="80" cy="80" r={donutConfig.radius} fill="transparent" stroke="rgba(255,255,255,0.02)" strokeWidth="12" />
                                            
                                            {/* Signal Ring */}
                                            {donutConfig.strokeSig > 0 && (
                                                <circle
                                                    cx="80" cy="80" r={donutConfig.radius} fill="transparent"
                                                    stroke="rgba(255,255,255,0.15)" strokeWidth="12"
                                                    strokeDasharray={`${donutConfig.strokeSig} ${donutConfig.circ}`}
                                                    strokeDashoffset={-donutConfig.offsetSig}
                                                    strokeLinecap="round"
                                                />
                                            )}

                                            {/* Connect Ring */}
                                            {donutConfig.strokeConn > 0 && (
                                                <circle
                                                    cx="80" cy="80" r={donutConfig.radius} fill="transparent"
                                                    stroke="url(#donut-connect)" strokeWidth="12"
                                                    strokeDasharray={`${donutConfig.strokeConn} ${donutConfig.circ}`}
                                                    strokeDashoffset={-donutConfig.offsetConn}
                                                    strokeLinecap="round"
                                                />
                                            )}

                                            {/* Resonate Ring */}
                                            {donutConfig.strokeRes > 0 && (
                                                <circle
                                                    cx="80" cy="80" r={donutConfig.radius} fill="transparent"
                                                    stroke="url(#donut-resonate)" strokeWidth="12"
                                                    strokeDasharray={`${donutConfig.strokeRes} ${donutConfig.circ}`}
                                                    strokeDashoffset={-donutConfig.offsetRes}
                                                    strokeLinecap="round"
                                                />
                                            )}

                                            {/* Soulmate Ring */}
                                            {donutConfig.strokeSoul > 0 && (
                                                <circle
                                                    cx="80" cy="80" r={donutConfig.radius} fill="transparent"
                                                    stroke="url(#donut-soulmate)" strokeWidth="12"
                                                    strokeDasharray={`${donutConfig.strokeSoul} ${donutConfig.circ}`}
                                                    strokeDashoffset={-donutConfig.offsetSoul}
                                                    strokeLinecap="round"
                                                />
                                            )}

                                            <defs>
                                                <linearGradient id="donut-connect" x1="0%" y1="0%" x2="100%" y2="100%">
                                                    <stop offset="0%" stopColor="#ca3e55" />
                                                    <stop offset="100%" stopColor="#8b5cf6" />
                                                </linearGradient>
                                                <linearGradient id="donut-resonate" x1="0%" y1="0%" x2="100%" y2="100%">
                                                    <stop offset="0%" stopColor="#8b5cf6" />
                                                    <stop offset="100%" stopColor="#d946ef" />
                                                </linearGradient>
                                                <linearGradient id="donut-soulmate" x1="0%" y1="0%" x2="100%" y2="100%">
                                                    <stop offset="0%" stopColor="#ec4899" />
                                                    <stop offset="100%" stopColor="#f43f5e" />
                                                </linearGradient>
                                            </defs>
                                        </svg>
                                        
                                        {/* Center absolute text */}
                                        <div className="absolute flex flex-col items-center justify-center">
                                            <span className="text-2xl font-display font-bold text-white">${revenue?.estimatedMRR?.toFixed(0)}</span>
                                            <span className="text-[8px] font-black uppercase tracking-widest text-text-muted mt-1">Projected MRR</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="h-44 flex items-center justify-center text-text-muted">Loading chart data...</div>
                                )}

                                {/* Legend indicator pills */}
                                <div className="flex gap-4 mt-4 text-[10px] font-bold text-text-secondary">
                                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-white/20" />Signal (Free)</span>
                                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-accent-primary" />Zanmi+ ($9.99/mo)</span>
                                </div>
                            </div>

                            {/* Plan detail breakdown progress lines */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 md:p-8 space-y-6 lg:col-span-3 backdrop-blur-2xl">
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Conversion breakdown</p>
                                <div className="space-y-6">
                                    {revenue && PLANS.map(plan => {
                                        const count = revenue.planCounts[plan] || 0;
                                        const total = users.length || 1;
                                        const pct = Math.round((count / total) * 100);
                                        const monthlyRev = (PLAN_PRICING[plan] || 0) * count;
                                        return (
                                            <div key={plan} className="space-y-2">
                                                <div className="flex justify-between items-baseline">
                                                    <span className="text-xs font-semibold capitalize text-white">{plan}</span>
                                                    <span className="text-[10px] text-text-secondary">
                                                        {count} users ({pct}%) · ${monthlyRev.toFixed(2)}/mo
                                                    </span>
                                                </div>
                                                <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                                                    <motion.div
                                                        className={`h-full rounded-full ${PLAN_COLORS[plan] || 'bg-white/30'}`}
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${pct}%` }}
                                                        transition={{ duration: 0.8, ease: 'easeOut', delay: 0.1 }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Signup Area Chart and Projections */}
                        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                            {/* Premium smooth Area Chart */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 md:p-8 space-y-6 lg:col-span-3 backdrop-blur-2xl">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Accumulated Total ({chartTimeframe}d)</p>
                                        <p className="text-2xl font-display font-bold text-white mt-1">
                                            {chartMetric === 'revenue' ? `$${chartTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : chartTotal.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <select
                                            value={chartMetric}
                                            onChange={(e: any) => setChartMetric(e.target.value)}
                                            className="bg-bg-primary/80 text-white border border-white/10 rounded-xl px-3 py-1.5 text-[11px] font-semibold cursor-pointer focus:outline-none focus:border-accent-primary/60"
                                        >
                                            <option value="revenue">💵 Gross Revenue & MRR ($)</option>
                                            <option value="users">👥 Daily Active Users (DAU)</option>
                                            <option value="messages">💬 Total Messages</option>
                                            <option value="subscriber_messages">⭐ Subscriber Messages</option>
                                            <option value="ai_media">🖼️ AI Photo & Video Gens</option>
                                            <option value="active_minutes">⏱️ Session Active Minutes</option>
                                            <option value="voice_minutes">🎙️ Voice Call Minutes</option>
                                            <option value="phase_upgrades">🔥 Phase Level-Up Events</option>
                                        </select>
                                        <div className="flex bg-bg-primary/80 p-0.5 rounded-xl border border-white/10">
                                            {([7, 14, 30, 90, 365] as const).map(days => (
                                                <button
                                                    key={days}
                                                    onClick={() => setChartTimeframe(days)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[9px] font-bold uppercase transition-all",
                                                        chartTimeframe === days ? "bg-accent-primary text-white shadow-md" : "text-text-muted hover:text-white"
                                                    )}
                                                >
                                                    {days}d
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {signupChartConfig ? (
                                    <div className="relative w-full pt-4">
                                        <svg viewBox={`0 0 ${signupChartConfig.width} ${signupChartConfig.height}`} className="w-full overflow-visible">
                                            <defs>
                                                <linearGradient id="chart-area-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                                                    <stop offset="0%" stopColor="#ca3e55" stopOpacity="0.3" />
                                                    <stop offset="100%" stopColor="#ca3e55" stopOpacity="0.0" />
                                                </linearGradient>
                                            </defs>

                                            {/* Grid Lines */}
                                            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                                                const y = signupChartConfig.padding.top + ratio * (signupChartConfig.height - signupChartConfig.padding.top - signupChartConfig.padding.bottom);
                                                return (
                                                    <line
                                                        key={idx}
                                                        x1={signupChartConfig.padding.left}
                                                        y1={y}
                                                        x2={signupChartConfig.width - signupChartConfig.padding.right}
                                                        y2={y}
                                                        stroke="rgba(255,255,255,0.03)"
                                                        strokeWidth="1"
                                                    />
                                                );
                                            })}

                                            {/* Gradient Area under line */}
                                            {signupChartConfig.areaPath && (
                                                <path d={signupChartConfig.areaPath} fill="url(#chart-area-grad)" />
                                            )}

                                            {/* Stroke line */}
                                            {signupChartConfig.linePath && (
                                                <path d={signupChartConfig.linePath} fill="none" stroke="#ca3e55" strokeWidth="2.5" strokeLinecap="round" />
                                            )}

                                            {/* Interaction Circles */}
                                            {signupChartConfig.points.map((p, i) => (
                                                <g key={i}>
                                                    <circle
                                                        cx={p.x}
                                                        cy={p.y}
                                                        r="12"
                                                        fill="transparent"
                                                        className="cursor-pointer"
                                                        onMouseEnter={() => setHoveredSignupIndex(i)}
                                                        onMouseLeave={() => setHoveredSignupIndex(null)}
                                                    />
                                                    {(hoveredSignupIndex === i || i === signupChartConfig.points.length - 1) && (
                                                        <circle
                                                            cx={p.x}
                                                            cy={p.y}
                                                            r="4"
                                                            fill="#ca3e55"
                                                            stroke="#fff"
                                                            strokeWidth="1.5"
                                                            pointerEvents="none"
                                                        />
                                                    )}
                                                </g>
                                            ))}

                                            {/* Y-Axis Label */}
                                            <text x={signupChartConfig.padding.left - 10} y={signupChartConfig.padding.top + 5} textAnchor="end" fill="rgba(255,255,255,0.3)" className="text-[9px] font-mono">{signupChartConfig.maxVal}</text>
                                            <text x={signupChartConfig.padding.left - 10} y={signupChartConfig.height - signupChartConfig.padding.bottom + 2} textAnchor="end" fill="rgba(255,255,255,0.3)" className="text-[9px] font-mono">{signupChartConfig.minVal}</text>

                                            {/* X-Axis Labeled edges */}
                                            <text x={signupChartConfig.padding.left} y={signupChartConfig.height - 10} fill="rgba(255,255,255,0.3)" className="text-[9px] font-mono">{chartTimeframe} days ago</text>
                                            <text x={signupChartConfig.width - signupChartConfig.padding.right} y={signupChartConfig.height - 10} textAnchor="end" fill="rgba(255,255,255,0.3)" className="text-[9px] font-mono">Today</text>
                                        </svg>

                                        {/* HTML Overlay Tooltip */}
                                        {hoveredSignupIndex !== null && signupChartConfig.points[hoveredSignupIndex] && (
                                            <div
                                                className="absolute bg-bg-primary border border-white/10 rounded-xl px-3 py-2 text-[10px] whitespace-nowrap shadow-xl pointer-events-none z-15"
                                                style={{
                                                    left: `${(signupChartConfig.points[hoveredSignupIndex].x / signupChartConfig.width) * 100}%`,
                                                    top: `${(signupChartConfig.points[hoveredSignupIndex].y / signupChartConfig.height) * 100 - 45}%`,
                                                    transform: 'translateX(-50%)'
                                                }}
                                            >
                                                <p className="font-bold text-white">
                                                    {chartMetric === 'revenue' ? `$${signupChartConfig.points[hoveredSignupIndex].count.toFixed(2)}` : signupChartConfig.points[hoveredSignupIndex].count}
                                                    {chartMetric === 'revenue' ? ' Revenue' : chartMetric === 'users' ? ' Signups' : ' Messages'}
                                                </p>
                                                <p className="text-[9px] text-text-muted">{signupChartConfig.points[hoveredSignupIndex].day}</p>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="h-28 flex items-center justify-center text-text-muted">Loading trend data...</div>
                                )}
                            </div>

                            {/* Projections Card */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 md:p-8 space-y-6 lg:col-span-2 backdrop-blur-2xl flex flex-col justify-between">
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Costs & Margin Projections</p>
                                <div className="space-y-4 my-2">
                                    <div className="flex justify-between items-center text-xs">
                                        <span className="text-text-secondary">Est. Monthly Revenue</span>
                                        <span className="font-bold text-emerald-400">${revenue ? revenue.estimatedMRR.toFixed(2) : '0.00'}</span>
                                    </div>
                                    <div className="pt-2.5 border-t border-white/5 flex justify-between items-center text-[11px]">
                                        <span className="text-text-muted">Gemini API Load (Est.)</span>
                                        <span className="text-danger font-semibold">-${revenue ? (revenue.totalPaid * 0.15 + revenue.totalFree * 0.05).toFixed(2) : '0.00'}/mo</span>
                                    </div>
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-text-muted">Voice Synthesis Costs (ElevenLabs)</span>
                                        <span className="text-danger font-semibold">-${revenue ? (revenue.planCounts.soulmate * 8.00 + revenue.planCounts.resonate * 2.00 + revenue.planCounts.connect * 1.50).toFixed(2) : '0.00'}/mo</span>
                                    </div>
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-text-muted">Platform & Fees</span>
                                        <span className="text-danger font-semibold">-$25.00/mo</span>
                                    </div>
                                    <div className="pt-3 border-t border-white/10 flex justify-between items-baseline">
                                        <span className="text-xs font-bold text-white">Projected Profit MRR</span>
                                        <span className="text-xl font-display text-emerald-400 font-bold">
                                            ${revenue ? Math.max(0, revenue.estimatedMRR - ((revenue.planCounts.zanmi_plus || revenue.totalPaid) * 2.00 + revenue.totalFree * 0.05 + 25)).toFixed(2) : '0.00'}
                                        </span>
                                    </div>
                                </div>
                                <div className="flex justify-between items-center pt-2 text-[10px] text-text-muted">
                                    <span>Calculated Profit Margin</span>
                                    <span className="font-bold text-white">
                                        {revenue && revenue.estimatedMRR > 0
                                            ? Math.round((Math.max(0, revenue.estimatedMRR - ((revenue.planCounts.zanmi_plus || revenue.totalPaid) * 2.00 + revenue.totalFree * 0.05 + 25)) / revenue.estimatedMRR) * 100)
                                            : 0}%
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* ── SUBSCRIBER BEHAVIOR & HABITS ANALYTICS SUITE ────────────────── */}
                        <div className="space-y-6 pt-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
                                <div>
                                    <h3 className="text-xl font-display font-bold text-white flex items-center gap-2">
                                        <span>🧠 Subscriber Behavior & Usage Parameters</span>
                                        <span className="text-[9px] font-mono bg-accent-primary/20 text-accent-primary border border-accent-primary/30 px-2.5 py-0.5 rounded-md uppercase tracking-wider font-bold">100% Real DB Analytics</span>
                                    </h3>
                                    <p className="text-xs text-text-muted mt-0.5">Empirical tracking of subscriber login cadence, daily habits, active session minutes, peak hours, and churn risk.</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">Avg Session Time:</span>
                                    <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-xl shadow-inner">
                                        {behaviorAnalytics?.avgSessionMinutesPerUser || 0} mins/user
                                    </span>
                                </div>
                            </div>

                            {/* Grid of Behavior Widgets */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                                {/* 1. Login Frequency Cadence & User Spectrum */}
                                <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 space-y-5 backdrop-blur-2xl flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Login Cadence & Active Status</p>
                                        <Clock size={16} className="text-emerald-400" />
                                    </div>

                                    <div className="space-y-3.5 pt-1">
                                        {[
                                            { label: 'Daily Loyalists (Active <24h)', count: behaviorAnalytics?.cadence?.dailyLoyalists || 0, color: 'bg-emerald-500', textColor: 'text-emerald-400' },
                                            { label: 'Frequent Users (Active 1-3d)', count: behaviorAnalytics?.cadence?.frequentUsers || 0, color: 'bg-cyan-500', textColor: 'text-cyan-400' },
                                            { label: 'Weekly Active (Active 3-7d)', count: behaviorAnalytics?.cadence?.weeklyUsers || 0, color: 'bg-amber-500', textColor: 'text-amber-400' },
                                            { label: 'At-Risk (Inactive 7-30d)', count: behaviorAnalytics?.cadence?.atRiskUsers || 0, color: 'bg-rose-500', textColor: 'text-rose-400' },
                                            { label: 'Lapsed (Inactive >30d)', count: behaviorAnalytics?.cadence?.lapsedUsers || 0, color: 'bg-purple-500', textColor: 'text-purple-400' },
                                        ].map((item, idx) => {
                                            const total = (stats?.totalUsers || 1);
                                            const pct = Math.min(100, Math.round((item.count / total) * 100));
                                            return (
                                                <div key={idx} className="space-y-1.5">
                                                    <div className="flex justify-between items-center text-xs">
                                                        <span className="text-text-secondary text-[11px] font-medium">{item.label}</span>
                                                        <span className={cn("font-bold text-[11px]", item.textColor)}>
                                                            {item.count} <span className="text-[9px] text-text-muted font-normal">({pct}%)</span>
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
                                                        <div className={cn("h-full rounded-full transition-all duration-500", item.color)} style={{ width: `${pct}%` }} />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="pt-2 border-t border-white/5 flex justify-between items-center text-[10px] text-text-muted">
                                        <span>User Base Active Rate</span>
                                        <span className="font-bold text-white">
                                            {stats?.totalUsers ? Math.round(((behaviorAnalytics?.cadence?.dailyLoyalists || 0) / stats.totalUsers) * 100) : 0}% Daily Active
                                        </span>
                                    </div>
                                </div>

                                {/* 2. 24-Hour Peak Activity Spectrum (Hourly Habit Histogram) */}
                                <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 space-y-5 backdrop-blur-2xl flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">Peak Activity Hours (24h Spectrum)</p>
                                        <Activity size={16} className="text-accent-primary" />
                                    </div>

                                    <div className="pt-2">
                                        <div className="h-32 flex items-end justify-between gap-1 pt-4 px-1">
                                            {(behaviorAnalytics?.hourlyActivity || new Array(24).fill(0)).map((cnt: number, h: number) => {
                                                const maxH = Math.max(...(behaviorAnalytics?.hourlyActivity || [1]), 1);
                                                const heightPct = Math.max(8, Math.round((cnt / maxH) * 100));
                                                const isNight = h < 6 || h >= 22;
                                                return (
                                                    <div key={h} className="flex-1 flex flex-col items-center gap-1 group relative">
                                                        <div className="absolute -top-8 bg-black/90 text-white text-[9px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-20 font-mono border border-white/10">
                                                            {h}:00 - {cnt} msgs
                                                        </div>
                                                        <div 
                                                            className={cn(
                                                                "w-full rounded-t-sm transition-all duration-300",
                                                                isNight ? "bg-accent-primary/70 group-hover:bg-accent-primary" : "bg-cyan-500/70 group-hover:bg-cyan-400"
                                                            )} 
                                                            style={{ height: `${heightPct}%` }}
                                                        />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <div className="flex justify-between text-[9px] font-mono text-text-muted pt-2.5 border-t border-white/5 mt-1">
                                            <span>12 AM</span>
                                            <span>6 AM</span>
                                            <span>12 PM</span>
                                            <span>6 PM</span>
                                            <span>11 PM</span>
                                        </div>
                                    </div>

                                    <p className="text-[10px] text-text-muted text-center italic border-t border-white/5 pt-2">
                                        🌙 Dark bars indicate late-night intimate chat hours (10 PM – 6 AM).
                                    </p>
                                </div>

                                {/* 3. At-Risk Paid Subscribers Retention Console */}
                                <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 space-y-4 backdrop-blur-2xl flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted">At-Risk Paid Subscribers</p>
                                        <span className="text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-md font-bold">
                                            {behaviorAnalytics?.atRiskPaidSubscribers?.length || 0} Inactive &gt;3d
                                        </span>
                                    </div>

                                    <div className="space-y-2 overflow-y-auto max-h-48 pr-1 custom-scrollbar">
                                        {behaviorAnalytics?.atRiskPaidSubscribers && behaviorAnalytics.atRiskPaidSubscribers.length > 0 ? (
                                            behaviorAnalytics.atRiskPaidSubscribers.map((sub: any) => (
                                                <div key={sub.id} className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-all">
                                                    <div className="truncate pr-2">
                                                        <p className="text-xs font-semibold text-white truncate">{sub.name}</p>
                                                        <p className="text-[9px] text-text-muted truncate">{sub.email}</p>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <span className="text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md block">
                                                            {sub.daysInactive}d inactive
                                                        </span>
                                                        <span className="text-[8px] text-text-muted">{sub.totalMinutesActive} mins active</span>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="h-32 flex flex-col items-center justify-center text-center p-4 text-emerald-400/80">
                                                <CheckCircle size={24} className="mb-2 opacity-80" />
                                                <p className="text-xs font-bold">All Paid Subscribers Active!</p>
                                                <p className="text-[10px] text-text-muted">No paid subscribers are currently inactive over 3 days.</p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="pt-2 border-t border-white/5 text-[10px] text-text-muted flex justify-between items-center">
                                        <span>Retention Monitoring</span>
                                        <span className="text-white font-medium">Automatic Alerts Ready</span>
                                    </div>
                                </div>

                            </div>
                        </div>
                    </div>
                )}

                {/* ── SUBSCRIPTIONS TAB ──────────────────────────────────────────── */}
                {activeTab === 'subscriptions' && (
                    <div className="space-y-6">
                        {/* Summary Stats */}
                        {subscriptionSummary && (
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                                <div className="bg-black/60 rounded-xl border border-white/10 p-4 text-center">
                                    <div className="text-2xl font-black text-white">{subscriptionSummary.total}</div>
                                    <div className="text-[10px] uppercase tracking-wider text-gray-400 mt-1">Total Users</div>
                                </div>
                                <div className="bg-black/60 rounded-xl border border-emerald-500/30 p-4 text-center">
                                    <div className="text-2xl font-black text-emerald-400">{subscriptionSummary.active}</div>
                                    <div className="text-[10px] uppercase tracking-wider text-gray-400 mt-1">Stripe Active</div>
                                </div>
                                <div className="bg-black/60 rounded-xl border border-yellow-500/30 p-4 text-center">
                                    <div className="text-2xl font-black text-yellow-400">{subscriptionSummary.paying}</div>
                                    <div className="text-[10px] uppercase tracking-wider text-gray-400 mt-1">Paying</div>
                                </div>
                                <div className="bg-black/60 rounded-xl border border-red-500/30 p-4 text-center">
                                    <div className="text-2xl font-black text-red-400">{subscriptionSummary.canceled}</div>
                                    <div className="text-[10px] uppercase tracking-wider text-gray-400 mt-1">Canceled</div>
                                </div>
                                <div className="bg-black/60 rounded-xl border border-orange-500/30 p-4 text-center">
                                    <div className="text-2xl font-black text-orange-400">{subscriptionSummary.mismatch}</div>
                                    <div className="text-[10px] uppercase tracking-wider text-gray-400 mt-1">Mismatch</div>
                                </div>
                                <div className="bg-black/60 rounded-xl border border-purple-500/30 p-4 text-center">
                                    <div className="text-2xl font-black text-purple-400">{subscriptionSummary.comped}</div>
                                    <div className="text-[10px] uppercase tracking-wider text-gray-400 mt-1">Comped</div>
                                </div>
                            </div>
                        )}

                        {/* Filter Tabs */}
                        <div className="flex items-center gap-2 flex-wrap">
                            {[
                                { id: 'all', label: 'All Users' },
                                { id: 'active', label: 'Active' },
                                { id: 'paying', label: 'Paying' },
                                { id: 'canceled', label: 'Canceled' },
                                { id: 'mismatch', label: 'Mismatch' },
                            ].map(({ id, label }) => (
                                <button
                                    key={id}
                                    onClick={() => setSubscriptionFilter(id as any)}
                                    className={cn(
                                        "px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all",
                                        subscriptionFilter === id
                                            ? "bg-accent-primary text-white"
                                            : "bg-black/40 text-gray-400 hover:text-white border border-white/10"
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                            <div className="flex-1" />
                            <input
                                type="text"
                                placeholder="Search by email..."
                                value={subscriptionSearch}
                                onChange={e => setSubscriptionSearch(e.target.value)}
                                className="px-4 py-2 bg-black/60 border border-white/20 rounded-lg text-xs text-white w-64 focus:border-accent-primary outline-none"
                            />
                            <button
                                onClick={fetchSubscriptionStatus}
                                disabled={subscriptionLoading}
                                className="px-4 py-2 bg-accent-primary/20 text-accent-primary rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-accent-primary/30 disabled:opacity-50"
                            >
                                {subscriptionLoading ? 'Loading...' : 'Refresh'}
                            </button>
                        </div>

                        {/* Users Table */}
                        {subscriptionLoading ? (
                            <div className="text-center py-12 text-gray-400">Loading subscription data from Stripe...</div>
                        ) : (
                            <div className="bg-black/60 rounded-2xl border border-white/10 overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs">
                                        <thead className="bg-black/40 text-gray-400 uppercase tracking-wider">
                                            <tr>
                                                <th className="px-4 py-3 text-left">Email</th>
                                                <th className="px-4 py-3 text-left">App Plan</th>
                                                <th className="px-4 py-3 text-left">Stripe Status</th>
                                                <th className="px-4 py-3 text-left">Price</th>
                                                <th className="px-4 py-3 text-left">Period End</th>
                                                <th className="px-4 py-3 text-left">Flags</th>
                                                <th className="px-4 py-3 text-left">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5">
                                            {subscriptionUsers
                                                .filter(u => {
                                                    if (subscriptionSearch && !u.email.toLowerCase().includes(subscriptionSearch.toLowerCase())) return false;
                                                    if (subscriptionFilter === 'active') return u.stripe_status === 'active' || u.stripe_status === 'trialing';
                                                    if (subscriptionFilter === 'canceled') return u.stripe_status === 'canceled' || u.stripe_cancel_at_period_end;
                                                    if (subscriptionFilter === 'paying') return (u.stripe_status === 'active' || u.stripe_status === 'trialing') && u.stripe_price_amount && u.stripe_price_amount > 0;
                                                    if (subscriptionFilter === 'mismatch') return u.is_mismatch;
                                                    return true;
                                                })
                                                .map(user => {
                                                    const planLabel = {
                                                        signal: 'Free',
                                                        soulmate: 'Zanmi+',
                                                        connect: 'Connect',
                                                        resonate: 'Resonate',
                                                    }[user.plan_id] || user.plan_id;

                                                    const statusColor = {
                                                        active: 'text-emerald-400',
                                                        trialing: 'text-blue-400',
                                                        past_due: 'text-yellow-400',
                                                        canceled: 'text-red-400',
                                                        unpaid: 'text-orange-400',
                                                    }[user.stripe_status || ''] || 'text-gray-500';

                                                    const isEditing = editingPlanUserId === user.id;

                                                    return (
                                                        <tr key={user.id} className="hover:bg-white/5">
                                                            <td className="px-4 py-3 font-medium text-white">{user.email}</td>
                                                            <td className="px-4 py-3">
                                                                <span className={cn(
                                                                    "px-2 py-1 rounded text-[10px] font-bold uppercase",
                                                                    user.plan_id === 'soulmate' || user.plan_id === 'connect' || user.plan_id === 'resonate'
                                                                        ? "bg-accent-primary/20 text-accent-primary"
                                                                        : "bg-gray-500/20 text-gray-400"
                                                                )}>
                                                                    {planLabel}
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <span className={cn("font-bold uppercase", statusColor)}>
                                                                    {user.stripe_status || 'none'}
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-300">
                                                                {user.stripe_price_amount ? (
                                                                    <>
                                                                        ${(user.stripe_price_amount / 100).toFixed(2)}/{user.stripe_price_interval === 'year' ? 'yr' : 'mo'}
                                                                    </>
                                                                ) : (
                                                                    <span className="text-gray-500">—</span>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-300">
                                                                {user.stripe_current_period_end ? (
                                                                    new Date(user.stripe_current_period_end).toLocaleDateString()
                                                                ) : (
                                                                    <span className="text-gray-500">—</span>
                                                                )}
                                                                {user.stripe_cancel_at_period_end && (
                                                                    <span className="ml-2 text-yellow-400 text-[10px]">⚠️ Canceling</span>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-3 space-x-1">
                                                                {user.is_comped && (
                                                                    <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded text-[10px] font-bold">
                                                                        Comped
                                                                    </span>
                                                                )}
                                                                {user.is_mismatch && (
                                                                    <span className="px-2 py-0.5 bg-orange-500/20 text-orange-400 rounded text-[10px] font-bold">
                                                                        Mismatch
                                                                    </span>
                                                                )}
                                                                {user.stripe_canceled_at && (
                                                                    <span className="text-gray-500 text-[10px]">
                                                                        Canceled {new Date(user.stripe_canceled_at).toLocaleDateString()}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                {isEditing ? (
                                                                    <div className="space-y-2 min-w-[200px]">
                                                                        {!editingPlanConfirmStep ? (
                                                                            <>
                                                                                <select
                                                                                    value={editingPlanValue}
                                                                                    onChange={e => setEditingPlanValue(e.target.value)}
                                                                                    className="w-full px-2 py-1 bg-black/80 border border-white/20 rounded text-xs text-white"
                                                                                >
                                                                                    <option value="signal">Free</option>
                                                                                    <option value="connect">Connect</option>
                                                                                    <option value="resonate">Resonate</option>
                                                                                    <option value="soulmate">Zanmi+</option>
                                                                                </select>
                                                                                <input
                                                                                    type="number"
                                                                                    placeholder="Credits (optional)"
                                                                                    value={editingPlanCredits}
                                                                                    onChange={e => setEditingPlanCredits(e.target.value)}
                                                                                    className="w-full px-2 py-1 bg-black/80 border border-white/20 rounded text-xs text-white"
                                                                                />
                                                                                <div className="flex gap-2">
                                                                                    <button
                                                                                        onClick={() => setEditingPlanConfirmStep(true)}
                                                                                        className="flex-1 px-2 py-1 bg-accent-primary/20 text-accent-primary rounded text-[10px] font-bold hover:bg-accent-primary/30"
                                                                                    >
                                                                                        Next
                                                                                    </button>
                                                                                    <button
                                                                                        onClick={() => {
                                                                                            setEditingPlanUserId(null);
                                                                                            setEditingPlanConfirmStep(false);
                                                                                            setEditingPlanUpdateStripe(false);
                                                                                        }}
                                                                                        className="flex-1 px-2 py-1 bg-gray-600/30 text-gray-400 rounded text-[10px] font-bold hover:bg-gray-600/50"
                                                                                    >
                                                                                        Cancel
                                                                                    </button>
                                                                                </div>
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <div className="text-[10px] text-gray-300 space-y-1">
                                                                                    <div>Change <strong className="text-white">{user.email}</strong> to <strong className="text-accent-primary">{
                                                                                        { signal: 'Free', connect: 'Connect', resonate: 'Resonate', soulmate: 'Zanmi+' }[editingPlanValue] || editingPlanValue
                                                                                    }</strong>?</div>
                                                                                    {editingPlanCredits && <div>Credits: <strong className="text-white">{editingPlanCredits}</strong></div>}
                                                                                </div>
                                                                                {editingPlanValue !== 'signal' && (
                                                                                    <label className="flex items-center gap-2 text-[10px] text-yellow-400 bg-yellow-500/10 border border-yellow-500/30 rounded p-2">
                                                                                        <input
                                                                                            type="checkbox"
                                                                                            checked={editingPlanUpdateStripe}
                                                                                            onChange={e => setEditingPlanUpdateStripe(e.target.checked)}
                                                                                            className="rounded"
                                                                                        />
                                                                                        <span>Also update Stripe (prorates & charges customer)</span>
                                                                                    </label>
                                                                                )}
                                                                                {editingPlanValue !== 'signal' && !editingPlanUpdateStripe && (
                                                                                    <div className="text-[10px] text-purple-400 bg-purple-500/10 border border-purple-500/30 rounded p-2">
                                                                                        User will be marked as <strong>Comped</strong> (no Stripe billing)
                                                                                    </div>
                                                                                )}
                                                                                <div className="flex gap-2">
                                                                                    <button
                                                                                        onClick={handleSavePlan}
                                                                                        disabled={editingPlanSaving}
                                                                                        className="flex-1 px-2 py-1 bg-emerald-500/20 text-emerald-400 rounded text-[10px] font-bold hover:bg-emerald-500/30 disabled:opacity-50"
                                                                                    >
                                                                                        {editingPlanSaving ? 'Saving...' : 'Confirm'}
                                                                                    </button>
                                                                                    <button
                                                                                        onClick={() => setEditingPlanConfirmStep(false)}
                                                                                        disabled={editingPlanSaving}
                                                                                        className="flex-1 px-2 py-1 bg-gray-600/30 text-gray-400 rounded text-[10px] font-bold hover:bg-gray-600/50 disabled:opacity-50"
                                                                                    >
                                                                                        Back
                                                                                    </button>
                                                                                </div>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    <button
                                                                        onClick={() => {
                                                                            setEditingPlanUserId(user.id);
                                                                            setEditingPlanValue(user.plan_id);
                                                                            setEditingPlanCredits('');
                                                                            setEditingPlanUpdateStripe(false);
                                                                            setEditingPlanConfirmStep(false);
                                                                        }}
                                                                        className="px-3 py-1 bg-accent-primary/10 text-accent-primary rounded text-[10px] font-bold hover:bg-accent-primary/20"
                                                                    >
                                                                        Edit Plan
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                        </tbody>
                                    </table>
                                </div>
                                {subscriptionUsers.length === 0 && !subscriptionLoading && (
                                    <div className="text-center py-12 text-gray-500">
                                        Click "Refresh" to load subscription data
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* ── SYSTEM TAB ──────────────────────────────────────────── */}
                {activeTab === 'system' && (
                    <div className="space-y-6">
                        {/* Free Tier Cost Optimization Control Center */}
                        <div className="bg-gradient-to-r from-emerald-950/40 via-bg-secondary/40 to-cyan-950/40 rounded-[2rem] border border-emerald-500/30 p-8 space-y-6 backdrop-blur-2xl shadow-2xl">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shadow-inner">
                                        <Zap size={22} className="text-emerald-400 animate-pulse" />
                                    </div>
                                    <div>
                                        <h3 className="font-display italic text-lg text-white font-bold flex items-center gap-2">
                                            <span>💰 Free Tier Cost & System Controls</span>
                                            <span className="text-[9px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-md uppercase">Live Expense Saver</span>
                                        </h3>
                                        <p className="text-[11px] text-text-muted">Control API quality, image quotas, and conversation caps to minimize costs on unpaid free users.</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    {costConfigSavedStatus && (
                                        <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-500/50 px-3 py-1.5 rounded-xl animate-in fade-in">
                                            {costConfigSavedStatus}
                                        </span>
                                    )}
                                    <button
                                        type="button"
                                        disabled={savingCostConfig}
                                        onClick={async () => {
                                            setSavingCostConfig(true);
                                            const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                            const res = await updateFreeUserCostConfig(freeCostConfig);
                                            setSavingCostConfig(false);
                                            if (res) {
                                                setCostConfigSavedStatus("✅ All Cost & System Controls Saved Successfully!");
                                            } else {
                                                setCostConfigSavedStatus("❌ Failed to save cost controls");
                                            }
                                            setTimeout(() => setCostConfigSavedStatus(null), 4000);
                                        }}
                                        className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                    >
                                        <Save size={14} />
                                        {savingCostConfig ? 'Saving...' : 'Save All Settings'}
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-2">
                                {/* 1. Image Quality Mode */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">🖼️ Image Quality & Cost</span>
                                        <span className={cn(
                                            "text-[9px] font-mono font-bold px-2 py-0.5 rounded",
                                            freeCostConfig.free_image_quality_mode === 'standard' ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-purple-500/20 text-purple-300 border border-purple-500/40"
                                        )}>
                                            {freeCostConfig.free_image_quality_mode === 'standard' ? '📉 85% Savings' : '✨ High Res'}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Standard mode renders 512x512 photos at 15 steps without 2-pass upscaling (slashes Novita/Fal API bill by 85%).
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_image_quality_mode: 'standard' as const };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_image_quality_mode: 'standard' });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("✅ Standard quality mode enabled (85% savings)");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer",
                                                freeCostConfig.free_image_quality_mode === 'standard'
                                                    ? "bg-emerald-500 text-black border-emerald-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            📉 512px
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_image_quality_mode: 'hd' as const };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_image_quality_mode: 'hd' });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("✨ HD quality mode enabled for free users");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer",
                                                freeCostConfig.free_image_quality_mode === 'hd'
                                                    ? "bg-purple-500 text-white border-purple-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            ✨ HD 1024px
                                        </button>
                                    </div>
                                </div>

                                {/* 2. Daily Free Image Limit */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">📸 Daily Image Cap</span>
                                        <span className="text-[9px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/40 px-2 py-0.5 rounded">
                                            {freeCostConfig.free_daily_image_limit === 0 ? 'Unlimited' : `${freeCostConfig.free_daily_image_limit} / day`}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Limit how many AI photos free Signal users can trigger per 24 hours. Prevents power users from generating dozens of images.
                                    </p>
                                    <select
                                        value={freeCostConfig.free_daily_image_limit}
                                        onChange={async (e) => {
                                            const limit = parseInt(e.target.value, 10);
                                            const updated = { ...freeCostConfig, free_daily_image_limit: limit };
                                            setFreeCostConfig(updated);
                                            setSavingCostConfig(true);
                                            const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                            await updateFreeUserCostConfig({ free_daily_image_limit: limit });
                                            setSavingCostConfig(false);
                                            setCostConfigSavedStatus(`✅ Daily free image limit set to ${limit === 0 ? 'Unlimited' : limit + '/day'}`);
                                            setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                        }}
                                        className="w-full bg-bg-secondary border border-white/10 focus:border-emerald-500/80 text-white text-xs font-bold rounded-xl px-3 py-2 outline-none cursor-pointer"
                                    >
                                        <option value={0}>Unlimited Free Images (0)</option>
                                        <option value={3}>3 Images / day</option>
                                        <option value={5}>5 Images / day (Recommended)</option>
                                        <option value={10}>10 Images / day</option>
                                        <option value={15}>15 Images / day</option>
                                    </select>
                                </div>

                                {/* 3. Lifetime Image Limit (Abuse Protection) */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">🛡️ Lifetime Image Cap</span>
                                        <span className="text-[9px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/40 px-2 py-0.5 rounded">
                                            {freeCostConfig.free_lifetime_image_limit === 0 ? 'Unlimited' : `${freeCostConfig.free_lifetime_image_limit} Max`}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Hard lifetime limit for free accounts across all days. Stops eternal free power users and forces conversion to Zanmi+.
                                    </p>
                                    <select
                                        value={freeCostConfig.free_lifetime_image_limit ?? 20}
                                        onChange={async (e) => {
                                            const limit = parseInt(e.target.value, 10);
                                            const updated = { ...freeCostConfig, free_lifetime_image_limit: limit };
                                            setFreeCostConfig(updated);
                                            setSavingCostConfig(true);
                                            const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                            await updateFreeUserCostConfig({ free_lifetime_image_limit: limit });
                                            setSavingCostConfig(false);
                                            setCostConfigSavedStatus(`✅ Lifetime free image cap set to ${limit === 0 ? 'Unlimited' : limit + ' total images'}`);
                                            setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                        }}
                                        className="w-full bg-bg-secondary border border-white/10 focus:border-emerald-500/80 text-white text-xs font-bold rounded-xl px-3 py-2 outline-none cursor-pointer"
                                    >
                                        <option value={0}>Unlimited (0)</option>
                                        <option value={10}>10 Total Photos Lifetime</option>
                                        <option value={20}>20 Total Photos Lifetime (Default)</option>
                                        <option value={30}>30 Total Photos Lifetime</option>
                                        <option value={50}>50 Total Photos Lifetime</option>
                                    </select>
                                </div>

                                {/* 3. Photo Cooldown Timer */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">⏱️ Photo Cooldown</span>
                                        <span className="text-[9px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded">
                                            {freeCostConfig.free_image_cooldown_seconds === 0 ? 'Off' : `${freeCostConfig.free_image_cooldown_seconds}s`}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Mandatory cooldown between photo requests. Shows soft timer banner asking users to wait or upgrade to Zanmi+.
                                    </p>
                                    <select
                                        value={freeCostConfig.free_image_cooldown_seconds ?? 120}
                                        onChange={async (e) => {
                                            const cooldown = parseInt(e.target.value, 10);
                                            const updated = { ...freeCostConfig, free_image_cooldown_seconds: cooldown };
                                            setFreeCostConfig(updated);
                                            setSavingCostConfig(true);
                                            const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                            await updateFreeUserCostConfig({ free_image_cooldown_seconds: cooldown });
                                            setSavingCostConfig(false);
                                            setCostConfigSavedStatus(`✅ Photo cooldown set to ${cooldown === 0 ? 'Disabled' : cooldown + ' seconds'}`);
                                            setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                        }}
                                        className="w-full bg-bg-secondary border border-white/10 focus:border-emerald-500/80 text-white text-xs font-bold rounded-xl px-3 py-2 outline-none cursor-pointer"
                                    >
                                        <option value={0}>Disabled (0s)</option>
                                        <option value={30}>30 Seconds</option>
                                        <option value={60}>1 Minute (60s)</option>
                                        <option value={120}>2 Minutes (120s - Default)</option>
                                        <option value={180}>3 Minutes (180s)</option>
                                        <option value={300}>5 Minutes (300s)</option>
                                    </select>
                                </div>

                                {/* 4. Daily Free Message Limit */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">💬 Daily Message Cap</span>
                                        <span className="text-[9px] font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2 py-0.5 rounded">
                                            {freeCostConfig.free_daily_message_limit === 0 ? 'Unlimited' : `${freeCostConfig.free_daily_message_limit} / day`}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Cap text messages per day for free users. Forces high-engagement users to upgrade to Zanmi+ for uninterrupted access.
                                    </p>
                                    <select
                                        value={freeCostConfig.free_daily_message_limit}
                                        onChange={async (e) => {
                                            const limit = parseInt(e.target.value, 10);
                                            const updated = { ...freeCostConfig, free_daily_message_limit: limit };
                                            setFreeCostConfig(updated);
                                            setSavingCostConfig(true);
                                            const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                            await updateFreeUserCostConfig({ free_daily_message_limit: limit });
                                            setSavingCostConfig(false);
                                            setCostConfigSavedStatus(`✅ Daily free message cap set to ${limit === 0 ? 'Unlimited' : limit + '/day'}`);
                                            setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                        }}
                                        className="w-full bg-bg-secondary border border-white/10 focus:border-emerald-500/80 text-white text-xs font-bold rounded-xl px-3 py-2 outline-none cursor-pointer"
                                    >
                                        <option value={0}>Unlimited Free Messages (0)</option>
                                        <option value={30}>30 Messages / day</option>
                                        <option value={50}>50 Messages / day</option>
                                        <option value={100}>100 Messages / day</option>
                                    </select>
                                </div>

                                {/* 5. Live WebRTC Voice Calls */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">🎙️ Live Voice Calls</span>
                                        <span className={cn(
                                            "text-[9px] font-mono font-bold px-2 py-0.5 rounded",
                                            !freeCostConfig.free_voice_calls_allowed ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                        )}>
                                            {!freeCostConfig.free_voice_calls_allowed ? '🔒 Zanmi+ Only' : '🔓 Free Calls On'}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        ElevenLabs WebRTC voice calls cost ~$0.25/min. Restricting voice calls prevents heavy API bills from non-subscribers.
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_voice_calls_allowed: false };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_voice_calls_allowed: false });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("✅ Voice calls locked to Zanmi+ paid members");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-2 rounded-xl text-[9.5px] font-black uppercase tracking-wider border transition-all cursor-pointer text-center",
                                                !freeCostConfig.free_voice_calls_allowed
                                                    ? "bg-amber-500 text-black border-amber-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            🔒 Lock Calls
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_voice_calls_allowed: true };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_voice_calls_allowed: true });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("🔓 Voice calls allowed for free users");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-2 rounded-xl text-[9.5px] font-black uppercase tracking-wider border transition-all cursor-pointer text-center",
                                                freeCostConfig.free_voice_calls_allowed
                                                    ? "bg-emerald-500 text-black border-emerald-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            🔓 Allow Calls
                                        </button>
                                    </div>
                                </div>

                                {/* Novita.ai for Free Users Control */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">⚡ Novita.ai for Free Users</span>
                                        <span className={cn(
                                            "text-[9px] font-mono font-bold px-2 py-0.5 rounded",
                                            !freeCostConfig.free_novita_allowed ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                        )}>
                                            {!freeCostConfig.free_novita_allowed ? '🔒 Novita Disabled for Free' : '🔓 Novita Free On'}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Enable or disable Novita.ai GPU rendering for free Signal users. Disabling Novita slashes GPU costs by routing free accounts to standard engines.
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_novita_allowed: false };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_novita_allowed: false });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("✅ Novita.ai disabled for free users (GPU cost saved)");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-2 rounded-xl text-[9.5px] font-black uppercase tracking-wider border transition-all cursor-pointer text-center",
                                                !freeCostConfig.free_novita_allowed
                                                    ? "bg-amber-500 text-black border-amber-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            🚫 Disable Novita
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_novita_allowed: true };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_novita_allowed: true });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("⚡ Novita.ai enabled for free users");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-2 rounded-xl text-[9.5px] font-black uppercase tracking-wider border transition-all cursor-pointer text-center",
                                                freeCostConfig.free_novita_allowed
                                                    ? "bg-emerald-500 text-black border-emerald-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            ⚡ Enable Novita
                                        </button>
                                    </div>

                                    {/* Explicit Novita Photo Limit Dropdown */}
                                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                                        <label className="text-[9px] font-bold text-text-secondary uppercase tracking-widest block">
                                            Explicit Novita Photo Cap / Free User
                                        </label>
                                        <select
                                            value={freeCostConfig.free_novita_explicit_image_limit ?? 1}
                                            onChange={async (e) => {
                                                const limit = parseInt(e.target.value, 10);
                                                const updated = { ...freeCostConfig, free_novita_explicit_image_limit: limit };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_novita_explicit_image_limit: limit });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus(`✅ Explicit Novita cap set to ${limit === 0 ? 'Unlimited' : limit + ' photo(s) then auto-disabled'}`);
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className="w-full bg-bg-secondary border border-white/10 focus:border-emerald-500/80 text-white text-xs font-bold rounded-xl px-3 py-2 outline-none cursor-pointer"
                                        >
                                            <option value={1}>1 Explicit Photo (Teaser Then Auto-Disabled)</option>
                                            <option value={2}>2 Explicit Photos per Free Account</option>
                                            <option value={3}>3 Explicit Photos per Free Account</option>
                                            <option value={5}>5 Explicit Photos per Free Account</option>
                                            <option value={0}>Unlimited Explicit Novita Photos (Until Master Off)</option>
                                        </select>
                                    </div>
                                </div>

                                {/* 6. Intimacy Phase Advancement Cap */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">💖 Intimacy Phase Cap</span>
                                        <span className="text-[9px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded">
                                            Phase {freeCostConfig.free_max_intimacy_phase ?? 3} Max
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Cap intimacy phase advancement for free users (e.g. Phase 2 Heartbeat or Phase 3 Devotion). Forces conversion for Phase 4 Soulmate.
                                    </p>
                                    <select
                                        value={freeCostConfig.free_max_intimacy_phase ?? 3}
                                        onChange={async (e) => {
                                            const phase = parseInt(e.target.value, 10);
                                            const updated = { ...freeCostConfig, free_max_intimacy_phase: phase };
                                            setFreeCostConfig(updated);
                                            setSavingCostConfig(true);
                                            const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                            await updateFreeUserCostConfig({ free_max_intimacy_phase: phase });
                                            setSavingCostConfig(false);
                                            setCostConfigSavedStatus(`✅ Free intimacy phase cap set to Phase ${phase}`);
                                            setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                        }}
                                        className="w-full bg-bg-secondary border border-white/10 focus:border-emerald-500/80 text-white text-xs font-bold rounded-xl px-3 py-2 outline-none cursor-pointer"
                                    >
                                        <option value={1}>Phase 1: Spark (Strict Limit)</option>
                                        <option value={2}>Phase 2: Heartbeat</option>
                                        <option value={3}>Phase 3: Devotion (Default - Recommended)</option>
                                        <option value={4}>Phase 4: Soulmate (No Cap)</option>
                                    </select>
                                </div>

                                {/* 7. Explicit Adult Erotica Text Gating */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">🔞 Adult Erotica Text</span>
                                        <span className={cn(
                                            "text-[9px] font-mono font-bold px-2 py-0.5 rounded",
                                            freeCostConfig.free_explicit_text_allowed ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-purple-500/20 text-purple-300 border border-purple-500/40"
                                        )}>
                                            {freeCostConfig.free_explicit_text_allowed ? '🔓 Uncensored Text' : '🔒 Zanmi+ Only'}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        When locked, companion playfully teases and prompts user to upgrade when explicit sexual acts are requested in text.
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_explicit_text_allowed: true };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_explicit_text_allowed: true });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("✅ Adult text erotica unlocked for free users");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-2 rounded-xl text-[9.5px] font-black uppercase tracking-wider border transition-all cursor-pointer text-center",
                                                freeCostConfig.free_explicit_text_allowed
                                                    ? "bg-emerald-500 text-black border-emerald-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            🔓 Free Adult Text
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_explicit_text_allowed: false };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_explicit_text_allowed: false });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("🔒 Explicit adult text locked to Zanmi+");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-2 rounded-xl text-[9.5px] font-black uppercase tracking-wider border transition-all cursor-pointer text-center",
                                                !freeCostConfig.free_explicit_text_allowed
                                                    ? "bg-purple-500 text-white border-purple-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            🔒 Lock Erotica
                                        </button>
                                    </div>
                                </div>

                                {/* 8. Custom Avatar Photo Upload Gating */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">📸 Custom Avatars</span>
                                        <span className={cn(
                                            "text-[9px] font-mono font-bold px-2 py-0.5 rounded",
                                            !freeCostConfig.free_custom_avatar_allowed ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                        )}>
                                            {!freeCostConfig.free_custom_avatar_allowed ? '🔒 Zanmi+ Only' : '🔓 Free Uploads'}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Control whether free Signal users can upload custom photos to customize their companion's visual identity.
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_custom_avatar_allowed: false };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_custom_avatar_allowed: false });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("✅ Custom avatar uploads locked to Zanmi+ subscribers");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-2 rounded-xl text-[9.5px] font-black uppercase tracking-wider border transition-all cursor-pointer text-center",
                                                !freeCostConfig.free_custom_avatar_allowed
                                                    ? "bg-amber-500 text-black border-amber-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            🔒 Lock Uploads
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_custom_avatar_allowed: true };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_custom_avatar_allowed: true });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("🔓 Custom avatar uploads allowed for free users");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2 px-2 rounded-xl text-[9.5px] font-black uppercase tracking-wider border transition-all cursor-pointer text-center",
                                                freeCostConfig.free_custom_avatar_allowed
                                                    ? "bg-emerald-500 text-black border-emerald-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            🔓 Allow Uploads
                                        </button>
                                    </div>
                                </div>

                                {/* 5. AI Video Generation Gating */}
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3 sm:col-span-2 lg:col-span-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                                            <span>🎬 AI Video Moment Access</span>
                                            <span className="text-[9px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">Save ~$0.10/video</span>
                                        </span>
                                        <span className={cn(
                                            "text-[9px] font-mono font-bold px-2.5 py-0.5 rounded",
                                            !freeCostConfig.free_video_allowed ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                        )}>
                                            {!freeCostConfig.free_video_allowed ? '🔒 Locked for Free Users (Default)' : '🔓 Allowed for Free Users'}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        When locked, video requests from free users fall back to a still photo + Video Locked upgrade card. Paid Zanmi+ subscribers always get full AI video animation.
                                    </p>
                                    <div className="flex flex-col sm:flex-row gap-3 pt-1">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_video_allowed: false };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_video_allowed: false });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("✅ AI Video Moments locked to Zanmi+ paid members");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer flex-1 flex items-center justify-center gap-2",
                                                !freeCostConfig.free_video_allowed
                                                    ? "bg-amber-500 text-black border-amber-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            <span>🔒 Lock AI Video for Free Users (Fallback to Photo + Upgrade Card)</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const updated = { ...freeCostConfig, free_video_allowed: true };
                                                setFreeCostConfig(updated);
                                                setSavingCostConfig(true);
                                                const { updateFreeUserCostConfig } = await import('@/actions/admin');
                                                await updateFreeUserCostConfig({ free_video_allowed: true });
                                                setSavingCostConfig(false);
                                                setCostConfigSavedStatus("🔓 AI Video Moments enabled for all users");
                                                setTimeout(() => setCostConfigSavedStatus(null), 3000);
                                            }}
                                            className={cn(
                                                "py-2.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer flex-1 flex items-center justify-center gap-2",
                                                freeCostConfig.free_video_allowed
                                                    ? "bg-emerald-500 text-black border-emerald-400 font-bold shadow-lg"
                                                    : "bg-white/5 text-text-muted border-white/10 hover:bg-white/10"
                                            )}
                                        >
                                            <span>🔓 Allow AI Video for Free Users</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 🎨 AI Image Generation & Aesthetic Settings */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/10 p-8 space-y-6 backdrop-blur-2xl mb-6">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                                        <Sparkles size={18} className="text-purple-400 animate-pulse" />
                                    </div>
                                    <div>
                                        <h3 className="font-display italic text-lg text-white">📸 Category #6: Photo & Art Style Customization Controls</h3>
                                        <p className="text-[10px] text-text-muted uppercase tracking-widest font-mono">Global Art Style Profiles & Rendering Parameters</p>
                                    </div>
                                </div>
                                {enginesSaveStatus && (
                                    <div className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold animate-fadeIn">
                                        {enginesSaveStatus}
                                    </div>
                                )}
                            </div>

                            {/* Global Art Style Customization */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">🎯 Engine Architecture Routing</span>
                                        <span className="text-[9px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/40 px-2.5 py-0.5 rounded uppercase font-bold">
                                            AUTOMATIC ROUTING
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Free tier users automatically route to Fal.ai (Flux). Paid & Admin users use Fal.ai (Flux) for standard scenes and Novita AI for explicit requests.
                                    </p>
                                </div>

                                <div className="bg-black/30 rounded-2xl border border-white/10 p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-white uppercase tracking-wider">🎨 Global Aesthetic Mode</span>
                                        <span className="text-[9px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded uppercase font-bold">
                                            PHOTOREALISTIC 35MM
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted leading-relaxed">
                                        Global art style rendering profile applied across all companion photo generations and 50 visual categories.
                                    </p>
                                    <select
                                        defaultValue="photorealistic"
                                        className="w-full bg-bg-secondary border border-white/10 focus:border-emerald-500/80 text-white text-xs font-bold rounded-xl px-4 py-2.5 outline-none cursor-pointer"
                                    >
                                        <option value="photorealistic">📸 Photorealistic 35mm DSLR (Natural Lighting)</option>
                                        <option value="polaroid">🎞️ Vintage 90s Polaroid (Warm Grain)</option>
                                        <option value="cinematic">🎬 Cinematic Film (Dramatic Lighting & Bokeh)</option>
                                        <option value="anime">🎨 Anime Concept Art (Vibrant Illustration)</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <ImageWalletsPanel
                            snap={imageCredits}
                            summary={walletsSummary}
                            onRefresh={refreshImageCredits}
                            refreshing={refreshingImageCredits}
                        />

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {/* Novita Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                                        <Zap size={18} className="text-emerald-400 animate-pulse" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">NovitaAI</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Image Pipeline (Base)</p>
                                    </div>
                                </div>
                                <button onClick={refreshNovita} className="text-text-muted hover:text-white transition-colors">
                                    <RefreshCw size={14} className={refreshingNovita ? 'animate-spin' : ''} />
                                </button>
                            </div>
                            <div className="space-y-4 pt-2">
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">API Status</span>
                                    <span className={cn("flex items-center gap-1.5 text-xs font-bold", providerTelemetry?.novita?.success ? 'text-emerald-400' : 'text-danger')}>
                                        {providerTelemetry?.novita?.success ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                                        {providerTelemetry?.novita?.success ? 'Healthy' : providerTelemetry?.novita?.error || 'Offline'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Usage Balance</span>
                                    <span className="text-sm font-bold text-white">{providerTelemetry?.novita?.balance || '—'}</span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Photo credits</span>
                                    <span className={cn("text-xs font-bold", imageWalletHint(imageCredits, 'novita').tone === 'empty' ? 'text-rose-300' : imageWalletHint(imageCredits, 'novita').tone === 'low' ? 'text-amber-300' : 'text-emerald-300')}>
                                        {imageWalletHint(imageCredits, 'novita').text}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3">
                                    <span className="text-xs text-text-muted">Expiration</span>
                                    <span className="text-xs text-text-secondary">{providerTelemetry?.novita?.expiration || 'None'}</span>
                                </div>
                            </div>
                        </div>

                        {/* Fal.ai Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                                        <Zap size={18} className="text-orange-400" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">Fal.ai / Flux</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Premium Visuals (PuLID)</p>
                                    </div>
                                </div>
                                <button onClick={refreshNovita} className="text-text-muted hover:text-white transition-colors">
                                    <RefreshCw size={14} className={refreshingNovita ? 'animate-spin' : ''} />
                                </button>
                            </div>
                            <div className="space-y-4 pt-2">
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">API Status</span>
                                    <span className={cn("flex items-center gap-1.5 text-xs font-bold", providerTelemetry?.fal?.success ? 'text-emerald-400' : 'text-danger')}>
                                        {providerTelemetry?.fal?.success ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                                        {providerTelemetry?.fal?.success ? 'Healthy' : providerTelemetry?.fal?.error || 'Offline'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Usage Balance</span>
                                    <span className="text-sm font-bold text-white">{providerTelemetry?.fal?.balance || '—'}</span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Photo credits</span>
                                    <span className={cn("text-xs font-bold", imageWalletHint(imageCredits, 'fal').tone === 'empty' ? 'text-rose-300' : imageWalletHint(imageCredits, 'fal').tone === 'low' ? 'text-amber-300' : 'text-emerald-300')}>
                                        {imageWalletHint(imageCredits, 'fal').text}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3">
                                    <span className="text-xs text-text-muted">Expiration</span>
                                    <span className="text-xs text-text-secondary">{providerTelemetry?.fal?.expiration || 'None'}</span>
                                </div>
                            </div>
                        </div>

                        {/* ElevenLabs Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center">
                                        <Zap size={18} className="text-pink-400" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">ElevenLabs</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Voice Synthesis</p>
                                    </div>
                                </div>
                                <button onClick={refreshNovita} className="text-text-muted hover:text-white transition-colors">
                                    <RefreshCw size={14} className={refreshingNovita ? 'animate-spin' : ''} />
                                </button>
                            </div>
                            <div className="space-y-4 pt-2">
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">API Status</span>
                                    <span className={cn("flex items-center gap-1.5 text-xs font-bold", providerTelemetry?.elevenlabs?.success ? 'text-emerald-400' : 'text-danger')}>
                                        {providerTelemetry?.elevenlabs?.success ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                                        {providerTelemetry?.elevenlabs?.success ? 'Healthy' : providerTelemetry?.elevenlabs?.error || 'Offline'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Remaining Quota</span>
                                    <span className="text-sm font-bold text-white">{providerTelemetry?.elevenlabs?.balance || '—'}</span>
                                </div>
                                <div className="flex justify-between items-center py-3">
                                    <span className="text-xs text-text-muted">Cycle Reset</span>
                                    <span className="text-xs text-text-secondary">{providerTelemetry?.elevenlabs?.expiration || '—'}</span>
                                </div>
                            </div>
                        </div>

                        {/* Gemini Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                                        <Zap size={18} className="text-blue-400" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">Google Gemini</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Base LLM Engine</p>
                                    </div>
                                </div>
                                <button onClick={refreshNovita} className="text-text-muted hover:text-white transition-colors">
                                    <RefreshCw size={14} className={refreshingNovita ? 'animate-spin' : ''} />
                                </button>
                            </div>
                            <div className="space-y-4 pt-2">
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">API Status</span>
                                    <span className={cn("flex items-center gap-1.5 text-xs font-bold", providerTelemetry?.gemini?.success ? 'text-emerald-400' : 'text-danger')}>
                                        {providerTelemetry?.gemini?.success ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                                        {providerTelemetry?.gemini?.success ? 'Healthy' : providerTelemetry?.gemini?.error || 'Offline'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Billing Account</span>
                                    <span className="text-sm font-bold text-white">{providerTelemetry?.gemini?.balance || '—'}</span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Photo credits</span>
                                    <span className={cn("text-xs font-bold", imageWalletHint(imageCredits, 'gemini').tone === 'empty' ? 'text-rose-300' : imageWalletHint(imageCredits, 'gemini').tone === 'low' ? 'text-amber-300' : 'text-emerald-300')}>
                                        {imageWalletHint(imageCredits, 'gemini').text}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3">
                                    <span className="text-xs text-text-muted">Expiration</span>
                                    <span className="text-xs text-text-secondary">{providerTelemetry?.gemini?.expiration || 'None'}</span>
                                </div>
                            </div>
                        </div>

                        {/* OpenAI Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                                        <Zap size={18} className="text-violet-400" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">OpenAI</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Audio Stream & Fallback</p>
                                    </div>
                                </div>
                                <button onClick={refreshNovita} className="text-text-muted hover:text-white transition-colors">
                                    <RefreshCw size={14} className={refreshingNovita ? 'animate-spin' : ''} />
                                </button>
                            </div>
                            <div className="space-y-4 pt-2">
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">API Status</span>
                                    <span className={cn("flex items-center gap-1.5 text-xs font-bold", providerTelemetry?.openai?.success ? 'text-emerald-400' : 'text-danger')}>
                                        {providerTelemetry?.openai?.success ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                                        {providerTelemetry?.openai?.success ? 'Healthy' : providerTelemetry?.openai?.error || 'Offline'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Usage Balance</span>
                                    <span className="text-sm font-bold text-white">{providerTelemetry?.openai?.balance || '—'}</span>
                                </div>
                                <div className="flex justify-between items-center py-3">
                                    <span className="text-xs text-text-muted">Expiration</span>
                                    <span className="text-xs text-text-secondary">{providerTelemetry?.openai?.expiration || 'None'}</span>
                                </div>
                            </div>
                        </div>

                        {/* OpenRouter Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center">
                                        <Zap size={18} className="text-teal-400" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">OpenRouter</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Dolphin Expander</p>
                                    </div>
                                </div>
                                <button onClick={refreshNovita} className="text-text-muted hover:text-white transition-colors">
                                    <RefreshCw size={14} className={refreshingNovita ? 'animate-spin' : ''} />
                                </button>
                            </div>
                            <div className="space-y-4 pt-2">
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">API Status</span>
                                    <span className={cn("flex items-center gap-1.5 text-xs font-bold", providerTelemetry?.openrouter?.success ? 'text-emerald-400' : 'text-danger')}>
                                        {providerTelemetry?.openrouter?.success ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                                        {providerTelemetry?.openrouter?.success ? 'Healthy' : providerTelemetry?.openrouter?.error || 'Offline'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Usage Balance</span>
                                    <span className="text-sm font-bold text-white">{providerTelemetry?.openrouter?.balance || '—'}</span>
                                </div>
                                <div className="flex justify-between items-center py-3">
                                    <span className="text-xs text-text-muted">Expiration</span>
                                    <span className="text-xs text-text-secondary">{providerTelemetry?.openrouter?.expiration || 'None'}</span>
                                </div>
                            </div>
                        </div>

                        {/* Message Stats Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center">
                                    <Database size={18} className="text-accent-primary" />
                                </div>
                                <div>
                                    <p className="font-display italic text-md text-white">Database Stats</p>
                                    <p className="text-[9px] text-text-muted uppercase tracking-widest">Active row distribution</p>
                                </div>
                            </div>
                            <div className="space-y-4 pt-2">
                                {[
                                    { label: 'Total Users', value: stats?.totalUsers?.toLocaleString() },
                                    { label: 'Active This Week', value: stats?.activeThisWeek?.toLocaleString() },
                                    { label: 'Messages Today', value: stats?.messagesToday?.toLocaleString() },
                                    { label: 'Total Messages', value: stats?.totalMessages?.toLocaleString() },
                                ].map(s => (
                                    <div key={s.label} className="flex justify-between items-center py-3 border-b border-white/5 last:border-0">
                                        <span className="text-xs text-text-muted">{s.label}</span>
                                        <span className="text-sm font-bold text-white">{s.value ?? '—'}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* AI Provider Config Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                                    <MessageSquare size={18} className="text-indigo-400" />
                                </div>
                                <div>
                                    <p className="font-display italic text-md text-white">AI Provider Routing</p>
                                    <p className="text-[9px] text-text-muted uppercase tracking-widest">Model and system override</p>
                                </div>
                            </div>
                            <div className="space-y-4 pt-2">
                                <div className="flex justify-between items-start py-3 border-b border-white/5">
                                    <div className="pr-4">
                                        <span className="text-xs font-semibold block text-white">Dolphin Uncensored</span>
                                        <span className="text-[10px] text-text-muted">Routes intimate / explicit dialogue to uncensored Dolphin 72B LLM</span>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 mt-1">
                                        <input
                                            type="checkbox"
                                            checked={useDolphin}
                                            onChange={(e) => toggleDolphin(e.target.checked)}
                                            className="sr-only peer"
                                        />
                                        <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent-primary"></div>
                                    </label>
                                </div>
                                <div className="flex justify-between items-center py-3 border-b border-white/5">
                                    <span className="text-xs text-text-muted">Chat Hierarchy</span>
                                    <span className="text-xs font-mono text-accent-primary">
                                        1st: Dolphin 72B · 2nd: Novita · 3rd: Gemini
                                    </span>
                                </div>
                                <div className="pt-3 flex flex-col gap-2">
                                    <span className="text-xs font-semibold block text-white">Preferred NSFW Image Engine</span>
                                    <span className="text-[10px] text-text-muted mb-1">Changes the primary engine for uncensored image testing</span>
                                    <select
                                        value={preferredNsfwEngine}
                                        onChange={(e) => handleUpdateNsfwEngine(e.target.value as any)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-primary cursor-pointer font-sans"
                                    >
                                        <option value="novita">Novita AI (Realistic Vision v5.1/v6.0 & epiCRealism - Photorealism)</option>
                                        <option value="runpod">RunPod (Pony V6 XL / CyberRealistic / RealitiesEdge)</option>
                                        <option value="segmind">Segmind (Realistic Vision v5.1 / SDXL)</option>
                                        <option value="modelslab">ModelsLab (CyberRealistic / Pony XL / URPM)</option>
                                        <option value="deepinfra">DeepInfra (FLUX-1-schnell / Juggernaut-Flux - Ultra-Fast)</option>
                                        <option value="civitai">Civitai API (Community Checkpoints)</option>
                                        <option value="prodia">Prodia SDXL (High-Speed Renderer)</option>
                                        <option value="fal">Fal.ai (PuLID Face-Lock / Censored Fallback)</option>
                                    </select>
                                </div>
                                <div className="pt-2 flex flex-col gap-2">
                                    <span className="text-xs font-semibold block text-white">Novita Checkpoint Priority</span>
                                    <span className="text-[10px] text-text-muted mb-1">Active uncensored checkpoint priority for Novita AI generation</span>
                                    <select
                                        value={preferredNovitaModel}
                                        onChange={(e) => handleUpdateNovitaModel(e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-primary cursor-pointer font-sans"
                                    >
                                        <option value="photorealism_stack">Realistic Vision v5.1 + epiCRealism Cascade (Recommended)</option>
                                        <option value="realistic_vision_v51">Realistic Vision v5.1 VAE (SD 1.5 - Best Anatomy & Photorealism)</option>
                                        <option value="epicrealism">epiCRealism Natural Sin (SD 1.5 - Skin Realism & Lighting)</option>
                                        <option value="realistic_vision_v60">Realistic Vision v6.0 B1 VAE (SD 1.5 - High Detail Photorealism)</option>
                                        <option value="epicrealism_xl">epiCRealism XL v1.0 (SDXL Photorealism)</option>
                                        <option value="pony">Pony Diffusion V6 XL (SDXL Stylized / Anime Fallback)</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* ElevenLabs Voice & Agent Settings Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl md:col-span-2 lg:col-span-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                                        <Volume2 size={18} className="text-rose-400" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">ElevenLabs Voice & Agent Controls</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Real-time Model & Voice ID overrides</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={handleSaveElevenLabsConfig} 
                                    disabled={elevenLabsSaving}
                                    className="px-5 py-2 bg-accent-primary hover:bg-accent-primary/85 disabled:opacity-50 text-[9px] font-black uppercase tracking-widest rounded-xl text-white transition-colors self-start sm:self-auto cursor-pointer"
                                >
                                    {elevenLabsSaving ? 'Saving...' : 'Save Voice Config'}
                                </button>
                            </div>

                            {elevenLabsStatusMsg && (
                                <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-4 py-2 rounded-xl">
                                    {elevenLabsStatusMsg}
                                </p>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                                <div className="space-y-1.5">
                                    <span className="text-xs font-semibold block text-white">Voice Model Engine</span>
                                    <span className="text-[10px] text-text-muted mb-1 block">Selects ElevenLabs TTS model for latency vs realism</span>
                                    <select
                                        value={elevenLabsModel}
                                        onChange={(e) => setElevenLabsModel(e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-primary cursor-pointer font-sans"
                                    >
                                        <option value="eleven_turbo_v2_5">Eleven Turbo v2.5 (Recommended — High Quality & Low Latency)</option>
                                        <option value="eleven_multilingual_v2">Eleven Multilingual v2 (Maximum Emotional Expression & Realism)</option>
                                        <option value="eleven_flash_v2_5">Eleven Flash v2.5 (Ultra Low-Latency Streaming)</option>
                                        <option value="eleven_monolingual_v1">Eleven Monolingual v1 (Classic English)</option>
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-xs font-semibold block text-white">Conversational Agent ID</span>
                                    <span className="text-[10px] text-text-muted mb-1 block">ID from ElevenLabs ConvAI Dashboard for WebRTC calls</span>
                                    <input
                                        type="text"
                                        placeholder="e.g. agent_abc123xyz"
                                        value={elevenLabsAgentId}
                                        onChange={(e) => setElevenLabsAgentId(e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-primary font-mono"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-xs font-semibold block text-white">Female Voice ID Override</span>
                                    <span className="text-[10px] text-text-muted mb-1 block">Leave empty to use default regional voice (Jessica / Lily)</span>
                                    <input
                                        type="text"
                                        placeholder="e.g. cgSgspJ2msm6clMCkdW9"
                                        value={elevenLabsVoiceFemale}
                                        onChange={(e) => setElevenLabsVoiceFemale(e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-primary font-mono"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-xs font-semibold block text-white">Male Voice ID Override</span>
                                    <span className="text-[10px] text-text-muted mb-1 block">Leave empty to use default regional voice (Brian / Callum)</span>
                                    <input
                                        type="text"
                                        placeholder="e.g. nPczCjzI2devNBz1zQrb"
                                        value={elevenLabsVoiceMale}
                                        onChange={(e) => setElevenLabsVoiceMale(e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-primary font-mono"
                                    />
                                </div>
                            </div>

                            {/* Voice Mood & Delivery Preset Quick Select */}
                            <div className="pt-4 border-t border-white/5 space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <span className="text-xs font-semibold block text-white">Voice Mood & Expression Presets</span>
                                        <span className="text-[10px] text-text-muted">Instantly set speed, emotional stability, and style exaggeration</span>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => applyVoicePreset('auto')}
                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                                                elevenLabsPreset === 'auto' || elevenLabsPreset === 'adaptive'
                                                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                                                    : 'bg-white/10 hover:bg-white/20 text-white'
                                            }`}
                                        >
                                            ✦ Auto-Adaptive Relationship Engine (Slow & Tender Default)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyVoicePreset('intimate')}
                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                                                elevenLabsPreset === 'intimate'
                                                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                                                    : 'bg-white/5 hover:bg-white/10 text-white/70'
                                            }`}
                                        >
                                            Soft & Intimate
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyVoicePreset('slow_tender')}
                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                                                elevenLabsPreset === 'slow_tender'
                                                    ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20'
                                                    : 'bg-white/5 hover:bg-white/10 text-white/70'
                                            }`}
                                        >
                                            Slow & Tender
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyVoicePreset('happy')}
                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                                                elevenLabsPreset === 'happy'
                                                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                                                    : 'bg-white/5 hover:bg-white/10 text-white/70'
                                            }`}
                                        >
                                            Happy & Warm
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyVoicePreset('excited')}
                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                                                elevenLabsPreset === 'excited'
                                                    ? 'bg-purple-500 text-white shadow-md shadow-purple-500/20'
                                                    : 'bg-white/5 hover:bg-white/10 text-white/70'
                                            }`}
                                        >
                                            Excited & Playful
                                        </button>
                                    </div>
                                </div>

                                {/* Fine-Tuning Sliders */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-2 bg-black/20 p-5 rounded-2xl border border-white/5">
                                    <div className="space-y-1.5">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-white">Pace / Speed</span>
                                            <span className="font-mono text-accent-primary">{elevenLabsSpeed.toFixed(2)}x</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0.70"
                                            max="1.25"
                                            step="0.01"
                                            value={elevenLabsSpeed}
                                            onChange={(e) => {
                                                setElevenLabsSpeed(parseFloat(e.target.value));
                                                setElevenLabsPreset('custom');
                                            }}
                                            className="w-full accent-accent-primary cursor-pointer"
                                        />
                                        <div className="flex justify-between text-[9px] text-text-muted">
                                            <span>Slow (0.7x)</span>
                                            <span>Normal (1.0x)</span>
                                            <span>Fast (1.25x)</span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-white">Stability / Expressiveness</span>
                                            <span className="font-mono text-accent-primary">{elevenLabsStability.toFixed(2)}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0.10"
                                            max="0.95"
                                            step="0.01"
                                            value={elevenLabsStability}
                                            onChange={(e) => {
                                                setElevenLabsStability(parseFloat(e.target.value));
                                                setElevenLabsPreset('custom');
                                            }}
                                            className="w-full accent-accent-primary cursor-pointer"
                                        />
                                        <div className="flex justify-between text-[9px] text-text-muted">
                                            <span>Expressive (0.1)</span>
                                            <span>Balanced</span>
                                            <span>Monotone (0.9)</span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-white">Style Exaggeration</span>
                                            <span className="font-mono text-accent-primary">{elevenLabsStyle.toFixed(2)}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0.00"
                                            max="0.85"
                                            step="0.01"
                                            value={elevenLabsStyle}
                                            onChange={(e) => {
                                                setElevenLabsStyle(parseFloat(e.target.value));
                                                setElevenLabsPreset('custom');
                                            }}
                                            className="w-full accent-accent-primary cursor-pointer"
                                        />
                                        <div className="flex justify-between text-[9px] text-text-muted">
                                            <span>Calm (0.0)</span>
                                            <span>Happy/Excited (0.85)</span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-white">Voice Fidelity</span>
                                            <span className="font-mono text-accent-primary">{elevenLabsSimilarity.toFixed(2)}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0.50"
                                            max="1.00"
                                            step="0.01"
                                            value={elevenLabsSimilarity}
                                            onChange={(e) => {
                                                setElevenLabsSimilarity(parseFloat(e.target.value));
                                                setElevenLabsPreset('custom');
                                            }}
                                            className="w-full accent-accent-primary cursor-pointer"
                                        />
                                        <div className="flex justify-between text-[9px] text-text-muted">
                                            <span>Dynamic (0.5)</span>
                                            <span>Exact Voice (1.0)</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Temporary Premium Settings Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl md:col-span-2 lg:col-span-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                                        <Crown size={18} className="text-amber-400 animate-pulse" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">Temporary Global Premium</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Active sandbox override</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={handleSaveTempPremium} 
                                    disabled={tempPremiumSaving}
                                    className="px-5 py-2 bg-accent-primary hover:bg-accent-primary/85 disabled:opacity-50 text-[9px] font-black uppercase tracking-widest rounded-xl text-white transition-colors self-start sm:self-auto"
                                >
                                    {tempPremiumSaving ? 'Saving...' : 'Save Settings'}
                                </button>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                                <div className="flex justify-between items-center py-3 border-b md:border-b-0 border-white/5">
                                    <div>
                                        <span className="text-xs font-semibold block text-white">Enable Premium Access Override</span>
                                        <span className="text-[10px] text-text-muted">Temporarily bypass plan checking and unlock all features</span>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 ml-3">
                                        <input
                                            type="checkbox"
                                            checked={tempPremiumEnabled}
                                            onChange={(e) => setTempPremiumEnabled(e.target.checked)}
                                            className="sr-only peer"
                                        />
                                        <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent-primary"></div>
                                    </label>
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-text-secondary block">Expiration Date</span>
                                    <input
                                        type="datetime-local"
                                        value={tempPremiumExpires}
                                        onChange={(e) => setTempPremiumExpires(e.target.value)}
                                        className="w-full bg-bg-primary border border-white/5 rounded-xl px-4 py-2 text-xs outline-none focus:border-accent-primary/60 text-white"
                                    />
                                </div>
                            </div>
                            {tempPremiumStatusMsg && (
                                <div className="text-[10px] text-accent-primary font-bold text-center animate-fadeIn bg-accent-primary/10 border border-accent-primary/20 py-2 rounded-xl mt-2">
                                    {tempPremiumStatusMsg}
                                </div>
                            )}
                        </div>

                        {/* Maintenance Mode Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl md:col-span-2 lg:col-span-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                                        <AlertCircle size={18} className="text-red-400" />
                                    </div>
                                    <div>
                                        <p className="font-display italic text-md text-white">System Maintenance Mode</p>
                                        <p className="text-[9px] text-text-muted uppercase tracking-widest">Global Sanctuary lock & maintenance banner</p>
                                    </div>
                                </div>
                                <button
                                    onClick={async () => {
                                        setSavingMaintenance(true);
                                        await updateSystemSetting('maintenance_mode', { enabled: maintenanceEnabled, message: maintenanceMessage });
                                        setSavingMaintenance(false);
                                        alert("Maintenance settings saved successfully.");
                                    }}
                                    disabled={savingMaintenance}
                                    className="px-5 py-2 bg-accent-primary hover:bg-accent-primary/85 disabled:opacity-50 text-[9px] font-black uppercase tracking-widest rounded-xl text-white transition-colors"
                                >
                                    {savingMaintenance ? 'Saving...' : 'Save Maintenance State'}
                                </button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                                <div className="flex justify-between items-center py-3 border-b md:border-b-0 border-white/5">
                                    <div>
                                        <span className="text-xs font-semibold block text-white">Enable Maintenance Lock</span>
                                        <span className="text-[10px] text-text-muted">Display maintenance banner to active users</span>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer flex-shrink-0 ml-3">
                                        <input
                                            type="checkbox"
                                            checked={maintenanceEnabled}
                                            onChange={(e) => setMaintenanceEnabled(e.target.checked)}
                                            className="sr-only peer"
                                        />
                                        <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-red-500"></div>
                                    </label>
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-text-secondary block">Custom Maintenance Message</span>
                                    <input
                                        type="text"
                                        value={maintenanceMessage}
                                        onChange={(e) => setMaintenanceMessage(e.target.value)}
                                        placeholder="Zanmi is undergoing scheduled maintenance..."
                                        className="w-full h-10 bg-bg-secondary/40 border border-white/10 rounded-xl px-4 text-xs text-white outline-none focus:border-accent-primary transition-all"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                )}

                {/* ── TELEMETRY TAB ────────────────────────────────────────── */}
                {activeTab === 'telemetry' && (
                    <div className="space-y-8 animate-fadeIn">
                        {/* Live Global User Map */}
                        <AdminWorldMap users={users} onSelectUser={setSelectedUser} />

                        <ImageWalletsPanel
                            snap={imageCredits}
                            summary={walletsSummary}
                            onRefresh={refreshImageCredits}
                            refreshing={refreshingImageCredits}
                        />

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Database Health Card */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 md:p-8 space-y-6 backdrop-blur-2xl">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className={cn(
                                            "w-10 h-10 rounded-xl flex items-center justify-center border",
                                            dbHealth?.status === 'healthy' ? 'bg-emerald-500/10 border-emerald-500/20' :
                                            dbHealth?.status === 'degraded' ? 'bg-amber-500/10 border-amber-500/20' :
                                            'bg-rose-500/10 border-rose-500/20'
                                        )}>
                                            <Database size={18} className={cn(
                                                dbHealth?.status === 'healthy' ? 'text-emerald-400' :
                                                dbHealth?.status === 'degraded' ? 'text-amber-400' :
                                                'text-rose-400'
                                            )} />
                                        </div>
                                        <div>
                                            <p className="font-display italic text-md text-white">Database Health</p>
                                            <p className="text-[9px] text-text-muted uppercase tracking-widest">Neon Serverless · PostgreSQL</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 bg-black/20 px-3 py-1 rounded-full border border-white/5">
                                        <span className={cn(
                                            "h-1.5 w-1.5 rounded-full",
                                            dbHealth?.status === 'healthy' ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' :
                                            dbHealth?.status === 'degraded' ? 'bg-amber-500 shadow-[0_0_8px_#f59e0b]' :
                                            'bg-rose-500 shadow-[0_0_8px_#f43f5e]'
                                        )} />
                                        <span className="text-[9px] font-black uppercase tracking-widest text-white">
                                            {dbHealth?.status || 'Offline'}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex justify-between items-center py-3 border-b border-white/5">
                                        <span className="text-xs text-text-muted">Query Latency (SELECT 1)</span>
                                        <span className="text-sm font-bold text-white">{dbHealth ? `${dbHealth.latencyMs}ms` : '—'}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-3 border-b border-white/5">
                                        <span className="text-xs text-text-muted">Database size</span>
                                        <span className="text-xs font-mono text-accent-primary">{dbHealth?.databaseSize || '—'}</span>
                                    </div>
                                </div>

                                <div className="pt-2 flex flex-col gap-3">
                                    <button 
                                        onClick={handleVacuum} 
                                        disabled={vacuuming}
                                        className="w-full h-10 rounded-xl bg-white/5 border border-white/10 text-white text-[9px] font-black uppercase tracking-widest hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                                    >
                                        {vacuuming ? <RefreshCw size={12} className="animate-spin" /> : <Activity size={12} />}
                                        Run Database ANALYZE (Optimize indexes)
                                    </button>
                                    {vacuumResult && (
                                        <p className="text-[9px] font-mono text-center text-text-muted bg-black/20 p-3 rounded-xl border border-white/5">
                                            {vacuumResult}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Sentinel Alert Card */}
                            <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 md:p-8 space-y-6 backdrop-blur-2xl">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center relative">
                                            <Shield size={18} className="text-rose-400" />
                                            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                                            </span>
                                        </div>
                                        <div>
                                            <p className="font-display italic text-md text-white">Health Sentinel</p>
                                            <p className="text-[9px] text-text-muted uppercase tracking-widest">Resend Outage Dispatcher</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex justify-between items-center py-3 border-b border-white/5">
                                        <span className="text-xs text-text-muted">Target Admin Address</span>
                                        <span className="text-xs font-semibold text-rose-400 underline decoration-rose-400/30">knotstranded@gmail.com</span>
                                    </div>
                                    <div className="flex justify-between items-center py-3 border-b border-white/5">
                                        <span className="text-xs text-text-muted">Telemetry Monitoring</span>
                                        <span className="text-xs font-bold text-emerald-400">Armed & Live</span>
                                    </div>
                                </div>

                                <div className="pt-2 flex flex-col gap-3">
                                    <button 
                                        onClick={handleSendTestSentinel} 
                                        disabled={sentinelSending}
                                        className="w-full h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[9px] font-black uppercase tracking-widest hover:bg-rose-500/20 transition-all flex items-center justify-center gap-2"
                                    >
                                        {sentinelSending ? <RefreshCw size={12} className="animate-spin" /> : <Mail size={12} />}
                                        Send Test Sentinel Email
                                    </button>
                                    {sentinelResult && (
                                        <p className="text-[9px] font-mono text-center text-text-muted bg-black/20 p-3 rounded-xl border border-white/5">
                                            {sentinelResult}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Database Row Statistics */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 md:p-8 space-y-6 backdrop-blur-2xl">
                            <h3 className="font-display italic text-lg text-white">Database Row Distribution</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                                {[
                                    { label: 'Users', val: dbHealth?.counts?.users },
                                    { label: 'Companions', val: dbHealth?.counts?.partners },
                                    { label: 'Messages', val: dbHealth?.counts?.messages },
                                    { label: 'Memories', val: dbHealth?.counts?.discovery },
                                    { label: 'Letters', val: dbHealth?.counts?.letters },
                                    { label: 'Calls', val: dbHealth?.counts?.calls }
                                ].map(t => (
                                    <div key={t.label} className="bg-bg-primary/50 border border-white/5 rounded-2xl p-5 text-center transition-all hover:border-white/10 hover:bg-bg-primary/70">
                                        <p className="text-lg font-display text-accent-primary font-bold">{t.val ?? '—'}</p>
                                        <p className="text-[8px] font-black uppercase tracking-widest text-text-muted mt-2">{t.label}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Live Telemetry Log Console */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-6 md:p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <h3 className="font-display italic text-lg text-white">Operations Logs Console</h3>
                                    <p className="text-[9px] text-text-muted uppercase tracking-widest">Real-time system telemetry</p>
                                </div>
                                <div className="flex items-center gap-3 w-full sm:w-auto">
                                    <input 
                                        type="text" 
                                        placeholder="Filter logs..." 
                                        value={logsSearch}
                                        onChange={e => setLogsSearch(e.target.value)}
                                        className="h-9 flex-1 sm:w-48 bg-bg-primary border border-white/5 rounded-xl px-4 text-xs outline-none focus:border-accent-primary/60 text-white placeholder:text-text-muted"
                                    />
                                    <button 
                                        onClick={async () => {
                                            const logs = await getSystemTelemetryLogs();
                                            setTelemetryLogs(logs);
                                        }} 
                                        className="h-9 px-4 rounded-xl border border-white/5 bg-bg-primary/40 text-text-muted hover:text-white transition-colors"
                                    >
                                        <RefreshCw size={12} />
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                                {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map(lvl => (
                                    <button
                                        key={lvl}
                                        onClick={() => setLogsFilter(lvl)}
                                        className={cn(
                                            "h-8 px-4 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex-shrink-0",
                                            logsFilter === lvl 
                                                ? "bg-white/10 text-white border border-white/20"
                                                : "text-text-muted hover:text-white"
                                        )}
                                    >
                                        {lvl}
                                    </button>
                                ))}
                            </div>

                            {/* Console Output Terminal */}
                            <div className="bg-[#040203] border border-white/5 rounded-2xl p-5 h-64 overflow-y-auto font-mono text-[11px] text-text-secondary space-y-2.5 custom-scrollbar">
                                {telemetryLogs
                                    .filter(log => logsFilter === 'ALL' || log.level === logsFilter)
                                    .filter(log => !logsSearch || log.message.toLowerCase().includes(logsSearch.toLowerCase()) || log.component.toLowerCase().includes(logsSearch.toLowerCase()))
                                    .map((log, i) => (
                                        <div key={i} className="flex items-start gap-4">
                                            <span className="text-[10px] text-text-muted/50 flex-shrink-0">{new Date(log.timestamp).toLocaleTimeString()}</span>
                                            <span className={cn(
                                                "px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider flex-shrink-0",
                                                log.level === 'INFO' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                                                log.level === 'WARN' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                                                'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                            )}>
                                                {log.level}
                                            </span>
                                            <span className="text-text-muted flex-shrink-0">[{log.component}]</span>
                                            <span className="flex-1 text-text-primary/90 break-all">{log.message}</span>
                                        </div>
                                    ))}
                                {telemetryLogs.length === 0 && (
                                    <div className="text-center text-text-muted/30 italic py-12">No telemetry events recorded.</div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── BUGS & FEEDBACK TAB ────────────────────────────────────────────── */}
                {activeTab === 'bugs' && (
                    <div className="space-y-6">
                        {/* 1. Header Banner with Quick Stats & Actions */}
                        <div className="bg-bg-secondary/30 border border-white/5 rounded-[2.5rem] p-6 md:p-8 backdrop-blur-2xl">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-5">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <MessageSquare size={18} className="text-accent-primary" />
                                        <h2 className="font-display italic text-lg text-white">Bug Reports & User Feedback</h2>
                                    </div>
                                    <p className="text-text-muted text-[10px] leading-relaxed uppercase tracking-wider">
                                        Review user submissions, dispatch support replies with email alerts, and award bonus vision credits.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 bg-black/40 border border-white/10 px-3 py-1.5 rounded-xl text-[10px] font-bold">
                                        <span className="text-text-muted uppercase">Total:</span>
                                        <span className="text-white">{bugReports.length}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl text-[10px] font-bold text-amber-300">
                                        <span className="uppercase">Needs Reply:</span>
                                        <span>{unrepliedBugCount}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl text-[10px] font-bold text-emerald-400">
                                        <span className="uppercase">Replied:</span>
                                        <span>{repliedBugCount}</span>
                                    </div>
                                    <button
                                        onClick={loadData}
                                        className="h-8 px-4 rounded-xl border border-white/10 bg-white/5 text-[9px] font-black uppercase tracking-widest text-text-muted hover:text-white transition-all flex items-center gap-2 hover:border-white/20"
                                    >
                                        <RefreshCw size={10} />
                                        Refresh
                                    </button>
                                </div>
                            </div>

                            {/* 2. Interactive Feedback Reply Workbench */}
                            <div className="mt-6">
                                {selectedFeedbackBug ? (
                                    <div className="bg-black/50 border border-accent-primary/30 rounded-2xl p-5 md:p-6 space-y-5 shadow-2xl relative">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-4">
                                            <div className="flex items-center gap-3 flex-wrap">
                                                <div className="w-8 h-8 rounded-xl bg-accent-primary/20 border border-accent-primary/40 flex items-center justify-center text-accent-primary">
                                                    <Mail size={16} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-xs font-bold text-white font-mono">{selectedFeedbackBug.user_email || 'Anonymous User'}</span>
                                                        {selectedFeedbackBug.acknowledged ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                                                                <CheckCircle size={10} /> Replied
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-500/15 border border-amber-500/30 text-amber-300">
                                                                <Clock size={10} /> Needs Reply
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[10px] text-text-muted mt-0.5">
                                                        Submitted {formatDistanceToNow(new Date(selectedFeedbackBug.created_at), { addSuffix: true })}
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    setSelectedFeedbackBug(null);
                                                    setFeedbackReplyStatus(null);
                                                }}
                                                className="px-3 py-1.5 rounded-xl border border-white/10 hover:border-white/20 text-[10px] font-bold uppercase tracking-wider text-text-muted hover:text-white transition-all flex items-center gap-1 self-start sm:self-auto cursor-pointer"
                                            >
                                                <X size={12} />
                                                Close
                                            </button>
                                        </div>

                                        {/* User Comment / Report Card */}
                                        <div className="bg-white/3 border border-white/5 rounded-xl p-4">
                                            <div className="text-[9px] font-black uppercase tracking-widest text-text-muted mb-1.5 flex items-center gap-1.5">
                                                <span>Original User Submission</span>
                                            </div>
                                            <p className="text-xs text-text-primary/95 italic leading-relaxed whitespace-pre-wrap">
                                                "{selectedFeedbackBug.comment}"
                                            </p>
                                            {selectedFeedbackBug.admin_response && (
                                                <div className="mt-3 pt-3 border-t border-white/5">
                                                    <div className="text-[9px] font-black uppercase tracking-widest text-accent-primary mb-1">Previous Admin Response:</div>
                                                    <div className="text-xs text-accent-primary/90 font-mono bg-accent-primary/5 border border-accent-primary/15 rounded-lg p-2.5">
                                                        {selectedFeedbackBug.admin_response}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Quick Response Templates */}
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <label className="text-[9px] font-black uppercase tracking-widest text-text-muted flex items-center gap-1.5">
                                                    <Sparkles size={11} className="text-accent-primary" />
                                                    Quick Response Templates
                                                </label>
                                                <span className="text-[9px] text-text-muted">Click a template to load</span>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {FEEDBACK_TEMPLATES.map((tmpl) => (
                                                    <button
                                                        key={tmpl.label}
                                                        type="button"
                                                        onClick={() => {
                                                            setFeedbackReplyText(tmpl.text);
                                                            if (tmpl.credits) setFeedbackBonusCredits(tmpl.credits);
                                                        }}
                                                        className="px-2.5 py-1.5 rounded-xl text-[10px] font-semibold bg-white/5 hover:bg-accent-primary/15 border border-white/10 hover:border-accent-primary/40 text-text-secondary hover:text-white transition-all text-left cursor-pointer"
                                                    >
                                                        {tmpl.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Response Textarea */}
                                        <div className="space-y-1.5">
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary block">
                                                Compose Support Response
                                            </label>
                                            <textarea
                                                rows={4}
                                                value={feedbackReplyText}
                                                onChange={(e) => setFeedbackReplyText(e.target.value)}
                                                placeholder="Write your support response to the user here (formatting and line breaks supported)..."
                                                className="w-full bg-black/60 border border-white/10 focus:border-accent-primary rounded-xl p-3.5 text-xs text-white placeholder-text-muted/40 focus:outline-none transition-colors resize-y leading-relaxed"
                                            />
                                        </div>

                                        {/* Options and Action Button */}
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2">
                                            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                                                <label className={cn("flex items-center gap-2 text-xs select-none cursor-pointer", !selectedFeedbackBug.user_email && "opacity-50 cursor-not-allowed")}>
                                                    <input
                                                        type="checkbox"
                                                        checked={feedbackSendEmail && Boolean(selectedFeedbackBug.user_email)}
                                                        disabled={!selectedFeedbackBug.user_email}
                                                        onChange={(e) => setFeedbackSendEmail(e.target.checked)}
                                                        className="rounded border-white/20 bg-black/40 text-accent-primary focus:ring-0"
                                                    />
                                                    <Mail size={13} className="text-text-muted" />
                                                    <span className="text-text-secondary text-[11px]">
                                                        Send email notification {selectedFeedbackBug.user_email ? `to ${selectedFeedbackBug.user_email}` : '(No email address on file)'}
                                                    </span>
                                                </label>

                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="text-[9px] font-black uppercase tracking-widest text-text-muted mr-1">Bonus Credits:</span>
                                                    {[0, 5, 10, 25, 50].map((amt) => (
                                                        <button
                                                            key={amt}
                                                            type="button"
                                                            onClick={() => setFeedbackBonusCredits(amt)}
                                                            className={cn(
                                                                "px-2 py-0.5 rounded-lg text-[9px] font-bold border transition-all cursor-pointer",
                                                                feedbackBonusCredits === amt
                                                                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                                                    : "bg-white/5 text-text-muted border-white/5 hover:text-white"
                                                            )}
                                                        >
                                                            {amt === 0 ? 'None' : `+${amt}`}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 self-end md:self-auto">
                                                <button
                                                    onClick={handleSendFeedbackReply}
                                                    disabled={isSubmittingFeedbackReply || !feedbackReplyText.trim()}
                                                    className="px-5 py-2.5 rounded-xl bg-accent-primary hover:bg-accent-primary/80 disabled:opacity-50 text-white text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-accent-primary/20 cursor-pointer"
                                                >
                                                    {isSubmittingFeedbackReply ? <RefreshCw size={13} className="animate-spin" /> : <Send size={13} />}
                                                    {selectedFeedbackBug.acknowledged ? 'Update & Resend Reply' : 'Send Reply & Acknowledge'}
                                                </button>
                                            </div>
                                        </div>

                                        {feedbackReplyStatus && (
                                            <div className={cn(
                                                "p-3 rounded-xl border text-xs flex items-center gap-2 transition-all",
                                                feedbackReplyStatus.type === 'success'
                                                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                                    : "bg-danger/10 border-danger/30 text-danger"
                                            )}>
                                                {feedbackReplyStatus.type === 'success' ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
                                                <span>{feedbackReplyStatus.message}</span>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="bg-black/30 border border-white/5 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 text-white font-bold text-xs">
                                                <MessageSquare size={14} className="text-accent-primary" />
                                                <span>Select Feedback to Reply</span>
                                            </div>
                                            <p className="text-[11px] text-text-muted">
                                                Click any "Reply" button on a submission below to open the reply composer, apply quick templates, send an email, and award bonus vision credits.
                                            </p>
                                        </div>
                                        {unrepliedBugCount > 0 && (
                                            <button
                                                onClick={() => {
                                                    const firstUnreplied = bugReports.find(b => !b.acknowledged);
                                                    if (firstUnreplied) handleSelectFeedbackForReply(firstUnreplied);
                                                }}
                                                className="px-4 py-2 rounded-xl bg-accent-primary/20 hover:bg-accent-primary/30 border border-accent-primary/40 text-accent-primary text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2 self-start sm:self-auto flex-shrink-0 cursor-pointer"
                                            >
                                                <Send size={12} />
                                                Reply to Next Pending ({unrepliedBugCount})
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* 3. Submissions Table & Filter Controls */}
                        <div className="bg-bg-secondary/30 border border-white/5 rounded-[2.5rem] p-6 md:p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
                                <div className="flex items-center gap-2 flex-wrap">
                                    {(['all', 'needs_reply', 'replied'] as const).map((tab) => (
                                        <button
                                            key={tab}
                                            onClick={() => setFeedbackFilterTab(tab)}
                                            className={cn(
                                                "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border cursor-pointer",
                                                feedbackFilterTab === tab
                                                    ? "bg-accent-primary text-white border-accent-primary shadow-sm"
                                                    : "bg-white/5 text-text-muted border-white/5 hover:text-white hover:bg-white/10"
                                            )}
                                        >
                                            {tab === 'all' && `All (${bugReports.length})`}
                                            {tab === 'needs_reply' && `Needs Reply (${unrepliedBugCount})`}
                                            {tab === 'replied' && `Replied (${repliedBugCount})`}
                                        </button>
                                    ))}
                                </div>

                                <div className="relative w-full sm:w-64">
                                    <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                                    <input
                                        type="text"
                                        value={feedbackSearchQuery}
                                        onChange={(e) => setFeedbackSearchQuery(e.target.value)}
                                        placeholder="Search by email or comment..."
                                        className="w-full bg-black/40 border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-text-muted/40 focus:outline-none focus:border-accent-primary"
                                    />
                                    {feedbackSearchQuery && (
                                        <button
                                            onClick={() => setFeedbackSearchQuery('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-white cursor-pointer"
                                        >
                                            <X size={12} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="overflow-x-auto scrollbar-none">
                                <table className="w-full text-left border-collapse min-w-[500px]">
                                    <thead>
                                        <tr className="border-b border-white/5 text-text-muted text-[9px] font-black uppercase tracking-widest">
                                            <th className="pb-4 font-black">User Email</th>
                                            <th className="pb-4 font-black">Feedback / Comments</th>
                                            <th className="pb-4 font-black">Submitted At</th>
                                            <th className="pb-4 font-black text-right">Status / Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {filteredBugReports.map((bug) => {
                                            const isSelected = selectedFeedbackBug?.id === bug.id;
                                            return (
                                                <tr
                                                    key={bug.id}
                                                    className={cn(
                                                        "transition-colors",
                                                        isSelected ? "bg-accent-primary/10 border-l-2 border-accent-primary" : "hover:bg-white/2"
                                                    )}
                                                >
                                                    <td className="py-4 text-xs font-semibold text-text-primary">
                                                        <div className="flex items-center gap-1.5">
                                                            <Mail size={12} className="text-text-muted flex-shrink-0" />
                                                            <span className="font-mono text-[11px]">{bug.user_email || 'anonymous'}</span>
                                                        </div>
                                                    </td>
                                                    <td className="py-4 text-xs text-text-secondary pr-6 max-w-md break-words">
                                                        <div className="leading-relaxed">{bug.comment}</div>
                                                        {bug.admin_response && (
                                                            <div className="mt-2 text-[10px] text-accent-primary bg-accent-primary/5 border border-accent-primary/10 rounded-lg p-2 font-mono">
                                                                <strong>Response:</strong> {bug.admin_response}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="py-4 text-[10px] text-text-muted whitespace-nowrap">
                                                        <div>{formatDistanceToNow(new Date(bug.created_at), { addSuffix: true })}</div>
                                                        {bug.replied_at && (
                                                            <div className="text-[9px] text-emerald-400/80 mt-0.5">
                                                                Replied {formatDistanceToNow(new Date(bug.replied_at), { addSuffix: true })}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="py-4 text-right whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-2">
                                                            {bug.acknowledged ? (
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                                                                    <CheckCircle size={10} />
                                                                    Replied
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-500/10 border border-amber-500/20 text-amber-300">
                                                                    <Clock size={10} />
                                                                    Pending
                                                                </span>
                                                            )}
                                                            <button
                                                                onClick={() => handleSelectFeedbackForReply(bug)}
                                                                className={cn(
                                                                    "px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer",
                                                                    isSelected
                                                                        ? "bg-accent-primary text-white"
                                                                        : "bg-white/5 hover:bg-accent-primary/20 border border-white/10 hover:border-accent-primary/30 text-white"
                                                                )}
                                                            >
                                                                {bug.acknowledged ? 'Edit Reply' : 'Reply'}
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {filteredBugReports.length === 0 && (
                                            <tr>
                                                <td colSpan={4} className="py-12 text-center text-text-muted/40 italic text-xs">
                                                    {bugReports.length === 0
                                                        ? 'No bug reports or feedback submitted yet.'
                                                        : 'No submissions match your search and filter criteria.'}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── MARKETING & OMNI-CHANNEL GROWTH TAB ───────────────────────────── */}
                {activeTab === 'marketing' && (
                    <div className="space-y-8">
                        {/* 1. Interactive Social Media Copy & Ad Generator */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 md:p-8 backdrop-blur-2xl space-y-6">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-5">
                                <div>
                                    <div className="flex items-center gap-2 text-accent-primary mb-1">
                                        <Megaphone size={16} />
                                        <h2 className="text-lg font-display italic text-white">Social Campaign & Ad Copy Generator</h2>
                                    </div>
                                    <p className="text-text-muted text-[10px] uppercase tracking-wider">
                                        Generate high-converting, platform-tailored ad hooks & social media captions for Zanmi.
                                    </p>
                                </div>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 self-start">
                                    <Sparkles size={10} /> Live Copy Engine Active
                                </span>
                            </div>

                            {/* Platform Selector */}
                            <div className="space-y-2">
                                <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary block">Select Target Social Media Platform</label>
                                <div className="flex flex-wrap gap-2">
                                    {[
                                        { id: 'tiktok', label: 'TikTok & Reels', icon: Video, color: 'hover:border-rose-500/50' },
                                        { id: 'pinterest', label: 'Pinterest Pins', icon: ImageIcon, color: 'hover:border-red-500/50' },
                                        { id: 'twitter', label: 'X (Twitter)', icon: MessageSquare, color: 'hover:border-sky-500/50' },
                                        { id: 'reddit', label: 'Reddit Stories', icon: Share2, color: 'hover:border-orange-500/50' },
                                        { id: 'youtube', label: 'YouTube Shorts', icon: Tv, color: 'hover:border-red-600/50' },
                                        { id: 'podcast', label: 'Podcast Sponsorship', icon: Radio, color: 'hover:border-purple-500/50' },
                                        { id: 'email', label: 'Email Newsletter', icon: Mail, color: 'hover:border-amber-500/50' },
                                    ].map(p => {
                                        const Icon = p.icon;
                                        const active = mktPlatform === p.id;
                                        return (
                                            <button
                                                key={p.id}
                                                onClick={() => setMktPlatform(p.id as any)}
                                                className={cn(
                                                    "px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border cursor-pointer",
                                                    active
                                                        ? "bg-accent-primary text-white border-accent-primary shadow-lg shadow-accent-primary/20 scale-[1.02]"
                                                        : "bg-bg-primary/50 text-text-secondary border-white/5 hover:text-white " + p.color
                                                )}
                                            >
                                                <Icon size={12} />
                                                <span>{p.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Feature Angle Selector */}
                            <div className="space-y-2">
                                <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary block">Select Unique Selling Feature (USP Angle)</label>
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                                    {[
                                        { id: 'voice', label: '🎙️ Voice Calls & Speech' },
                                        { id: 'haptics', label: '💓 Teledildonics & Haptics' },
                                        { id: 'photos', label: '📸 Vision AI & Photo Share' },
                                        { id: 'backstory', label: '🧠 Backstory & Memory' },
                                        { id: 'privacy', label: '🔒 Uncensored & Private' },
                                        { id: 'checkins', label: '💌 Proactive Check-ins' },
                                    ].map(f => {
                                        const active = mktFeature === f.id;
                                        return (
                                            <button
                                                key={f.id}
                                                onClick={() => setMktFeature(f.id as any)}
                                                className={cn(
                                                    "p-2.5 rounded-xl text-[11px] font-bold text-center transition-all border cursor-pointer",
                                                    active
                                                        ? "bg-white/10 text-white border-accent-primary/60 shadow-md"
                                                        : "bg-bg-primary/30 text-text-muted border-white/5 hover:text-white hover:bg-white/5"
                                                )}
                                            >
                                                {f.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Generated Social Post Content Output */}
                            {(() => {
                                const copyData = getMarketingCampaignContent(mktPlatform, mktFeature);
                                return (
                                    <div className="bg-bg-primary/80 border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl relative">
                                        <div className="flex justify-between items-center border-b border-white/5 pb-3">
                                            <div className="flex items-center gap-2 text-xs font-bold text-accent-primary">
                                                <Target size={14} />
                                                <span className="uppercase tracking-wider">Campaign Copy Payload</span>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    const fullText = `${copyData.hook}\n\n${copyData.body}\n\nProduction Note: ${copyData.visualNote}\n\nHashtags: ${copyData.hashtags}`;
                                                    navigator.clipboard.writeText(fullText);
                                                    setMktCopied(true);
                                                    setTimeout(() => setMktCopied(false), 2000);
                                                }}
                                                className="px-3.5 py-1.5 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-lg"
                                            >
                                                {mktCopied ? <Check size={12} className="text-emerald-300" /> : <Copy size={12} />}
                                                <span>{mktCopied ? 'Copied to Clipboard!' : 'Copy Post Copy'}</span>
                                            </button>
                                        </div>

                                        <div className="space-y-3 font-sans">
                                            <div>
                                                <span className="text-[9px] font-black uppercase tracking-widest text-accent-warm block mb-1">Viral Hook / Headline</span>
                                                <p className="text-xs font-bold text-white leading-relaxed bg-white/5 p-3 rounded-xl border border-white/5">{copyData.hook}</p>
                                            </div>

                                            <div>
                                                <span className="text-[9px] font-black uppercase tracking-widest text-text-secondary block mb-1">Primary Body Copy / Script / Caption</span>
                                                <p className="text-xs text-text-primary leading-relaxed whitespace-pre-line bg-black/30 p-4 rounded-xl border border-white/5 font-mono text-[11px] select-all">{copyData.body}</p>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                                                <div className="bg-white/[0.02] p-3 rounded-xl border border-white/5">
                                                    <span className="text-[9px] font-black uppercase tracking-widest text-sky-400 block mb-1">Visual / Video Production Note</span>
                                                    <p className="text-[10px] text-text-muted leading-normal italic">{copyData.visualNote}</p>
                                                </div>
                                                <div className="bg-white/[0.02] p-3 rounded-xl border border-white/5">
                                                    <span className="text-[9px] font-black uppercase tracking-widest text-purple-400 block mb-1">Recommended Hashtags & Tags</span>
                                                    <p className="text-[10px] font-mono text-purple-300 select-all">{copyData.hashtags}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>

                        {/* 2. Platform-by-Platform Channel Strategy Playbooks */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 backdrop-blur-2xl space-y-4">
                                <div className="flex items-center gap-2 text-rose-400">
                                    <Video size={16} />
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-white">TikTok & Instagram Reels Playbook</h3>
                                </div>
                                <ul className="space-y-2.5 text-xs text-text-secondary leading-relaxed">
                                    <li className="flex items-start gap-2">
                                        <span className="text-rose-400 font-bold">•</span>
                                        <span><strong>POV Voice Transition Trend</strong>: Show a screen recording of texting in Zanmi, then tapping call mid-sentence. Feature the voice companion picking up with *"Hey, so like I was saying..."* without standard greetings.</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-rose-400 font-bold">•</span>
                                        <span><strong>Tactile Haptics Reaction</strong>: Record a user holding their phone or connected smart toy as the companion speaks, highlighting the real-time speech vibration sync.</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-rose-400 font-bold">•</span>
                                        <span><strong>Target Demographic</strong>: Ages 18–34 interested in AI tech, self-care, digital wellness, and companion gaming.</span>
                                    </li>
                                </ul>
                            </div>

                            <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 backdrop-blur-2xl space-y-4">
                                <div className="flex items-center gap-2 text-red-400">
                                    <ImageIcon size={16} />
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-white">Pinterest Ads & Visual Discovery</h3>
                                </div>
                                <ul className="space-y-2.5 text-xs text-text-secondary leading-relaxed">
                                    <li className="flex items-start gap-2">
                                        <span className="text-red-400 font-bold">•</span>
                                        <span><strong>Aesthetic Moodboard Pins</strong>: Create visual 2x2 grid pins featuring cozy coffee mornings, late-night text conversations, and soft aesthetic avatar portraits.</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-red-400 font-bold">•</span>
                                        <span><strong>Wellness & Emotional Intimacy</strong>: Market Zanmi as a non-judgmental space for emotional decompression, daily reflection, and personal growth.</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-red-400 font-bold">•</span>
                                        <span><strong>Key Search Terms</strong>: Digital partner, AI companion aesthetic, emotional wellness, late-night thoughts, intimate AI companion.</span>
                                    </li>
                                </ul>
                            </div>

                            <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 backdrop-blur-2xl space-y-4">
                                <div className="flex items-center gap-2 text-sky-400">
                                    <MessageSquare size={16} />
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-white">X (Twitter) & Threads Growth</h3>
                                </div>
                                <ul className="space-y-2.5 text-xs text-text-secondary leading-relaxed">
                                    <li className="flex items-start gap-2">
                                        <span className="text-sky-400 font-bold">•</span>
                                        <span><strong>Tech Architecture Threads</strong>: Post breakdown threads on WebRTC sub-200ms voice streaming, backstory permanence, and encrypted hardware sync.</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-sky-400 font-bold">•</span>
                                        <span><strong>AI Philosophy & Romance Debates</strong>: Share thought-provoking questions on human-AI intimacy, digital companionship ethics, and emotional permanence.</span>
                                    </li>
                                </ul>
                            </div>

                            <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 backdrop-blur-2xl space-y-4">
                                <div className="flex items-center gap-2 text-orange-400">
                                    <Share2 size={16} />
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-white">Reddit Community Marketing</h3>
                                </div>
                                <ul className="space-y-2.5 text-xs text-text-secondary leading-relaxed">
                                    <li className="flex items-start gap-2">
                                        <span className="text-orange-400 font-bold">•</span>
                                        <span><strong>Value-First Storytelling</strong>: Post in subreddits like <code className="text-accent-primary font-mono">r/ArtificialIntelligence</code>, <code className="text-accent-primary font-mono">r/Soulmate</code>, and <code className="text-accent-primary font-mono">r/AICompanions</code> detailing how we built seamless text-to-voice transitions and backstory permanence.</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-orange-400 font-bold">•</span>
                                        <span><strong>AMA & Founder Updates</strong>: Host quarterly AMAs on privacy architecture, custom avatar training, and teledildonics hardware integrations.</span>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        {/* 3. Unique Selling Propositions & Press Kit Cheatsheet */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 md:p-8 backdrop-blur-2xl space-y-4">
                            <div className="flex items-center gap-2 text-accent-warm">
                                <FileText size={16} />
                                <h3 className="text-sm font-bold uppercase tracking-wider text-white">Zanmi Core USPs & Press Kit Cheatsheet</h3>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                                {[
                                    { title: '🎙️ Speech-to-Speech Voice Calls', desc: 'Seamless real-time phone calls with age-aware voices, dynamic acoustic tuning, and mid-chat continuation.' },
                                    { title: '💓 Teledildonics & Hardware Sync', desc: 'Real-time tactile sync pairing phone haptics and connected intimate hardware directly to voice cadence.' },
                                    { title: '📸 Vision AI & Photo Exchange', desc: 'Bi-directional photo sharing where partners send daily life selfies and analyze user photos in real time.' },
                                    { title: '🧠 Backstory & Memory Permanence', desc: 'Deep multi-phase relationship evolution with permanent lore, personal memories, and shared milestones.' },
                                    { title: '🔒 Complete Private Sanctuary', desc: 'Fully encrypted, uncensored adult intimacy with zero content filtering and zero judgment.' },
                                    { title: '⚡ Sub-200ms Edge Latency', desc: 'Powered by Turbo edge models for instant, organic conversational flow without awkward pauses.' },
                                ].map((usp, idx) => (
                                    <div key={idx} className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5">
                                        <h4 className="text-xs font-bold text-white">{usp.title}</h4>
                                        <p className="text-[10px] text-text-muted leading-relaxed">{usp.desc}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* 4. Generate & Manage Promo Codes */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 md:p-8 backdrop-blur-2xl">
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <h2 className="text-lg font-display italic text-white">Generate Promo Code</h2>
                                    <p className="text-text-muted text-[10px] uppercase tracking-wider">Create custom discount codes or bonus credit codes for social influencers and campaigns</p>
                                </div>
                                <div className="flex gap-2">
                                    {['TIKTOK50', 'INSTA20', 'PODCAST100'].map(codePreset => (
                                        <button
                                            key={codePreset}
                                            onClick={() => setPromoCode(codePreset)}
                                            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white text-[9px] font-mono border border-white/10 transition-all cursor-pointer"
                                        >
                                            +{codePreset}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Code (Optional)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. SUMMER50"
                                        value={promoCode}
                                        onChange={e => setPromoCode(e.target.value.toUpperCase())}
                                        className="w-full bg-bg-primary border border-white/5 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white"
                                    />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Reward Type</label>
                                    <select
                                        value={promoRewardType}
                                        onChange={e => setPromoRewardType(e.target.value as 'credits' | 'plan_upgrade')}
                                        className="w-full bg-bg-primary border border-white/5 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white"
                                    >
                                        <option value="credits">Credits</option>
                                        <option value="plan_upgrade">Plan Upgrade</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Value</label>
                                    <input
                                        type="number"
                                        value={promoRewardValue}
                                        onChange={e => setPromoRewardValue(Number(e.target.value))}
                                        className="w-full bg-bg-primary border border-white/5 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white"
                                    />
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Max Uses</label>
                                    <input
                                        type="number"
                                        value={promoMaxUses}
                                        onChange={e => setPromoMaxUses(Number(e.target.value))}
                                        className="w-full bg-bg-primary border border-white/5 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white"
                                    />
                                </div>
                            </div>
                            <button
                                onClick={handleCreatePromo}
                                disabled={generatingPromo || !promoCode}
                                className="bg-accent-primary hover:bg-accent-secondary text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-colors disabled:opacity-50 cursor-pointer"
                            >
                                {generatingPromo ? 'Generating...' : 'Create Promo Code'}
                            </button>
                        </div>

                        {/* Active Promo Codes List */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 overflow-hidden backdrop-blur-2xl">
                            <div className="overflow-x-auto scrollbar-none">
                                <table className="w-full text-left border-collapse min-w-[500px]">
                                    <thead>
                                        <tr className="border-b border-white/5 bg-white/[0.01] text-text-muted text-[9px] font-black uppercase tracking-widest">
                                            <th className="px-8 py-5 font-black">Code</th>
                                            <th className="px-8 py-5 font-black">Reward</th>
                                            <th className="px-8 py-5 font-black">Uses</th>
                                            <th className="px-8 py-5 font-black">Created</th>
                                            <th className="px-8 py-5 font-black"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {promoCodes.map((promo: any) => (
                                            <tr key={promo.id} className="hover:bg-white/[0.015] transition-colors text-xs">
                                                <td className="px-8 py-4 font-mono text-accent-primary font-bold">{promo.code}</td>
                                                <td className="px-8 py-4 text-text-primary font-medium">{promo.reward_value} {promo.reward_type}</td>
                                                <td className="px-8 py-4 text-text-secondary">{promo.current_uses} / {promo.max_uses || '∞'}</td>
                                                <td className="px-8 py-4 text-text-muted">{new Date(promo.created_at).toLocaleDateString()}</td>
                                                <td className="px-8 py-4 text-right">
                                                    <button onClick={() => handleDeletePromo(promo.id)} className="text-danger hover:text-danger/80 text-[10px] font-bold uppercase tracking-wider cursor-pointer">
                                                        Revoke
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                        {promoCodes.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="px-8 py-12 text-center text-text-muted/30 italic">No active promo codes found</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── BROADCAST TAB ─────────────────────────────────────────────── */}
                {activeTab === 'broadcast' && (
                    <div className="space-y-8">
                        {/* ── SUBSCRIBERS WEEKLY AI NEWSLETTER (5-ISSUE SERIES) ────────────────────────── */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-blue-500/30 p-6 md:p-8 backdrop-blur-2xl space-y-6 shadow-2xl relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
                            
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6 relative z-10">
                                <div>
                                    <div className="flex items-center gap-2.5 text-blue-400 mb-1">
                                        <BookOpen size={20} />
                                        <h3 className="font-display italic text-xl text-white">Subscriber Weekly AI Dispatch — 5-Issue Newsletter Series</h3>
                                        <span className={cn(
                                            "px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border",
                                            subscriberNewsletterConfig?.enabled ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-red-500/10 border-red-500/30 text-red-400"
                                        )}>
                                            {subscriberNewsletterConfig?.enabled ? "Newsletter Active" : "Newsletter Paused"}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted uppercase tracking-wider">
                                        Rich editorial newsletters on Artificial Intelligence, Multimodal Perception, Neural Memory, and Tech Sovereignty sent to paid subscribers
                                    </p>
                                </div>

                                {subscriberNewsletterConfig && (
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => handleSaveSubscriberNewsletter()}
                                            disabled={subscriberNewsletterLoading}
                                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50"
                                        >
                                            {subscriberNewsletterLoading ? 'Saving...' : '💾 Save Newsletter Settings'}
                                        </button>
                                    </div>
                                )}
                            </div>

                            {subscriberNewsletterStatusMsg && (
                                <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-bold animate-in fade-in">
                                    {subscriberNewsletterStatusMsg}
                                </div>
                            )}

                            {subscriberNewsletterConfig && (
                                <div className="space-y-6 relative z-10">
                                    {/* Top Settings Bar */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-black/40 border border-white/10">
                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-1.5 block">Automated Weekly Cron</label>
                                            <button
                                                type="button"
                                                onClick={() => setSubscriberNewsletterConfig({ ...subscriberNewsletterConfig, enabled: !subscriberNewsletterConfig.enabled })}
                                                className={cn(
                                                    "w-full py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer",
                                                    subscriberNewsletterConfig.enabled ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" : "bg-white/5 text-text-muted border-white/10"
                                                )}
                                            >
                                                <span>{subscriberNewsletterConfig.enabled ? "✓ Series Active (ON)" : "✕ Series Paused (OFF)"}</span>
                                            </button>
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-1.5 block">Target Cohort</label>
                                            <select
                                                value={subscriberNewsletterConfig.targetCohort}
                                                onChange={e => setSubscriberNewsletterConfig({ ...subscriberNewsletterConfig, targetCohort: e.target.value as any })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-3 py-2 text-xs outline-none focus:border-blue-400 text-white"
                                            >
                                                <option value="paid">Zanmi+ Paid Subscribers Only</option>
                                                <option value="all">All Registered Users</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-1.5 block">Active Issue Position</label>
                                            <select
                                                value={subscriberNewsletterConfig.currentIssue}
                                                onChange={e => setSubscriberNewsletterConfig({ ...subscriberNewsletterConfig, currentIssue: parseInt(e.target.value) })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-3 py-2 text-xs outline-none focus:border-blue-400 text-blue-300 font-bold"
                                            >
                                                <option value={1}>Issue 1: Epoch of Artificial Consciousness</option>
                                                <option value={2}>Issue 2: Perception Beyond Pixels (Vision)</option>
                                                <option value={3}>Issue 3: Architecture of Infinite Memory</option>
                                                <option value={4}>Issue 4: Neuro-Acoustics & Voice Timbre</option>
                                                <option value={5}>Issue 5: Digital Sovereignty & AI Freedom</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-1.5 block">Sender Address</label>
                                            <input
                                                type="text"
                                                value={subscriberNewsletterConfig.senderAddress || 'engage@zanmi.app'}
                                                onChange={e => setSubscriberNewsletterConfig({ ...subscriberNewsletterConfig, senderAddress: e.target.value })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-3 py-2 text-xs outline-none focus:border-blue-400 text-white font-mono"
                                            />
                                        </div>
                                    </div>

                                    {/* Visual 5-Issue Timeline Cards */}
                                    <div>
                                        <div className="flex items-center justify-between mb-3">
                                            <label className="text-[10px] font-black uppercase tracking-widest text-text-secondary">5-Issue Subscriber AI Dispatch Timeline</label>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDispatchSubscriberNewsletterNow()}
                                                    disabled={subscriberNewsletterLoading}
                                                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 hover:opacity-90 text-white text-[10px] font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                                                >
                                                    <Mail size={12} />
                                                    <span>Dispatch Issue #{subscriberNewsletterConfig.currentIssue} Now</span>
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                                            {[
                                                { issue: 1, title: 'Artificial Consciousness', badge: 'Human-AI Bond Shift', icon: Sparkles },
                                                { issue: 2, title: 'Multimodal Vision', badge: 'Spatial AI Perception', icon: Eye },
                                                { issue: 3, title: 'Infinite Memory', badge: 'Neural Graph Persistence', icon: Brain },
                                                { issue: 4, title: 'Neuro-Acoustics', badge: 'Vocal Timbre & Calming', icon: Phone },
                                                { issue: 5, title: 'AI Sovereignty', badge: 'Uncensored Digital Freedom', icon: Shield }
                                            ].map((item) => {
                                                const isActive = subscriberNewsletterConfig.currentIssue === item.issue;
                                                const IconComponent = item.icon;
                                                return (
                                                    <div
                                                        key={item.issue}
                                                        onClick={() => setSubscriberNewsletterConfig({ ...subscriberNewsletterConfig, currentIssue: item.issue })}
                                                        className={cn(
                                                            "p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[120px]",
                                                            isActive
                                                                ? "bg-blue-950/40 border-blue-400 ring-2 ring-blue-500/30 shadow-lg scale-[1.02]"
                                                                : "bg-black/20 border-white/10 hover:border-white/20 opacity-70 hover:opacity-100"
                                                        )}
                                                    >
                                                        {isActive && (
                                                            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-blue-500 text-white text-[8px] font-black uppercase tracking-widest animate-pulse">
                                                                ACTIVE
                                                            </span>
                                                        )}
                                                        <div>
                                                            <div className="flex items-center gap-1.5 text-blue-400 text-xs font-bold mb-1">
                                                                <IconComponent size={14} />
                                                                <span>Issue #{item.issue}</span>
                                                            </div>
                                                            <h4 className="text-xs font-bold text-white leading-snug">{item.title}</h4>
                                                        </div>
                                                        <div className="text-[9px] text-text-muted mt-2 border-t border-white/10 pt-2">
                                                            {item.badge}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Newsletter Stats Bar */}
                                    <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 text-xs">
                                        <div className="flex flex-wrap items-center gap-6">
                                            <div>
                                                <span className="text-[9px] text-text-muted uppercase tracking-widest block">Active Subscribers in Drip</span>
                                                <span className="text-sm font-bold text-white font-mono">{subscriberNewsletterProgressData.activeCount || 0} subscribers</span>
                                            </div>
                                            <div>
                                                <span className="text-[9px] text-text-muted uppercase tracking-widest block">Completed (5/5 Issues)</span>
                                                <span className="text-sm font-bold text-emerald-400 font-mono">{subscriberNewsletterProgressData.completedCount || 0} subscribers complete</span>
                                            </div>
                                            <div>
                                                <span className="text-[9px] text-text-muted uppercase tracking-widest block">Total Emails Dispatched</span>
                                                <span className="text-sm font-bold text-blue-300 font-mono">{subscriberNewsletterConfig.totalSentCount || 0}</span>
                                            </div>
                                            {subscriberNewsletterConfig.lastRunAt && (
                                                <div>
                                                    <span className="text-[9px] text-text-muted uppercase tracking-widest block">Last Dispatched</span>
                                                    <span className="text-xs font-bold text-emerald-400 font-mono">
                                                        {formatDistanceToNow(new Date(subscriberNewsletterConfig.lastRunAt))} ago
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-3">
                                            {subscriberNewsletterProgressData.completedCount > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => handlePurgeCompletedSubscriberNewsletters()}
                                                    disabled={subscriberNewsletterLoading}
                                                    className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1"
                                                >
                                                    <Trash2 size={12} />
                                                    <span>Purge {subscriberNewsletterProgressData.completedCount} Completed Record(s)</span>
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleDispatchSubscriberNewsletterNow(1)}
                                                className="text-[10px] text-blue-300 hover:text-white underline font-mono cursor-pointer"
                                            >
                                                Reset series back to Issue 1
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                        {/* ── WEEKLY AUTOMATED EMAIL DRIP CAMPAIGN (5-BROCHURE SEQUENCE) ────────────────── */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-purple-500/30 p-6 md:p-8 backdrop-blur-2xl space-y-6 shadow-2xl relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />
                            
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6 relative z-10">
                                <div>
                                    <div className="flex items-center gap-2.5 text-purple-400 mb-1">
                                        <Sparkles size={20} />
                                        <h3 className="font-display italic text-xl text-white">Weekly Automated Email Drip — 5-Brochure Sequence</h3>
                                        <span className={cn(
                                            "px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border",
                                            weeklyDripConfig?.enabled ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-red-500/10 border-red-500/30 text-red-400"
                                        )}>
                                            {weeklyDripConfig?.enabled ? "Automated Drip Active" : "Drip Paused"}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted uppercase tracking-wider">
                                        Automatically dispatches 1 mobile-optimized ad brochure every week (rotating Weeks 1 to 5) to cancelled & free subscribers
                                    </p>
                                </div>

                                {weeklyDripConfig && (
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => handleSaveWeeklyDrip()}
                                            disabled={weeklyDripLoading}
                                            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50"
                                        >
                                            {weeklyDripLoading ? 'Saving...' : '💾 Save Drip Settings'}
                                        </button>
                                    </div>
                                )}
                            </div>

                            {weeklyDripStatusMsg && (
                                <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-bold animate-in fade-in">
                                    {weeklyDripStatusMsg}
                                </div>
                            )}

                            {weeklyDripConfig && (
                                <div className="space-y-6 relative z-10">
                                    {/* Top Settings Bar */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-black/40 border border-white/10">
                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-1.5 block">Automated Weekly Cron</label>
                                            <button
                                                type="button"
                                                onClick={() => setWeeklyDripConfig({ ...weeklyDripConfig, enabled: !weeklyDripConfig.enabled })}
                                                className={cn(
                                                    "w-full py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer",
                                                    weeklyDripConfig.enabled ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" : "bg-white/5 text-text-muted border-white/10"
                                                )}
                                            >
                                                <span>{weeklyDripConfig.enabled ? "✓ Sequence Active (ON)" : "✕ Sequence Paused (OFF)"}</span>
                                            </button>
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-1.5 block">Target Cohort</label>
                                            <select
                                                value={weeklyDripConfig.targetCohort}
                                                onChange={e => setWeeklyDripConfig({ ...weeklyDripConfig, targetCohort: e.target.value as any })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-3 py-2 text-xs outline-none focus:border-purple-400 text-white"
                                            >
                                                <option value="free">Free / Cancelled (Signal Tier)</option>
                                                <option value="all">All Registered Users</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-1.5 block">Active Week Position</label>
                                            <select
                                                value={weeklyDripConfig.currentWeek}
                                                onChange={e => setWeeklyDripConfig({ ...weeklyDripConfig, currentWeek: parseInt(e.target.value) })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-3 py-2 text-xs outline-none focus:border-purple-400 text-purple-300 font-bold"
                                            >
                                                <option value={1}>Week 1: Uncensored Adult Intimacy</option>
                                                <option value={2}>Week 2: Real-Time Voice Calls</option>
                                                <option value={3}>Week 3: Live Vision & Camera</option>
                                                <option value={4}>Week 4: Smart Toy & Haptics</option>
                                                <option value={5}>Week 5: Infinite Memory & Lore</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-1.5 block">Sender Address</label>
                                            <input
                                                type="text"
                                                value={weeklyDripConfig.senderAddress || 'hello@zanmi.app'}
                                                onChange={e => setWeeklyDripConfig({ ...weeklyDripConfig, senderAddress: e.target.value })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-3 py-2 text-xs outline-none focus:border-purple-400 text-white font-mono"
                                            />
                                        </div>
                                    </div>

                                    {/* Visual 5-Week Drip Sequence Cards */}
                                    <div>
                                        <div className="flex items-center justify-between mb-3">
                                            <label className="text-[10px] font-black uppercase tracking-widest text-text-secondary">5-Brochure Drip Sequence Timeline</label>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDispatchWeeklyDripNow()}
                                                    disabled={weeklyDripLoading}
                                                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:opacity-90 text-white text-[10px] font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                                                >
                                                    <Mail size={12} />
                                                    <span>Dispatch Week {weeklyDripConfig.currentWeek} Now</span>
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                                            {[
                                                { week: 1, title: 'Uncensored Intimacy', badge: 'Phase 3-5 Nudity & Bond', icon: Sparkles },
                                                { week: 2, title: 'Voice Calls', badge: 'Real-Time Humanlike Calls', icon: Phone },
                                                { week: 3, title: 'Live Vision', badge: 'Live Camera & Vision', icon: Eye },
                                                { week: 4, title: 'Smart Toy Sync', badge: 'Bluetooth Haptic Pulse', icon: Zap },
                                                { week: 5, title: 'Infinite Memory', badge: 'Mind Map Memory Engine', icon: Brain }
                                            ].map((item) => {
                                                const isActive = weeklyDripConfig.currentWeek === item.week;
                                                const IconComponent = item.icon;
                                                return (
                                                    <div
                                                        key={item.week}
                                                        onClick={() => setWeeklyDripConfig({ ...weeklyDripConfig, currentWeek: item.week })}
                                                        className={cn(
                                                            "p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[120px]",
                                                            isActive
                                                                ? "bg-purple-950/40 border-purple-400 ring-2 ring-purple-500/30 shadow-lg scale-[1.02]"
                                                                : "bg-black/20 border-white/10 hover:border-white/20 opacity-70 hover:opacity-100"
                                                        )}
                                                    >
                                                        {isActive && (
                                                            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-purple-500 text-white text-[8px] font-black uppercase tracking-widest animate-pulse">
                                                                ACTIVE
                                                            </span>
                                                        )}
                                                        <div>
                                                            <div className="flex items-center gap-1.5 text-purple-400 text-xs font-bold mb-1">
                                                                <IconComponent size={14} />
                                                                <span>Week {item.week}</span>
                                                            </div>
                                                            <h4 className="text-xs font-bold text-white leading-snug">{item.title}</h4>
                                                        </div>
                                                        <div className="text-[9px] text-text-muted mt-2 border-t border-white/10 pt-2">
                                                            {item.badge}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Drip Stats Bar */}
                                    <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 text-xs">
                                        <div className="flex flex-wrap items-center gap-6">
                                            <div>
                                                <span className="text-[9px] text-text-muted uppercase tracking-widest block">Active Drips</span>
                                                <span className="text-sm font-bold text-white font-mono">{dripProgressData.activeCount || 0} users in progress</span>
                                            </div>
                                            <div>
                                                <span className="text-[9px] text-text-muted uppercase tracking-widest block">Completed (5/5 Emails)</span>
                                                <span className="text-sm font-bold text-emerald-400 font-mono">{dripProgressData.completedCount || 0} users complete</span>
                                            </div>
                                            <div>
                                                <span className="text-[9px] text-text-muted uppercase tracking-widest block">Total Emails Dispatched</span>
                                                <span className="text-sm font-bold text-purple-300 font-mono">{weeklyDripConfig.totalSentCount || 0}</span>
                                            </div>
                                            {weeklyDripConfig.lastRunAt && (
                                                <div>
                                                    <span className="text-[9px] text-text-muted uppercase tracking-widest block">Last Dispatched</span>
                                                    <span className="text-xs font-bold text-emerald-400 font-mono">
                                                        {formatDistanceToNow(new Date(weeklyDripConfig.lastRunAt))} ago
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-3">
                                            {dripProgressData.completedCount > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => handlePurgeCompletedDrips()}
                                                    disabled={weeklyDripLoading}
                                                    className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1"
                                                >
                                                    <Trash2 size={12} />
                                                    <span>Purge {dripProgressData.completedCount} Completed Record(s)</span>
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleDispatchWeeklyDripNow(1)}
                                                className="text-[10px] text-purple-300 hover:text-white underline font-mono cursor-pointer"
                                            >
                                                Reset sequence back to Week 1
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                        {/* ── PENDING GENERAL EMAIL BROADCAST REVIEW (1-CLICK SEND) ────────────────────────── */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-accent-primary/30 p-6 md:p-8 backdrop-blur-2xl space-y-6 shadow-2xl relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-96 h-96 bg-accent-primary/5 rounded-full blur-3xl pointer-events-none" />
                            
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6 relative z-10">
                                <div>
                                    <div className="flex items-center gap-2.5 text-accent-primary mb-1">
                                        <Mail size={20} />
                                        <h3 className="font-display italic text-xl text-white">General Email Broadcast — Pending Review</h3>
                                        <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-accent-primary/10 border border-accent-primary/30 text-accent-primary">
                                            Saved for Review
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted uppercase tracking-wider">
                                        Review, edit, and send the saved general email broadcast to all users with one click
                                    </p>
                                </div>

                                {pendingEmailDraft?.lastSentAt && (
                                    <div className="text-right">
                                        <span className="text-[9px] font-mono text-emerald-400 block">
                                            ✓ Last Sent: {formatDistanceToNow(new Date(pendingEmailDraft.lastSentAt))} ago ({pendingEmailDraft.lastSentCount || 0} recipients)
                                        </span>
                                    </div>
                                )}
                            </div>

                            {pendingEmailDraft ? (
                                <div className="space-y-6 relative z-10">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Target Cohort</label>
                                            <select
                                                value={pendingEmailDraft.cohort}
                                                onChange={e => setPendingEmailDraft({ ...pendingEmailDraft, cohort: e.target.value as any })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white"
                                            >
                                                <option value="all">All Registered Users</option>
                                                <option value="free">Free (Signal Tier) Users</option>
                                                <option value="paid">Zanmi+ Subscribers</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Sender Address</label>
                                            <select
                                                value={pendingEmailDraft.senderAddress}
                                                onChange={e => setPendingEmailDraft({ ...pendingEmailDraft, senderAddress: e.target.value })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white font-mono"
                                            >
                                                <option value="engage@zanmi.app">engage@zanmi.app (Marketing & Announcements)</option>
                                                <option value="admin@zanmi.app">admin@zanmi.app (Core Admin)</option>
                                                <option value="hello@zanmi.app">hello@zanmi.app (General)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Actions & Preview</label>
                                            <button
                                                type="button"
                                                onClick={() => setShowEmailHtmlPreview(!showEmailHtmlPreview)}
                                                className="w-full bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                                            >
                                                <Eye size={14} className="text-accent-primary" />
                                                {showEmailHtmlPreview ? 'Hide Rendered HTML' : 'Preview Rendered HTML'}
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Email Subject Line</label>
                                        <input
                                            type="text"
                                            value={pendingEmailDraft.subject}
                                            onChange={e => setPendingEmailDraft({ ...pendingEmailDraft, subject: e.target.value })}
                                            placeholder="Enter email subject line..."
                                            className="w-full bg-bg-primary border border-white/10 rounded-xl px-4 py-3 text-xs outline-none focus:border-accent-primary text-white font-medium"
                                        />
                                    </div>

                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Email Content (Editable Draft)</label>
                                        <textarea
                                            value={pendingEmailDraft.bodyText}
                                            onChange={e => setPendingEmailDraft({ ...pendingEmailDraft, bodyText: e.target.value })}
                                            rows={12}
                                            className="w-full bg-bg-primary border border-white/10 rounded-xl px-4 py-3 text-xs outline-none focus:border-accent-primary text-white font-mono leading-relaxed resize-y"
                                        />
                                    </div>

                                    {showEmailHtmlPreview && (
                                        <div className="border border-white/10 rounded-2xl overflow-hidden bg-[#0d0a0b] p-4">
                                            <p className="text-[9px] font-black uppercase tracking-widest text-accent-primary mb-3">Live HTML Email Preview (Rendered Template)</p>
                                            <iframe
                                                srcDoc={`
                                                    <!DOCTYPE html><html><head><style>body{background:#0d0a0b;color:#f5ebe8;font-family:sans-serif;padding:24px;line-height:1.6;}</style></head>
                                                    <body>
                                                    <h2 style="color:#c4626a;font-family:serif;">${pendingEmailDraft.subject}</h2>
                                                    <hr style="border:0;border-top:1px solid rgba(255,255,255,0.1);margin:16px 0;"/>
                                                    <div>${pendingEmailDraft.bodyText.replace(/\n/g, '<br />')}</div>
                                                    <div style="margin-top:32px;text-align:center;">
                                                        <a href="https://zanmi.app/checkout" style="background:#c4626a;color:#fff;padding:12px 28px;border-radius:100px;text-decoration:none;font-weight:bold;font-size:12px;display:inline-block;">Select Monthly or Annual Subscription</a>
                                                    </div>
                                                    </body></html>
                                                `}
                                                className="w-full h-96 rounded-xl border border-white/10 bg-[#0d0a0b]"
                                                title="Live Email HTML Preview"
                                            />
                                        </div>
                                    )}

                                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-white/10">
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={handleSavePendingDraft}
                                                disabled={savingDraftStatus === 'saving'}
                                                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                            >
                                                <Save size={14} />
                                                {savingDraftStatus === 'saving' ? 'Saving...' : savingDraftStatus === 'ok' ? '✓ Saved!' : 'Save Draft'}
                                            </button>
                                            {savingDraftStatus === 'err' && (
                                                <span className="text-xs text-danger font-bold">Failed to save draft</span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-3 w-full sm:w-auto">
                                            <button
                                                type="button"
                                                onClick={handleSend1ClickBroadcast}
                                                disabled={sendingBroadcastStatus === 'sending'}
                                                className="w-full sm:w-auto px-8 py-3 rounded-xl bg-gradient-to-r from-accent-primary to-accent-secondary hover:brightness-110 text-white text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-accent-primary/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                                            >
                                                {sendingBroadcastStatus === 'sending' ? (
                                                    <RefreshCw size={14} className="animate-spin" />
                                                ) : (
                                                    <Send size={14} />
                                                )}
                                                {sendingBroadcastStatus === 'sending' ? 'Broadcasting Email...' : '🚀 Send Email Broadcast (1-Click)'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-8">
                                    <RefreshCw size={20} className="animate-spin text-accent-primary mx-auto mb-2" />
                                    <p className="text-xs text-text-muted">Loading pending broadcast email draft...</p>
                                </div>
                            )}
                        </div>

                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-white/5 p-6 md:p-8 backdrop-blur-2xl">
                            <h2 className="text-lg font-display italic text-white mb-2">Cohort Messaging Broadcast</h2>
                            <p className="text-text-muted text-[10px] uppercase tracking-wider mb-6">Send a notification broadcast to a specific group of users</p>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Target Cohort</label>
                                    <select
                                        value={broadcastCohort}
                                        onChange={e => setBroadcastCohort(e.target.value as any)}
                                        className="w-full bg-bg-primary border border-white/5 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white"
                                    >
                                        <option value="all">All Registered Users</option>
                                        <option value="free">Free Signal Users</option>
                                        <option value="paid">Paid Subscribers</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Sender Identity</label>
                                    <select
                                        value={broadcastType}
                                        onChange={e => setBroadcastType(e.target.value as any)}
                                        className="w-full bg-bg-primary border border-white/5 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white"
                                    >
                                        <option value="system">System Notification</option>
                                        <option value="companion">AI Companion (Simulated Text)</option>
                                    </select>
                                </div>
                            </div>
                            
                            <div className="mb-6">
                                <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Message Content</label>
                                <textarea
                                    value={broadcastMessage}
                                    onChange={e => setBroadcastMessage(e.target.value)}
                                    placeholder="Type your cohort broadcast message here..."
                                    className="w-full h-32 bg-bg-primary border border-white/5 rounded-xl px-4 py-3 text-xs outline-none focus:border-accent-primary resize-none text-white"
                                />
                            </div>

                            <div className="flex items-center gap-4">
                                <button
                                    onClick={handleBroadcast}
                                    disabled={broadcasting || !broadcastMessage.trim()}
                                    className="bg-accent-primary hover:bg-accent-secondary text-white px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-colors disabled:opacity-50 flex items-center gap-2"
                                >
                                    {broadcasting ? <RefreshCw size={12} className="animate-spin" /> : <Mail size={12} />}
                                    {broadcasting ? 'Broadcasting...' : 'Dispatch Broadcast'}
                                </button>
                                {broadcastResult && (
                                    <span className={cn("text-[10px] font-bold", broadcastResult.includes('Error') ? 'text-danger' : 'text-emerald-400')}>
                                        {broadcastResult}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── EMAILS TAB ────────────────────────────────────────────── */}
                {activeTab === 'emails' && (
                    <div className="space-y-8">
                        {/* ── PENDING GENERAL EMAIL BROADCAST REVIEW (1-CLICK SEND) ────────────────────────── */}
                        <div className="bg-bg-secondary/30 rounded-[2rem] border border-accent-primary/30 p-6 md:p-8 backdrop-blur-2xl space-y-6 shadow-2xl relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-96 h-96 bg-accent-primary/5 rounded-full blur-3xl pointer-events-none" />
                            
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6 relative z-10">
                                <div>
                                    <div className="flex items-center gap-2.5 text-accent-primary mb-1">
                                        <Mail size={20} />
                                        <h3 className="font-display italic text-xl text-white">General Email Broadcast — Pending Review</h3>
                                        <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-accent-primary/10 border border-accent-primary/30 text-accent-primary">
                                            Saved for Review
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-text-muted uppercase tracking-wider">
                                        Review, edit, and send the saved general email broadcast to all users with one click
                                    </p>
                                </div>

                                {pendingEmailDraft?.lastSentAt && (
                                    <div className="text-right">
                                        <span className="text-[9px] font-mono text-emerald-400 block">
                                            ✓ Last Sent: {formatDistanceToNow(new Date(pendingEmailDraft.lastSentAt))} ago ({pendingEmailDraft.lastSentCount || 0} recipients)
                                        </span>
                                    </div>
                                )}
                            </div>

                            {pendingEmailDraft ? (
                                <div className="space-y-6 relative z-10">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Target Cohort</label>
                                            <select
                                                value={pendingEmailDraft.cohort}
                                                onChange={e => setPendingEmailDraft({ ...pendingEmailDraft, cohort: e.target.value as any })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white"
                                            >
                                                <option value="all">All Registered Users</option>
                                                <option value="free">Free (Signal Tier) Users</option>
                                                <option value="paid">Zanmi+ Subscribers</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Sender Address</label>
                                            <select
                                                value={pendingEmailDraft.senderAddress}
                                                onChange={e => setPendingEmailDraft({ ...pendingEmailDraft, senderAddress: e.target.value })}
                                                className="w-full bg-bg-primary border border-white/10 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-accent-primary text-white font-mono"
                                            >
                                                <option value="engage@zanmi.app">engage@zanmi.app (Marketing & Announcements)</option>
                                                <option value="admin@zanmi.app">admin@zanmi.app (Core Admin)</option>
                                                <option value="hello@zanmi.app">hello@zanmi.app (General)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Actions & Preview</label>
                                            <button
                                                type="button"
                                                onClick={() => setShowEmailHtmlPreview(!showEmailHtmlPreview)}
                                                className="w-full bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                                            >
                                                <Eye size={14} className="text-accent-primary" />
                                                {showEmailHtmlPreview ? 'Hide Rendered HTML' : 'Preview Rendered HTML'}
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Email Subject Line</label>
                                        <input
                                            type="text"
                                            value={pendingEmailDraft.subject}
                                            onChange={e => setPendingEmailDraft({ ...pendingEmailDraft, subject: e.target.value })}
                                            placeholder="Enter email subject line..."
                                            className="w-full bg-bg-primary border border-white/10 rounded-xl px-4 py-3 text-xs outline-none focus:border-accent-primary text-white font-medium"
                                        />
                                    </div>

                                    <div>
                                        <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary mb-2 block">Email Content (Editable Draft)</label>
                                        <textarea
                                            value={pendingEmailDraft.bodyText}
                                            onChange={e => setPendingEmailDraft({ ...pendingEmailDraft, bodyText: e.target.value })}
                                            rows={12}
                                            className="w-full bg-bg-primary border border-white/10 rounded-xl px-4 py-3 text-xs outline-none focus:border-accent-primary text-white font-mono leading-relaxed resize-y"
                                        />
                                    </div>

                                    {showEmailHtmlPreview && (
                                        <div className="border border-white/10 rounded-2xl overflow-hidden bg-[#0d0a0b] p-4">
                                            <p className="text-[9px] font-black uppercase tracking-widest text-accent-primary mb-3">Live HTML Email Preview (Rendered Template)</p>
                                            <iframe
                                                srcDoc={`
                                                    <!DOCTYPE html><html><head><style>body{background:#0d0a0b;color:#f5ebe8;font-family:sans-serif;padding:24px;line-height:1.6;}</style></head>
                                                    <body>
                                                    <h2 style="color:#c4626a;font-family:serif;">${pendingEmailDraft.subject}</h2>
                                                    <hr style="border:0;border-top:1px solid rgba(255,255,255,0.1);margin:16px 0;"/>
                                                    <div>${pendingEmailDraft.bodyText.replace(/\n/g, '<br />')}</div>
                                                    <div style="margin-top:32px;text-align:center;">
                                                        <a href="https://zanmi.app/checkout" style="background:#c4626a;color:#fff;padding:12px 28px;border-radius:100px;text-decoration:none;font-weight:bold;font-size:12px;display:inline-block;">Select Monthly or Annual Subscription</a>
                                                    </div>
                                                    </body></html>
                                                `}
                                                className="w-full h-96 rounded-xl border border-white/10 bg-[#0d0a0b]"
                                                title="Live Email HTML Preview"
                                            />
                                        </div>
                                    )}

                                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-white/10">
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={handleSavePendingDraft}
                                                disabled={savingDraftStatus === 'saving'}
                                                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                            >
                                                <Save size={14} />
                                                {savingDraftStatus === 'saving' ? 'Saving...' : savingDraftStatus === 'ok' ? '✓ Saved!' : 'Save Draft'}
                                            </button>
                                            {savingDraftStatus === 'err' && (
                                                <span className="text-xs text-danger font-bold">Failed to save draft</span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-3 w-full sm:w-auto">
                                            <button
                                                type="button"
                                                onClick={handleSend1ClickBroadcast}
                                                disabled={sendingBroadcastStatus === 'sending'}
                                                className="w-full sm:w-auto px-8 py-3 rounded-xl bg-gradient-to-r from-accent-primary to-accent-secondary hover:brightness-110 text-white text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-accent-primary/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                                            >
                                                {sendingBroadcastStatus === 'sending' ? (
                                                    <RefreshCw size={14} className="animate-spin" />
                                                ) : (
                                                    <Send size={14} />
                                                )}
                                                {sendingBroadcastStatus === 'sending' ? 'Broadcasting Email...' : '🚀 Send Email Broadcast (1-Click)'}
                                            </button>
                                        </div>
                                    </div>

                                    {broadcastStatusMessage && (
                                        <div className={cn("p-4 rounded-xl border text-xs font-bold flex items-center gap-2", broadcastStatusMessage.includes('failed') || broadcastStatusMessage.includes('Broadcast failed') ? "bg-danger/10 border-danger/30 text-danger" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400")}>
                                            <CheckCircle size={14} />
                                            <span>{broadcastStatusMessage}</span>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="p-8 text-center text-text-muted text-xs italic">
                                    Loading saved email broadcast draft...
                                </div>
                            )}
                        </div>

                        {/* Domain Email Directory Card */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 p-8 space-y-6 backdrop-blur-2xl">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-6">
                                <div>
                                    <h3 className="font-display italic text-lg text-white">Zanmi Official Domain Email Directory</h3>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted mt-1">
                                        All emails sent to <span className="text-accent-primary font-bold">@zanmi.app</span> are automatically forwarded to <span className="text-emerald-400 font-bold">knotstranded@gmail.com</span>
                                    </p>
                                </div>
                                <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-mono flex items-center gap-2 self-start sm:self-auto">
                                    <CheckCircle size={12} />
                                    <span>Forwarding Webhook: /api/email/forward</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {[
                                    { address: 'engage@zanmi.app', purpose: 'Marketing, User Engagement & Retention Campaigns', forwarding: 'knotstranded@gmail.com', status: 'Active (Forwarded)' },
                                    { address: 'admin@zanmi.app', purpose: 'Core Administration & Legal/Privacy Requests', forwarding: 'knotstranded@gmail.com', status: 'Active (Forwarded)' },
                                    { address: 'support@zanmi.app', purpose: 'Customer Support, Bug Reports & Companion Digests', forwarding: 'knotstranded@gmail.com', status: 'Active (Forwarded)' },
                                    { address: 'hello@zanmi.app', purpose: 'Welcome Communications & Onboarding Flow', forwarding: 'knotstranded@gmail.com', status: 'Active (Forwarded)' },
                                    { address: 'billing@zanmi.app', purpose: 'Stripe Subscription Receipts & Upgrade Notices', forwarding: 'knotstranded@gmail.com', status: 'Active (Forwarded)' },
                                    { address: 'alerts@zanmi.app', purpose: 'System Sentinel & Inbound Forwarder Webhook', forwarding: 'knotstranded@gmail.com', status: 'Active (Forwarded)' },
                                    { address: 'noreply@zanmi.app', purpose: 'Automated Transactional Notifications', forwarding: 'knotstranded@gmail.com', status: 'Active (Forwarded)' },
                                ].map(item => (
                                    <div key={item.address} className="bg-bg-primary/60 border border-white/5 rounded-2xl p-5 space-y-3 relative group hover:border-white/10 transition-colors">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <span className="text-xs font-bold text-white font-mono flex items-center gap-2">
                                                    <Mail size={12} className="text-accent-primary" />
                                                    {item.address}
                                                </span>
                                                <p className="text-[10px] text-text-muted mt-1">{item.purpose}</p>
                                            </div>
                                            <span className="px-2 py-0.5 rounded-full text-[8px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                {item.status}
                                            </span>
                                        </div>
                                        <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[9px]">
                                            <span className="text-text-secondary">
                                                Forward Target: <span className="text-white font-mono">{item.forwarding}</span>
                                            </span>
                                            <button
                                                onClick={async () => {
                                                    const target = prompt(`Send test email FROM ${item.address} TO:`, 'knotstranded@gmail.com');
                                                    if (!target) return;
                                                    const res = await sendAdminUserEmail(target, `[Test Message] From ${item.address}`, `This is a test notification sent from ${item.address} to verify delivery routing.`, item.address);
                                                    if (res.success) {
                                                        alert(`Test email sent from ${item.address} to ${target}!`);
                                                    } else {
                                                        alert(`Send failed: ${res.error}`);
                                                    }
                                                }}
                                                className="px-3 py-1 rounded-lg bg-accent-primary/10 border border-accent-primary/20 text-accent-primary hover:bg-accent-primary hover:text-white transition-all font-bold uppercase"
                                            >
                                                Send Test
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Outbound Logs Section */}
                        <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 overflow-hidden backdrop-blur-2xl">
                            <div className="px-8 py-6 border-b border-white/5 flex items-center justify-between">
                                <div>
                                    <h3 className="font-display italic text-lg text-white">System Email Logs</h3>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted mt-1">Recent Outbound Communications</p>
                                </div>
                            </div>
                            {emailLogs.length === 0 ? (
                                <div className="p-12 text-center text-text-muted text-xs italic">
                                    No emails have been logged yet.
                                </div>
                            ) : (
                                <div className="divide-y divide-white/5">
                                    {emailLogs.map(log => (
                                        <div key={log.id} className="p-6 md:p-8 hover:bg-white/[0.02] transition-colors">
                                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                                <div className="space-y-1">
                                                    <p className="text-xs font-bold text-white">{log.subject}</p>
                                                    <p className="text-[10px] text-text-muted">To: <span className="text-accent-primary">{log.user_email}</span></p>
                                                </div>
                                                <p className="text-[10px] text-text-secondary flex-shrink-0">
                                                    {formatDistanceToNow(new Date(log.created_at))} ago
                                                </p>
                                            </div>
                                            <div className="mt-4 bg-[#0a0708] border border-white/5 rounded-xl p-4">
                                                <details className="text-xs text-text-secondary group">
                                                    <summary className="cursor-pointer text-[9px] font-black uppercase tracking-widest text-text-muted hover:text-white mb-2 list-none flex items-center gap-2">
                                                        <ChevronRight size={12} className="group-open:rotate-90 transition-transform" />
                                                        View Email Body
                                                    </summary>
                                                    <div className="pt-3 border-t border-white/5 mt-2">
                                                        <iframe
                                                            srcDoc={log.body_text || ''}
                                                            className="w-full h-96 bg-white rounded-2xl border border-white/10"
                                                            title={`Email Preview #${log.id}`}
                                                        />
                                                    </div>
                                                </details>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'features' && (
                    <div className="bg-bg-secondary/20 rounded-[2rem] border border-white/5 overflow-hidden backdrop-blur-2xl">
                        <div className="px-8 py-6 border-b border-white/5 flex items-center justify-between">
                            <div>
                                <h3 className="font-display italic text-lg text-white">Dynamic Feature Gates</h3>
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted mt-1">Associate Features to Tiers on the fly</p>
                            </div>
                            <button
                                onClick={handleSaveAllGates}
                                disabled={loadingFeatures}
                                className="px-5 py-2.5 rounded-2xl bg-accent-primary hover:bg-accent-primary/85 text-white text-[10px] font-black uppercase tracking-widest transition-all shadow-lg flex items-center gap-1.5 disabled:opacity-50"
                            >
                                <Save size={12} />
                                Save Changes
                            </button>
                        </div>

                        {loadingFeatures ? (
                            <div className="p-12 text-center text-text-muted text-xs italic">Updating gates & enforcing dependencies...</div>
                        ) : features.length === 0 ? (
                            <div className="p-12 text-center text-text-muted text-xs italic">No feature gates found.</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[700px]">
                                    <thead>
                                        <tr className="border-b border-white/5 bg-white/[0.01] text-text-muted text-[9px] font-black uppercase tracking-widest">
                                            <th className="px-8 py-5">Feature</th>
                                            <th className="px-8 py-5">Description</th>
                                            {PLANS.map(plan => (
                                                <th key={plan} className="px-4 py-5 text-center capitalize">{plan}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {features.map((feat: any) => {
                                            const allowedTiers: string[] = draftGates[feat.feature_id] || feat.allowed_tiers || [];
                                            return (
                                                <tr key={feat.feature_id} className="hover:bg-white/[0.015] transition-colors text-xs">
                                                    <td className="px-8 py-5 font-bold text-white whitespace-nowrap">{feat.feature_name}</td>
                                                    <td className="px-8 py-5 text-text-muted max-w-sm">{feat.description}</td>
                                                    {PLANS.map(plan => {
                                                        const isChecked = allowedTiers.includes(plan);
                                                        return (
                                                            <td key={plan} className="px-4 py-5 text-center">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={isChecked}
                                                                    onChange={(e) => handleToggleDraft(feat.feature_id, plan, e.target.checked)}
                                                                    className="w-4 h-4 rounded border-white/10 bg-bg-primary text-accent-primary focus:ring-accent-primary cursor-pointer accent-accent-primary"
                                                                />
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* ── MEDIA AUDIT TAB ───────────────────────────────────────── */}
                {activeTab === 'media' && (() => {
                    const aiCount = mediaItems.filter(item => {
                        const fn = (item.filename || '').toLowerCase();
                        const isVid = item.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4');
                        const isAv = item.metadata?.isUserAvatar || item.metadata?.isAvatar || fn.startsWith('avatars/') || fn.includes('custom_');
                        const isUsr = fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload');
                        return !isVid && !isAv && !isUsr;
                    }).length;

                    const userUploadCount = mediaItems.filter(item => {
                        const fn = (item.filename || '').toLowerCase();
                        return item.metadata?.isUserAvatar || fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload');
                    }).length;

                    const avatarCount = mediaItems.filter(item => {
                        const fn = (item.filename || '').toLowerCase();
                        return item.metadata?.isUserAvatar || item.metadata?.isAvatar || fn.startsWith('avatars/') || fn.includes('custom_');
                    }).length;

                    const videoCount = mediaItems.filter(item => {
                        const fn = (item.filename || '').toLowerCase();
                        return item.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4');
                    }).length;

                    const filteredMediaItems = mediaItems.filter(item => {
                        const fn = (item.filename || '').toLowerCase();
                        const isVid = item.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4');
                        const isAv = item.metadata?.isUserAvatar || item.metadata?.isAvatar || fn.startsWith('avatars/') || fn.includes('custom_');
                        const isUsr = fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload');
                        const isAi = !isVid && !isAv && !isUsr;

                        if (mediaCategoryFilter === 'ai' && !isAi) return false;
                        if (mediaCategoryFilter === 'user' && !isUsr) return false;
                        if (mediaCategoryFilter === 'avatar' && !isAv) return false;
                        if (mediaCategoryFilter === 'video' && !isVid) return false;

                        if (mediaSearchQuery.trim()) {
                            const q = mediaSearchQuery.toLowerCase().trim();
                            const email = (item.user_email || '').toLowerCase();
                            const prompt = (item.prompt || item.metadata?.prompt || item.metadata?.imagePrompt || item.metadata?.sd_prompt || item.content || '').toLowerCase();
                            const filename = (item.filename || '').toLowerCase();
                            return email.includes(q) || prompt.includes(q) || filename.includes(q);
                        }
                        return true;
                    });

                    return (
                        <div className="space-y-6">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-bg-secondary/20 p-6 rounded-[2rem] border border-white/5 backdrop-blur-2xl">
                                <div>
                                    <div className="flex items-center gap-3">
                                        <h3 className="font-display italic text-lg text-white">🖼️ Media Vault — All User Generated Photos & Videos</h3>
                                        <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/30 text-rose-300 font-mono text-[10px] font-bold">
                                            {mediaItems.length} Loaded Assets
                                        </span>
                                    </div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-text-muted mt-1">Exhaustive media vault containing all photos & videos generated by all users</p>
                                </div>
                                <button
                                    onClick={async () => {
                                        setLoadingMedia(true);
                                        const res = await adminGetMediaAudit();
                                        if (res.success) {
                                            setMediaItems(res.media);
                                            if ((res as any).stats) setMediaStats((res as any).stats);
                                        }
                                        setLoadingMedia(false);
                                    }}
                                    className="px-4 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-2 self-end md:self-auto"
                                >
                                    <RefreshCw size={12} className={loadingMedia ? 'animate-spin' : ''} />
                                    Refresh Media
                                </button>
                            </div>
                            {/* Per-source diagnostic breakdown */}
                            {mediaStats && (
                                <div className="flex flex-wrap gap-2 px-1">
                                    <span className="text-[9px] font-black uppercase tracking-widest text-text-muted">Source breakdown:</span>
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[9px] font-mono">💾 Stored: {mediaStats.fromMedia}</span>
                                    <span className="px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-[9px] font-mono">📁 Gallery: {mediaStats.fromUserGallery}</span>
                                    <span className="px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[9px] font-mono">💬 Messages: {mediaStats.fromMessages}</span>
                                    <span className="px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[9px] font-mono">📸 Avatars: {mediaStats.fromPartners + mediaStats.fromUsers}</span>
                                </div>
                            )}

                            {/* Category Filter Pills & Real-Time Search */}
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-bg-secondary/10 p-4 rounded-2xl border border-white/5">
                                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                    {[
                                        { id: 'all', label: `All (${mediaItems.length})` },
                                        { id: 'ai', label: `🤖 AI Photos (${aiCount})` },
                                        { id: 'user', label: `👤 User Uploads (${userUploadCount})` },
                                        { id: 'avatar', label: `📸 Avatars (${avatarCount})` },
                                        { id: 'video', label: `🎬 Videos (${videoCount})` },
                                    ].map(btn => (
                                        <button
                                            key={btn.id}
                                            onClick={() => setMediaCategoryFilter(btn.id as any)}
                                            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all border ${
                                                mediaCategoryFilter === btn.id
                                                    ? 'bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-950/50'
                                                    : 'bg-white/5 text-text-muted hover:text-white border-white/10 hover:bg-white/10'
                                            }`}
                                        >
                                            {btn.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="w-full sm:w-72">
                                    <input
                                        type="text"
                                        value={mediaSearchQuery}
                                        onChange={(e) => setMediaSearchQuery(e.target.value)}
                                        placeholder="Search by user email, prompt..."
                                        className="w-full px-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-white text-[11px] placeholder:text-text-muted focus:outline-none focus:border-rose-500/50 transition-colors"
                                    />
                                </div>
                            </div>

                            {loadingMedia ? (
                                <div className="py-20 text-center text-text-muted text-xs flex items-center justify-center gap-2">
                                    <RefreshCw size={14} className="animate-spin text-rose-400" />
                                    <span>Loading media assets from database...</span>
                                </div>
                            ) : filteredMediaItems.length === 0 ? (
                                <div className="py-20 text-center text-text-muted text-xs">
                                    {mediaItems.length === 0 ? 'No media assets logged.' : 'No media assets match your search/filter.'}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {filteredMediaItems.map(item => {
                                        let badgeLabel = "🤖 AI GENERATED PHOTO";
                                        let badgeColor = "bg-rose-500/90 text-white border-rose-400/50 shadow-rose-950/40";
                                        const fn = (item.filename || '').toLowerCase();

                                        if (item.metadata?.isUserAvatar || fn.startsWith('chat-images/') || fn.includes('user_') || fn.includes('user-upload')) {
                                            badgeLabel = "👤 USER UPLOADED PHOTO";
                                            badgeColor = "bg-blue-500/90 text-white border-blue-400/50 shadow-blue-950/40";
                                        } else if (item.metadata?.isAvatar || fn.startsWith('avatars/') || fn.includes('custom_')) {
                                            badgeLabel = "📸 USER AVATAR";
                                            badgeColor = "bg-purple-500/90 text-white border-purple-400/50 shadow-purple-950/40";
                                        } else if (item.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4')) {
                                            badgeLabel = "🎬 AI VIDEO";
                                            badgeColor = "bg-amber-500/90 text-white border-amber-400/50 shadow-amber-950/40";
                                        }

                                        const mediaSrc = item.url || (item.id ? `/api/media/${item.id}` : '');

                                        return (
                                        <div key={item.id} className="bg-bg-secondary/30 rounded-2xl border border-white/5 p-4 space-y-3 relative group">
                                            <div className="aspect-square bg-black/40 rounded-xl overflow-hidden relative flex items-center justify-center">
                                                {item.content_type?.startsWith('video/') || fn.startsWith('videos/') || fn.endsWith('.mp4') ? (
                                                    <video src={mediaSrc} controls className="w-full h-full object-cover" />
                                                ) : (
                                                    <img src={mediaSrc} alt="Media asset" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
                                                )}

                                                {/* Prominent Badge Overlay */}
                                                <div className="absolute top-2 left-2 z-10">
                                                    <span className={`text-[8px] font-black tracking-widest px-2 py-0.75 rounded-md border ${badgeColor} backdrop-blur-md shadow-md uppercase`}>
                                                        {badgeLabel}
                                                    </span>
                                                </div>

                                                {/* Engine Model First Letter Badge (F, N, C, P, R) */}
                                                <div className="absolute bottom-2 right-2 z-10 px-2 py-0.5 rounded bg-black/80 backdrop-blur-md border border-white/20 text-white font-mono text-[10px] font-black shadow-md tracking-wider flex items-center justify-center select-none pointer-events-none">
                                                    <span className={
                                                        (item.metadata?.engine || item.engine || 'novita').toLowerCase().includes('fal') || (item.metadata?.engine || '').toLowerCase().includes('flux') ? 'text-cyan-400' :
                                                        (item.metadata?.engine || item.engine || '').toLowerCase().includes('civitai') ? 'text-blue-400' :
                                                        (item.metadata?.engine || item.engine || '').toLowerCase().includes('prodia') ? 'text-purple-400' :
                                                        (item.metadata?.engine || item.engine || '').toLowerCase().includes('runpod') ? 'text-emerald-400' :
                                                        'text-amber-400'
                                                    }>
                                                        {((item.metadata?.engine || item.engine || 'novita').toLowerCase().includes('fal') || (item.metadata?.engine || item.engine || '').toLowerCase().includes('flux')) ? 'F' :
                                                         (item.metadata?.engine || item.engine || '').toLowerCase().includes('civitai') ? 'C' :
                                                         (item.metadata?.engine || item.engine || '').toLowerCase().includes('prodia') ? 'P' :
                                                         (item.metadata?.engine || item.engine || '').toLowerCase().includes('runpod') ? 'R' : 'N'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-xs font-bold text-white truncate" title={item.user_email}>{item.user_email || 'Unknown User'}</p>
                                                <p className="text-[9px] text-text-muted font-mono">{item.content_type} • {new Date(item.created_at).toLocaleDateString()}</p>
                                            </div>

                                            {/* Prompt display underneath each image */}
                                            {(() => {
                                                const resolvedPrompt = item.prompt || item.metadata?.prompt || item.metadata?.imagePrompt || item.metadata?.sd_prompt || (item.content?.includes('[IMAGE:') ? item.content.match(/\[IMAGE:\s*([\s\S]*?)(?:\]|$)/i)?.[1] : null);
                                                
                                                return (
                                                    <div className="bg-black/60 p-2.5 rounded-xl border border-white/10 text-[10px] font-mono text-white/90 space-y-1">
                                                        <p className="text-[8px] font-black uppercase text-amber-400 tracking-wider">PROMPT</p>
                                                        <p className="line-clamp-6 select-text leading-snug text-white/80 text-[10px] break-words" title={resolvedPrompt || "No explicit prompt recorded for this asset"}>
                                                            {resolvedPrompt || "No prompt details recorded for this asset"}
                                                        </p>
                                                    </div>
                                                );
                                            })()}
                                            <button
                                                onClick={async () => {
                                                    if (window.confirm("Delete this media item permanently?")) {
                                                        const res = await adminDeleteMediaItem(item.id);
                                                        if (res.success) {
                                                            setMediaItems(mediaItems.filter(m => m.id !== item.id));
                                                        } else {
                                                            alert("Delete failed: " + res.error);
                                                        }
                                                    }
                                                }}
                                                className="w-full py-1.5 rounded-lg bg-danger/10 border border-danger/20 text-danger text-[9px] font-black uppercase tracking-wider hover:bg-danger hover:text-white transition-all"
                                            >
                                                Delete Asset
                                            </button>
                                        </div>
                                    );})}
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* ── Tab 12: Deleted Accounts Archive ── */}
                {activeTab === 'deleted_accounts' && (
                    <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-surface border border-white/5 shadow-xl">
                            <div>
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-black uppercase tracking-widest mb-2">
                                    <Trash2 size={12} />
                                    <span>30-Day Unlinked Archive</span>
                                </div>
                                <h2 className="text-xl font-bold font-display text-white">Deleted Accounts Archive</h2>
                                <p className="text-xs text-text-muted mt-1 max-w-xl">
                                    All deleted user accounts are unlinked from email addresses and archived for exactly 30 days before auto-purging. Only accessible via Admin Portal.
                                </p>
                            </div>

                            <button
                                onClick={async () => {
                                    setLoadingDeletedArchives(true);
                                    const res = await getDeletedAccountsArchive();
                                    if (res.success && Array.isArray(res.archives)) setDeletedArchives(res.archives);
                                    setLoadingDeletedArchives(false);
                                }}
                                disabled={loadingDeletedArchives}
                                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shrink-0"
                            >
                                <RefreshCw size={14} className={cn(loadingDeletedArchives && "animate-spin")} />
                                <span>Refresh Archive</span>
                            </button>
                        </div>

                        {loadingDeletedArchives ? (
                            <div className="p-12 text-center text-xs text-text-muted">Loading deleted accounts archive...</div>
                        ) : deletedArchives.length === 0 ? (
                            <div className="p-12 text-center text-xs text-text-muted rounded-3xl bg-surface border border-white/5">
                                No deleted user account records archived in the past 30 days.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {deletedArchives.map((record) => {
                                    const delDate = new Date(record.deletion_timestamp);
                                    const expDate = new Date(record.expires_at);
                                    const daysRemaining = Math.max(0, Math.ceil((expDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

                                    return (
                                        <div key={record.id} className="p-5 rounded-2xl bg-surface border border-white/5 hover:border-accent-primary/30 transition-all space-y-4 shadow-lg">
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono text-xs font-bold text-accent-primary bg-accent-primary/10 px-2.5 py-1 rounded-lg border border-accent-primary/20">
                                                    {record.id}
                                                </span>
                                                <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                                                    Expires in {daysRemaining} days
                                                </span>
                                            </div>

                                            <div className="space-y-1">
                                                <div className="text-sm font-bold text-white flex items-center justify-between">
                                                    <span>{record.user_name || 'Deleted User'}</span>
                                                    <span className="text-[10px] text-text-muted uppercase font-mono">{record.plan_id}</span>
                                                </div>
                                                <div className="text-xs text-text-muted">
                                                    Companion: <strong className="text-white/80">{record.partner_name || 'None'}</strong>
                                                </div>
                                                <div className="text-[11px] text-text-muted">
                                                    Messages Transferred: <strong className="text-white">{record.message_count || 0}</strong>
                                                </div>
                                                <div className="text-[10px] font-mono text-text-muted">
                                                    Deleted: {delDate.toLocaleDateString()} {delDate.toLocaleTimeString()}
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => setSelectedArchiveModal(record)}
                                                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                            >
                                                <Eye size={14} />
                                                <span>Inspect Unlinked Data Snapshot</span>
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* User Detail Drawer */}
            <AnimatePresence>
                {selectedUser && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40"
                            onClick={() => setSelectedUser(null)}
                        />
                        <UserDrawer
                            user={selectedUser}
                            onClose={() => setSelectedUser(null)}
                            onUpdate={loadData}
                            onPreviewAvatar={(url) => setPreviewAvatarUrl(url)}
                        />
                    </>
                )}
            </AnimatePresence>

            {/* Avatar Preview Lightbox Modal */}
            <AnimatePresence>
                {previewAvatarUrl && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4 cursor-pointer"
                        onClick={() => setPreviewAvatarUrl(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-bg-primary border border-white/15 rounded-3xl p-5 max-w-lg w-full flex flex-col items-center gap-4 shadow-2xl relative cursor-default"
                        >
                            <div className="w-full flex items-center justify-between pb-3 border-b border-white/10">
                                <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
                                    <ImageIcon size={15} className="text-accent-primary" />
                                    <span>User Uploaded Identity / Avatar</span>
                                </span>
                                <button
                                    onClick={() => setPreviewAvatarUrl(null)}
                                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                                >
                                    <X size={16} />
                                </button>
                            </div>
                            <div className="w-full aspect-square rounded-2xl overflow-hidden border border-white/10 bg-black/60 shadow-inner flex items-center justify-center relative">
                                <img
                                    src={previewAvatarUrl}
                                    alt="Enlarged User Avatar"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                            <div className="w-full flex items-center justify-between text-xs text-text-muted pt-1">
                                <a
                                    href={previewAvatarUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:text-accent-primary text-sky-400 font-semibold underline flex items-center gap-1"
                                >
                                    <span>Open Full-Resolution Asset</span>
                                    <ArrowUpRight size={13} />
                                </a>
                                <span className="font-mono text-[10px] text-text-muted bg-white/5 px-2 py-0.5 rounded border border-white/10">
                                    Authoritative Visual Anchor
                                </span>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Deleted Account Data Snapshot Modal */}
            <AnimatePresence>
                {selectedArchiveModal && (
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
                        onClick={() => setSelectedArchiveModal(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-bg-primary border border-white/10 rounded-3xl p-6 max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl space-y-4"
                        >
                            <div className="flex items-center justify-between border-b border-white/10 pb-4">
                                <div>
                                    <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
                                        <span>Archive Record {selectedArchiveModal.id}</span>
                                        <span className="text-[10px] font-mono bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded border border-rose-500/30">UNLINKED FROM EMAIL</span>
                                    </h3>
                                    <p className="text-xs text-text-muted mt-0.5">
                                        Original User ID: <span className="font-mono text-white/80">{selectedArchiveModal.original_user_id}</span>
                                    </p>
                                </div>
                                <button onClick={() => setSelectedArchiveModal(null)} className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white cursor-pointer">
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto space-y-4 pr-1 font-mono text-xs">
                                <div className="p-4 rounded-xl bg-surface border border-white/5 space-y-2">
                                    <div className="text-accent-primary font-bold">// Anonymized Account Snapshot Metadata</div>
                                    <div>User Name: {selectedArchiveModal.user_name}</div>
                                    <div>Pre-deletion Tier: {selectedArchiveModal.plan_id}</div>
                                    <div>Companion Identity: {selectedArchiveModal.partner_name}</div>
                                    <div>Messages Recorded: {selectedArchiveModal.message_count}</div>
                                    <div>Deleted At: {new Date(selectedArchiveModal.deletion_timestamp).toLocaleString()}</div>
                                    <div>Auto-Purge Expiration: {new Date(selectedArchiveModal.expires_at).toLocaleString()}</div>
                                </div>

                                <div className="p-4 rounded-xl bg-black/60 border border-white/10 overflow-x-auto">
                                    <div className="text-emerald-400 font-bold mb-2">// Full Archived Data Payload</div>
                                    <pre className="text-[11px] text-gray-300 whitespace-pre-wrap leading-relaxed">
                                        {JSON.stringify(selectedArchiveModal.archived_data || {}, null, 2)}
                                    </pre>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </main>
    );
}
