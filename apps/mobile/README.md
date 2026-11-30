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
