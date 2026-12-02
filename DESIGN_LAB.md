# Zanmi Design Lab

A sandbox for trying new designs and features on the real app before they reach `main`.

## How it works

- Set `NEXT_PUBLIC_DESIGN_LAB=1` on the lab deployment only. Without it, nothing in this file has any effect.
- A floating **🎨 Design Lab** button (bottom-left) switches between the current look and five candidate designs. You can also link straight to one with `?design=<id>` (e.g. `/landing?design=morning-letter`).
- Each design only overrides the existing CSS design tokens (`apps/web/src/app/lab-designs.css`), so every page — landing, chat, pricing, settings, admin — restyles at once. **No copy is changed.**
- With the flag on, the site is set to `noindex` so search engines don't pick up the lab.

## Designs (concept mockups generated in Higgsfield)

| id | Name | Idea | Closest competitor pattern |
|---|---|---|---|
| `midnight-velvet` | 1 · Midnight Velvet | Today's brand, refined: oxblood, rose, gold, Cormorant serif, cinematic portrait hero | Candy AI (visual premium) |
| `morning-letter` | 2 · Morning Letter | Warm cream "journal" — memory shown as notes and dated entries; trust-first | Nomi / Replika (warmth, memory) |
| `signal-glass` | 3 · Signal Glass | Product-led: hero is a live chat + voice call; aurora glass, modern sans | Kindroid / Pi (show the product) |
| `the-roster` | 4 · The Roster | Curated companion gallery; pick a face first, dating-app flow | Kupid / Candy (roster conversion) |
| `phase-journey` | 5 · Phase Journey | Narrative scroll through Zanmi's 4 relationship phases; dusk gradient, bond meter | Unique to Zanmi |

Token swaps are step 1. Once a direction is picked, its layout changes (hero, roster grid, phase timeline, etc.) get built here as lab-only components, then ported to `main`.

## Promoting a design to main

1. Pick the winner; copy its token block from `lab-designs.css` into `globals.css` `:root`.
2. Port any lab-only components that were approved.
3. Remove `DesignLabSwitcher` and `lab-designs.css` from the PR to `main`.

## Concept mockups (Higgsfield, Nov 29 2026)

| Design | Desktop landing | Mobile |
|---|---|---|
| 1 · Midnight Velvet | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152317_134ba1bf-f7d5-4fed-8d2e-5f3314c2f7d3.png) | [chat](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152316_6e14550a-010a-45aa-8f71-00cb89f3f942.png) |
| 2 · Morning Letter | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152419_71f5d0d7-b09c-4caa-840c-a0e3967b1407.png) | [chat](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152317_cf3709cc-ad49-4f27-9429-666df0249193.png) |
| 3 · Signal Glass | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152315_433e063f-80d4-4d1b-aa8f-3fea9cdb3972.png) | [voice call](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152317_8b3b0c3f-4136-4edb-b324-5fefe311e652.png) |
| 4 · The Roster | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152317_0000c315-f86b-4826-9c10-34c5ca1cae74.png) | [profile card](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152315_4bab101e-13da-4450-92f3-2177b1fa5bb3.png) |
| 5 · Phase Journey | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152419_c671b3c7-2f0d-4efc-ac15-7dd20c65ef59.png) | [bond screen](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152316_d8f90f6b-f247-49c8-abc7-412f72e6052a.png) |

Mockups use real headline copy; any other text in them is placeholder for layout only.

## Feature lab (Kindroid gap list)

Run `supabase/migrations/20261129_a_companion_guidance.sql` on the lab database first (adds 4 nullable columns to `partners`; safe and idempotent).

