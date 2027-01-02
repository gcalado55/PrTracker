# Workouts implementation tasks

Status — proposed for approval. All tasks are unchecked. Dependencies refer to task IDs. Checks describe required evidence, not completed verification. Scope follows the approved specification and technical plan.

## Batch A — Local foundations and identity

- [x] **T01** Define pure workout types, validation, scoped identity and unit limits. Files — `src/features/workouts/workout-model.ts`, `src/lib/units.ts`, `scripts/test-workouts.mts`. Dependencies — none. AC-10, AC-14. Done when tests cover name, supported metrics, set/range bounds, zero/unset, decimal kg/lb limits and unchanged canonical weights.
- [x] **T02** Add additive local-only workout tables, indexes and control records with connector upload denial. Files — `src/db/schema.ts`, `src/db/connector.ts`, `src/db/workout-migration.ts`, `scripts/test-workout-storage.mts`. Dependencies — T01. AC-10, AC-11. Done when fresh and reopened databases preserve scoped rows and generic upload excludes every new table.
- [x] **T03** Import verified legacy graphs and recovery overlays idempotently without clearing existing stores or assigning unknown rows to guests. Files — `src/db/workout-migration.ts`, `src/db/sync-provider.tsx`, `scripts/test-workout-storage.mts`. Dependencies — T02. AC-2, AC-10, AC-11. Done when fresh, upgraded, interrupted and repeated imports preserve owner links, timestamps, tombstones, private recovery and unresolved conflicts.
- [x] **T04** Implement serialized scope transitions, generation guards and suspend/restore with account deletion cleanup. Files — `src/features/workouts/workout-scope.tsx`, `src/db/sync-provider.tsx`, `src/app/_layout.tsx`, `scripts/test-workout-storage.mts`. Dependencies — T03. AC-5, AC-10, AC-11. Done when account switch, sign-out, return, stale callbacks and purge cannot expose another scope or erase device definitions.
- [x] **T05** Implement consented guest transfer with collision remapping, conflict deferral and idempotent receipt. Files — `src/features/workouts/workout-repository.ts`, `workout-scope.tsx` in that directory, `scripts/test-workout-storage.mts`. Dependencies — T04. AC-10, AC-11. Done when decline leaves guest data local and consent, drift, rollback, retry and two unfinished sessions are tested.

## Batch B — Commands and effective reads

- [x] **T06** Implement template commands with ordered occurrences, revision checks and historical detachment on deletion. Files — `src/features/workouts/workout-repository.ts`, `scripts/test-workouts.mts`. Dependencies — T05. AC-1, AC-2, AC-14. Done when reordered edits reopen unchanged and completed snapshots survive edits and deletion.
- [x] **T07** Implement atomic template/scratch starts and session lifecycle with a single unfinished pointer. Files — `src/features/workouts/workout-repository.ts`, `scripts/test-workout-storage.mts`. Dependencies — T06. AC-3, AC-5, AC-6. Done when concurrent starts, pause/resume, empty finish, discard and restart behave correctly.
- [x] **T08** Implement ordered session mutations and one-slot recording with revision/operation guards and personal kind locks. Files — `src/features/workouts/workout-repository.ts`, `src/db/personal-exercise-logs.ts`, `scripts/test-workout-storage.mts`. Dependencies — T07. AC-4, AC-6, AC-14. Done when add/remove/reorder/correct preserve IDs, deletion requires confirmation, duplicate taps fill once and failed writes roll back.
- [x] **T09** Build scoped effective reads with snapshots, legacy overlays, tombstones and stable ordering. Files — `src/features/workouts/workout-reads.ts`, `use-workouts.ts` in that directory, `scripts/test-workout-storage.mts`. Dependencies — T08. AC-2, AC-4, AC-8, AC-10. Done when reads distinguish empty, failure and cached same-scope data and suppress duplicate echoes.
- [x] **T10** Implement actual-weight suggestions and progression eligibility and choices. Files — `src/features/workouts/progression.ts`, `workout-reads.ts` in that directory, `scripts/test-workouts.mts`. Dependencies — T09. AC-4, AC-7. Done when latest actuals, carry-forward, unset reps and all 5–8/20 kg qualifying, lower, missing and mixed-load cases pass.
- [x] **T11** Implement optional source-template review application and completed-session edit/delete commands. Files — `src/features/workouts/workout-repository.ts`, `progression.ts` in that directory, `scripts/test-workouts.mts`. Dependencies — T10. AC-2, AC-7, AC-8. Done when selective confirmation checks source revision, mixed loads remain blank, stale/deleted sources are untouched and final set deletion preserves other details.

## Batch C — Workout surfaces and consumers

