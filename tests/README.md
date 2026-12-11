# Crossroads quality assurance

Run the isolated regression tests from the repository root:

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

- `save.cjs`: simulated storage, clocks and file operations; verifies rotation, recovery, import/export, legacy migration and offline earnings.
- `game.cjs`: actual in-page game logic executed in a simulated DOM with real Three.js geometry and a simulated renderer; covers the tutorial, all five services, equipment, employees, contracts, HQ, prestige, diagnostics, edge cases and performance.
- `browser.cjs`: real Chromium and software WebGL, light/dark, mobile portrait/landscape and desktop. Uses isolated local storage and a pinned local Three.js library. It does not connect to the live game or change player progress.

These tests are not a substitute for physical iPhone/Android acceptance, actual GPU benchmarks, or battery measurement. The source has no test-only hooks in production; the game test instruments the script locally. If the version changes, keep the diagnostic version aligned with the header. For a custom Chromium binary, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

V1.9.0: `npm run test:packaging` verifies the manifest, local asset integrity, service worker, offline reload and export, safe update activation, saving failure, and no external game network requests. Browser smoke tests now use the actual local web files including the service worker, and cover tablets. `npm run build:web && npx cap sync android` generates native assets from the same source; on macOS also run `npx cap sync ios`. Native CI compiles debug Android and unsigned simulator iOS packages separately from regression checks. Native hardware behavior still requires private beta.

V1.9.0.13: Startup sequence and About credits are checked at all eight browser viewports. Game tests cover autoplay-gesture signature gating, saved mute, and separate player branding; packaging verifies offline logo decoding. Set BRANDING_SCREENSHOTS=1 for optional startup captures.

V1.9.1: `node tests/ads.cjs` verifies simulated reward completion/cancellation, cooldown boundaries, isolated save keys and interstitial eligibility. The regular edition has no ads. Open `?adTest=1` for separate test progress; no network SDK, tracking or real purchases are configured. The native package version remains 1.9.0 until store-build qualification.

V1.9.1.1: the only optional rewarded ad now doubles exactly the previous completed personal contract’s net cash and seeds collected during that contract. The offer is optional, expires when declined or a new contract begins, and grants nothing when cancelled. Legacy ad-save fields remain valid; standalone rewards/boosts no longer apply. Real ads remain disconnected.

## Expanded pre-release diagnostic

Run `npm run test:release` before a release. This dependency-free suite exercises extracted production logic and reports PASS, FAIL and NOT TESTED. A nonzero exit means a diagnostic requirement failed. `npm run test:release -- --report-only` is for triage while known defects are open; it is **not** a release approval. `--json` also emits structured results. The physical-device checks must be completed separately. See [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

Do not treat all automated passes as a release certification. Some checks use deliberately constrained fixtures and simulated storage. Preserve real saves, test with disposable companies, and keep live advertising disabled until approval and on-device validation.

V1.9.2.1 adds active-contract serialization (cut indices, visit seed, player position, timer, and job-specific seeds), five-second foreground saves, offline tick remainder persistence and quota-aware backup rotation. The normal `npm test` command now runs the expanded report. For every major release, run the strict `npm run test:release` and complete the physical-device checklist before public launch.
