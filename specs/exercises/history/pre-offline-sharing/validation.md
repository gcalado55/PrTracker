# Exercises independent validation

Verdicts reflect the approved plan's required evidence, not just source-level plausibility. **FAIL (blocked)** means a required scenario was not demonstrated; it is not a finding that the feature is broken. Native testing is deferred by the specification. UI observations attributed to the orchestrator are not independent tests by this validator.

| ID | Verdict | Evidence and outstanding verification |
| --- | --- | --- |
| AC-1 | FAIL (blocked) | `exercise-browser.tsx` labels rows Shared or Personal; `use-exercises.ts` scopes watched reads and `test-exercises.mts` checks foreign-row exclusion and owner changes. Orchestrator observed sample UI. Real linked-account switching and isolated cross-account browser verification were not demonstrated. |
| AC-2 | PASS | `exercise-details.tsx` renders body region, muscle, equipment and kind only for non-null values, together with name and ownership. Orchestrator observed sample details; catalog parity test confirms source values. |
| AC-3 | FAIL (blocked) | Repository tests cover local create and stable ID; orchestrator observed sample creation. Saved-account offline creation, navigation away and reopening/reload with network blocked were not demonstrated. The approved plan limits offline creation to an established account. |
| AC-4 | PASS | Browser supplies edit/archive callbacks only for the current owner; details hides actions for shared entries. Repository test rejects shared edit; fresh local pgTAP rejects shared-ID RPC mutation. |
| AC-5 | FAIL (blocked) | Repository archive/restore retains the ID and migration retains references; pgTAP passes. A workout set and plan referencing the same exercise were not independently traced locally and after sync through archive and restore as required by the plan. |
| AC-6 | FAIL (blocked) | Browser explicitly renders loading, read error with retry, and distinct empty and no-match states; watched-read tests cover loading and injected errors. Interactive delayed read, empty fixtures, failed initialization and successful retry were not demonstrated. |
| AC-7 | FAIL (blocked) | Editor keeps draft state on rejected save and displays an error; repository test injects disk failure and asserts no changed snapshot. An interactive write failure and exactly one successful retry were not demonstrated. |
| AC-8 | FAIL (blocked) | Orchestrator observed sample phone interactions. Both themes, long names, enlarged text, keyboard-open clearance, controls and measured horizontal overflow at 360 × 780 were not fully verified. |
| AC-9 | FAIL (blocked) | Browser, details and editor use `GlassCard`; offline shell uses the shared visual components. Both themes and reduced-motion behavior were not fully verified in the phone preview. |
| AC-10 | FAIL (blocked) | Exercises remains a tab route and Today includes `router.push('/history')`. Full tab navigation, History return and offline retry navigation were not demonstrated. |
| AC-11 | FAIL (blocked) | Model tests exercise intersected search, muscle and equipment, case normalization and duplicate IDs; UI supplies filters and ID-based details. Orchestrator observed sample search, muscle filtering and details. Combined filters, clearing, duplicate detail selection and return were not all exercised interactively. |
| AC-12 | FAIL (blocked) | Model tests cover whitespace, 80-character limit, optional fields and duplicates; repository tests cover edits/archive/restore and stable IDs. Orchestrator observed sample create/archive/restore. Full interactive validation, choices, cancel, edit and failure scenarios were not demonstrated. |
| AC-13 | FAIL (blocked) | Catalog check passes for 106 unique rows; offline library renders the bundle and watched reads are owner scoped. Orchestrator reports isolated two-client replication and stranger isolation passed. Clean offline startup, reconnect and account-switch isolation were not demonstrated. |
| AC-14 | FAIL (blocked) | Controlled sync tests cover pending/failed, retry, rejection, restart, stale replies and owner transitions; fresh pgTAP checks stale and equal-time archive conflicts. Orchestrator reports two-client replication, stale edits and archive/restore passed. Actual client network failure/retry and equal-time conflict convergence were not demonstrated. |
| AC-15 | FAIL (blocked) | Labels, selected states and live regions exist in the source and automated checks below ran. Actual screen-reader operation and announcements, complete keyboard traversal/focus restoration and measured contrast in both themes were not demonstrated. Native testing is explicitly deferred. |

## Checks

- `node scripts/generate-exercise-catalog.mts --check`: PASS, 106 unique migration rows match.
- `node scripts/test-exercises.mts`: PASS, model, repository and watched-read assertions.
- `node scripts/test-exercise-sync.mts`: PASS, sync, restart, owner transition and worker scheduling assertions.
- `node scripts/test-today.mts`: PASS, calendar assertions.
- `npx tsc --noEmit`: PASS.
- `npx --yes supabase test db --workdir .expo/exercises-fresh`: PASS, 139 tests in five files. The fixture's personal migration and test hashes match repository source.
- `npx --yes supabase test db --workdir .expo/exercises-upgrade2`: PASS, 137 tests in five files. Migration hash matches source; the upgrade fixture's personal test differs from repository source, so its result applies to that fixture.
- `supabase test db`: unavailable as written: `supabase` is not on PATH. The isolated CLI commands above are the local substitute.
- `python scripts/test-sync-streams.py`: FAIL to execute on Windows, `FileNotFoundError` launching `supabase`; the script also hardcodes the default local stack. No independent stream result is claimed. The orchestrator reports earlier isolated stream checks; their output was not independently verified here.
- `npx expo lint`: FAIL to execute: its child npx resolves missing `node_modules/npm/bin/npm-prefix.js` and `npx-cli.js`. An independent `eslint .` fallback was stopped because it traversed generated isolated stacks. Orchestrator reports `eslint .` passed with one existing `auth-provider` warning.
- `scripts/test-exercise-integration.py`: orchestrator reports PASS for isolated two-client replication, stale edits, archive/restore and stranger isolation. This validator did not independently run this script.
- `npx --yes supabase gen types --lang typescript --local --schema public --workdir .expo/exercises-fresh`, compared in memory with `src/lib/database.types.ts`: PASS, generated lines match. `npm run db:types` itself was not run because it overwrites source outside validation's permitted write scope.
- Actual screen reader, complete phone presentation/accessibility matrix and the remaining isolated end-to-end scenarios above: not completed. No native build or native testing required by the approved plan.

## Findings

No implementation defect was conclusively observed in the checks above. Failed criteria identify missing required demonstrations. The failed standard stream and Expo lint commands are check/environment failures, not established product defects. Validation should be repeated after the missing evidence and checks are supplied; any subsequent implementation changes require revalidation.
