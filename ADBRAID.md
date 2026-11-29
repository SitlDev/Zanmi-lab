# ADBRAID (MicroSaaS Blueprint)

> **Decoupled AI Video Ad Engine: Weaving Cinematic Diffusion with Vector-Sharp Product Proof**  
> *Turn any website URL into studio-grade 30-second video ads in under 3 minutes for $2.11.*

---

## 1. Executive Summary

### The Core Problem in Current AI Video Ads
Existing AI video ad generators (Creatify, Arcads, Captions, HeyGen) suffer from two fatal conversion flaws:
1. **The "Warped Text" Hallucination**: When AI video diffusion models try to render words, typography, or UI interfaces directly inside the pixel stream, letters blur, warp, and morph between frames. This looks cheap and immediately screams "low-effort AI spam" to savvy viewers on Meta and TikTok.
2. **Lack of Tangible Product Proof**: Most AI video tools only generate generic talking-head actors or disconnected b-roll. They fail to showcase the user's real software UI, actual product shots, or authenticated social proof.

### The AdBraid Solution
**AdBraid** solves this through a **Decoupled 3-Strand Render Pipeline**:
* **Strand 1 (Raw Cinematic Motion)**: AI video diffusion (Minimax Video-01 / Kling) generates only photorealistic human interactions, facial expressions, and natural movement—completely free of text and graphic clutter.
* **Strand 2 (Live Product Proof)**: A headless browser worker ingests the customer's live website or app URL, capturing high-resolution mobile and desktop viewport screenshots, branding color schemes, and product highlights.
* **Strand 3 (Vector Overlay Compositor)**: A deterministic motion graphics engine (Sharp + librsvg + FFmpeg) overlays crisp, vector-sharp typography, floating glassmorphic badges, and the real product screenshots **post-render**.

**Result**: 100% vector-sharp, television-commercial-grade video ads where every character is crystal-clear and every product screenshot is authentic.

---

## 2. Unit Economics & Business Model

### Cost Per 30-Second Ad Generation (3 Multi-Aspect Cuts)
Each run generates **three finished video cuts** (9:16 Vertical Story/Reel, 1:1 Square Feed, 4:5 Mobile Feed) across a 6-scene structured semantic arc:

| Component | Provider / Engine | Volume | Unit Cost | Total Cost |
|---|---|---|---|---|
| **Base Lifestyle Plates** | Google Gemini 2.5 Flash Image | 6 images (1080×1920) | $0.035 / image | **$0.21** |
| **Video Motion Diffusion** | Minimax Video-01 (Fal.ai) | 6 clips (5–6s each) | $0.30 / clip | **$1.80** |
| **Studio Narration** | ElevenLabs Turbo v2.5 | ~500 characters | $0.15 / 1k chars | **$0.08** |
| **URL Asset Extraction** | Headless Chrome Worker | 6–10 viewport captures | Self-hosted compute | **~$0.01** |
| **FFmpeg Vector Assembly** | Node.js Worker / CPU | ~25s processing | Serverless / Container | **~$0.01** |
| **TOTAL COGS PER AD** | — | **3 Finished Masters** | — | **~$2.11** |

### Pricing Tiers & Gross Margins

| Subscription Plan | Monthly Price | Monthly Ad Allowance | Infrastructure COGS | Gross Profit | Gross Margin |
|---|---|---|---|---|---|
| **Starter** | **$49 / mo** | 10 ad packages (30 videos) | ~$21.10 | **$27.90** | **56.9%** |
| **Growth (Popular)** | **$119 / mo** | 30 ad packages (90 videos) | ~$63.30 | **$55.70** | **46.8%** |
| **Agency / Pro** | **$299 / mo** | 100 ad packages (300 videos) | ~$211.00 | **$88.00** | **29.4%** |
| **Single Ad Pack** | **$9 per run** | 1 ad package (3 cuts) | ~$2.11 | **$6.89** | **76.5%** |

---

