# Training and exercises

The **Training** tab has two pages: **Plans** and **Exercises**. Swipe, or tap a page's name above the tab bar. Plans is a placeholder until the weekly plans feature ships. The old `/plans` and `/exercises` addresses open the matching page.

Everything here is saved on the phone first and syncs in the background ([sync.md](sync.md)).

## The library (Training → Exercises)

- Shared exercises plus the user's own, grouped by body region, with a search and a region filter. Up to five recently recorded exercises come first, whichever day their sets are for.
- **Add exercise** asks for a name, body region, equipment and type, and optionally a main muscle. While typing, up to three similar exercises are suggested, archived ones included: reusing one keeps its history in one place.
- Only the user's own exercises can be edited or archived. Archiving hides an exercise and keeps its history; **Archived** lists them, and opening one offers **Restore**. Sets can't be logged to an archived exercise until it's restored.
- **The type is locked once sets exist**, because old sets would lose their meaning.

## An exercise's page

Two pages: **Progress** (the chart) first, then **Log sets**. Swipe, or tap a line at the bottom. **History**, a button beside the best result, opens every session and set. An archived exercise has only Progress.

## Logging sets

| Type | Fields |
|---|---|
| Weight and reps | weight, reps |
| Bodyweight | reps, added weight (optional, 0 allowed) |
| Time | hours, minutes, seconds |
| Distance | distance, time (optional) |

- The fields start with the latest working set and stay after saving, so the next set is one tap.
- The day is today or any earlier one, never a future one.
- For dumbbells, the weight is one dumbbell's.
- In **History**, tap a session to see its sets, then a set to edit its values or delete it. Its day can't be changed.

### Which workout a set belongs to

Every set belongs to a workout, also outside a plan:

1. For today, an unfinished workout started today takes the set.
2. Otherwise the day's **Logged exercises** workout takes it, and is created when there is none.

`workouts.origin` is `exercise` for those workouts and `workout` for all others (null on a phone means `workout`). It tells which workouts may be removed: deleting the last set of an `exercise` workout deletes the workout too, while any other workout stays.

Today shows an `exercise` workout as done, without a duration: the time between logged sets isn't how long someone trained. A set for an earlier day is stored at noon.

## Units

Stored in kilograms, meters and whole seconds. On screen, weight follows the user's unit, and distance follows it too: km with kg, miles with lb. A field nobody changed keeps its exact stored value, so editing the reps of a 60 kg set shown as 132.28 lb never changes its weight.

## History and progress

The history has every completed set of the exercise, whichever plan it came from, including deleted plans and no plan. Sets logged from exercises on one day are one session.

It's laid out like Weigh-ins: one year at a time, by month. A month leads with its best result and the difference from the closest earlier month that has one. A session shows its best working set and the change since the session before; one with only warm-ups says so and isn't compared.

The chart opens on the last year, and can show the last month or all time. One point is one session's best working set; warm-ups never count.

| Type | Measure |
|---|---|
| Weight and reps | Heaviest set, or estimated one-rep max |
| Bodyweight | Most reps |
| Time | Longest time |
| Distance | Longest distance |

- **Estimated one-rep max** is Epley's formula, weight × (1 + reps ÷ 30), and exactly the weight for one rep. It comes from the set with the highest estimate, which may not be the heaviest.
- **Best** is the highest value of all time, with the day it was first reached.
- **Change** is the last session in the range minus the first, from the values on screen.

## Code

| File | What it does |
|---|---|
| `src/features/exercises/exercise-model.ts` | The rules, without React or the database |
| `src/features/exercises/exercise-actions.ts` | Every write, each one local transaction |
| `src/features/exercises/exercise-queries.ts`, `use-*.ts` | Reads. Always filtered by owner: the phone also holds linked trainers' and clients' rows |
| `src/features/exercises/exercise-browser.tsx` | Search, filters and rows. The caller decides what pressing an exercise does |
| `src/features/exercises/session-months.ts` | Groups sessions into months for History |
| `src/components/month-history.tsx` | The year, month and day-row layout shared with Weigh-ins |
| `src/components/line-chart.tsx`, `chart-scale.ts` | The chart shared with body weight ([body-weight.md](body-weight.md)) |

Tests: `node scripts/test-exercises.mts` runs the rules, and the real queries and actions on an in-memory SQLite database.
