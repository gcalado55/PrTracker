# Tasks — local exercise sharing revision

## Status
Tasks proposed for approval. T01–T20 and prior evidence remain in history/pre-offline-sharing/. Preserve existing completion records. All tasks below are pending. Work locally on feat/exercises with no Git mutations or hosted changes. Integration with main is deferred and requires separate authorization.

## Local implementation tasks

- [x] **T21 — Storage and migration safeguards.** Add local-only definitions, logs, overrides, recovery and migration markers; implement preservation, owner-verified conversion and retry before cache or owner transitions. Preserve legacy data and report unresolved cases without exposing private contents.
  - Files: src/db/schema.ts, src/db/exercise-migration.ts, src/db/exercise-sync.ts, src/db/sync-provider.tsx, src/features/auth/auth-provider.tsx, scripts/test-exercise-sync.mts.
  - Depends on: none. AC-1, AC-5, AC-7, AC-13.
  - Done when: seeded fixtures verify version ordering, ID preservation, recovery before clear, owner isolation, interrupted retry, stale-owner abort and no overwrite of later edits.

- [x] **T22 — Device library and reference access.** Implement transactional create/edit/archive/restore, origin-aware reads, bundled fallback and Today reference resolution. Retain IDs, nullable fields, duplicates and kind locks; reject shared mutations.
  - Files: src/features/exercises/exercise-model.ts, use-exercises.ts, exercise-repository.ts, src/db/ids.ts, src/features/today/use-today.ts, scripts/test-exercises.mts, scripts/test-today.mts.
  - Depends on: T21. AC-1, AC-2, AC-4, AC-5, AC-7, AC-11, AC-12, AC-13.
  - Done when: tests resolve archived and shared references without rewriting history, verify intersecting filters and reject invalid writes, and show failed transactions retain drafts.

- [x] **T23 — Portable definition codec.** Implement bounded PRTEX1 encoding and strict decoding of the five allowlisted definition fields with portable UTF-8 and base64url.
  - Files: src/features/exercises/exercise-code.ts, scripts/test-exercise-code.mts.
  - Depends on: T22 model validation. AC-2, AC-14.
  - Done when: Unicode and nullable fields round-trip; oversized, noncanonical, malformed, extra-field and unsupported-version inputs fail without identity or history in output.

- [x] **T24 — Offline entry and library presentation.** Reuse one library controller in current Exercises and pre-session entry. Wire editor, details, archive/restore confirmations, retry states, share/copy and preview-before-import with fresh IDs. Preserve glass, topo, reduced motion, keyboard access and existing navigation.
  - Files: src/app/_layout.tsx, src/app/(tabs)/exercises.tsx, src/features/auth/startup-error.tsx, src/features/exercises/{offline-library,exercise-library,exercise-browser,exercise-details,exercise-editor,exercise-sharing}.tsx, src/features/profile/account-card.tsx, package.json, package-lock.json.
  - Depends on: T22, T23. AC-1–AC-4, AC-6–AC-9, AC-11, AC-12, AC-14, AC-15.
  - Done when: clean offline startup can create and reopen a definition, import cancel writes nothing, repeated confirmed imports are independent, failures retain input, and details show empty statistics without reset. Review both themes at 360 × 780.

- [x] **T25 — Local log privacy and transport cutover.** Implement account-scoped personal log storage and legacy overrides; retire exercise upload worker after migration tests. Guard queued CRUD and connector paths, preserve mixed transactions and shared sync, and restrict stream queries to verified shared data in isolated services.
  - Files: src/db/personal-exercise-logs.ts, src/db/{schema,exercise-sync,connector}.ts, src/db/{sync-card,sync-provider}.tsx, powersync/sync-config.yaml, scripts/test-exercise-sync.mts, scripts/test-exercise-integration.py, scripts/test-sync-streams.py.
  - Depends on: T21, T22. AC-5, AC-13.
  - Done when: isolated fixtures verify no personal uploads or downloads, legacy edits/deletes stay local, shared and unrelated sync continue, and mixed-workout cleanup preserves referenced workouts. Unclassifiable operations remain recoverable.

- [x] **T26 — Local verification and documentation.** Run catalog, persistence, migration, codec, stream and privacy checks, lint and typecheck. Review interactive Galaxy S24 FE preview with keyboard, labels, contrast, themes and reduced motion. Document device-wide definitions, account-scoped logs, recovery limits and uninstall loss.
  - Files: scripts/test-*.mts, scripts/test-exercise-integration.py, scripts/test-sync-streams.py, docs/{auth,database,sync}.md.
  - Depends on: T24, T25. AC-1–AC-15 (AC-10 deferred to integration).
  - Done when: local checks and observed evidence are recorded with failures or unavailable checks explicitly identified. Do not claim integrated navigation or logger passes from fixtures.

## Suggested approval boundaries
1. T21–T22 together, with migration and reference checks before dependent work.
2. T23–T24 together, with codec checks before UI verification.
3. T25, with isolated stream and mixed-queue checks before cutover.
4. T26, after local implementation checks.

These batches are suggestions and do not authorize execution. Request explicit approval for each implementation batch. Recheck shared interfaces at boundaries.

## Deferred integration
AC-10 and actual logger, progress, History, mixed-workout and upgrade-lineage evidence for AC-5 and AC-13 require reconciliation with main under separate authorization. Preserve the four-tab navigation and Training Plans/Exercises pages at integration. Reconcile docs/exercises.md then. Do not import missing modules, integrate main, mutate Git or deploy hosted streams in this phase. Independent validation must mark unavailable required evidence as blocked failures.

