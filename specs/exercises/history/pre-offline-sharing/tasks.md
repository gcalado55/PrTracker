# Tasks — Exercises tab

Follow the approved [specification](spec.md) and [technical plan](plan.md). All tasks are proposed. Check a task only after its done check passes. Implementation and independent validation require separate approval.

## Proposed implementation batches

| Batch | Tasks | Verification boundary |
| --- | --- | --- |
| A — Data foundations | T01–T05 | Catalog parity, migrated database contracts, RPC and local schema tests pass before client integration. |
| B — Local behavior | T06–T09 | Model, scoped reads, local writes and sync reconciliation pass controlled tests. |
| C — Account lifecycle | T10–T12 | Owner transitions, worker scheduling and status pass interruption and account isolation checks. |
| D — Browser and editing | T13–T17 | Offline and authenticated browser, editor and navigation pass interaction checks. |
| E — Integrated evidence | T18–T20 | Isolated replication, web accessibility and presentation, documentation and shared checks are recorded. |

Approve each batch explicitly or approve individual tasks. Dependencies cross batches as listed. Suggestions do not authorize execution. Independent AC validation follows separate approval.

- [x] **T01 — Generate the immutable shared catalog.** AC-13
  - **Files** — Create `scripts/generate-exercise-catalog.mts`, `src/features/exercises/catalog.generated.ts`; read `supabase/migrations/20261206130000_exercise_library.sql`.
  - **Dependencies** — None.
  - **Done when** — Generation preserves all 106 unique IDs and exact names, regions, nullable muscles, equipment and kinds, with null owner and archive fields. `node scripts/generate-exercise-catalog.mts --check` detects field or count drift and passes on the generated catalog. No seed write is enqueued.

- [x] **T02 — Add forward schema constraints and edit versions.** AC-4, AC-5, AC-12, AC-14
  - **Files** — Create `supabase/migrations/<timestamp>_personal_exercises.sql` after the latest migration; read existing exercise migrations.
  - **Dependencies** — None.
  - **Done when** — Fresh and populated upgrade fixtures retain IDs and references. Personal classifications accept nulls, shared rows still require region, equipment and kind, muscle requires a compatible non-null region, and shared uniqueness and delete restrictions remain. Existing versions are backfilled at millisecond precision with zero UUIDs; legacy updates advance the version while preserving audit timestamps.

- [x] **T03 — Implement the atomic personal-save RPC.** AC-4, AC-5, AC-12, AC-14
  - **Files** — Extend the new migration from T02; create `supabase/tests/database/05_personal_exercises.test.sql`.
  - **Dependencies** — T02.
  - **Done when** — Database tests verify authenticated invoker access, fixed search path, owner matching, null handling and rejection of malformed, shared and foreign IDs. Greater edit tuples win atomically; stale and repeated requests return the owned winner without rewriting it. Equal-time UUID ties and archive versus edit are tested. No public or anonymous execution is allowed.

- [x] **T04 — Mirror the migrated contracts in client schemas.** AC-5, AC-12, AC-13, AC-14
  - **Files** — Modify `src/db/schema.ts`, regenerate `src/lib/database.types.ts`; inspect `powersync/sync-config.yaml`.
  - **Dependencies** — T02, T03.
  - **Done when** — Drizzle mirrors nullable classifications and version fields and registers `exercise_changes` as local-only with composite text ID, owner, full snapshot and safe status. `npm run db:types` against the isolated migrated stack produces matching types. Stream checks confirm replicated exercise fields without widening visibility or syncing local changes.

- [x] **T05 — Check database and replication contracts.** AC-4, AC-5, AC-13, AC-14
  - **Files** — Read the migration, schema, generated types and SQL tests; use `scripts/test-sync-streams.py`.
  - **Dependencies** — T01, T03, T04.
  - **Done when** — Record passing `supabase test db` and `python scripts/test-sync-streams.py` on isolated fresh and upgrade databases. Verify historical workout and plan references still resolve after archive and restore, and no local-only table enters streams.

- [x] **T06 — Define pure exercise validation and merge rules.** AC-1, AC-2, AC-11, AC-12, AC-14
  - **Files** — Create `src/features/exercises/exercise-model.ts`, `scripts/test-exercises.mts`.
  - **Dependencies** — T01, T04.
  - **Done when** — Node assertions cover trimmed 1–80 Unicode-character names, duplicates, optional domain choices and region/muscle compatibility. Merge by ID with downloaded shared rows overriding the bundle before archive filtering, owner-only snapshots reconciled by version, and exact muscle/equipment plus case-insensitive substring search. Test null fields, archived views, foreign rows and equal-time UUID ties.

