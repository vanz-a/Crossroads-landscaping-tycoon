# Crossroads Landscaping Tycoon — store listing drafts
**Version:** 1.9.0 (build 15; game patch 1.9.2.6.4). **Bundle/application ID:** `com.vanza.crossroadslandscaping` (provisional until registered). **Home-screen name:** Crossroads.

## Draft listing
- Developer: VANZ-A Game Design (display name subject to store account registration).
- Studio brand asset: [approved VANZ-A logo](../assets/vanz-a-logo.webp), optimized for local loading without changing the artwork. Keep the original studio identity on marketing material; the app icon remains Crossroads-specific.
- Marketing credit: Developed by VANZ-A Game Design.
- Name: Crossroads Landscaping Tycoon (29 characters)
- Subtitle / short description: Build your landscaping empire.
- Category: Games / Simulation
- Description: Start with a small lawn-mowing job and grow your own landscaping company. Complete mowing, leaf removal, snow removal, seed planting and irrigation contracts. Purchase equipment and upgrades, manage and train a crew, and expand your headquarters from a home garage to a corporate operation. Customize your player and company, unlock rewards, and enjoy relaxed gameplay with changing weather and day/night cycles. Play offline, choose graphics settings for your device, and export or import your local progress.
- Keywords (draft): landscaping, mowing, lawn, tycoon, simulation, business, garden, idle, management
- Monetization: no ads, in-app purchases, tracking or accounts in this version.
- Privacy policy: https://vanz-a.github.io/Crossroads-landscaping-tycoon/privacy.html
- Support: https://github.com/vanz-a/Crossroads-landscaping-tycoon (Settings → Report a problem also supports optional sharing).
- Ratings, age range, content declarations, platform privacy questionnaires and store review are pending developer review; no rating is claimed.
- Icon: `app-icon-1024.png` (opaque RGB); original angular cyan Crossroads C with mowing stripes and orange accent on midnight navy, matching the VANZ-A app family. Web, maskable, iPhone and native assets use the same artwork.
- Screenshots: `gameplay-phone.jpg`, `company-phone.jpg`, `settings-dark-phone.jpg` are actual browser game captures at a simulated 1290 × 2796 phone resolution, no mock UI. Obtain device-specific native screenshots during beta; don't represent these as captured on a physical device.

## Native private beta
1. Use the free web app first. Export a save in Settings before installing or changing browser/app. Import it in the new edition if necessary.
2. Build the local bundle with `npm ci && npm run build:web`.
3. Android: `npx cap sync android`, then `cd android && ./gradlew assembleDebug` (Android SDK 36, JDK 21). Build the signed production AAB only after registering the identifier and securing the developer-owned signing key.
4. iOS: `npx cap sync ios` then open `ios/App/App.xcodeproj` on a Mac with compatible Xcode 26+. Select your development team and sign when ready. Simulator builds do not require store enrollment; they are not installable on a physical iPhone. Use TestFlight when Apple developer enrollment/signing are complete.
5. GitHub Actions runs unsigned/simulator and test/debug build jobs and uploads artifacts when successful; no publishing or account fees are authorized by this version. A debug Android APK is not a store release.
6. Verify real native installs, file picker / system share flows, permissions, launch screen, iPhone/Android/tablet safe areas and full regression checks before store submission. Neither browser nor native edition syncs saves automatically. The installed PWA may use separate storage depending on browser.
7. Future ad integrations require a fresh privacy review and consent strategy, not an SDK in this build.