| # | Feature | Status in lab | Where |
|---|---|---|---|
| 1 | Memory Journal | **Built** — `/app/memories`: pin / edit / delete / add memories, keyword memories; pinned memories recalled first in chat and calls | `app/app/memories`, `actions/memory-journal.ts` |
| 2 | Directives | **Built** — per companion, Settings → personality; applied to text chat and voice calls | `components/settings/CompanionGuidanceEditor.tsx`, `lib/companion-guidance.ts` |
| 3 | Example messages | **Built** — same card as directives; style-only reference | same |
| 4 | Group chats | Not started — needs #9 first | — |
| 5 | Shared group memory | Not started — needs #4 | — |
| 6 | Live chat actions | **Built** for calls (`[CALL]` → ringing banner, voice users, 6h cooldown). Unprompted photos already existed via `[IMAGE: …]` | `lib/live-call-action.ts`, `components/chat/IncomingCallBanner.tsx` |
| 7 | Couple selfies | Already in Zanmi (`COUPLE:` photos with face swap) | `actions/chat.ts` |
| 8 | Message branching | **Built** — "New reply" + ‹ 1/3 › on the latest text reply | `lib/reply-branches.ts`, `components/chat/ReplyBranchControls.tsx` |
| 9 | Multiple companions | **Built** — `/app/companions` (sidebar → Companions): switch, add new (`/onboarding?new=1`), archive/restore. Spark 1, Zanmi+ 10 (archived don't count). New companion becomes active; character-card import now adds a companion too | `actions/companions.ts`, `app/app/companions`, `lib/companion-switch-client.ts`, migration `20261129_b_multi_companion_state.sql` |
| 10 | Send images to companion | Already in Zanmi (photo attach in chat input, vision analysis) | `ChatInput.tsx`, `analyzeUserImage` |
| 11 | Custom voices | Already in Zanmi (VoicePicker: 3 designed voices; custom ElevenLabs voice ID) | `components/settings/VoicePicker.tsx` |
| 12 | Internet access | **Built** for every model — reads shared links (private IPs blocked) and answers explicit "look it up" requests via grounded search. The Gemini route already had Google Search | `lib/web-context.ts` |

Unit tests: `npx tsx --test src/lib/__tests__/{companion-guidance,live-call-action,reply-branches,web-context}.test.ts` (from `apps/web`).

| 13 | Video calls (Live Avatar) | **Step 1 built** — voice connects as before; a looping idle clip of the companion (fal, made once per portrait from the profile photo, never from chat photos) fades in over the portrait as soon as the call opens and reacts subtly while the companion speaks. The clip is warmed up when the chat loads, so it's usually ready before the first call. Migration `20261202_b_call_idle_clip.sql`. **Step 2 (live lip sync) waits on a provider pick + API key** — Simli recommended (cheapest, fastest); needs the call's audio stream fed to the provider | `lib/call-idle-clip.ts`, `getCompanionIdleClip` in `actions/chat.ts`, `VoiceOverlay.tsx` |

### Multiple companions: database steps (in order)
1. `scripts/multi-companion/backfill.sql` (or the on-deploy `mc-backfill`) — fills `partner_id` and `users.active_partner_id`. Rows left with NULL `partner_id` show under every companion, so the backfill must be complete.
2. `supabase/migrations/20261129_b_multi_companion_state.sql` — one `relationship_state` row per companion (unique `(user_id, partner_id)`, Postgres 15+). Until it runs, the app falls back to the old one-row key, which means companions share phase/health.
3. `supabase/migrations/20261129_a_companion_guidance.sql`.

How switching works: the server sets `users.active_partner_id`; the browser clears the 3 companion caches and reloads, and the normal sync hydrates the new companion.

### Next: group chat → shared memory
1. Group chat: a `group_threads` table (members = partner ids), one reply per member per turn with each member's own prompt, messages stored with `partner_id` per speaker.
4. Shared memory: after each group session, summarize per member into that companion's `discovery`/`memoirs`.

## App Store build: store-safe mode (step 1 of the iOS app)

One account, two experiences. The website keeps everything; the App Store / Play Store app is a companion, friend and confidant (Kindroid's model). The server decides per request — no separate codebase.

**How a request is recognized as the app** (`lib/app-surface.ts`): the app's WebView user agent ends with `ZanmiApp/<version> (ios|android)`, and it also sends header `x-zanmi-surface: ios|android` (cookie `zanmi_surface` as a fallback). Faking it can only make a session *more* restricted.

**What store-safe mode does** (`lib/store-safe.ts`, wired in `actions/chat.ts`, `actions/relationship.ts`, `app/api/elevenlabs/agent/route.ts`):
- Top-priority prompt rules on text chat and voice calls: friend/confidant, PG-13 affection at most, no sexual content, warm redirects (no lecturing, no mention of plans, the website or "uncensored"), clothed photos only, no toy commands, crisis line (988) when someone is at risk.
- Phase capped at 2, no uncensored model routing, no haptics, no admin bypass — for every plan.
- Every reply passes a last filter: explicit photo flags removed, explicit photo tags dropped, toy commands removed, explicit upsells and web checkout links removed, and sexual prose replaced with a warm redirect.
- Photos: forced through the clothed path for every plan; no Zanmi+ upgrade wall in the app.
- Video moments: won't animate a photo that was explicit (e.g. sent on the web).
- Chat history in the app hides explicit photos and texts from web chats (the database is unchanged).
- User uploads: photos showing nudity are blocked — not described, not saved to profile, hidden from the thread.

Known limit: voice calls stream straight from ElevenLabs, so they rely on the prompt rules (no output filter).

**Next steps for the iOS app**
1. ~~App shell~~ **Built** — `apps/mobile` (Expo 51 + WebView): marks itself as the store app, voice/camera/photo permissions, web checkout kept out, external links open outside, offline screen. See `apps/mobile/README.md`. Icons are placeholders.
2. ~~Hide web-only UI~~ **Built** — `<html data-store-app>` is set before first paint in the app; anything tagged `data-web-only` is hidden by CSS. Hidden: Plan & billing and Hardware & Haptics in Settings, the haptics guide tab, smart-toy modal, welcome offer banner, upgrade buttons/links (the upgrade modal becomes a "Zanmi+ is coming to the app" notice), explicit level-up unlocks and "uncensored" wording. `/checkout`, `/pricing` and `/landing` send the app back to the chat. Helpers: `lib/store-app-client.ts` (`useIsStoreApp()`), `components/store-app/`.
3. ~~In-app purchase~~ **Built** — Apple/Google in-app purchase through RevenueCat, plus a "subscribe on zanmi.app" link shown only on the US App Store storefront (allowed by guideline 3.1.1(a) since May 2025; 0% Apple fee for now, a court may set one later). Every upgrade button in the app opens the native paywall. RevenueCat → `POST /api/revenuecat/webhook` → `users.plan_id`. Zanmi+ stays on while either Stripe or the store still pays (`lib/subscription-sources.ts`), and the Stripe webhook now follows the same rule. Setup steps: `apps/mobile/README.md`.
4. ~~Store requirements~~ **Built** — a flag under every companion message opens a report sheet (7 reasons + note); the report is stored in `message_reports` (migration `20261202_message_reports.sql`) and the message is hidden for that user; admins review at `/admin/reports`. Meta Pixel is off inside the app (no tracking prompt needed). Account deletion already existed (Settings → Privacy). Draft listing, 18+ age-rating answers, privacy label and review notes: `apps/mobile/store/app-store-listing.md`. Block isn't needed for 1:1 AI chat; it comes with group chats.
