# Tasks: Weekly plans

Status: approved by the user on 2026-12-26. No batch is approved for implementation yet. Follows the approved [spec](spec.md) and [plan](plan.md).

## Batches

Each batch needs explicit approval. Approving this list alone does not start implementation.

| Batch | Tasks | Result | Starts after |
| --- | --- | --- | --- |
| A. Foundation | T01–T05 | Data, migration, security and sync | `feat/training-exercises` is merged |
| B. Plan logic | T06–T09 | Tested rules, writes and reads | Batch A |
| C. Plan screens | T10–T15 | Plans can be built and managed | Batch B |
| D. Today | T16–T17 | Today follows the active plan | Batch C |
| E. Checks | T18–T20 | Docs, app and device evidence | Batches C and D |

Tick a task only when its done check passes. Record checks that could not run as not passed.

## Batch A: Foundation

- [ ] **T01: Prepare the branch and confirm the picker.** AC-10
  - **Files:** none, except `plan.md` if the picker contract needs a decision.
  - **Dependencies:** `feat/training-exercises` merged into `main`.
  - **Done when:** the branch assessment is refreshed, `main` is brought into this branch with the user's permission, and dependencies are installed under the package registry rule. Lint, typecheck and `scripts/test-today.mts` pass before any change. The merged picker is compared with the plan's contract and any gap is listed.

- [ ] **T02: Write the migration.** AC-12, AC-22, AC-24, AC-28, AC-35, AC-41
  - **Files:** create `supabase/migrations/<timestamp>_weekly_plans.sql`.
  - **Dependencies:** T01.
  - **Done when:** `supabase db reset` applies every migration on the local stack. The new columns, limits, `plan_schedule`, its indexes, security rules, update trigger, grant and publication entry exist. Nothing is applied to the hosted project.

- [ ] **T03: Test the database rules.** AC-12, AC-22, AC-24, AC-35, AC-41
  - **Files:** create `supabase/tests/database/05_weekly_plans.test.sql`.
  - **Dependencies:** T02.
  - **Done when:** `supabase test db` passes. Tests cover valid and invalid limits, another user's access, a linked trainer's lack of access to schedules, and deleting a plan while its schedule days and workouts remain.

- [ ] **T04: Test moving existing plans.** AC-28
  - **Files:** no permanent files, or a small script under `scripts/` if it is worth repeating.
  - **Dependencies:** T02.
  - **Done when:** old-style plans with no weekday, one weekday and several weekdays are loaded before the migration. Afterwards, names, weekdays, exercise order and all targets match, every plan is inactive, and an account without plans has none.

- [ ] **T05: Update the device schema, types and sync.** AC-29, AC-35
  - **Files:** `src/db/schema.ts`, `src/lib/database.types.ts`, `powersync/sync-config.yaml`, `scripts/test-sync-streams.py`.
  - **Dependencies:** T02.
  - **Done when:** types are regenerated from the local database, typecheck passes, and the sync script shows each user receiving only their own schedule rows. A plan sent by a trainer still reaches only its client.

## Batch B: Plan logic

- [ ] **T06: Build validation, targets and copying.** AC-1, AC-5, AC-8, AC-11, AC-12, AC-13, AC-14, AC-15, AC-36, AC-37, AC-38, AC-39, AC-40, AC-41
  - **Files:** create `src/features/plans/plan-model.ts`, `scripts/test-plans.mts`.
  - **Dependencies:** T05.
  - **Done when:** `node scripts/test-plans.mts` covers name, length and target limits, target text for every exercise type, day-name fallback, moving, plan copies, and day copies to several days with replace and add. Copies have new IDs and never change the source.

- [ ] **T07: Build the schedule and week rules.** AC-17, AC-19, AC-22, AC-23, AC-30, AC-42, AC-43, AC-44, AC-45
  - **Files:** `src/features/plans/plan-model.ts`, `scripts/test-plans.mts`.
  - **Dependencies:** T06.
  - **Done when:** tests cover switching, stopping, same-day switches, editing days, deletion, reactivation, clock changes and the end of a plan. Two devices' rows in either order give the same active plan, and an edit to the older plan does not reactivate it.

- [ ] **T08: Write the plan actions.** AC-3, AC-5, AC-8, AC-9, AC-15, AC-17, AC-19, AC-22, AC-25, AC-27, AC-29, AC-36, AC-37, AC-38, AC-39
  - **Files:** create `src/features/plans/plan-actions.ts`.
  - **Dependencies:** T07.
  - **Done when:** each action runs in one transaction against a disposable local database. A forced failure leaves no partial change. Creating a plan adds no schedule row, day edits to the active plan update the schedule, and deleting a plan leaves no orphaned exercises.

- [ ] **T09: Read plans and the schedule.** AC-2, AC-29, AC-31, AC-35
  - **Files:** create `src/features/plans/use-plans.ts`.
  - **Dependencies:** T08.
  - **Done when:** results update after local writes, exclude plans sent by a trainer, and separate loading, failure and empty. Retry recovers from a forced failure. The schedule correction runs on opening and returning to the foreground, and writes nothing when the days already match.

## Batch C: Plan screens

For every task here, controls have names and states for screen readers, touch targets are at least 40 px, the layout fits 360 × 780 in both themes, and changes are immediate with Reduce Motion.

