# Cloverwick pre-release QA and diagnostic register

Baseline: V1.9.2, game source commit `633998ba3b0314d4413a5bbd536413741c4ce352` (Dec 10, 2026 assessment). The game source is unchanged by this diagnostic update. Re-run the full regression and the release diagnostic after each candidate build; never infer a physical-device pass from a simulator.

## Existing regression coverage

The baseline GitHub Actions regression job passed 26 save, 19 ad, 85 gameplay, and 42 browser checks (172 total), plus the packaging suite. Coverage includes startup, five seasonal services, contracts, money/XP, equipment, employees, 50-employee stress, HQ, cosmetics, achievements, prestige, camera/joystick, dark/light layout, 2D fallback, real Chromium with software WebGL, and service-worker caching and offline reload. Native packaging also passed. These are isolated automated checks, not tests on a player's iPhone.

## Expanded audit findings

| Priority | Finding | Evidence / expected fix |
|---|---|---|
| Critical | Active job resets on process restart | Snapshot omits active contract, cut tiles, player position, remaining time and per-job seed tally. User confirmed iPhone Home Screen app behavior. Save/restore must preserve the same job and avoid duplicating completed rewards. |
| High | Large company storage pressure | A synthetic 50-customer, 20,000-visit history uses about 2.30 MiB per snapshot in a UTF-16 byte model. Multiple copies exceed a simulated 5 MiB limit. Actual iOS quota/eviction behavior is unmeasured. Test bounded history/storage and recovery without blindly deleting data. |
| Medium | Short offline intervals lose fractional ticks | A single 140-second batch advances 9 ticks; ten 14-second batches advance none. Carry fractional time safely across pause/restart; retain eight-hour cap and idempotency. |
| Medium | Pending reward disappears on reopen | Last completed job bonus offer is held only in memory; regular base cash/seeds remain. The product currently expires offers when a new job begins. Decide whether an involuntary restart should preserve the offer; never reward twice or without viewing. |
| Medium | Import accepts equipment upgrades above level 10 | Normal shop cap is 10; imported speed level 1000 passes current validator. Enforce safe range while preserving legitimate legacy saves. This is an offline save-integrity issue, not evidence of an exploit by a real player. |
| Medium | Diagnostic report lacks save context | Include edition, origin, last successful write/checkpoint and storage status, without company name, balance, or save contents. |

`release-diagnostic.cjs` checks the active-job serialization contract (`activeJob`, including `player` and `jobSeeds`) and expected restoration invariants. When a fix changes the schema, evolve the test with the real restore implementation; do not merely add a dummy field to satisfy assertions. Its isolated setup/validation fixtures are not full browser simulations. Known failures must remain visible until fixed or explicitly dispositioned.

## Physical-device acceptance checklist

Record device, OS, actual game version, mode (Safari/Home Screen/Android/native), and Pass/Fail/Not tested for every row. Use a disposable company or export a backup before testing. Run online and offline when appropriate. Do not delete the user's original saved data.

| Area | Required scenarios | Status at baseline |
|---|---|---|
| Launch | Cold start, warm reopen, offline startup, refresh/update; no black screen | Not tested on physical device in this audit |
| Persistence | Mid-job background, force-quit, reboot; same contract and cut tiles, cash, seeds, equipment, crew, timer and position; no duplicate payout | Fail (user report and code; fix needs device verification) |
| Save recovery | Manual save, export/import, old format migration, corrupt primary, quota full, multiple tabs, different-origin transfer | Not tested on physical device |
| Contracts | Every service and size, switch/drop, seasonal work, completion, payment/history, no unwinnable layout | Not tested on physical device in this audit |
| Equipment | Purchase/equip/resell, fuel empty, wear 100%, upgrades, automation, transportation, insufficient funds | Not tested on physical device in this audit |
| Employees | Hire, assign, specialization, training, payroll, 8-hour offline cap, rapid background/resume, 50-employee late-game | Not tested on physical device in this audit |
| Rewards | Daily/login/achievement, prestige gate, cosmetics, duplicate claim prevention | Not tested on physical device in this audit |
| Controls | Joystick and action together, close/orient/reopen, fullscreen, zoom, rotate, menu tap targets, audio pause/resume | Not tested on physical device in this audit |
| Graphics | Light/dark, portrait/landscape, low quality, battery saver, 30-minute soak, low-memory conditions | Not tested on physical device in this audit |
| Ads | Optional simulated double net cash/seeds; skip, close, interrupt, reward exactly once; actual consent and provider test ads only on approved host | Simulation automated pass; actual provider not tested |
| Installation | iOS and Android physical install/relaunch/update, native export/share, store build version and privacy disclosures | Not tested on physical device |

