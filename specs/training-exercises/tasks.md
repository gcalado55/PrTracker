# Tasks: Training tab and exercises

Status: approved by the user on 2026-12-26. All batches (A–E) approved for implementation. Follows the approved [spec](spec.md) and [plan](plan.md).

## Batches

Each batch needs explicit approval.

| Batch | Tasks | Result | Starts after |
| --- | --- | --- | --- |
| A. Data and logic | T01–T07 | Tested storage and calculations, nothing visible | Approval |
| B. Training tab and library | T08–T11 | Browse, search, add, edit and archive exercises | Batch A |
| C. Recording and history | T12–T15 | Log, correct and review sets, shown in Today | Batch B |
| D. Progress | T16–T17 | Chart, ranges and best result | Batch C |
| E. Checks | T18–T20 | Docs, app and device evidence | Batch D |

Tick a task only when its done check passes. Record checks that could not run as not passed.

## Constraints for every batch

- **Shared local database:** `feat/water-tracking` uses the same local Supabase and has already created a migration. Never run `supabase db reset` or delete data this feature did not create. Apply only this feature's migration.
- **Hosted project:** no change without separate explicit permission.
- **Git:** no commit, push or pull request without explicit permission.
- **Interface tasks:** controls have accessible names and states, touch targets are at least 40 px, and the layout fits 360 × 780 in both themes. Changes are immediate with Reduce Motion.

## Batch A: Data and logic

- [x] **T01: Confirm the starting point.** No AC, groundwork
  - **Files:** none.
  - **Dependencies:** none.
  - **Done when:** Git state is rechecked, and lint, typecheck and the existing `scripts/test-*.mts` files are run before any change. Failures that already exist are listed.

- [x] **T02: Add the workout origin.** AC-17, AC-19
  - **Files:** create `supabase/migrations/<timestamp>_workout_origin.sql`, `supabase/tests/database/05_workout_origin.test.sql`. Modify `src/db/schema.ts`, `src/lib/database.types.ts`.
  - **Dependencies:** T01.
  - **Done when:** the migration is applied to the local database without a reset, and existing workouts have origin `workout`. `supabase test db` confirms the default, the two allowed values and that another user cannot change the row. The types contain only this feature's change.

- [x] **T03: Build library logic.** AC-5, AC-6, AC-7, AC-8, AC-9
  - **Files:** create `src/features/exercises/exercise-model.ts`, `scripts/test-exercises.mts`.
  - **Dependencies:** T01.
  - **Done when:** tests cover search ignoring case, search with a region, grouping, recent order and name limits. "chest press" suggests Chest Press Machine, and a matching archived exercise is suggested with its label.

- [x] **T04: Build units and set validation.** AC-14, AC-15, AC-28
  - **Files:** create `src/lib/distance.ts`, `src/lib/duration.ts`. Modify `src/lib/units.ts`, `exercise-model.ts`, `scripts/test-exercises.mts`.
  - **Dependencies:** T03.
  - **Done when:** tests cover kg, lb, km, miles and time round trips, a decimal point or comma, and every database limit. Zero added weight is accepted only for bodyweight exercises. Starting values come from the latest working set, never a warm-up.

- [x] **T05: Build sessions, measures and ranges.** AC-16, AC-17, AC-21, AC-22, AC-23, AC-24, AC-25, AC-26
  - **Files:** `exercise-model.ts`, `scripts/test-exercises.mts`.
  - **Dependencies:** T04.
  - **Done when:** tests match the spec's figures: heaviest set 70 kg and estimate 81.7 kg, with the 90 kg warm-up left out. They also cover one rep, each exercise type, unfinished sets, target workout choice, joining two devices' sessions, leap years, daylight saving and ranges with zero or one session.

- [x] **T06: Write the actions.** AC-8, AC-10, AC-11, AC-12, AC-13, AC-16, AC-17, AC-19, AC-29, AC-30
  - **Files:** create `src/features/exercises/exercise-actions.ts`.
  - **Dependencies:** T02, T05.
  - **Done when:** against a disposable on-device database, each action runs in one transaction and a forced failure leaves no partial change. The type lock holds. Deleting the last set removes an `exercise` workout but keeps a `workout` one.