- [x] **T07 — Persist personal changes in one local transaction.** AC-3, AC-4, AC-5, AC-7, AC-12, AC-14
  - **Files** — Create `src/features/exercises/exercise-repository.ts`; extend `scripts/test-exercises.mts`.
  - **Dependencies** — T04, T06.
  - **Done when** — Controlled storage tests cover create, edit, archive, restore and retry with owner and target checks inside the transaction. Only create allocates an ID, versions advance at least one millisecond, and retries retain versions. Failed writes leave no partial change; archive and restore preserve IDs and references without deleting rows.

- [x] **T08 — Add owner-scoped watched reads and detail lookup.** AC-1, AC-2, AC-3, AC-6, AC-11, AC-13
  - **Files** — Create `src/features/exercises/use-exercises.ts`; extend `scripts/test-exercises.mts`.
  - **Dependencies** — T06, T07.
  - **Done when** — Harness checks parameterized shared, own and local-change reads, owner-checked detail lookup, delayed initial read, failures and retry. Changing owner clears previous results and subscriptions. Bundled shared rows remain available offline, and failed reads never appear as an empty success.

- [x] **T09 — Implement version-safe upload and reconciliation.** AC-5, AC-13, AC-14
  - **Files** — Create `src/db/exercise-sync.ts`, `scripts/test-exercise-sync.mts`.
  - **Dependencies** — T03, T07, T08.
  - **Done when** — Controlled transport and clock tests cover separate IDs, transient backoff, rejection, retry, lost acknowledgements, stale responses and restart. Check session ownership before sending and response identity/version before updating. Retain acknowledged winners until replication covers them, and never clear a newer local edit. Reversed arrivals and equal-time ties converge without retry loops.

- [x] **T10 — Gate account-bound readers during session transitions.** AC-1, AC-3, AC-6, AC-13, AC-14
  - **Files** — Modify `src/db/sync-provider.tsx`, `src/features/auth/auth-provider.tsx`, `src/app/_layout.tsx` as needed.
  - **Dependencies** — T04, T08, T09.
  - **Done when** — Transition tests cover sign-out, A→B→A, linked accounts, interrupted initialization and retry. Hide old screens and drafts immediately; serialize disconnect, cleanup and initialization, ignore stale completions and mount readers only for the initialized current owner. Ordinary switches retain local-only rows; confirmed deletion purges only that owner's changes.

- [x] **T11 — Schedule the owner-scoped sync worker.** AC-13, AC-14
  - **Files** — Modify `src/db/sync-provider.tsx`, `src/db/exercise-sync.ts`; extend `scripts/test-exercise-sync.mts`.
  - **Dependencies** — T09, T10.
  - **Done when** — Worker runs independently of the tab on commit, sign-in, foreground, reconnect and retry. Tests show bounded retries, cancellation on owner change, independent processing after rejection and no uploads in preview or unconfigured builds. Generic upload behavior remains unchanged.

- [x] **T12 — Expose outstanding changes in sync status.** AC-13, AC-14
  - **Files** — Modify `src/db/sync-card.tsx`, `src/db/sync-provider.tsx`; use `src/db/exercise-sync.ts`.
  - **Dependencies** — T11.
  - **Done when** — Owner-scoped counts and safe failure categories include pending, failed and awaiting-replication snapshots. Profile Sync cannot claim completion while changes remain. Retry is reachable and reschedules only the current owner's changes; device-only status makes no remote success claim.

- [ ] **T13 — Build the reusable exercise details and list presentation.** AC-1, AC-2, AC-4, AC-8, AC-9, AC-11
  - **Files** — Create `src/features/exercises/exercise-browser.tsx`, `exercise-details.tsx`; use existing `Screen`, `GlassCard` and design tokens.
  - **Dependencies** — T06, T08.
  - **Done when** — Rows distinguish Shared and Personal, preserve duplicate IDs and open matching details. Details show only supplied classification fields and no shared mutation controls. List uses grouped glass surfaces, one scroll owner, wrapping names and reachable progressive results at 320 px content width.

- [ ] **T14 — Add search, filters and explicit read states.** AC-6, AC-8, AC-11
  - **Files** — Modify `src/features/exercises/exercise-browser.tsx`, `use-exercises.ts`.
  - **Dependencies** — T13.
  - **Done when** — Search and exact muscle/equipment filters intersect and clear correctly, with filters preserved on returning from details. Loading, no active entries, no archived entries, no matches and read failure with retry are visibly distinct. Controls expose labels and selection and remain reachable with larger text.

