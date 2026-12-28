# Exercises — independent validation

Verdict: **FAIL**. This audits the approved local-sharing revision, including its explicitly deferred integration boundary. A blocked verdict means required evidence was not demonstrated; it is not an assertion that the behavior is defective. The isolated classifier is a prototype and is not a hosted rollout. Native testing is deferred by the approved scope. Prior implementation observations below are attributed to the implementation orchestrator, not independently repeated here.

## Acceptance criteria

| ID | Verdict | Evidence and limitation |
| --- | --- | --- |
| AC-1 | FAIL — blocked | `use-exercises.ts` watches only owner-null shared rows and device `personal_exercises`; `exercise-model.ts` merges those with distinct origins and the browser labels them. `test-exercises.mts` and `test-exercise-sync.mts` pass isolation and migration assertions. The plan also requires actual sign-out, account switch and fresh-device verification; these were not independently demonstrated. |
| AC-2 | PASS | `exercise-details.tsx` renders region, muscle, equipment and kind only when present; the codec test passes nullable and Unicode round trips. The supported exercise-level metric is kind. |
| AC-3 | FAIL — blocked | The implementation orchestrator reported creating and reopening a personal definition without a session against an unreachable local auth endpoint. A clean installation with network disabled and an offline restart was not independently demonstrated; an unreachable auth endpoint alone does not establish all network is disabled. |
| AC-4 | PASS | `exercise-browser.tsx` passes edit/archive callbacks only for personal entries; `exercise-details.tsx` conditions the actions on personal origin. `test-exercises.mts` confirms direct shared edit rejection. |
| AC-5 | FAIL — blocked | Repository tests pass stable IDs across archive/restore and Today reference tests pass. Migration/owner transition tests pass; implementation evidence reports isolated legacy-history and local override checks. Actual integrated logger, progress, mixed-workout and both upgrade lineages remain deferred by plan; fixtures cannot prove the complete criterion. |
| AC-6 | FAIL — blocked | `exercise-browser.tsx` has distinct loading, error/retry, no-match and empty-archive branches; `test-exercises.mts` exercises watch error. Injected UI read failure followed by successful retry was not demonstrated. |
| AC-7 | FAIL — blocked | Repository test injects a disk-full failure, verifies rejected transaction and unchanged stored record; editor/import code catches errors and retains state. Failure and successful retry across actual editor, import and confirmations were not demonstrated. |
| AC-8 | FAIL — blocked | Implementation orchestrator reported light library and dark pre-session preview at 360 × 780 and dialog checks. The complete both-theme review with long text, scrolling, keyboard and horizontal-overflow measurement was not demonstrated. |
| AC-9 | FAIL — blocked | Browser and dialogs use `GlassCard`; shared screen backdrop and `useReducedMotion` branches in `exercise-motion.tsx` and `muscle-map.tsx` are present. Runtime reduced-motion on/off behavior in both themes was not demonstrated. |
| AC-10 | FAIL — blocked | Approved plan explicitly defers reconciliation with main. This checkout does not establish the required Today, Training, Progress and Profile navigation, Training pages and Today History route. |
| AC-11 | PASS | `filterExercises` intersects search, muscle and equipment, and browser stores the selected row ID; `test-exercises.mts` passes an intersecting filter and ID lookup. |
| AC-12 | PASS | Repository tests pass optional fields, duplicate names, editing and stable archive/restore; shared mutation rejection and kind lock are covered. `exercise-details.tsx` uses confirmation dialogs. Implementation orchestrator reported confirmed archive and restore and independent editing in preview. |
| AC-13 | FAIL — blocked | Catalog check passes 106 unique bundled entries; migration and connector guard tests pass. Implementation evidence reports isolated stream and integration passes, but the independently attempted isolated-service checks did not complete in this environment. Actual integrated logging, both upgrade lineages and shared sync against the reconciled app remain deferred. Account sync is paused by default pending compatible endpoint and coordinated rollout; the local candidate does not establish release readiness. |
| AC-14 | PASS | Codec test passes Unicode, nullable values, unsupported versions, oversized, malformed and forbidden fields. `exercise-sharing.tsx` clears stale preview on edits and saves only after confirmation. The implementation orchestrator reported cancel, repeated imports with independent edit, invalid-code rejection and empty History; details contains no statistics reset. |
| AC-15 | FAIL — blocked | Controls expose labels and states in browser/editor/sharing; implementation orchestrator reported keyboard submission, Escape and focus restoration in one import flow. Actual screen-reader announcements and measured rendered contrast in both themes, as well as complete keyboard traversal, were not demonstrated. Native testing is deferred. |

## Checks executed

- `node scripts/generate-exercise-catalog.mts --check` — PASS: 106 unique rows.
- `node scripts/test-exercises.mts` — PASS: device library assertions, including transactional failure, shared guard, filters and watch error.
- `node scripts/test-exercise-code.mts` — PASS: codec assertions.
- `node scripts/test-today.mts` — PASS: calendar and exercise reference assertions.
- `node scripts/test-exercise-sync.mts` — PASS: owner transition, preservation and migration assertions.
- `node node_modules/typescript/bin/tsc --noEmit` — PASS, exit 0.
- `$env:Path="$env:APPDATA/npm;$env:Path"; node node_modules/expo/bin/cli lint` — FAIL: exit 1; Git Bash reported `NtCreateDirectoryObject ... 0xC0000022`. Implementation evidence reports a prior successful lint with one existing `auth-provider.tsx:133` warning, but this run did not independently reproduce it.
- `node node_modules/eslint/bin/eslint.js .` — unavailable: produced no result and was interrupted after hanging.
- `$status = npx supabase status --workdir .expo/exercises-fresh -o json | ConvertFrom-Json; $env:EXERCISE_TEST_LOCAL_KEY = $status.SERVICE_ROLE_KEY; python scripts/test-sync-streams.py` and the analogous `python scripts/test-exercise-integration.py` — unavailable: status command did not complete; both interrupted without test output. The scripts specify the local publishable key, so these attempts do not constitute valid test runs. Prior implementation evidence reports both passing with the isolated stack; this is not an independent reproduction.

No build or native check was required for this local phase; native verification and hosted rollout are explicitly deferred. No code was repaired during validation. The plan requires real persistent browser SQLite in clean and seeded upgrade profiles; full seeded upgrade verification was not independently established.

- `node node_modules/eslint/bin/eslint.js src/features/exercises src/db/exercise-migration.ts src/db/exercise-sync.ts src/db/connector.ts src/db/personal-exercise-logs.ts` — PASS, exit 0 (focused lint).