- [x] **T07: Write the reads.** AC-5, AC-7, AC-11, AC-20, AC-21, AC-29, AC-30
  - **Files:** create `src/features/exercises/use-exercises.ts`, `use-exercise-history.ts`, `use-read.ts`, `exercise-queries.ts`.
  - **Dependencies:** T06.
  - **Done when:** results update after local writes and leave out other people's exercises and sets. History includes sets from two plans, a deleted plan and no plan. Loading, failure and empty are separate, and retry recovers from a forced failure.

## Batch B: Training tab and library

- [x] **T08: Add labels and page selection to the paged screen.** AC-2, AC-4, AC-33
  - **Files:** `src/components/progress-paged-screen.tsx`.
  - **Dependencies:** T07.
  - **Done when:** both props work and are optional. Progress looks and behaves as before.

- [x] **T09: Create the Training tab.** AC-1, AC-2, AC-3, AC-4, AC-33
  - **Files:** create `src/app/(tabs)/training.tsx`. Turn `src/app/(tabs)/plans.tsx` and `src/app/(tabs)/exercises.tsx` into redirects. Modify `src/app/(tabs)/_layout.tsx`, `src/app/_layout.tsx`, `src/components/glass/glass-tab-bar.tsx`.
  - **Dependencies:** T08.
  - **Done when:** the bar shows Today, Training, Progress and Profile. Both labels and swiping work. The old addresses open the right page, and Back does not return to them. The backdrop stays continuous between tabs.

- [x] **T10: Build the exercise library.** AC-5, AC-6, AC-7, AC-27, AC-30, AC-31
  - **Files:** create `src/features/exercises/exercises-page.tsx`, `exercise-browser.tsx`, and `src/app/exercise/[id]/index.tsx` with the exercise's details and empty state. Modify `src/components/icon.tsx` for missing icons.
  - **Dependencies:** T09.
  - **Done when:** search, filters, recent exercises and groups work with the full library. Pressing a row opens the exercise. `exercise-browser` takes its press action from outside, so weekly plans can reuse it. Loading, failed and no-results states display correctly.

- [x] **T11: Create, edit, archive and restore.** AC-6, AC-8, AC-9, AC-10, AC-11, AC-12
  - **Files:** create `src/features/exercises/exercise-form.tsx`, `src/app/exercise/new.tsx`, `src/app/exercise/[id]/edit.tsx`, `src/app/exercise/archived.tsx`.
  - **Dependencies:** T10.
  - **Done when:** a new exercise appears at once, and a search with no results can start one with that name. Choosing a suggestion opens it without creating another. Shared exercises offer no edit or archive. A locked type explains why.

## Batch C: Recording and history

- [x] **T12: Build the day picker.** AC-16
  - **Files:** create `src/components/day-picker.tsx`.
  - **Dependencies:** T11.
  - **Done when:** any past day or today can be chosen, future days are disabled, and each day has a full-date accessible name.

- [x] **T13: Record sets.** AC-13, AC-14, AC-15, AC-16, AC-17, AC-28, AC-30, AC-31
  - **Files:** create `src/features/exercises/set-fields.tsx`, `record-sets.tsx`. Modify `src/app/exercise/[id]/index.tsx`.
  - **Dependencies:** T12.
  - **Done when:** each exercise type shows its own fields and records correctly. The dumbbell hint appears where it applies. A second set needs one tap. A failed save keeps the typed values and says so, and the keyboard does not cover the active field.

- [x] **T14: Show and correct history.** AC-19, AC-20, AC-21, AC-23, AC-27, AC-28
  - **Files:** create `src/features/exercises/exercise-history.tsx`, `set-dialog.tsx`. Modify `src/app/exercise/[id]/index.tsx`.
  - **Dependencies:** T13.
  - **Done when:** sessions appear newest first with warm-ups identified. Editing updates the history. Deleting asks first, and removing a session's last set removes the session.

