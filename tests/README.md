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
