# Tasks — Today dashboard

Follow the approved [specification](spec.md) and [plan](plan.md). The approved web checkpoint passed as recorded in [validation](validation.md). Full offline and native device checks remain deferred. Simulated web evidence is identified in the validation record.

Completed checks reflect the approved web scope. Hook-state failures, enlarged text, motion preferences and wheel boundary inputs were simulated. Physical touch, OS preferences, native power and glass behavior remain unverified.

## Proposed implementation batches

Approve each batch explicitly or approve individual tasks. Batch A covers T01–T03, the pure model and local reads. Batch B covers T04–T07, presentation and interactions. Batch C covers T08–T10, web evidence and cleanup. Dependencies cross batch boundaries as listed. Independent validation requires separate approval.

- [x] **T01 — Define the pure Today model and calendar.** AC-11, AC-15
  - **Files** — Create `src/features/today/today-model.ts` and `scripts/test-today.mts`.
  - **Dependencies** — None.
  - **Done when** — Node assertions cover Monday–Sunday boundaries, local date arithmetic across DST and week rollover, all dated items per date including duplicate names, weekday templates distinct from dated sessions and zero masks. Model performs no writes and imports no React Native code.

- [x] **T02 — Transform plans, session details and activity evidence.** AC-2, AC-3, AC-4, AC-10, AC-12, AC-16, AC-17, AC-18
  - **Files** — `src/features/today/today-model.ts`, `scripts/test-today.mts`.
  - **Dependencies** — T01.
  - **Done when** — Assertions verify source plan order and identity, exercise position and missing joins, nullable sets and duration, historical session details, exact empty versus plan identities, 12 complete calendar weeks and mixed completion states. Sort all supplied future items by date/time with stable ties; test later today and beyond Sunday. Past scheduled days without a recorded workout are missed.

- [x] **T03 — Read owner-scoped local data with independent status.** AC-5, AC-6, AC-19
  - **Files** — Create `src/features/today/use-today.ts`.
  - **Dependencies** — T02.
  - **Done when** — Watched queries scope plans, sessions and child rows to the active owner, retain incomplete joins and exclude invitations. Date bounds include history and all future rows. Test delayed and failed reads, retry, offline retention, owner change, midnight and foreground refresh in an isolated harness. Verify cleanup and no writes or sync wait.

- [x] **T04 — Build shared workout details and safe entry controls.** AC-1, AC-2, AC-3, AC-4, AC-6, AC-10, AC-16
  - **Files** — Create `src/features/today/workout-card.tsx`; modify `src/components/icon.tsx`.
  - **Dependencies** — T02.
  - **Done when** — Complete and incomplete fixtures show supplied names, sets and duration or unavailable labels. Play icon has an accessible action name. Two same-name plans retain distinct IDs, empty entry has no plan, and disabled actions explain unavailability without navigation, insertion or success feedback.

- [x] **T05 — Build the single consistency graph and upcoming disclosures.** AC-12, AC-13, AC-14, AC-17, AC-18
  - **Files** — Create `src/features/today/consistency-graph.tsx`; extend `src/features/today/workout-card.tsx`.
  - **Dependencies** — T02, T04.
  - **Done when** — One calendar matches the preview's complete 12-by-7 rectangle with weeks as columns and Monday–Sunday as rows, weekday initials, a Done, Partial and Missed legend, accessible summaries and explicit empty or unavailable states. All future cards toggle independently with expanded state, stable header focus and hidden collapsed content. Check subtle expansion with motion allowed and immediate changes with reduced motion, power saving or focus loss.

- [x] **T06 — Compose week selection and section status.** AC-1, AC-2, AC-5, AC-6, AC-11, AC-15, AC-16, AC-19
  - **Files** — Create `src/features/today/today-dashboard.tsx`.
  - **Dependencies** — T03, T04, T05.
  - **Done when** — Seven accessible day controls show selection and every matching dated item, with separately labelled weekday templates and empty states. Plans retain read order beside the labelled empty entry. Loading, missing and failed reads remain distinct, good sections survive other failures and retry addresses failed reads.

- [x] **T07 — Replace the Today placeholder within the existing screen.** AC-1, AC-7, AC-8, AC-9, AC-14
  - **Files** — Modify `src/app/(tabs)/index.tsx`; compose the Today components.
  - **Dependencies** — T06.
  - **Done when** — Today uses existing Screen, glass targets, scrolling and backdrop route. Inspect 360 px layout, tab clearance, 40 px minimum controls, readable long labels and accessibility states. Shared icon conventions, motion permission and other tabs remain unchanged.

- [x] **T08 — Verify deterministic model and local query integration.** AC-2, AC-3, AC-4, AC-5, AC-6, AC-15, AC-16, AC-17, AC-18, AC-19
  - **Files** — `scripts/test-today.mts` and read-only inspection of the Today feature files; temporary isolated sample harness and database only.
  - **Dependencies** — T07.
  - **Done when** — Run `node scripts/test-today.mts` and record results. Verify real local queries with synthetic rows in an isolated sample database on port 8083 with local preview and no remote sync. Verify selection and expansion after a Metro outage where feasible. Full offline testing is deferred to the APK by user decision. Test controlled delays, failure and retry separately from real database coverage. Verify no live account writes or demo fallback.

- [x] **T09 — Verify web presentation and accessibility.** AC-1, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14
  - **Files** — Inspect Today components and route in the Galaxy S24 FE preview; temporary fixtures only.
  - **Dependencies** — T08.
  - **Done when** — Record browser, actual viewport, theme and evidence. Check both themes at 360 × 780 app size, using separate exact-size sizing if the phone frame is shorter. Check target dimensions, keyboard order, accessible names and states, enlarged text, all seven days, disclosures and one graph. Test live and initial reduced motion, shared wave continuity and scroll boundary return. Record native Battery Saver and native glass as unverified.

- [x] **T10 — Clean up and close the implementation checkpoint.** AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-19
  - **Files** — Inspect the scoped changes and temporary test resources; update task checks only for verified work.
  - **Dependencies** — T08, T09.
  - **Done when** — Remove temporary fixtures, harnesses and profiles, restore settings and confirm the ordinary preview has no demo data. Run `npx expo lint` and `npx tsc --noEmit` from PrTracker and record exit codes and any launcher failure. Confirm shared changes are limited to the approved play icon mapping and no schema, dependency or route layout changes were made. Report outstanding evidence and native deferrals. Independent AC validation follows separate approval.
