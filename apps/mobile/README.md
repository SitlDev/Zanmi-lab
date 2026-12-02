# Zanmi store app (iOS / Android)

A thin native shell around the Zanmi web app. Every request it makes is marked as the store app
(user agent `ZanmiApp/<version> (ios|android)`, header `x-zanmi-surface`, cookie `zanmi_surface`),
so the server runs **store-safe mode** (`apps/web/src/lib/store-safe.ts`): companion, friend and confidant, no explicit content.

## What the shell does
- Opens `https://zanmi.app/app/chat` (change `expo.extra.zanmiUrl` in `app.json` to point a build at the lab).
- Keeps sessions, voice calls (microphone), photo uploads (camera / library), swipe-back and pull-to-refresh.
- Web checkout and pricing pages never open in the app (App Store rules); a "coming soon" notice shows until in-app purchase is added.
- Other websites, email and phone links open outside the app.
- Loading screen and a "Try again" screen when offline.

## Zanmi+ in the app (in-app purchase)
Every upgrade button in the web app opens the native paywall (`src/Paywall.tsx`): Apple / Google subscription,
Restore purchases, Terms and Privacy, and — on the US App Store storefront only — a link to subscribe on zanmi.app.
RevenueCat tells the server (`/api/revenuecat/webhook`), which turns Zanmi+ on or off.

One-time setup:
1. **App Store Connect:** create the app (`com.amn.zanmi`), then two auto-renewable subscriptions in one group,
   e.g. `zanmi_plus_monthly` and `zanmi_plus_annual`. Sign the Paid Apps agreement and add banking/tax.
2. **RevenueCat** (free up to $2.5k/month in tracked revenue): new project → add the iOS app (App Store Connect API key /
   in-app purchase key) → products → entitlement **`zanmi_plus`** with both products → a **current** offering with
   Monthly and Annual packages. Copy the public iOS SDK key into `app.json` → `expo.extra.revenuecatIosKey`.
3. **Webhook:** RevenueCat → Integrations → Webhooks → URL `https://<your site>/api/revenuecat/webhook`,
   Authorization header = a long random string. Put the same string in the web app's env as `REVENUECAT_WEBHOOK_AUTH`.
4. In-app purchase needs a development or EAS build — it doesn't run in Expo Go (the paywall says purchases aren't set up).

## Run it
```bash
npm install                     # from the repo root
cd apps/mobile
npx expo start                  # scan the QR code with Expo Go, or press i for the iOS simulator (Mac)
npm test                        # navigation and app-detection tests
```

## Build for TestFlight / the App Store
1. `npm i -g eas-cli` then `eas login` (Expo account) and `eas init` (adds the project id to app.json).
2. `eas build --profile lab --platform ios` for an internal test build, or `--profile production` for the store.
3. `eas submit --platform ios` (needs the Apple Developer account, $99/year, and an App Store Connect app for `com.amn.zanmi`).

The icon and splash in `assets/` are simple placeholders — replace them before submitting.
