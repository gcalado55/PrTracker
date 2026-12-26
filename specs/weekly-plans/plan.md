# Technical plan: Weekly plans

Status: approved by the user on 2026-12-26. Implements the [approved spec](spec.md), revision 2.

## Approach

Keep the current stack: Expo SDK 58, Expo Router, Uniwind, Drizzle and PowerSync over Supabase. No new dependency or native module is needed.

- The existing `plans` table becomes the weekly plan. Each planned exercise records which weekday it belongs to.
- A new `plan_schedule` table records which plan was active, and which weekdays it scheduled, from each date onward. It gives one active plan and a fixed past.
- All reads and writes use the on-device database. PowerSync uploads them later.

Before writing code, check the Expo APIs used against the [SDK 58 docs](https://docs.expo.dev/versions/v58.0.0/).

## Data model

One migration, `supabase/migrations/<timestamp>_weekly_plans.sql`. Its timestamp must be later than every migration merged by then.

### `plans`: new columns

| Column | Type | Meaning |
| --- | --- | --- |
| `duration_weeks` | smallint, 1–52, nullable | Intended length. Null means "No end date". |
| `archived_at` | timestamptz, nullable | Set while archived. |
| `mon_name` … `sun_name` | text, 1–80 characters, nullable | Optional day names, one column for each day. |

Seven name columns avoid a second child table with its own security rules, sync streams and duplicate-row handling. Offline edits to different days also merge without overwriting each other.

`weekdays` stops being used. It stays in the database with its default of 0 so the change is additive, and can be dropped later.

### `plan_exercises`: new columns

| Column | Type | Meaning |
| --- | --- | --- |
| `weekday` | smallint, 1–7, not null, default 1 | Monday = 1, Sunday = 7. |
| `target_duration_seconds` | integer, 1–86,400, nullable | Target for each set of a time exercise. |
| `target_distance_m` | double precision, above 0 and up to 1,000,000, nullable | Target for each set of a distance exercise. |

`position` orders exercises within a day, with `id` breaking ties. Existing `target_weight_kg`, `rest_seconds` and `notes` values are kept and copied but not shown, because the spec leaves them out.

### `plan_schedule`: new table

| Column | Type | Meaning |
| --- | --- | --- |
| `id`, `owner_id` | uuid | Row and owner. |
| `plan_id` | uuid, nullable | The active plan. Null means none, or a plan since deleted. |
| `activated_at` | timestamptz | When the user activated or stopped a plan. |
| `activated_on` | date | The user's local date at that moment. Week 1 starts here. |
| `effective_from` | date | First local date this row applies to. |
| `weekdays` | smallint, 0–127 | Days with exercises, Monday = 1 to Sunday = 64. |
| `changed_at` | timestamptz | When the row was last written on the device. |
| `created_at`, `updated_at` | timestamptz | As in the other tables. |

Rules:

- **Schedule on a date:** of the rows with `effective_from` on or before that date, use the one with the latest `activated_at`, then `changed_at`, then `id`.
- **Active plan:** the `plan_id` of today's row. If that plan is missing or archived, there is no active plan.
- **Activate:** add a row with the plan's current days. **Stop:** add a row with no plan and no days.
- **Edit the active plan's training days:** in the same transaction, update today's row if it belongs to this activation. Otherwise add a row from today that keeps the original `activated_at` and `activated_on`.
- **Past days:** a day is missed when its row schedules that weekday, `activated_on` is before that day, and no workout was recorded. Earlier rows are never rewritten.
- **Two offline devices:** both apply the same ordering, so the latest activation wins on both. An edit to the older plan cannot reactivate it, because it keeps its older `activated_at`.
- **Deleted plan:** a composite foreign key clears only `plan_id`, as `workouts` already does. `weekdays` stays, so past days do not change.
- **Edited on another device while inactive there:** when Today or Plans opens or returns to the foreground, compare the active plan's real days with today's row and correct it from today if they differ.

An `is_active` flag on `plans` was rejected: two offline devices could each leave a plan active, and it holds no history for past days.

### Moving existing plans

In the same migration:

1. Every existing plan keeps its ID and name and has no end date.
2. Its exercises move to its first weekday, or Monday if it had none.
3. For every further weekday, its exercises are copied with new IDs and the same order and targets.
4. No `plan_schedule` row is added, so every existing plan starts inactive.

### Security and sync

- `plan_schedule` gets row-level security with own-row read, create, update and delete. Trainers and clients do not see each other's rows.
- Grant `SELECT` on it to `powersync_role`, add it to the `powersync` publication, and add an `owner_id` query to `my_data` in `powersync/sync-config.yaml`.
- `plans` and `plan_exercises` already sync all columns, including plans a trainer has sent. Their security rules do not change.
- `src/db/connector.ts` needs no change: the new table has no boolean columns, and dates are sent as `YYYY-MM-DD` text.
- A trainer's sent `plans` row now means a whole week with its length. Accepting it later creates an inactive copy without a `plan_schedule` row.

## Application design

### Logic without React: `src/features/plans/plan-model.ts`

Pure functions, importable by Node tests:

- Choose the schedule for a date, the active plan and the corrective row.
- Convert between a day list and the `weekdays` value.
- Work out the current week by counting calendar days from `activated_on`, so clock changes do not matter, and whether the intended length has passed.
- Validate names, length, sets, reps, duration and distance.
- Format targets, such as "3 × 8–12", "3 × 5" and "No target set".
- Prepare day copies (replace or add), plan copies and reordering.

### Writes: `src/features/plans/plan-actions.ts`

Create, rename, set length, duplicate, activate, stop, archive, restore and delete a plan. Name, copy and clear a day. Add, update, move and remove an exercise.

- Each action is one local transaction, so a failure leaves nothing half-changed.
- Every action checks the signed-in owner. IDs come from `newId()`.
- Deleting a plan removes its exercises explicitly, because the on-device database has no cascading deletes.
- Archiving or deleting the active plan first adds the "no plan" schedule row.

### Reads: `src/features/plans/use-plans.ts`

Watched queries for the plan list, one plan with its exercises, and the schedule, all filtered by owner because the device can also hold plans a trainer sent. They return loading, error and retry separately from an empty result.

### Screens

| Screen | Content |
| --- | --- |
| Plans page in Training | Active plan with its week, then inactive plans, a collapsed archived group, an empty state and "New plan". |
| `src/app/plan/[id]/index.tsx` | Name, length, Activate or Stop, and the seven days with their exercises or "Rest". Duplicate, archive and delete are in a separate actions area. |
| `src/app/plan/[id]/[day].tsx` | One day: optional name, exercises with targets, add, copy to other days and clear. |

- Creating a plan uses a dialog for the name and length, then opens the week.
- Copying uses a dialog to pick destination days. If any of them has exercises, it names those days and offers replace, add or cancel. One choice applies to all of them.
- Reordering uses "Move up" and "Move down" buttons for everyone. This satisfies the spec without a drag gesture competing with scrolling.
- Text and number fields save when valid and left, or on closing the screen. An invalid entry shows its reason and keeps the last valid value.
- Reuse `Screen`, `GlassCard`, `AlertDialog`, `Input`, `Button` and `Icon`.
- A plan deleted on another device while open shows "This plan no longer exists" and a way back.

### Exercise picker contract

`feat/training-exercises` provides search and browsing. This feature needs that UI to:

- Support choosing several exercises and return their IDs in the order chosen.
- Exclude archived exercises and include the user's custom ones.
- Work inside another screen without opening exercise history on tap.

If it lacks one of these when merged, this feature adds a selection mode to it instead of building a second picker. Distance entry reuses the unit handling from that branch.

### Today

- `use-today.ts` reads the active plan, its exercises and the schedule instead of every plan.
- `today-model.ts` replaces the all-plans weekday logic with one workout for each training day of the active plan. Its title is the day's name, or the weekday.
- Missed days come from `plan_schedule` instead of current plans and their creation dates.
- Add "No active plan" with a link to Plans, the rest-day text, and a notice when the plan's intended length has passed. The notice links to the plan, where the user can extend it, stop it or go back to choose another.
- Start entries stay unavailable, as today.

## Files

| Action | File |
| --- | --- |
| Create | `supabase/migrations/<timestamp>_weekly_plans.sql` |
| Create | `supabase/tests/database/05_weekly_plans.test.sql` |
| Create | `src/features/plans/plan-model.ts`, `plan-actions.ts`, `use-plans.ts` |
| Create | `src/features/plans/plans-page.tsx`, `plan-week.tsx`, `plan-day.tsx`, `target-fields.tsx`, `new-plan-dialog.tsx`, `copy-day-dialog.tsx` |
| Create | `src/app/plan/[id]/index.tsx`, `src/app/plan/[id]/[day].tsx` |
| Create | `scripts/test-plans.mts` |
| Modify | `src/db/schema.ts`, `src/lib/database.types.ts` (generated), `powersync/sync-config.yaml` |
| Modify | `src/features/today/use-today.ts`, `today-model.ts`, `today-dashboard.tsx`, `workout-card.tsx`, `empty-today.tsx` |
| Modify | `src/app/_layout.tsx`, `src/components/icon.tsx`, and the Training route created by `feat/training-exercises` |
| Modify | `scripts/test-today.mts`, `scripts/test-sync-streams.py` |
| Modify | `docs/database.md`, `docs/sync.md`, `docs/tech-stack-plan.md`, and a note in `specs/today-tab/spec.md` for the replaced criteria |

## Verification

- **Logic:** `node scripts/test-plans.mts` and `node scripts/test-today.mts`, including clock changes, week boundaries, same-day switches and conflicting devices.
- **Database:** `supabase test db` on the local stack, covering limits, ownership, deletion and the move of existing plans. The move is tested by loading old-style rows before applying the migration.
- **Sync:** `scripts/test-sync-streams.py` on the local stack, confirming that no `plan_schedule` row reaches another user.
- **App:** the web preview with a local database, at 360 × 780 in light and dark themes.
- **Device:** offline, restart, screen reader and Reduce Motion checks on the iOS Simulator, and on Android if an emulator is available.
- **Shared:** `npx expo lint` and `npx tsc --noEmit`.

Any required check that cannot run is reported as not passed.

## Acceptance criteria mapping

AC-6 and AC-7 were withdrawn in the spec.

| AC | Satisfied by | Evidence |
| --- | --- | --- |
| AC-1 | `plans-page`, `new-plan-dialog`, name validation | App, logic |
| AC-2 | `use-plans`, `plans-page` | App |
| AC-3 | Create action adds no schedule row | Logic, app |
| AC-4 | `plan-week` | App |
| AC-5 | `plan_exercises.weekday`, day-scoped actions | Logic, app |
| AC-8 | Duplicate-plan action | Logic, app |
| AC-9 | Immediate local writes | App restart |
| AC-10 | Picker contract, `plan-day` | App |
| AC-11 | Target formatting, `target-fields` | Logic, app |
| AC-12 | Validation, database limits | Logic, database, app |
| AC-13 | Targets by exercise type, new target columns | Logic, app |
| AC-14 | Nullable targets, "No target set" | Logic, app |
| AC-15 | Move action, `position` | Logic, app, restart |
| AC-16 | Archived label, picker exclusion | App |
| AC-17 | `plan_schedule` ordering | Logic, app |
| AC-18 | Today reads only the active plan | Logic, app |
| AC-19 | Activate action check | Logic, app |
| AC-20 | Today's "No active plan" state | App |
| AC-21 | Today's rest-day state | App |
| AC-22 | Dated schedule rows, never rewritten | Logic, database |
| AC-23 | `activated_on` rule | Logic |
| AC-24 | Existing workout foreign key and stored name | Database, app |
| AC-25 | Archive and restore actions | Logic, app |
| AC-26 | `AlertDialog` naming the plan | App |
| AC-27 | Active-plan warning, "no plan" row | Logic, app |
| AC-28 | Migration | Database |
| AC-29 | On-device writes, PowerSync queue | Device offline test |
| AC-30 | Shared ordering rule | Logic, two local clients |
| AC-31 | Separate read states in `use-plans` | App with forced failure |
| AC-32 | Existing components and layout | App at 360 × 780 |
| AC-33 | Move buttons, names and states | Device screen reader |
| AC-34 | Immediate state changes | Device with Reduce Motion |
| AC-35 | Row-level security, sync streams, owner filters | Database, sync |
| AC-36 | Copy-day logic with new IDs | Logic, app |
| AC-37 | Several destinations in one transaction | Logic, app |
| AC-38 | `copy-day-dialog`, replace or add | Logic, app |
| AC-39 | Clear-day action and confirmation | Logic, app |
| AC-40 | Day-name columns, title fallback | Logic, app |
| AC-41 | Length validation, database limit | Logic, database |
| AC-42 | Week calculation | Logic, app |
| AC-43 | Length edit leaves `activated_on` alone | Logic |
| AC-44 | Intended-length check, end notice | Logic, app |
| AC-45 | New `activated_at` and `activated_on` | Logic |

## Risks

- **Dates depend on the device.** The latest activation is judged by device clocks, so a badly wrong clock could pick the wrong plan. The user can activate the right one again.
- **Late syncing can correct past days.** If one device switched plans offline, another device's past days update once it learns of the switch. This is the true history arriving, not a rewrite.
- **Editing a plan already deleted on another device.** The server rejects the edit, and the existing sync code logs and drops it. The plan stays deleted.
- **Missed days shown today will clear.** They come from the current all-plans rule, and no plan has been activated yet. The app has no plan-creation screen, so this should affect only test data.
- **Clearing every day of the active plan** leaves it active with a week of rest days. AC-19 only restricts activation.

## Branching and release

- **Branch:** stay on `feat/weekly-plans`. Specification and planning can finish now.
- **Dependency:** implementation starts after `feat/training-exercises` is merged and `main` is brought into this branch. The branch assessment is repeated then.
- **Can start earlier:** the migration, plan logic and their tests do not need the Training tab. By default they wait too, as the approved spec says.
- **Overlap with `feat/water-tracking`:** `today-dashboard.tsx`, `src/db/schema.ts`, `sync-config.yaml`, the generated types and the root layout. Changes there stay small. Whichever merges second regenerates the types.
- **Release order:** database migration, then sync configuration, then the app. The migration is additive. Each step on the hosted project needs the user's explicit permission.
- **Setup:** this worktree has no installed dependencies. Installing them must follow the organization's package registry rule.
