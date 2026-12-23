# Validation — organic topographic waves

Result: FAIL. The implementation batch is incomplete and required measurements and native evidence are unavailable. The failures below are blocked verification, not independently observed functional defects.

## Acceptance criteria

| ID | Verdict | Evidence and missing verification |
| --- | --- | --- |
| AC-1 | FAIL | `progress.tsx` opts into waves; `screen.tsx` defaults to drift. The implementation record reports a web visit to other tabs and trend, but an independent complete comparison of their previous appearance and behavior was not demonstrated. |
| AC-2 | FAIL | `topo-wave.tsx` drives generated paths from a local phase without the drift transform; the implementation record reports changing web contours. A full recorded cycle independently demonstrating shape, expansion and changing gap was not available. |
| AC-3 | FAIL | The source sets a 15,000 ms cycle. No recorded width and gap extrema, multi-cycle seam or nesting measurements establish the specified ranges and visual continuity. T10 remains unchecked. |
| AC-4 | FAIL | `progress.tsx` specifies opacity 0.55; `topo-backdrop.tsx` retains gradient stops 0.2 and 0.5, and `topo-wave.tsx` uses stroke widths 1.1 and 1.6. A matched baseline and throughout-motion visual comparison was not independently demonstrated. |
| AC-5 | FAIL | Progress retains a 600-point content limit; the implementation record reports web legibility at sampled phases. Identical-data baseline comparisons throughout motion, including native behavior, were not independently demonstrated. |
| AC-6 | FAIL | `adb devices -l` listed no devices. No native or web timed interaction counts, 95% feedback calculation, scroll-stall trace or single-save verification were available. T12 remains unchecked. |
| AC-7 | FAIL | `use-topo-motion.ts` observes native low-power mode and gates animation; web explicitly assumes normal power. No supported-device matched 60-second publication counts or restoration test were available. |
| AC-8 | FAIL | The motion observer subscribes to Reduce Motion and gates eligibility, but launch/live toggles, power combinations and restoration were not independently demonstrated on a supported device. |
| AC-9 | FAIL | The implementation record reports web tab and trend pause/resume; it explicitly leaves native and partial-overlay evidence unverified. No independent update-count evidence for every interruption or independent visible instance was available. |
| AC-10 | FAIL | `topo-wave.tsx` resets cadence when eligibility changes and retains phase. No recorded paused/resumed geometry and speed comparisons across interruptions and preference changes were available. |

## Checks and limitations

- `node node_modules/typescript/bin/tsc --noEmit` — PASS, exit 0.
- `node node_modules/expo/bin/cli lint` — FAIL, exit 1: npm launcher could not find `node_modules/npm/bin/npm-prefix.js` and `npx-cli.js`. This is a check execution failure, not a lint finding.
- `node node_modules/eslint/bin/eslint.js .` — PASS, exit 0.
- `adb devices -l` — exit 0, no attached device. Native build, power, lifecycle and performance checks blocked.
- No independent preview recording, timing instrumentation, optimization comparison or native build was performed in this validation. Existing T02–T09 evidence in `tasks.md` is implementation-stage evidence, not a substitute for the missing acceptance measurements. T05–T15 remain unchecked.
- No tests or build results were established in this audit. Required performance and rendering cost comparisons in the plan remain unverified.

## Orchestrator note

The preceding implementation checkpoint also passed `npx expo lint` using a temporary Windows npm launcher workaround. That launcher was removed afterward. The independent validation attempt above still failed to launch Expo lint normally. No additional independent browser recording or native evidence was obtained during the validation follow-up.

# Independent validation — revised web-only batch

Result: FAIL. The following supersedes the earlier verdicts above for the revised specification. Native AC-7 is deferred and does not block the web-only batch. Failures below identify missing or inconclusive proof unless explicitly stated otherwise; they do not establish a product defect.