- [x] **T15: Show logged exercises in Today.** AC-18, AC-19
  - **Files:** `src/features/today/use-today.ts`, `today-model.ts`, `scripts/test-today.mts`.
  - **Dependencies:** T13, T14.
  - **Done when:** logging two exercises shows one finished "Logged exercises" entry without a duration, and the calendar marks the day Done. Deleting all their sets clears both. Existing Today tests keep their expectations.

## Batch D: Progress

- [x] **T16: Share the chart.** AC-22, AC-32, AC-33
  - **Files:** create `src/components/line-chart.tsx`. Modify `src/features/weight/weight-chart.tsx`.
  - **Dependencies:** T14.
  - **Done when:** before and after captures of the Progress chart match in both themes, including touch, the goal line and ranges. Larger values get readable grid lines.

- [x] **T17: Build exercise progress.** AC-22, AC-23, AC-24, AC-25, AC-26, AC-27, AC-28, AC-32
  - **Files:** create `src/features/exercises/exercise-progress.tsx`. Modify `src/app/exercise/[id]/index.tsx`.
  - **Dependencies:** T16.
  - **Done when:** the chart opens on the last year and switches to month and all time. Heaviest set and estimated one-rep max switch, and other types show their own measure. Best, change and empty ranges match the spec, and a text summary covers the chart.

## Batch E: Checks

- [x] **T18: Update the documentation.** AC-1, AC-19, AC-24
  - **Files:** create `docs/exercises.md`. Modify `docs/database.md`, `docs/style-guide.md`, `docs/tech-stack-plan.md`.
  - **Dependencies:** T17.
  - **Done when:** the docs describe the Training tab, workout origin, units, measures and shared chart.

- [x] **T19: Check the app in the web preview.** AC-1 to AC-28, AC-30 to AC-33
  - **Files:** create `specs/training-exercises/implementation-evidence.md`.
  - **Dependencies:** T18.
  - **Done when:** the full flow is exercised with test data at 360 × 780 in both themes, with evidence recorded. There are no console errors or horizontal page scrolling. Lint, typecheck and every script pass, including with `TZ=America/New_York`.

- [x] **T20: Check devices and sync.** AC-2, AC-4, AC-13, AC-29, AC-31, AC-32, AC-33
  - **Files:** `specs/training-exercises/implementation-evidence.md`.
  - **Dependencies:** T19.
  - **Done when:** on the iOS Simulator, exercises and sets can be created offline, survive a restart and sync to the local stack afterwards. Deep links to the old addresses, the keyboard, screen reader and Reduce Motion are checked. Android is checked if an emulator is available, and otherwise listed as not verified.
  - **Result:** iPhone passed. Android not verified: no free emulator. See `implementation-evidence.md`.

## After implementation

Independent validation of every criterion needs separate approval, as do commits, pushes, pull requests and any change to the hosted database or sync service.

## After validation: changes the user asked for

- [x] **T21: Space the title from the back button.** On pushed screens whose title collapses.
- [x] **T22: Split the exercise page.** AC-34, AC-35
  - **Files:** create `src/app/exercise/[id]/history.tsx`. Modify `src/app/exercise/[id]/index.tsx`, `src/app/_layout.tsx`, `progress-paged-screen.tsx`, `elastic-scroll-page.tsx`, `exercise-progress.tsx`, `exercise-history.tsx`.
  - **Done when:** the exercise opens on its chart, logging is the second page, and individual sets appear only in History.
- [x] **T23: Save height on the exercise page.** AC-34, AC-35. History beside the best result, no section heading, plain page lines.
- [x] **T24: Lay History out like Weigh-ins.** AC-21, AC-23, AC-35
  - **Files:** create `src/components/month-history.tsx`, `src/features/exercises/session-months.ts`. Modify `weigh-in-list.tsx`, `weigh-in-months.ts`, `exercise-history.tsx`, `progress-text.ts`, `src/app/exercise/[id]/history.tsx`, `scripts/test-exercises.mts`.
  - **Done when:** both screens share one layout, Weigh-ins looks and works as before, and sets can still be corrected.