## 3. High-Level System Architecture

```
                                  USER FLOW
                                      │
                         [ Enters Target Brand URL ]
                                      │
                                      ▼
                   ┌──────────────────────────────────────┐
                   │       URL INGESTION ENGINE           │
                   │  • Headless Chrome Viewport Scraper  │
                   │  • Extracts Brand Palette & Logos    │
                   │  • Captures Mobile & Desktop UI      │
                   └──────────────────┬───────────────────┘
                                      │
                                      ▼
                   ┌──────────────────────────────────────┐
                   │    6-SCENE STORYBOARD SYNTHESIS      │
                   │  (Gemini 2.5 Flash Script Engine)    │
                   │  1. The Emotional Hook               │
                   │  2. Persistent Problem / Core Value  │
                   │  3. Daily Usage / UI Interaction     │
                   │  4. Real-Time Feature / Voice HUD    │
                   │  5. Intimacy / Trust / Privacy       │
                   │  6. Offer / Guarantee / CTA Outro    │
                   └──────┬───────────────────────┬───────┘
                          │                       │
                          ▼                       ▼
            ┌────────────────────────┐  ┌────────────────────────┐
            │  GEMINI IMAGE ENGINE   │  │   ELEVENLABS ENGINE    │
            │  Generates 6 1080x1920 │  │   Generates 6 Scene    │
            │  Clean Lifestyle Plates│  │   Audio Tracks (~30s)  │
            └─────────────┬──────────┘  └─────────────┬──────────┘
                          │                           │
                          ▼                           │
            ┌────────────────────────┐                │
            │  MINIMAX VIDEO ENGINE  │                │
            │  Diffuses 6 Motion MP4s│                │
            └─────────────┬──────────┘                │
                          │                           │
                          ▼                           ▼
            ┌────────────────────────────────────────────────────┐
            │         SHARP + LIBRSVG COMPOSITING SUITE          │
            │  • Injects Live URL Screenshots into Glass Cards   │
            │  • Renders Vector Badges, Pills & Drop Shadows     │
            │  • Zero Diffusion Warp / 100% Vector Crisp Text    │
            └─────────────────────────┬──────────────────────────┘
                                      │
                                      ▼
            ┌────────────────────────────────────────────────────┐
            │               FFMPEG MASTERING SUITE               │
            │  • Frame-accurate Audio-Video Syncing (atempo)     │
            │  • Audio Mastering (alimiter, volume normalization)│
            │  • Multi-Aspect Renders:                           │
            │    - 9:16 (1080x1920) Reels / Stories / TikTok     │
            │    - 1:1  (1080x1080) Square Social Feed           │
            │    - 4:5  (1080x1350) Facebook Mobile Feed         │
            └────────────────────────────────────────────────────┘
```

---

## 4. The 6-Scene Conversion Framework

Every generated ad follows a proven direct-response marketing blueprint:

1. **Scene 1: The Emotional Hook (0:00 – 0:06)**  
   *Visual*: High-contrast, emotive human interaction (e.g. couple laughing, founder struggling, customer smiling).  
   *Overlay*: Brand Pill + Category Hook Headline + Emotional Tag.
2. **Scene 2: The Core Differentiator (0:06 – 0:11)**  
   *Visual*: Relatable lifestyle context (e.g. older couple, focused professional, ambient setting).  
   *Overlay*: Feature Badge + 4-step progression card or primary value proposition.
3. **Scene 3: Daily In-App Experience (0:11 – 0:16)**  
   *Visual*: Human holding and interacting with smartphone.  
   *Overlay*: Real product chat or interface card with active conversation bubble and media thumbnail.
4. **Scene 4: Breakthrough Feature (0:16 – 0:21)**  
   *Visual*: Person talking on the phone, laughing, or experiencing the result.  
   *Overlay*: Real-time calling HUD / dynamic audio visualizer / low-latency metric card.
