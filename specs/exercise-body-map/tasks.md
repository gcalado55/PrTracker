# Tasks: Exercises page with a body map

Status: approved by the user on 2026-12-27. Batch A is done and the figure is approved. Batch B is done. Batch C is done. Batch E (T13–T15, in [touch areas and tibialis](touch-and-tibialis.md)) is done. Batch D is done: see [implementation evidence](implementation-evidence.md). Follows the approved [spec](spec.md) and [plan](plan.md).

## Batches

Each batch needs explicit approval.

| Batch | Tasks | Result | Starts after |
| --- | --- | --- | --- |
| A. Figure | T01–T03 | The drawn body, front and back, for the user to judge | Training is merged, and approval |
| B. Lists | T04–T07 | A screen per muscle area, and All exercises | The user approves the figure |
| C. Page | T08–T09 | The new Exercises page with the tappable map | Batch B |
| E. Touch and tibialis | T13–T15 | Tibialis on the map, and touch areas that forgive a miss | Batch C |
| D. Checks | T10–T12 | Accessibility, device evidence and docs | Batch E |

Tick a task only when its done check passes. Record checks that could not run as not passed.

## Constraints for every batch

- **Data:** no sync or security change, and no new dependency. The only database change is tibialis (T13).
- **Git:** no branch, commit, push or pull request without explicit permission.
- **Shared parts:** `BodyMap`, `ExerciseHome` and `ExerciseBrowser` report what was pressed and never navigate, so the `weekly-plans` picker can reuse them.
- **Interface tasks:** colors come from existing tokens, controls have accessible names and states, touch targets are at least 40 px, and the layout fits 360 × 780 in both themes.

## Batch A: Figure

- [x] **T01: Prepare the branch.** No AC, groundwork
  - **Files:** none.
  - **Dependencies:** `feat/training-exercises` merged.
  - **Done when:** Git and GitHub state are rechecked, and `feat/exercise-body-map` is created from the updated `main` with the user's permission. Lint, typecheck and every `scripts/test-*.mts` file run before any change, and failures that already exist are listed. Changes to the exercise files since the plan was written are compared with it.

- [x] **T02: Draw the shapes and the touch test.** AC-5, AC-6
  - **Files:** create `src/features/exercises/body-map-shapes.ts`, `scripts/test-body-map.mts`.
  - **Dependencies:** T01.
  - **Done when:** both views have an outline and a shape for each of their areas. Tests confirm that the middle of every shape finds its own area on both sides, a point just outside a narrow muscle still finds it, a point inside one muscle never finds its neighbor (replaced by AC-22), and a point far from every muscle finds nothing.

- [x] **T03: Show the figure for approval.** AC-17, AC-20
  - **Files:** create `src/features/exercises/body-map.tsx`, with the figure only. Modify `src/global.css` and `docs/design-tokens.md` only if the existing neutrals are too close.
  - **Dependencies:** T02.
  - **Done when:** the user has seen front and back in light and dark themes, at the size used on a 360 px wide phone, with one muscle highlighted. Contrast is measured. **The user approves the figure.** After two rounds without approval, stop and ask how to continue.

## Batch B: Lists

- [x] **T04: Build the area rules.** AC-4, AC-9, AC-10, AC-12
  - **Files:** create `src/features/exercises/exercise-groups.ts`. Modify `scripts/test-body-map.mts`.
  - **Dependencies:** T03.
  - **Done when:** tests confirm that each of the 21 muscles belongs to exactly one area, every shared exercise is in one area, Full body or Cardio, and every count matches its list. Quads has 10, Adductors 1, Chest 13 and Shoulders 12 in the right sections. A Legs exercise without a muscle is in all six leg areas and no other.

- [x] **T05: Add All exercises.** AC-2, AC-12, AC-13, AC-18
  - **Files:** create `src/app/exercise/all.tsx`, `src/features/exercises/exercise-search.tsx`. Modify `exercise-browser.tsx`, `src/app/_layout.tsx`.
  - **Dependencies:** T04.
  - **Done when:** the screen has search, the region filter, both combined, and the grouped list. The search field and no-results message are shared parts. The Exercises page still works as before. `scripts/test-exercises.mts` passes.

- [x] **T06: Add the area screens.** AC-9, AC-10, AC-12, AC-14, AC-18
  - **Files:** create `src/app/exercise/group/[group].tsx`. Modify `src/app/_layout.tsx`.
  - **Dependencies:** T05.
  - **Done when:** all 17 areas (18 with Tibialis), Full body, Cardio and Other open with the right title, sections and exercises. Back from an exercise returns to the list. An unknown area shows a message and a way back. Archived exercises are absent.

- [x] **T07: Add an exercise from an area.** AC-11
  - **Files:** `src/app/exercise/new.tsx`, `src/app/exercise/group/[group].tsx`.
  - **Dependencies:** T06.
  - **Done when:** the form starts with Legs and Quads from Quads, and with Chest and no muscle from Chest. Both can be changed. A region and muscle that don't belong together are ignored.

## Batch C: Page

- [x] **T08: Make the map tappable and labelled.** AC-4, AC-5, AC-6, AC-8, AC-15, AC-16, AC-17, AC-19
  - **Files:** `src/features/exercises/body-map.tsx`.
  - **Dependencies:** T07.
  - **Done when:** buttons under the figure show names and counts, and a button and its muscle report the same area. The highlight and the touch label start on press. After a short hold, sliding moves them and letting go opens that muscle. A quick drag that starts on the map scrolls or changes page and opens nothing. The Front and Back control works. At large text sizes names stay complete.

- [x] **T09: Rebuild the Exercises page.** AC-1, AC-2, AC-3, AC-7, AC-16, AC-18
  - **Files:** create `src/features/exercises/exercise-home.tsx`. Modify `exercises-page.tsx`, `exercise-browser.tsx`.
  - **Dependencies:** T08.
  - **Done when:** the order matches the spec, with Other and Archived only when they hold something. Typing replaces the content with results and clearing restores the same view. Returning from a list keeps the view and scroll position. Loading, a failed read and a library that hasn't arrived are distinct.

## Batch D: Checks

- [x] **T10: Check accessibility and layout.** AC-15, AC-16, AC-17, AC-19
  - **Files:** fixes only in files listed above.
  - **Dependencies:** T09.
  - **Done when:** the page and lists are checked at 360 × 780 in both themes and at large text. A screen reader announces each area once with its name and count, and the selected view. Reduce Motion removes the animations.

- [x] **T11: Check on devices.** AC-5, AC-7, AC-8, AC-14, AC-18
  - **Files:** fixes only in files listed above.
  - **Dependencies:** T10.
  - **Done when:** on iOS and Android, tapping narrow muscles, scrolling and page swipes that start on the map, Back, the iOS edge swipe, a deep link to an area and offline use are recorded in `implementation-evidence.md`. Real phones not tried are listed.

- [x] **T12: Update docs and run the full checks.** No AC, documentation
  - **Files:** `docs/exercises.md`, `docs/style-guide.md`, `specs/training-exercises/spec.md` (a note that AC-5, AC-6 and AC-7 are now met here).
  - **Dependencies:** T11.
  - **Done when:** the docs describe the new page. Lint, typecheck and every test script pass.

Independent validation follows Batch D and needs its own approval.