## Release gate

- No unresolved critical failures or critical not-tested cases. High-risk failures must be fixed and retested or consciously deferred with documented rationale.
- All baseline automated suites green on the release candidate; new release diagnostic passing (or explicitly dispositioned tests).
- Real iPhone and Android acceptance recorded; device memory, storage and long-session behavior checked.
- Keep real ads disabled until approved commercial site, consent, policy and provider test verification are complete; app stores require separate native qualification.
- No production game changes or real ad activation in this diagnostic commit.

## V1.9.2.1 repair candidate

- Active-lawn restoration, player position, job timer, session seed tally, checkpoint recovery and layout seed consistency now pass isolated diagnostics. The browser suite includes a real mobile-viewport fresh-page reopen test; a physical iPhone Home Screen app is still required to verify the reported issue.
- Five-second foreground autosaves and immediate job-start/background saves reduce unplanned loss. Browser process termination can still prevent a final write; export an important company before applying an update.
- Customer visit history remains intact. Quota-aware backups may rotate fewer than five copies; the primary is never deleted to make room. Large individual saves can still exceed real device capacity; physical quota validation remains required.
- Fractional offline tick time now persists across reloads. Reports now include edition, origin, last save and checkpoint presence, without company details.
- Equipment import limits and pending job reward recovery are open for the next update. Live advertising stays disabled. Strict release audit and physical device gates are mandatory before major release.


## V1.9.2.3 checkpoint repair candidate

- Actual iPhone report on V1.9.2.2 showed a successful primary write (3,378,071 characters), no checkpoint and an empty backup list. A storage-capacity constraint is strongly suspected, not directly measured.
- Recovery checkpoints and rotating backups fall back to lossless, checksummed dictionary packing if full JSON cannot fit. The primary save and player export format remain unchanged. Old uncompressed recovery copies remain readable.
- Regression covers constrained storage, corrupted packed checkpoints, Unicode names, recovery from packed backups and a synthetic company of approximately the reported size. No customer history is removed. If even packed copies exceed capacity or access is denied, keep the explicit warning.
- Physical iPhone verification is still required. The primary remains bounded by browser storage limits; future growth may require a more scalable storage architecture. The two unrelated release diagnostic findings remain open.


## V1.9.2.3 physical iPhone playtest — Dec 10, 2026 (local)

Regular iPhone Home Screen app, player-reported:
- Save warning disappeared — PASS.
- Manual save — PASS.
- Company survives reopening — PASS.
- Unfinished lawn survives reopening — PASS.
- Completing a contract causes no save warning — PASS.

The reported save defect is resolved in the tested scenarios. Force-quit, OS eviction, physical Android/native and long-session performance remain separately unverified. The V1.9.2.3 regression (run 48695332860) passed 28 save, 19 ads, 86 gameplay, 43 browser and 18 packaging checks; Android debug and iOS simulator builds also passed. The expanded diagnostic reports 34 pass, 2 known failures and 5 not tested.

## V1.9.2.4 performance repair candidate

Player reported substantial lag mowing alongside two or more employees and occasional solo lag. Automatic large recovery packing moves into a Web Worker when supported; primary writes, explicit manual saves, job completion and background lifecycle saves remain synchronous. Seed pickups update the wallet immediately and are persisted in the normal 5-second autosave or at lifecycle/job-completion boundaries rather than triggering an entire save for each pickup. Old worker outputs cannot overwrite a newer save. Employees reuse detour waypoints and throttle retries; high-DPI scenes with multiple employees reduce render resolution, shadow refresh frequency and clipping particle count without changing the stored graphics setting or employee productivity. Physical FPS and responsiveness must be retested.


## V1.9.2.4 physical iPhone playtest