5. **Scene 5: Trust & Sanctuary (0:21 – 0:26)**  
   *Visual*: Evening / intimate bedtime / serene atmosphere with phone and device.  
   *Overlay*: Hardware integration badges (LELO, Lovense, Apple Health, Stripe, etc.) + 100% Privacy/Security guarantee.
6. **Scene 6: Grand Outro & Call to Action (0:26 – 0:30)**  
   *Visual*: Warm, captivating character inviting the viewer directly into camera.  
   *Overlay*: Glowing emblem + Free Plan Benefits Card + Giant glowing CTA Button (`[ START FREE AT DOMAIN.COM → ]`) + Leading URL.

---

## 5. Go-To-Market, Sales Psychology & Anti-Piracy Protection

### A. The "Magic Moment" Sales Funnel (The Hook & Unlock Model)
To achieve high conversion rates, customers **MUST see the ad before paying**:
1. **Frictionless Entry**: User lands on the homepage and enters their URL (e.g. `https://mybrand.com`). No sign-up or credit card required upfront.
2. **The "Holy Smokes" Moment**: In ~90 seconds, the browser displays a real-time preview of their customized 30-second ad—complete with their brand logo, mobile app screenshots, and tailored narration.
3. **The Paywall / Unlock CTA**: Below the preview video sits an unlock modal:  
   * *"Love your ad? Unlock 1080p HD, remove all watermarks, and download all 3 aspect ratios (9:16 Story, 1:1 Feed, 4:5 Mobile) for $9, or subscribe to Starter for $49/mo (10 ads)."*

### B. The 5-Layer Anti-Piracy Defense (Preventing Screen-Recording & Free Downloads)

How do we guarantee users won't just screen-record or inspect DevTools to steal the ad for free?

```
┌────────────────────────────────────────────────────────────────────────┐
│                        THE ANTI-PIRACY SHIELD                          │
├────────────────────────────────────────────────────────────────────────┤
│ 1. HARD-BURNED DIAGONAL WATERMARK                                      │
│    • Semi-opaque moving lattice: "ADBRAID PREVIEW • UNLOCK TO REMOVE"  │
│    • Rendered directly into the video pixels (cannot be hidden with CSS)│
├────────────────────────────────────────────────────────────────────────┤
│ 2. AUDIO BRANDING FINGERPRINT                                          │
│    • Subtle voice chime every 7 seconds: "AdBraid Preview"             │
│    • Renders the audio track useless for paid Meta/TikTok ad campaigns │
├────────────────────────────────────────────────────────────────────────┤
│ 3. DOWNSCALED PREVIEW STREAM (540p @ 800 kbps)                         │
│    • The browser player NEVER receives the 1080p master file           │
│    • Screen-recording captures a pixelated, compressed video           │
├────────────────────────────────────────────────────────────────────────┤
│ 4. HLS / CHUNKED STREAMING (NO MP4 IN DOM)                             │
│    • Streamed via encrypted HLS (.m3u8) segments or WebGL Canvas       │
│    • Right-click "Save Video As" and direct MP4 URL inspection disabled│
├────────────────────────────────────────────────────────────────────────┤
│ 5. PRIVATE CLOUD STORAGE WITH SIGNED URL EXPIRY                        │
│    • 1080p clean masters stored in private Cloudflare R2 / AWS S3      │
│    • Signed download links generated ONLY after Stripe webhook fires   │
└────────────────────────────────────────────────────────────────────────┘
```

### C. Why Pirated Previews are Unusable for Advertisers
Advertisers buy video ads to run on **Meta Ads Manager (Facebook/Instagram)**, **TikTok Ads**, and **YouTube Shorts**.
* **Meta/TikTok Ad Review Penalty**: Ad platforms automatically scan video creatives with computer vision. Ads containing watermarks (like "PREVIEW") or low resolutions are automatically flagged, penalized with high CPMs, or outright rejected.
* **Conversion Physics**: An advertiser will not spend $500–$5,000 on Facebook ad spend using a blurry screen-recording with audio stamps. Paying $9 (or $49/mo) to unlock the studio 1080p uncompressed masters with clean audio is a trivial business expense.

