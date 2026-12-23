# Tasks — Verify organic topographic waves on web

Follow the approved [specification](spec.md) and [technical plan](plan.md). This batch gathers web evidence for the existing design. Preserve the current source, visual design and data. Report defects or missing evidence before any repair. Native validation remains deferred. Historical checks below retain their original status and do not satisfy the revised batch.

## Proposed batch — T10–T15

This sequence is a proposal for explicit implementation approval. T10 establishes the sample environment and visual baseline. T11 and T12 use that environment for independent motion and responsiveness checks. T13 establishes preference behavior for T14. T15 closes the evidence and cleanup checks. Individual task approval remains possible.

- [ ] **T10 — Establish isolated web evidence and compare all tab visuals.** AC-1, AC-4, AC-5
  - **Files** — Read `src/app/(tabs)/`, `src/app/weight-history.tsx`, `src/components/screen.tsx`, `src/components/glass/glass-card.tsx`, `src/components/topo/topo-backdrop.tsx`, `src/lib/preview.ts`, `src/features/auth/auth-provider.tsx`, `src/db/database.web.ts`, `src/db/sync-provider.tsx`. Use the existing preview and temporary sample-only evidence setup as needed.
  - **Dependencies** — None in the revised batch.
  - **Done when** — Record browser/version, build, theme, zoom, phone and app viewport sizes, data set, motion preference and capture method. Verify the sample frame targets 8083 with local preview enabled, isolated preview identity and `prtracker-preview.db` without remote sync before any writes. Use synthetic entries on at least two recent dates and enough rows to scroll, with fewer than 30 total. Record default waves on all five tabs and return to Progress, including full trend open and closed. Compare approved baseline with matched captures at multiple phases for styling, fade, layout, GlassCard, visible contours, legibility and control contrast. Record missing baselines or evidence as gaps.

- [ ] **T11 — Verify wave shape and continuity across two loops.** AC-2, AC-3
  - **Files** — Read `src/components/topo/topo-wave.tsx`, `src/components/topo/topo-wave-data.ts`, `src/components/topo/wave-geometry.ts`. Use supported recording and temporary diagnostics only if needed.
  - **Dependencies** — T10.
  - **Done when** — Record focused Progress with normal motion for more than 24 seconds with margin around two 12-second boundaries. Review at normal speed and frame by frame. Track the same nested group against fixed landmarks through expansion and contraction. Cite timestamped frames showing shape and gap changes, staggered bending and retained order. Compare corresponding frames 12 seconds apart and inspect both seams for jumps, flicker, abrupt resets or rigid drift. Record capture gaps and withhold a pass if continuity cannot be established.

- [ ] **T12 — Measure web interaction feedback and scrolling.** AC-6
  - **Files** — Read `src/features/weight/weight-card.tsx`, `weight-chart.tsx`, `weight-log-card.tsx`, `weigh-in-list.tsx`, `use-weigh-ins.ts` in the weight feature directory and `src/components/screen.tsx`. Use a temporary timing harness or supported browser tracing.
  - **Dependencies** — T10, T11.
  - **Done when** — Confirm ongoing waves in an exact 360 × 780 app viewport. If the phone frame has a shorter inner viewport, record both sizes and use a separate exact-size sample run for timing. Repeat chart presses and drags, individual digit and decimal inputs, unique valid saves and sustained history scrolls in both directions. Measure input timestamps to first presented expected feedback using aligned traces and frames. Report per-action and combined counts, misses, timings and unrounded fraction within 100 ms, requiring at least 95%. Report maximum visible scroll-progress gap during sustained input away from endpoints, requiring no stall over 100 ms. Check exact typed values, one new row per save, no duplicates and persistence after reload. Record timing resolution and overhead; callback times alone cannot establish a pass.

- [ ] **T13 — Verify web reduced-motion changes and recovery.** AC-8
  - **Files** — Read `src/components/topo/use-topo-motion.ts`, `src/components/topo/topo-wave.tsx`, `src/components/topo/topo-backdrop.tsx`. Use browser or OS reduced-motion controls.
  - **Dependencies** — T10.
  - **Done when** — Enable the actual reduced-motion preference before opening Progress, then repeat by enabling it during motion. Verify preference inside the app, visible styled stationary paths and zero recurring animation publications after settling in both cases. Disable while focused and confirm positive updates and normal motion. Record transitions, settled intervals and recovery, then restore the original preference. Native power combinations remain deferred.