Player reported PASS for solo mowing, mowing with one employee, mowing with two or more employees, no noticeable autosave freezing, employee obstacle navigation, and company/lawn save persistence. Remaining feedback: several seconds between lawn completion and the reward offer. Hosted regression, native build, and deployment completed successfully. This acceptance is limited to the scenarios reported, not exhaustive device performance.

## V1.9.2.5 completion responsiveness candidate

Completion previously refreshed all visit history rows twice, including while the history overlay was closed. The history list now builds only on explicit viewing/sorting, and each customer's visit details are loaded newest-first in pages of 100. Complete visit records remain in the save; closing history discards only the rendered UI. Completion retains a verified synchronous primary save before showing the offer, uses background recovery packing when supported, and avoids duplicate refresh. Browser/game regression exercises a large customer history and verifies same-tick popup construction, bounded history rendering, complete saved visit records, and older-visit access. Physical iPhone popup timing remains to be tested.

## V1.9.2.5 physical iPhone playtest

Player reported PASS for all six checks: reward popup appears promptly after completing a lawn; cash and seeds awarded correctly; customer history displays correctly; older visits remain accessible; mowing remains smooth; company progress saves correctly. No additional feedback. The reported completion delay is resolved in these tested scenarios. This does not verify interrupted reward recovery, real network ads, physical Android/native installation, or long-session performance. The two previously identified release diagnostic failures (equipment import upgrade limits and unclaimed post-job reward recovery) remain open.

## V1.9.2.6 stability candidate

The two remaining software diagnostic failures are addressed. An earned but unclaimed contract reward is now written atomically with the completed contract, retained through app restart, and cleared with the bonus or explicit skip. Backgrounding a simulated rewarded ad does not award anything; the offer remains available on return. No completed contract is replayed. New imports require integer upgrade levels 1–10; existing legacy saves with higher or fractional positive values are normalized to supported levels while preserving their cash and customer history. Device and live-provider verification remain required.

Local validation: 30/30 save tests, 19/19 ad tests, 39 diagnostic passes, zero diagnostic failures, five untested physical/provider scenarios. The full release gate remains blocked until critical physical-device validation is complete. Hosted gameplay, browser and packaging regression and native builds are separate checks.

The initial hosted test caught a resumed-lawn completion lacking a generated display name. The follow-up patch derives that name from the saved customer surname and uses a fresh service-worker cache revision. The existing resumed-lawn regression now checks the pending record name too.

The corrected playable build is labeled V1.9.2.6.1 to keep the application and cache versions synchronized; the initial V1.9.2.6 candidate is superseded.


## V1.9.2.6.1 physical iPhone retest — Dec 12, 2026 (local)

Player reported 4/8 pass: build label, no reward for interrupted ad, duplicate bonus prevention, and cash/seeds/customer history. Failed: force-quit unfinished lawn restoration, resumed customer name, pending offer reopening, and manual save without warnings. The player explicitly reported storage full and a complete restart of lawn progress/choice in the iPhone Home Screen bookmark app; smoother shadow animation requested. Release gate remains blocked.

## V1.9.2.6.2 storage and resumed-lawn repair candidate

The current primary can now migrate to a lossless checksummed packed snapshot when a normal write hits quota (or established large-save pressure), without deleting the primary or customer history. The compact primary reuses independently verified visit histories across foreground saves; changed records are recompressed, and the verified primary bytes are reused for the checkpoint immediately. Legacy JSON and CRCP1 recovery data remain readable, and normal player export remains JSON. A valid primary is protected when even compact writes cannot fit. Explicit restore/import still requires protecting the existing company. Do not downgrade an installed game with a new compact primary: older builds may not understand CRCS1. An export is recommended first.

Active jobs now freeze their actual expanded geometry, service, payout and initial time alongside the cut map, seed tally, player position and layout visit. This fixes restoration of employee/HQ-scaled lawns, including the restored customer display name. Legacy layout-only saves try the current scaled offer and then legacy base dimensions when needed; mismatches from older saves cannot always be reconstructed. Pending offer and payout persistence use the same verified primary.

Player and employee shadows in reduced/busy rendering modes now use lightweight soft ground-contact meshes aligned to terrain each rendered frame instead of stepped dynamic shadow-map silhouettes. Real directional shadows are preserved for static scenery and in unthrottled high mode. Real iPhone appearance, performance, storage quota and forced termination are not established by automated tests.

