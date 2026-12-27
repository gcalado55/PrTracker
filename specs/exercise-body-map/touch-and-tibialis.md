# Body map: touch areas and tibialis

Status: approved by the user on 2026-12-27, built, and tried by the user on the iPhone simulator. Adds to the approved [spec](spec.md) and [plan](plan.md).

## Problem

- The shins were drawn but couldn't be tapped, because the app had no tibialis muscle.
- A touch inside a drawn shape always picked that shape, and a touch outside every shape only reached 7 points further. Fingers are less precise than that, so narrow muscles were hard to hit.

## Touch areas

Each muscle gets an invisible touch area, separate from its drawing, like the keys of a phone keyboard.

**Method.** For each touch, estimate how likely it is that someone aiming at each muscle would have landed there, and pick the likeliest. The estimate assumes a finger error of about 8 points and divides by the muscle's size, so narrow muscles get more room and large ones give up a little at their edges. It uses sample points taken from the shapes already in `body-map-shapes.ts`, so the drawing and the touch areas can't drift apart.

**Limits that keep it predictable:**
- A touch more than 4 points inside a muscle always picks that muscle.
- A touch more than 20 points from every muscle picks nothing, so sliding off the body still cancels.
- While sliding, the next muscle takes over only once the finger is 3 points past the border, so the label doesn't flicker.
- Areas don't change with the person's habits. A keyboard also predicts the next letter, but here the same spot should always mean the same muscle.

**Expected result**, from the prototype's 8,000 simulated taps per muscle on a 360 × 780 screen, aiming anywhere in the muscle:

| | Today | Proposed |
| --- | --- | --- |
| Average, front | 80% | 87% |
| Average, back | 79% | 85% |
| Abductors | 61% | 82% |
| Adductors | 68% | 86% |
| Shoulders, front | 72% | 87% |
| Biceps | 78% | 88% |
| Triceps | 81% | 90% |
| Tibialis | 81% | 99% |
| Upper back | 71% | 71% |
| Quads | 87% | 85% |
| Lats | 81% | 79% |
| Chest | 88% | 84% |
| Glutes | 84% | 77% |

The built version gives the same averages within a point (front 87%, back 84%), measured with 3,000 taps per muscle in `scripts/test-body-map.mts`.

The finger error is an assumption, not a measurement of this app's users. The gain has to be confirmed by hand. The slide and its label remain the way to correct a miss.

**Considered instead:** only reaching further outside the shapes. It's simpler, but does little where muscles touch each other: adductors stay at 69% and abductors reach 73%.

## Tibialis

- New muscle `tibialis`, labelled "Tibialis", in Legs. The map's front view gets it as a ninth area, drawn from the outer shin shape. The inner shin shape is the edge of the calf and stays quiet.
- Three shared exercises, so the list isn't empty: Tibialis Raise (bodyweight), Tib Bar Raise (other equipment, weight and reps) and Tibialis Raise Machine (machine, weight and reps).
- **Needs a database change.** The database only accepts listed muscles. A new migration adds `tibialis` to that list and adds the three exercises. No existing exercise changes.
- **Release order:** the migration must be on the hosted database before an app version with tibialis. Otherwise a person's own tibialis exercise is rejected, which holds up later changes from that phone. Applying it to the hosted database needs its own permission.

## Acceptance criteria

- **AC-21:** The front view has Tibialis, with its count, and opens a list of its three shared exercises. It can be chosen as the main muscle of a person's own Legs exercise.
- **AC-22:** Where a finger lands, a touch more than 4 points inside a drawn muscle always picks it, on both sides. A touch more than 20 points from every muscle picks nothing.
- **AC-23:** In the simulated-tap test, every muscle is hit at least 70% of the time, and abductors, adductors, biceps, triceps and front shoulders at least 80%.
- **AC-24:** Sliding slowly along a border between two muscles doesn't make the label flicker between them.

Changes to approved text: the spec's "17 areas" become 18 and its table gains Tibialis. AC-10 gains Tibialis. The non-goal "changing the shared library" and the plan's "no database change" get this one exception. T02's "a point inside one muscle never finds its neighbor" becomes AC-22.

## Tasks: Batch E, before Batch D

- [x] **T13: Add the tibialis muscle and exercises.** AC-21
  - **Files:** new migration dated after `20261227100000` (Water's), `supabase/tests/database/04_exercise_library.test.sql`, `exercise-model.ts`, `scripts/test-exercises.mts`, `docs/database.md`.
  - **Done when:** the migration is applied to the local database without a reset, existing data is unchanged, and the database tests and library counts (109) pass.
- [x] **T14: Make the shins tappable.** AC-21
  - **Files:** `body-map-shapes.ts`, `scripts/test-body-map.mts`.
  - **Dependencies:** T13.
  - **Done when:** Tibialis has a shape, a button, a count and a list.
- [x] **T15: Build the touch areas.** AC-22, AC-23, AC-24
  - **Files:** `body-map-shapes.ts`, `body-map.tsx`, `scripts/test-body-map.mts`.
  - **Dependencies:** T14.
  - **Done when:** the simulated-tap test runs with the other checks, a step of a slide takes well under a frame (8 ms) to resolve, and the user has tried it.
