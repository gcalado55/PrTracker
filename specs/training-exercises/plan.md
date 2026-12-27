# Technical plan: Training tab and exercises

Status: approved by the user on 2026-12-26. Implements the [approved spec](spec.md).

## Approach

Add `src/features/exercises/`, following the body weight feature: PowerSync watched queries, local writes, thin routes and pure model functions tested with Node. The existing tables already hold exercises and sets, so the database needs one new column. No new dependency or native module is needed.

Before writing code, check the Expo APIs used against the [SDK 58 docs](https://docs.expo.dev/versions/v58.0.0/).

## Approved decisions

1. **One workout per day for sets logged from exercises.** They share a workout named "Logged exercises". Each exercise still has one session per day in its own history, but Today shows one entry instead of one per exercise.
2. **Distance unit follows the weight unit.** People using kg enter km, and people using lb enter miles. The database keeps meters. The spec does not name a unit. Values under 1 km or 1 mile are entered as decimals, such as 0.04 km for a 40 m carry.
3. **Editing a set changes its values and warm-up mark, not its date.** To move a set, delete it and record it on the right day.

## Data model

Migration `supabase/migrations/<timestamp>_workout_origin.sql`, with a timestamp later than every migration merged by then.

| Column | Type | Meaning |
| --- | --- | --- |
| `workouts.origin` | text, not null, default `workout`, limited to `workout` or `exercise` | `exercise` marks a workout created by logging from an exercise. |

- This column tells which empty workouts may be removed (AC-19). Guessing from the name or a missing plan would risk deleting a real workout.
- Mirror it as nullable text in `src/db/schema.ts`. Rows synced before the migration can lack the value on the phone, so null means `workout`.
- Security rules and sync streams stay the same: they cover whole `workouts` rows. `connector.ts` does not change.

### How sets are stored

- **Target workout for today:** the newest unfinished workout with origin `workout` that started on today's local date. Otherwise, today's `exercise` workout. Otherwise, a new one.
- **Target workout for an earlier date:** that day's `exercise` workout, or a new one.
- **Times:** a new workout for today starts now. One for an earlier date uses local noon. `ended_at` is always set, so Today shows it as done, and it moves forward when sets are added.
- **Set order:** `position` continues after the workout's last set.
- **Deleting:** remove the set. If its workout has origin `exercise` and no sets left, remove that workout in the same transaction.
- **Two offline devices** may each create an `exercise` workout for one day. Exercise history joins them by local day. No unique rule is added, because the second upload would be rejected for good.

## Logic: `src/features/exercises/exercise-model.ts`

Pure functions with no runtime imports, so Node can test them:

- **Library:** search, region filter, grouping, recent exercises, name validation and similar-name suggestions. A suggestion matches when every word of one name appears in the other. The person's archived exercises are suggested too, labelled as archived.
- **Sets:** fields for each type, validation within database limits, and starting values from the latest working set. At least one rep is required. Weight must be above zero, except added weight for bodyweight exercises, which can be zero or empty.
- **Sessions:** group completed sets by workout, joining `exercise` workouts from the same local day.
- **Measures:** heaviest set, estimated one-rep max, most reps, longest time and longest distance. Warm-ups are excluded. The estimate comes from the set with the highest estimate, which may not be the heaviest set.
- **Summary:** all-time best with the date it was first reached, points in a range, and the change from first to last point.
- **Ranges:** last month, last year, or first session to today, using calendar dates.

`src/lib/distance.ts` holds distance conversion, formatting and parsing. `units.ts` gains a lifting-weight parser that accepts zero, because `parseWeightInput` rejects it. `src/lib/duration.ts` parses and formats hours, minutes and seconds.

## Data access

- **`use-exercises.ts`:** watched reads for the library, one exercise, archived exercises and recent exercises.
- **`use-exercise-history.ts`:** every completed set for one exercise, joined to its workout. It never filters by plan, which gives AC-20 directly.
- **`exercise-actions.ts`:** create, edit, archive and restore an exercise; add, edit and delete a set. Each action is one local transaction and reports failure to the caller.
- **Owner filters are required on every read.** The phone also holds exercises from linked trainers and clients, and clients' sets.
- **Type lock:** the edit action checks for recorded sets inside its transaction, not only in the form.
- Reads expose loading, error and retry separately from an empty result. `use-read.ts` does this for every read: PowerSync's watched queries have no `refresh`, so retry changes the SQL text to run the query again.
- `exercise-queries.ts` holds the SQL, so the Node tests run the same queries as the app.

## Screens

| Route | Content |
| --- | --- |
| `(tabs)/training.tsx` | Plans and Exercises pages |
| `exercise/[id]/index.tsx` | Two pages: Progress (best and chart), then Log sets (record form) |
| `exercise/[id]/history.tsx` | Every session and set |
| `exercise/[id]/edit.tsx` | Edit or archive the person's own exercise |
| `exercise/new.tsx` | Create, with an optional starting name from search |
| `exercise/archived.tsx` | Archived exercises, with restore |
| `(tabs)/plans.tsx`, `(tabs)/exercises.tsx` | Redirects to the matching Training page |

The redirects replace the old files under `(tabs)`. Outside `(tabs)` they opened a second copy of the tabs. The tab bar leaves out routes it has no icon for. The docs do not say whether `Redirect` replaces the current screen, so test that Back does not return to the old address.

### Training tab

Extend `PagedScreen` with two optional props. Progress passes neither and stays the same.

- `showLabels` shows each page's name with its line, above the tab bar.
- `activePage` opens a page from the route, for the redirects and links.

Training uses the existing barbell icon. Update the tab bar map and the backdrop route name so the shared waves stay continuous.

### Exercises page

- Search field, wrapping region filters, recent exercises, then groups by region. A sideways-scrolling filter row would compete with the page swipe.
- `exercise-browser.tsx` contains search, filters and rows. It receives what to do when an exercise is pressed, so the weekly plans picker can reuse it. Selecting several exercises is added by that feature, as its plan allows.
- Rows are plain, not glass cards, because about 110 are shown at once.
- "Add exercise" and the no-results state both open the create screen.

### Exercise page

- **Pages** (changed 2026-12-27): `PagedScreen` with a back button and plain page lines. Progress comes first. On iOS, only a swipe from the left edge goes back, so swiping between pages does not leave the screen.
- **Record form:** on the second page, with the fields for the type, a warm-up switch, the date and "Log set". Values stay after saving, so the next set needs one tap.
- **Date:** opens a one-day calendar, `src/components/day-picker.tsx`, styled like the existing range picker. Future days are disabled.
- **Dumbbell hint:** shown for equipment `dumbbell` when the form has a weight field.
- **History:** its own screen, opened by a button on Progress. Laid out like Weigh-ins through the shared `src/components/month-history.tsx`, with months from `session-months.ts`. Tapping a session shows its workout's name and sets. Tapping a set opens a dialog to edit it, or delete it with confirmation.

### Chart

Extract the drawing and touch code from `weight-chart.tsx` into `src/components/line-chart.tsx`. It takes dated values, a date window and formatters. `WeightChart` becomes a thin wrapper, so both charts look and behave the same.

- The existing grid steps stop at 50, so add larger ones for heavy lifts, reps, time and distance.
- Its sideways drag already starts before the page swipe. The same holds between an exercise's two pages.
- Each chart has a text summary, and history lists the same values for screen readers.

### Today

Read `origin` in `use-today.ts`. Its clock ticks once a minute, so `clockFor` moves it up to sets logged since, or they would look planned. For `exercise` workouts, `today-model.ts` leaves out the duration, because the time between logged sets is not a workout length. Done status and the consistency calendar already work from completed workouts.

## Files

| Action | File |
| --- | --- |
| Create | `supabase/migrations/<timestamp>_workout_origin.sql`, `supabase/tests/database/05_workout_origin.test.sql` |
| Create | `src/components/choice-chips.tsx` |
| Create | `src/features/exercises/`: `exercise-model.ts`, `use-exercises.ts`, `use-exercise-history.ts`, `use-read.ts`, `exercise-queries.ts`, `exercise-actions.ts`, `exercises-page.tsx`, `exercise-browser.tsx`, `exercise-row.tsx`, `read-message.tsx`, `navigation.ts`, `exercise-form.tsx`, `set-text.ts`, `progress-text.ts`, `set-fields.tsx`, `record-sets.tsx`, `set-dialog.tsx`, `exercise-progress.tsx`, `exercise-history.tsx` |
| Create | `src/components/line-chart.tsx`, `src/components/chart-scale.ts`, `src/components/day-picker.tsx`, `src/lib/distance.ts`, `src/lib/duration.ts` |
| Create | The routes above, `scripts/test-exercises.mts`, `docs/exercises.md` |
| Modify | `src/components/progress-paged-screen.tsx`, `src/features/weight/weight-chart.tsx`, `src/lib/units.ts`, `src/components/ui/alert-dialog.tsx` (screen readers) |
| Modify | `src/features/today/use-today.ts`, `today-model.ts`, `scripts/test-today.mts` |
| Modify, shared with sibling branches | `src/app/(tabs)/_layout.tsx`, `src/app/_layout.tsx`, `src/components/glass/glass-tab-bar.tsx`, `src/components/icon.tsx`, `src/db/schema.ts`, `src/lib/database.types.ts` |
| Modify | `docs/database.md`, `docs/style-guide.md`, `docs/tech-stack-plan.md` |

## Build order

1. **Data and logic:** column, local schema, model, actions and tests. Nothing visible.
2. **Training tab and library:** tab, redirects, search, create, edit and archive.
3. **Recording and history:** record form, day picker, history, edit, delete and Today.
4. **Progress:** shared chart, ranges, measures and best result.
5. **Final checks:** offline, accessibility, both themes and documentation.

Each step is a separate approval batch.

## Verification

- **Logic:** `node scripts/test-exercises.mts` and `node scripts/test-today.mts`, also with `TZ=America/New_York` for daylight saving changes.
- **Database:** `supabase test db` on the local stack.
- **App:** web preview at 360 × 780 in light and dark themes, with sample data.
- **Regression:** compare the Progress chart before and after the extraction.
- **Device:** iOS Simulator, and Android if an emulator is available, for offline use, restart, keyboard, screen reader and Reduce Motion.
- **Shared:** `npx expo lint` and `npx tsc --noEmit`.

Any required check that cannot run is reported as not passed.

## Acceptance criteria mapping

| ACs | Satisfied by | Evidence |
| --- | --- | --- |
| AC-1, AC-2 | Tab layout, `PagedScreen` labels | App, screen reader |
| AC-3 | Plans page message | App |
| AC-4 | Redirect routes, `activePage` | App, including Back and deep links on a device |
| AC-5 | Owner filters, grouping | Logic, app with a linked user's exercises |
| AC-6, AC-7 | `exercise-browser`, model | Logic, app |
| AC-8 | `exercise-form`, name validation | Logic, app |
| AC-9 | Similar-name suggestions | Logic, app |
| AC-10, AC-11 | Edit, archive and restore actions | App |
| AC-12 | Type lock in the edit action | Logic, app |
| AC-13, AC-14 | `record-sets`, set validation | Logic, app |
| AC-15 | Starting values | Logic, app |
| AC-16 | `day-picker`, noon rule | Logic, app |
| AC-17 | Target workout rules, session grouping | Logic, app with an unfinished workout |
| AC-18 | `exercise` workouts in Today | `test-today.mts`, app |
| AC-19 | Edit and delete actions, `origin` | Logic, database, app |
| AC-20 | History query without a plan filter | App with two plans, a deleted plan and no plan |
| AC-21 | Completed-set filter, session order | Logic, app |
| AC-22 | Ranges, `line-chart` | Logic, app |
| AC-23 to AC-25 | Measures | Logic with the spec's exact figures |
| AC-26 | Summary | Logic, app |
| AC-27 | Separate empty states | App |
| AC-28 | `units.ts`, `use-weight-unit` | Logic round trips, app |
| AC-29 | Local writes, PowerSync queue | Device offline and restart, then sync |
| AC-30 | Read status, action failures | App with forced read and save failures |
| AC-31 | Existing layout components | App at 360 × 780, device keyboard |
| AC-32 | Chart text, Reanimated's reduced-motion handling | Device |
| AC-33 | `PagedScreen`, backdrop route, chart gesture | App, device |

## Risks

- **Release order:** the hosted migration must be live before an app that writes `origin`. Otherwise those uploads keep failing and block later changes from that phone. Hosted changes need separate explicit permission.
- **Shared local database:** the sibling branches use the same local Supabase, so generated types can include their tables. Keep only this branch's change in the commit.
- **Deleting on one offline device while adding on another:** if the first removes the day's last set and workout, the server rejects the set added to that workout elsewhere, and the existing sync code drops it. This is rare and matches how deleted workouts already behave.
- **Two offline devices changing type and logging:** a type change could reach the server after a set was logged elsewhere. The old set stays in history, but may not chart.
- **Shared chart:** extracting it touches Progress, so the comparison above is required.
- **Shared files:** Water also edits the tab bar, Today and `PagedScreen`. Keep changes small. Whichever merges second reconciles them.

## Branch

Stay on `feat/training-exercises`. Checked on 2026-12-26: the branch equals `main` at 1509634 plus this uncommitted spec folder. GitHub's `main` has since gained only the weekly plans documents, which overlap with nothing here. There are no open pull requests. Bring `main` in before opening this feature's pull request, with permission.