- [ ] **T15 — Build the personal editor and archive controls.** AC-4, AC-5, AC-7, AC-12
  - **Files** — Create `src/features/exercises/exercise-editor.tsx`; modify `exercise-details.tsx`, `exercise-browser.tsx`.
  - **Dependencies** — T07, T13, T14.
  - **Done when** — Form permits optional clearable SQL-domain choices and duplicate names, shows the name limit and clears incompatible muscles on region change. Double submission is disabled. Failed local saves retain the draft and show retry without success. Archive requires confirmation with cancel, removes the active row and permits restore in Archived; failed actions retain a retry path.

- [ ] **T16 — Connect authenticated browsing and sync feedback.** AC-1, AC-3, AC-6, AC-7, AC-10, AC-13, AC-14
  - **Files** — Modify `src/app/(tabs)/exercises.tsx`, `src/features/exercises/exercise-browser.tsx`, `exercise-details.tsx`.
  - **Dependencies** — T10, T12, T15.
  - **Done when** — Replace the placeholder with the scoped browser under the existing Screen and glass/topographic targets. A committed offline personal exercise survives tab changes and reload with a saved account. Show pending/failed status in list and details and provide owner-scoped summary and retry even for archived or filtered rows. Preserve five tabs and Today’s History action.

- [ ] **T17 — Provide pre-session offline catalog access.** AC-6, AC-8, AC-9, AC-10, AC-13
  - **Files** — Create `src/features/exercises/offline-library.tsx`; modify `src/features/auth/startup-error.tsx`, `auth-provider.tsx`, `src/app/_layout.tsx` as needed.
  - **Dependencies** — T01, T10, T14, T16.
  - **Done when** — Clean offline startup opens all 106 read-only entries with search, filters and details and a return to connection retry. No session-dependent hooks, personal data, PowerSync reads or uploads mount on this path. Both thrown and returned connectivity failures are handled, configuration errors remain visible, and successful retry restores the authenticated shell. Explain the saved-account requirement for offline creation.

- [ ] **T18 — Exercise isolated end-to-end persistence and replication.** AC-1, AC-3, AC-4, AC-5, AC-7, AC-12, AC-13, AC-14
  - **Files** — Read feature, auth and sync code; use isolated local Supabase, PowerSync and disposable browser storage.
  - **Dependencies** — T05, T11, T16, T17.
  - **Done when** — Verify first offline startup separately from fake preview sign-in, then saved-account offline create, reopen and reload. Two clients verify sync, reversed edits and archive conflicts, account switching and deletion isolation, rejection and retry, and reference resolution after restore. Block auth/sync endpoints while keeping bundle delivery available. Record evidence without live account writes.

- [ ] **T19 — Verify phone presentation and web accessibility.** AC-8, AC-9, AC-10, AC-11, AC-15
  - **Files** — Inspect browser, editor, details, offline shell and tab routes using the Galaxy S24 FE preview at `http://localhost:8084/` and isolated fixtures.
  - **Dependencies** — T16, T17.
  - **Done when** — Record 360 × 780 viewport evidence in both themes for list, details, form, dialog, errors, long names and enlarged text with keyboard open. Check no horizontal overflow, tab clearance, glass and topo, reduced-motion behavior, visible focus and keyboard traversal, dialog containment and focus restoration. Use an actual screen reader and record platform, browser, announcements and measured contrast. Verify all tabs and History from Today. Record unavailable required evidence as a gap; native testing is deferred.

- [ ] **T20 — Document contracts and close automated checks.** AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15
  - **Files** — Update `docs/auth.md`, `docs/database.md`, `docs/sync.md`; inspect scripts, migration and scoped source changes.
  - **Dependencies** — T18, T19.
  - **Done when** — Document account boundaries, local persistence, version conflict rule, rollout and retry. Run `node scripts/generate-exercise-catalog.mts --check`, `node scripts/test-exercises.mts`, `node scripts/test-exercise-sync.mts`, `node scripts/test-today.mts`, `supabase test db`, `python scripts/test-sync-streams.py`, `npx expo lint` and `npx tsc --noEmit`. Record results and unavailable checks, remove temporary fixtures and verify the ordinary preview. Confirm no unrelated changes or native projects were introduced. Leave failed checks open for the orchestrator.