New focused diagnostics cover quota pressure with a 55,000-visit company, exact scaled-lawn restoration, pending offer persistence, corruption fallback, reuse of unchanged histories and shadow geometry. The mobile viewport browser regression additionally exercises a full primary quota, manual save, fresh-page lawn recovery, completion and a one-time resumed reward. Physical iPhone must pass before release. An old build may block Save and apply update when its storage is full; export current progress and protected stored data first, then fully close the Home Screen app and other game tabs to let the waiting worker activate. Never clear the browser's data.

## V1.9.2.6.3 startup precision follow-up

The hosted regression detected a second startup-specific issue: employee initialization at zero elapsed time could cut fresh tiles on the restored lawn. Zero-time worker setup now only creates/assigns the actors; it cannot cut grass or grant rewards. The exact cut mask is checked after fresh initialization. The browser quota fixture holds employees on an unavailable manual assignment to distinguish saved tiles from genuine live gameplay. The service-worker cache and game versions are advanced together. V1.9.2.6.3 supersedes V1.9.2.6.2.

## V1.9.2.6.7 · Restart checks for Cloverwick LT

- The packaging test compares the entire saved QA company before and after a reload at the same time, with animation frames stopped. Separate tests run the game clock for employee mowing and offline pay. Employees and the job timer wait for the playable screen.
- In Save & Recovery, the manual confirmation describes the last verified write. The On launch entry describes the loaded save before live play. A match applies to that stored copy. It cannot detect play after the last successful write. The problem report includes the result and source, without the customer, cut map or balances.
- The hide handler still saves the primary and checkpoint synchronously. A second hide event retries a failed primary write. Scheduled backup rotation waits for foreground play. A failed backup keeps its warning until a successful retry. Test the large company on a phone for pauses during backup rotation.
- If a lawn cannot be reconstructed, auto-saving pauses to preserve the original data. Use the protected export before attempting recovery. Test recovery with a disposable save.

### Phone retest · pending

Use a test company on both iPhone Home Screen and Android. Keep the original installation. Before updating, use **Settings → Save & Recovery → Export current company**. Apply the update in **App & Offline Play** and verify the version, Cloverwick icon and existing progress.

1. Start a solo lawn, cut a recognizable pattern and tap **Save now**. Compare the customer, cut count, job seeds and time with the confirmation.
2. Immediately force-close and reopen offline. Inspect **On launch** and confirm the same customer, pattern, position and remaining time. The timer runs again once the lawn appears. Repeat with employees.
3. Complete a job and force-close at the reward offer. Reopen and compare the cash and seeds. Complete the simulated reward once, reopen again and verify it cannot pay a second time. Repeat with a skip.
4. On a test device, check backup recovery, export and import, low storage and recovery after freeing space. Run a 30-minute session with employees, noting heat, stutter and lost progress. Record device, OS, version and each result. Attach the in-game report for any failure.

Physical checks, signed distribution and live provider approval remain separate release gates. Simulated ads only.

## Cloverwick LT V2.0.0 RC1 · Physical playtest pending

Use [the interactive iPhone playtest](../iphone-test.html) in Safari alongside the existing Home Screen app. Before updating, export the current company and keep the original app. Confirm the same 2.0.0 RC1 label in Settings and on the title screen. Record a device result separately from browser simulation. Do not fill up a phone or overwrite a real company to force a recovery test.

- Compare the start screen, overhead and zoom views, mower, operators, crew, terrain, home, HQ, garage and all six panels. On small screens check controls, the job progress and reward choices in portrait and landscape. Repeat with Light, Dark and Battery saver.
- Recheck the exact customer, cut tiles, position, job seeds and timer across an offline force-quit, both solo and with a crew. Check the optional reward before accepting, after accepting and after skipping it. A claim must be paid once.
- Compare the frame rate, heat and pauses during a 30-minute crew session. Report low-storage behavior only on an appropriate test device. Include the build, model, iOS version and reproduction notes.
- Preserve the regular app URL, app ID, installation artwork, storage keys, compact save and checkpoint formats. Live ads stay disabled. No native store submission or device result is implied.