- [x] **T12** Build guest-safe entry and explicit association controls, preserving account auth and offline library access. Files — `src/app/_layout.tsx`, `src/app/guest-workouts.tsx`, `src/features/auth/startup-error.tsx`, `src/features/exercises/offline-library.tsx`, `src/features/workouts/workout-scope.tsx`. Dependencies — T09. AC-10, AC-11, AC-12. Done when cold offline entry works without account providers and decline, switch and retry retain correct scope.
- [x] **T13** Build reusable accessible snapping numeric wheels and validated set editor. Files — `src/features/workouts/number-wheel.tsx`, `set-editor.tsx` in that directory. Dependencies — T01, T10. AC-4, AC-12, AC-13, AC-14. Done when keyboard/adjustable controls, cancel, retained invalid values and isolated wheel gestures work.
- [x] **T14** Build template library, editor and available exercise picker. Files — `src/features/workouts/templates.tsx`, `template-editor.tsx`, `exercise-picker.tsx`, `src/app/(tabs)/plans.tsx`, `src/app/workout-template.tsx`. Dependencies — T06, T09, T13. AC-1, AC-2, AC-12, AC-14. Done when two exercises save in order with target ranges, unavailable entries are explained and confirmed deletion retains history.
- [x] **T15** Build active session screen with recording, ordered mutations, pause/resume and confirmations. Files — `src/features/workouts/session.tsx`, `src/app/workout-session.tsx`, `src/app/_layout.tsx`. Dependencies — T07, T08, T13, T14. AC-3, AC-4, AC-5, AC-6, AC-12, AC-14. Done when one set saves once, retry retains values, incomplete slots remain distinct and discard cancellation keeps the session.
- [x] **T16** Build progression choice and post-finish per-exercise template review. Files — `src/features/workouts/template-update.tsx`, `session.tsx` in that directory. Dependencies — T11, T15. AC-7, AC-12. Done when skip, selective confirm, explicit weight choice and failed/stale update leave the finished session unchanged.
- [x] **T17** Build completed history and detail with confirmed corrections and deletion. Files — `src/features/workouts/history.tsx`, `session-detail.tsx`, `src/app/history.tsx`, `src/app/workout-detail.tsx`. Dependencies — T11, T13, T15. AC-8, AC-12. Done when newest-first snapshots open and editing/deleting one actual leaves other details intact.
- [x] **T18** Integrate actual exercise progress and Today activity using shared effective reads. Files — `src/features/exercises/exercise-history.tsx`, `exercise-progress.ts` in that directory, `src/features/today/{use-today.ts,today-dashboard.tsx,workout-card.tsx,today-model.ts}`, `scripts/test-today.mts`. Dependencies — T09, T11, T15. AC-3, AC-8, AC-9. Done when range boundaries, partial/done precedence, midnight, discard and scheduled/neutral regressions pass without fabricated results.

## Batch D — Isolated sync proof

- [x] **T19** Implement fail-closed projection classification and pending revisions for local commits. Files — `src/db/workout-sync.ts`, `src/db/exercise-sync.ts`, `scripts/test-workout-sync.mts`. Dependencies — T09, T11. AC-11. Done when guest/private/unknown graphs never project, shared-only snapshots validate every reference and mixed sets use detached opaque IDs without session metadata.
- [x] **T20** Add isolated owner-only SQL projection contract and stream fixture with trusted legacy classification. Files — `powersync/local/workout-visibility-fixture.sql`, `workout-visibility-test.yaml` in that directory, `scripts/test-workout-integration.py`. Dependencies — T19. AC-11. Done when owner-derived authenticated atomic apply validates IDs and revisions, direct writes are denied, and trainer/stranger/legacy paths leak no private data.
- [ ] **T21** Implement guarded transport, acknowledgments, retries and legacy queue preflight with separate compatible endpoint opt-in. Files — `src/db/connector.ts`, `workout-sync.ts`, `sync-provider.tsx` in `src/db/`, `src/db/schema.ts`, `scripts/test-workout-sync.mts`. Dependencies — T20. AC-10, AC-11. Done when unknown/legacy endpoints stay disabled, account drift and stale revisions fail closed, queued unresolved graphs remain recoverable and unrelated guarded sync works.
- [ ] **T22** Verify isolated second-replica sync, withdrawal, mixed edits and preserved legacy history. Files — `scripts/test-workout-integration.py`, `scripts/test-workout-sync.mts`, `powersync/local/workout-visibility-fixture.sql`. Dependencies — T21. AC-11. Done when replay, delete, ownership, forged provenance, changed membership and disconnected retry checks pass against disposable local services only. Preserve deployed configuration and Exercises fixtures.

## Batch E — Verification and handoff

- [ ] **T23** Verify workout visual and accessibility behavior in the Galaxy S24 FE preview. Files — workout UI and routes from T12–T17, evidence in `specs/workouts/`. Dependencies — T12–T18. AC-12, AC-13, AC-14. Done when light/dark 360 × 780, larger text, focus, keyboard, 40 px targets, scroll boundaries, glass/topo and runtime Reduce Motion are checked; record unavailable native or assistive checks explicitly.
- [ ] **T24** Verify offline restart, guest/account separation and fault recovery end to end with disposable data. Files — `scripts/test-workout-storage.mts`, `specs/workouts/` evidence. Dependencies — T12–T18, T22. AC-5, AC-6, AC-10, AC-11. Done when local no-session startup, network-disabled save/reopen, association decline/consent and failed writes are evidenced, with web versus native limits stated.
- [ ] **T25** Run regression and record implementation evidence and release boundaries. Files — `docs/auth.md`, `docs/database.md`, `docs/sync.md`, `specs/workouts/`. Dependencies — T22, T23, T24. AC-1–AC-14. Done when task suites, Exercises and Today regressions, TypeScript and Expo lint are recorded with exact results, and hosted cutover/backfill/rollback remain separately authorized. Independent validation is a subsequent phase.

## Suggested approval boundaries

Approve Batch A first, then B after local migration and identity checks. Batch C depends on the command/read contracts and ends with consumer regressions. Batch D isolates privacy proof from release transport. Batch E verifies the integrated local feature and documents gaps. Each batch requires explicit approval before implementation under the SDD workflow. No batch authorizes hosted changes, native builds, Git mutations or main integration.

