| ID | Verdict | Evidence and reason |
| --- | --- | --- |
| AC-1 | FAIL (blocked) | `Screen` defaults to `TopoBackdrop` and the five tab routes identify their backdrops. `evidence/lifecycle-report.json` ROUTES records changing path hashes for Today, Plans, History, Profile and Progress and return from Full trend. These are point samples, not evidence that the approved staggered motion is visible on every tab; the motion sequence is unverified under AC-3. |
| AC-2 | FAIL (blocked) | `topo-wave.tsx` uses a 12,000 ms phase and per-point wave geometry rather than a figure-eight transform. `evidence/motion-report.json` records 25,986 ms and ten stills; it does not track a named nested group against fixed landmarks or demonstrate its expansion, contraction and changing adjacent gap through a full cycle. Changing hashes alone do not prove these visual properties. |
| AC-3 | FAIL (blocked) | Source uses a 12-second phase with a doubled detail wave. The capture reports 828 frames but only ten stills are retained, with a maximum 249.989990234375 ms capture gap. Neither a continuous recording nor timestamped group/neighbor tracking and seam review is retained to establish stagger, order and absence of flicker or jumps over two loops. |
| AC-4 | FAIL (blocked) | `topo-backdrop.tsx` retains fade stops at 0.2 and 0.5; `topo-wave.tsx` uses 1.1/1.6 strokes and Progress sets 0.55 opacity and 600 width. `evidence/tab-*.png` and phase stills exist, but no matched approved prior baseline at the same size/content is retained. Preservation across all tabs and phases cannot be established. |
| AC-5 | FAIL (blocked) | `motion-3s.png` shows legible chart labels, value, history and controls, and the other phase stills supply further snapshots. Retained images do not demonstrate identical entered input text and tab content at multiple phases; the complete criterion is unverified. |
| AC-6 | FAIL (blocked; measured threshold exceeded, cause uncertain) | `evidence/interactions.json` contains 45 actions: five chart presses, five chart drags, 20 typing events, five saves and ten scrolls. All five drags are marked invalid, so their feedback cannot establish success. One scroll reports a 265.73291015625 ms progress gap, above 100 ms; whether measurement overhead or a real stall caused it is unproven. Exact presented-frame methodology, save uniqueness/persistence and viewport context are not retained in this file. The required 95% and no-stall claim cannot be demonstrated. |
| AC-7 | FAIL (deferred native evidence) | This criterion is explicitly outside the approved web-only batch. No matched native 60-second normal versus settled Battery Saver publication counts, stationary geometry and restoration were provided. A web result cannot establish native behavior. |
| AC-8 | PASS (web) | `lifecycle-report.json` REDUCED_STARTUP records reduced=true with unchanged path hashes across startup snapshots, followed by reduced=false and changing hashes. REDUCED_MOTION similarly records live preference change, stationary hashes and resumption. `use-topo-motion.ts` subscribes to accessibility changes and gates `TopoWave`; native power combinations remain deferred. |
| AC-9 | FAIL (blocked) | ROUTES and VISIBILITY_TEST show changing and stationary sampled hashes; PARTIAL_OVERLAY shows changing Progress hashes while open. However, visible-document browser window focus loss was not demonstrated, and endpoint hashes alone do not establish zero recurring publications for each hidden/covered instance or full-trend transitions. |
| AC-10 | FAIL (blocked) | `topo-wave.tsx` clears elapsed tracking on eligibility changes and retains shared phase. The retained lifecycle snapshots do not establish first-frame continuity and cadence after every interruption, including preference changes while away and remaining blockers. Focus-loss recovery is also unverified. |

## Checks and scope

- `npx expo lint` — FAIL, exit 1; Windows npm launcher could not locate `node_modules/npm/bin/npm-prefix.js` and `npx-cli.js`. `node node_modules/expo/bin/cli lint` — FAIL, exit 1 with the same launcher error. These are check execution failures, not lint findings. The launcher workaround would create a separate file, outside this validation phase's write scope.
- `npx tsc --noEmit` — PASS, exit 0. `node node_modules/typescript/bin/tsc --noEmit` — PASS, exit 0.
- No native build or native check was run: the approved plan explicitly defers native verification and requires no build. No test script is declared in `package.json`; required visual, timing and lifecycle evidence is evaluated above.
- The source sample isolation contract uses `LOCAL_PREVIEW`, preview identity, `prtracker-preview.db` and avoids remote connect. The retained evidence does not independently document the running process environment, browser version, capture setup, viewport sizes, or cleanup; no additional data writes were performed in this audit.
- Evidence is implementation-stage capture, not a new independent recording. The prior baseline and continuous capture are unavailable in the delivered evidence. No production code or task records were changed.
- `node node_modules/eslint/bin/eslint.js .` — PASS, exit 0; supplemental direct ESLint, not a substitute for the required Expo lint command.