---

## 6. Technology Stack for the Standalone MicroSaaS

### Frontend Application
* **Framework**: Next.js 15 (App Router) + React 19 + TypeScript.
* **Styling**: Tailwind CSS + Radix UI / shadcn/ui.
* **Payment & Subscriptions**: Stripe Checkout + Customer Billing Portal.
* **Authentication**: Supabase Auth or Clerk.

### Backend & Asynchronous Worker Orchestration
* **Task Queue**: Inngest or BullMQ on Redis.
  * *Why*: Video generation takes ~2.5 minutes per ad package. The user interface needs real-time step-by-step progress bars (e.g. `[Step 1/5: Extracting brand assets]`, `[Step 2/5: Rendering Gemini lifestyle plates]`, `[Step 3/5: Generating AI motion]`, `[Step 4/5: Compositing vector typography]`, `[Step 5/5: Mastering multi-aspect cuts]`).
* **Worker Execution**: Dedicated Docker container on Railway, Fly.io, or AWS ECS with pre-installed `ffmpeg` and `libvips/sharp`.

### Core External APIs
* **Google Generative AI (Gemini)**: Scriptwriting, prompt engineering, and base plate generation (`gemini-2.5-flash-image`).
* **Fal.ai (Minimax Video-01 or Kling 1.5)**: High-speed video diffusion API.
* **ElevenLabs**: Expressive neural voiceover synthesis (`eleven_turbo_v2_5`).
* **Storage**: Cloudflare R2 (S3-compatible, zero egress fees for serving 15MB MP4 video downloads).

---

## 6. Seed Codebase Files (From VirtualHeart)

The prototype scripts developed and tested in this project serve as the exact functional core for the AdBraid engine:

| Script in VirtualHeart | Function in AdBraid Engine |
|---|---|
| [`scripts/generate_facebook_ad_v3_gemini_images.js`](file:///Users/amn/Documents/GitHub/Claude/VirtualHeart/scripts/generate_facebook_ad_v3_gemini_images.js) | Gemini 1080×1920 base plate generator |
| [`scripts/generate_facebook_ad_v3_minimax_videos.js`](file:///Users/amn/Documents/GitHub/Claude/VirtualHeart/scripts/generate_facebook_ad_v3_minimax_videos.js) | Fal.ai Minimax Video-01 queue and polling client |
| [`scripts/generate_facebook_ad_v3_voiceover.js`](file:///Users/amn/Documents/GitHub/Claude/VirtualHeart/scripts/generate_facebook_ad_v3_voiceover.js) | ElevenLabs 30-second paced narrator engine |
| [`scripts/build_facebook_ad_v3_overlays.js`](file:///Users/amn/Documents/GitHub/Claude/VirtualHeart/scripts/build_facebook_ad_v3_overlays.js) | Sharp/SVG glassmorphic vector compositor with real UI integration |
| [`scripts/assemble_facebook_ad_v3_video.js`](file:///Users/amn/Documents/GitHub/Claude/VirtualHeart/scripts/assemble_facebook_ad_v3_video.js) | FFmpeg multi-aspect assembler (9:16, 1:1, 4:5) with audio mastering |

---

## 7. Next Steps for Spinning into a New Repository

1. **Initialize New Git Repository**: `git init adbraid-app`
2. **Setup Next.js Frontend**: Scaffold clean dashboard with URL input box and video preview carousel.
3. **Migrate Worker Scripts**: Move the 5 generator scripts into an `/engine` or `/workers` directory wrapped in an Inngest or BullMQ job handler.
4. **Connect Storage & Stripe**: Configure Cloudflare R2 for storing video assets and Stripe webhook listeners for credit provisioning.
5. **Launch MVP**: Offer 1 free trial video ad to new users to demonstrate the zero-warp quality difference.