- [ ] **T14 — Verify web exposure, focus and interruption recovery.** AC-9, AC-10
  - **Files** — Read `src/components/screen.tsx`, `src/components/topo/topo-backdrop.tsx`, `src/components/topo/use-topo-motion.ts`, `src/components/topo/topo-wave.tsx`, `src/components/ui/alert-dialog.tsx`, route layouts and `src/app/weight-history.tsx`. Use scoped observation or temporary publication counters if needed.
  - **Dependencies** — T13.
  - **Done when** — Record baseline, transition, settled interval and recovery for app tab switches, full trend and back, browser focus loss while document remains visible, and hidden browser tab. Confirm actual focus and visibility signals, positive updates on exposed eligible instances and zero recurring updates with stationary geometry on paused instances. Open a sample deletion confirmation, verify motion behind the partial overlay while focused, and cancel without deleting. Restore focus and visibility after each pause, including preference changes while away in both directions. Compare first resumed frames and cadence with normal motion, checking for jumps, catch-up, bursts or restart while another blocker remains. Distinguish mounting and layout updates from animation publications.

- [ ] **T15 — Close web evidence and restore the preview.** AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10
  - **Files** — Record results in `specs/progress-topo-waves/validation.md` in the validation phase. Inspect files and temporary resources used in T10–T14. No production edits are planned.
  - **Dependencies** — T10, T11, T12, T13, T14.
  - **Done when** — Preserve reproducible capture references, commands and exit codes, raw counts, limitations and per-criterion web outcomes. Identify AC-7 as deferred native evidence and record the later matched 60-second normal versus settled Battery Saver update-count and restoration check without claiming a web pass. Remove temporary observers, counters, fixtures, profiles, harnesses and launcher workarounds; restore settings and confirm the ordinary preview works. Run `npx expo lint` and `npx tsc --noEmit` after cleanup, recording exit codes. If the Windows launcher fails, record it and retry with `node node_modules/expo/bin/cli lint` and `node node_modules/typescript/bin/tsc --noEmit`. Report defects or required evidence gaps to the orchestrator and leave affected tasks unchecked. Independent AC validation follows separate approval.

## Historical implementation records

The following records describe the earlier Progress-only implementation and its original checks. Their design, timing targets and native requirements were superseded by the revised specification. Checked items retain their historical completion status. Unchecked items remain incomplete historical records and are not dependencies of this web batch.

## Preparation