- [ ] **T10: Build the Plans page.** AC-1, AC-2, AC-3, AC-31, AC-32, AC-33, AC-34, AC-42
  - **Files:** create `src/features/plans/plans-page.tsx`, `new-plan-dialog.tsx`. Modify the Training route and `src/components/icon.tsx` if an icon is missing.
  - **Dependencies:** T09.
  - **Done when:** the empty, loading, failed and filled states display correctly. A plan can be created with a length or no end date, and opens after creation. The active plan is labelled and shows its week, and archived plans expand.

- [ ] **T11: Build the week screen.** AC-4, AC-5, AC-9, AC-32, AC-33, AC-40, AC-41, AC-43
  - **Files:** create `src/app/plan/[id]/index.tsx`, `src/features/plans/plan-week.tsx`. Modify `src/app/_layout.tsx`.
  - **Dependencies:** T10.
  - **Done when:** seven days appear in order with their exercises or "Rest". Name and length edits save and survive a reload. A missing plan shows its message and a way back.

- [ ] **T12: Build the day screen with exercises.** AC-9, AC-10, AC-14, AC-15, AC-16, AC-32, AC-33, AC-34, AC-40
  - **Files:** create `src/app/plan/[id]/[day].tsx`, `src/features/plans/plan-day.tsx`. Modify the shared picker only for gaps found in T01.
  - **Dependencies:** T11.
  - **Done when:** two exercises can be added in one visit in the chosen order, moved with buttons, and removed. An optional day name saves. An archived exercise stays labelled in the plan and is absent from the picker.

- [ ] **T13: Edit targets.** AC-9, AC-11, AC-12, AC-13, AC-14
  - **Files:** create `src/features/plans/target-fields.tsx`. Modify `plan-day.tsx`.
  - **Dependencies:** T12.
  - **Done when:** each exercise type shows only its own fields. Invalid values show a reason and keep the last valid value. Valid values survive closing the screen, and the keyboard never covers the active field.

- [ ] **T14: Copy and clear days.** AC-36, AC-37, AC-38, AC-39
  - **Files:** create `src/features/plans/copy-day-dialog.tsx`. Modify `plan-day.tsx`.
  - **Dependencies:** T13.
  - **Done when:** Monday copies to Friday, and to several days at once. Days with exercises are named, and replace, add and cancel each give the specified result. Clearing asks first and affects only that day.

- [ ] **T15: Manage a plan.** AC-8, AC-17, AC-19, AC-25, AC-26, AC-27, AC-45
  - **Files:** `src/features/plans/plan-week.tsx`, `plans-page.tsx`.
  - **Dependencies:** T14.
  - **Done when:** activate, stop, duplicate, archive, restore and delete work from the interface. An empty plan explains why it cannot be activated. Deletion names the plan, and archiving or deleting the active plan warns about Today first.

## Batch D: Today

- [ ] **T16: Move Today's logic to the active plan.** AC-18, AC-22, AC-23, AC-30
  - **Files:** `src/features/today/today-model.ts`, `use-today.ts`, `scripts/test-today.mts`.
  - **Dependencies:** T09.
  - **Done when:** the updated tests pass, with previews, upcoming workouts and start entries taken only from the active plan. Missed days come from the schedule. Checks unrelated to the replaced rules keep their original expectations.

- [ ] **T17: Update Today's interface.** AC-18, AC-20, AC-21, AC-24, AC-27, AC-40, AC-44
  - **Files:** `src/features/today/today-dashboard.tsx`, `workout-card.tsx`, `empty-today.tsx`.
  - **Dependencies:** T15, T16.
  - **Done when:** Today shows the right content for a training day, rest day, no active plan and a plan past its length. Switching plans updates it at once. Recorded workouts and the empty-workout entry stay visible.

## Batch E: Checks

- [ ] **T18: Update the documentation.** AC-18, AC-22, AC-28
  - **Files:** `docs/database.md`, `docs/sync.md`, `docs/tech-stack-plan.md`, `specs/today-tab/spec.md`.
  - **Dependencies:** T17.
  - **Done when:** the docs describe weekly plans, `plan_schedule` and what a trainer sends. The Today spec notes which criteria were replaced, without renumbering any.

- [ ] **T19: Check the app in the web preview.** AC-1 to AC-5, AC-8 to AC-21, AC-24 to AC-27, AC-31, AC-32, AC-36 to AC-44
  - **Files:** create `specs/weekly-plans/implementation-evidence.md`.
  - **Dependencies:** T18.
  - **Done when:** the full flow is exercised with test data at 360 × 780 in light and dark themes, with evidence recorded. There are no console errors or horizontal page scrolling, and touch targets are at least 40 px. Lint, typecheck and every script pass.

- [ ] **T20: Check devices and sync.** AC-9, AC-15, AC-29, AC-30, AC-33, AC-34, AC-35
  - **Files:** `specs/weekly-plans/implementation-evidence.md`.
  - **Dependencies:** T19.
  - **Done when:** on the iOS Simulator, plans can be built and activated offline, survive a restart, and sync to the local stack afterwards. Two clients settle on one active plan. Screen reader and Reduce Motion checks are recorded. Android is checked if an emulator is available, and otherwise listed as not verified.

## After implementation

Independent validation of every criterion needs separate approval, as do commits, pushes, pull requests and any change to the hosted database or sync service.