- [x] **T01 — Establish the baseline and identify platform capabilities.** AC-1, AC-4, AC-5, AC-7, AC-8, AC-9
  - **Files** — Read `package.json`, active lockfile, `src/app/` layouts and routes, `src/components/screen.tsx`, `src/components/topo/`, existing preference observers and overlay owners.
  - **Dependencies** — None.
  - **Done when** — Confirm the Expo major and consult its [versioned docs](https://docs.expo.dev/versions/v58.0.0/) and [documentation index](https://docs.expo.dev/llms.txt). Identify the power signal and subscription support per target, exact coverage owners and transparent presentations. Capture baseline backgrounds and Progress screenshots with reproducible viewport, theme, weight data and scroll position. Escalate any required unsupported-platform fallback.

## Geometry and rendering

- [x] **T02 — Generate reusable contour geometry and wave coefficients.** AC-2, AC-3, AC-4
  - **Files** — `scripts/generate-backdrops.mts`, `src/components/topo/topo-wave-data.ts` (new), existing `topo-paths.ts` (comparison only).
  - **Dependencies** — T01.
  - **Done when** — Regeneration leaves static SVG output unchanged. Resting commands match major/minor contours, two-point segments, midpoint quadratic joins, open ends and closed seams at existing serialization precision. Immutable numeric data includes subpath offsets and spatially varying sine/cosine coefficients with neighboring phase lag. Sampled extrema and intermediate phases preserve nesting.

- [x] **T03 — Generate conservative bounds for the full wave cycle.** AC-3, AC-4, AC-6
  - **Files** — `scripts/generate-backdrops.mts`, `src/components/topo/topo-wave-data.ts`.
  - **Dependencies** — T02.
  - **Done when** — Each segment bound includes both endpoints and all controls expanded by their maximum coordinate excursions. Each contour bound encloses its segments. Sampled curves stay inside bounds, including curves entering the viewport with both endpoints outside it.

- [x] **T04 — Cache visible contour runs for each layout.** AC-3, AC-4, AC-6
  - **Files** — `src/components/topo/topo-wave.tsx` (new), `src/components/topo/topo-wave-data.ts` (read).
  - **Dependencies** — T03.
  - **Done when** — Centered overscan projection maps the exposed region above the 50% fade boundary into SVG space with stroke, join, rounding and antialiasing margins. Contour and segment rejection runs only on layout, projection or clip changes. Retained runs preserve starts, controls and joins, merge across closed seams and close only complete loops. Compare against full paths across sizes, orientations and phases with no visible omissions, exposed ends or stray connections.

- [ ] **T05 — Animate both path groups from one local phase.** AC-2, AC-3, AC-6, AC-10
  - **Files** — `src/components/topo/topo-wave.tsx`.
  - **Dependencies** — T04.
  - **Done when** — A 15-second active-time phase drives both grouped SVG paths through Reanimated animated props on native and web. Gate cadence before coordinate evaluation, serialization and publication. Accepted ticks use one sine/cosine pair, serialize retained runs only and skip unchanged output. Skipped ticks do no path work. No React renders, parsing, per-vertex trigonometry, legacy translation or sample replay occurs during animation.

## Motion policy and rollout

- [ ] **T06 — Observe focus, activity and motion preferences.** AC-7, AC-8, AC-9, AC-10
  - **Files** — `src/components/topo/use-topo-motion.ts` (new), `package.json` and active lockfile only if needed.
  - **Dependencies** — T01.
  - **Done when** — Reuse a supported power observer or install SDK-compatible `expo-battery` via `expo install` if absent. Verify native activity, Android focus loss, web focus and document visibility, live Reduce Motion and supported Battery Saver changes. Shared listeners subscribe before snapshots, reject stale results, refresh power on foreground return and detach when unused. Motion remains paused while relevant settings are unknown. Record any development build requirement.

- [ ] **T07 — Derive actual backdrop exposure and forward the motion variant.** AC-1, AC-4, AC-5, AC-9
  - **Files** — `src/components/screen.tsx`, `src/components/topo/topo-backdrop.tsx`, `src/components/topo/use-topo-motion.ts`, exact layout or overlay owner identified in T01 only if needed.
  - **Dependencies** — T06.
  - **Done when** — Both opacity paths forward optional `drift` or `waves` and exposure, defaulting to drift. Hidden, detached, fully covered and zero-opacity instances are ineligible. Focused partial overlays retain exposure. Confirm tab and full trend transitions without using route blur or selected tab as a global pause. Preserve `none`, glass targets, scrolling and headers.

- [ ] **T08 — Connect local pause and resume to the wave renderer.** AC-2, AC-4, AC-7, AC-8, AC-9, AC-10
  - **Files** — `src/components/topo/topo-backdrop.tsx`, `src/components/topo/topo-wave.tsx`, `src/components/topo/use-topo-motion.ts`.
  - **Dependencies** — T05, T07.
  - **Done when** — Separate drift and wave renderers share clipping, overscan, theme strokes, no fill, noninteractive behavior and stationary fade. Waves never subscribe to the drift clock. A static mount shows resting paths. Ineligibility cancels animation and detaches recurring updates while preserving displayed geometry. Resume resets cadence and advances from the last displayed phase only when all conditions permit.

- [ ] **T09 — Enable waves on Progress only.** AC-1, AC-4, AC-5
  - **Files** — `src/app/(tabs)/progress.tsx`, `src/components/screen.tsx` and `src/components/topo/topo-backdrop.tsx` (verification).
  - **Dependencies** — T08.
  - **Done when** — Progress opts into waves with faded mode, opacity 0.55, 600-point content limit and unchanged weight components and callbacks. Visit all tabs and full trend to confirm existing backgrounds elsewhere. Compare baseline, midpoint and extrema for unchanged theme colors, 1.1/1.6 strokes, fixed 20–50% fade, layout, GlassCard appearance and legibility of chart, values, input and history.

## T02–T09 verification record

- T02–T04 completed. Regeneration preserved the static asset SHA-256 `BB9CC32ECAAC286408B26A70ACED2A2F81C2D3AB804C95C58063F6A4AB319416`. Resting topology matched. Across 32 phases, 436,320 curve samples remained within segment and contour bounds. Sixteen sampled phases showed no new intersections. Full and retained runs were compared at 416 × 836, 836 × 416, 650 × 1200 and 1080 × 400, including closed seams and curves entering the viewport with both endpoints outside.
- T05 and T08 implementation uses a single local phase, cadence gating and shared animated path values. The 360 × 780 Galaxy web preview showed changing contours and resumed after navigation. Temporary diagnostics were removed. Native animated SVG behavior remains unverified.
- T06 observer tests with simulated Android and web events passed for initial pause, stale snapshots, focus, activity, live preferences, power refresh and cleanup. Expo SDK 58 documents no web low-power signal, so the web preview uses normal power eligibility. Native power reporting requires a development build containing `expo-battery`. No Android device was connected (`adb devices -l` returned an empty list).
- T07 web navigation confirmed Progress paused for other tabs and full trend and resumed on return. The initial preview exposed an extra Expo Router root state level, which was corrected. Native presentation and partial-overlay behavior remain unverified.
- T09 web preview showed the chart, value, input and history legibly at resting and sampled quarter-cycle phases with the same displayed data. Today, Plans, History, Profile and full trend were visited. Only Progress opts into waves. Native visual behavior remains unverified.
- Shared checks passed after the navigation correction and diagnostic removal. `npx expo lint` exited 0 with a temporary Windows npm launcher workaround, removed afterward. `node node_modules/typescript/bin/tsc --noEmit` exited 0. `git diff --check` passed.

T05–T09 remain unchecked because the native runtime and partial-overlay evidence required by the batch is unavailable. The implementation and web checks above are preserved for continuation. T10–T15 remain outside this batch.

## Measurement and tuning

### T10 preliminary geometry measurement

Evaluated the generated quadratic curves at 240 evenly spaced phases over the configured 15-second cycle. Intersected the same contours with a fixed horizontal axis at SVG y = 350. The selected visible nested pair was minor contours 26 and 30, with no intervening contour at either gap at rest. Projection used a 360 × 780 viewport with 28-point overscan and centered slice scaling. Values below are projected CSS pixels, with peak-to-peak percentages relative to rest.

| Dimension | Rest | Minimum | Maximum | Peak-to-peak |
| --- | ---: | ---: | ---: | ---: |
| Outer contour width | 124.85 | 123.13 | 127.86 | 3.79% |
| Left neighboring gap | 19.59 | 16.92 | 22.78 | 29.89% |
| Right neighboring gap | 13.48 | 13.07 | 14.97 | 14.10% |

The sampled width meets the 2–4% target at this axis. Both gaps exceed the 5–10% target. Other axes vary. The configured period is 15 seconds. Actual playback timing, visual continuity and multi-cycle recording remain unmeasured. No tuning was performed. T10 remains open.

### Implementation checkpoint after tuning

- T10: Reduced the spatial displacement field to 23% and added a shared horizontal expansion. At SVG y = 350, 240 phases measured 3.25% width change and 9.23% / 5.29% neighboring gap changes. Other axes vary, including a 12.79% gap and 0.62% width at y = 380. Static asset hash unchanged. Multi-cycle visual recording remains outstanding.
- Geometry regression sampled 1,745,280 curve points across 32 phases and four viewports. Bounds passed, including 44 cases entering with both endpoints outside. No new intersections appeared in 16 sampled phases.
- T11: At 416 × 836 overscan, minor segments fell from 1,154 to 556 and major segments from 352 to 156. Offline Node serialization over 900 synthetic ticks took 220.63 ms with gating and 700.46 ms without. These indicative CPU timings exclude SVG redraw and glass composition. The generated asset is 527,082 bytes.
- Web preview diagnostics showed about 15.02 seconds per cycle from phase timestamps across 50.027 seconds. The status panel refreshed once per second, limiting precision. A 39.56-second interval produced 2,236 ticks and 746 publications.
- T12: Six captured chart/typing events reached the next animation-frame callback within 19 ms. This is a proxy for feedback, with diagnostic overhead. Scrolling visibly moved history but was not counted by the trusted-event probe. No save was performed. Painted feedback, scroll stalls, saves and native timing remain unverified.
- T14: Tab and full-trend navigation paused the web wave and resumed it on return. Opening another automated browser tab did not change the preview's focus or visibility signals, so the focus-loss test was inconclusive. Partial overlays remain unverified.
- T06 and T13: No Android device was attached. Native Battery Saver, Reduce Motion and lifecycle measurements remain blocked. Web has no OS low-power signal.
- T15: Temporary diagnostics and launcher files were removed. Expo lint, TypeScript and `git diff --check` passed. The batch remains open because required evidence is incomplete.
