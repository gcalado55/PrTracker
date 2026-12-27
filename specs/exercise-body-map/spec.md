# Exercises page with a body map

Status: approved by the user on 2026-12-27. Branch: `feat/exercise-body-map`, created from `main` once `feat/training-exercises` is merged.

## Problem

Training → Exercises is one list of more than a hundred exercises. Finding "something for hamstrings" means scrolling past other muscles or already knowing a name. The page stores exercises, but gives no overview of what it holds.

## Goals

- Let people find exercises by pointing at the muscle they want to train.
- Turn the opening page into a few clear choices instead of the full list.
- Keep search at least as quick as today.
- Keep every exercise reachable, including those without a specific muscle.

## Non-goals

- Coloring muscles by training volume, recovery or progress.
- Secondary muscles. Each exercise keeps its one main muscle.
- Male and female figures, 3D, rotation or zoom.
- Exercise photos, videos or instructions.
- Searching by muscle or equipment name.
- Changing the shared library (except for tibialis, added on 2026-12-27), how sets are logged, or an exercise's own pages.
- Choosing exercises for a plan (`weekly-plans`).

## User stories

- As a person at the gym, I want to tap my hamstrings and see the exercises for them.
- As a person who knows the exercise, I want to type its name and open it straight away.
- As a person using a screen reader or large text, I want the same choices without having to hit a drawing.

## Functional requirements

### Opening page

- From top to bottom: search with an Add exercise button beside it, the body map with its buttons, then Other, All exercises and Archived.
- Other appears only when it holds exercises, and Archived only when something is archived.
- Typing in search replaces everything below it with matching exercises. Clearing it brings the page back.

### Body map

- One neutral figure with a Front and a Back view. Front shows first. The chosen view stays while the app is open.
- Below the figure, each area of the view has a button with its name and the number of exercises its list holds. The button and the drawn muscle do the same thing.
- Full body and Cardio have the same kind of button, after the muscles, on both views. (Moved by the user on 2026-12-27: they were rows under Recent.)
- Touching the figure highlights the muscle under the finger and shows a small label with its name and exercise count, above the finger. When the page's title leaves no room above, the label sits beside the finger.
- Holding briefly and then sliding moves the highlight and the label from muscle to muscle. Letting go opens the one under the finger. Letting go away from every muscle opens nothing.
- Each muscle has a touch area of its own, larger than its drawing where there's room. See [touch areas and tibialis](touch-and-tibialis.md), which also holds AC-21 to AC-24. The page's sizes and alignment are in [layout](layout.md), with AC-25 to AC-32.

| View | Areas |
| --- | --- |
| Front | Shoulders, Chest, Biceps, Forearms, Abs, Obliques, Quads, Adductors, Tibialis |
| Back | Shoulders, Traps, Upper back, Lats, Lower back, Triceps, Glutes, Abductors, Hamstrings, Calves |

- Shoulders appears in both views and opens the same list.
- The figure is original artwork in the app's own style. The user approves it in both themes before the page is built around it.

### An area's list

- Opening an area shows its exercises on their own screen, A–Z, with a way back to the map.
- Chest is split into upper, mid and lower chest. Shoulders is split into front, side and rear delts.
- A person's own exercise that names a body region but no muscle appears at the end of every list in that region, under "No main muscle".
- Add exercise is offered there too, starting with that body region and, where the area is a single muscle, that muscle.

### All exercises

- The full list by body region, with search and the region filter, as the page works today.

## Acceptance criteria

### Opening page

- **AC-1:** Exercises opens with search, Add exercise and the body map, not the full list. Full body and Cardio are buttons after the muscles in both views. All exercises follows the map. Other and Archived appear only when they hold something.
- **AC-2:** Typing "press" replaces the content below search with every active exercise with "press" in its name, ignoring case and accents. Clearing it restores the map in the same view. No matches offers to add an exercise with that name.
- **AC-3:** Removed by the user on 2026-12-27. The page has no Recent section.

### Body map

- **AC-4:** Front and Back show the areas in the table above, each with its name and exercise count. The count equals the number of exercises in the list it opens.
- **AC-5:** Tapping a drawn muscle or its button opens the same list. While the figure is touched, the muscle under the finger is highlighted and labelled with its name and count. After a short hold, sliding changes both, and letting go opens the muscle under the finger. Tapping or letting go away from every muscle does nothing.
- **AC-6:** The left and right halves of the figure behave the same.
- **AC-7:** After returning from a list, the map shows the view and scroll position it was left in.
- **AC-8:** Scrolling up or down, or swiping to Plans, can start on the map and never opens a list. A drag that starts moving straight away scrolls or swipes; after a short hold it slides between muscles, and the page stays still.

### Lists

- **AC-9:** With only the shared library, Quads lists its 10 exercises A–Z and Adductors lists 1. Chest lists 13 under upper, mid and lower chest, and Shoulders lists 12 under front, side and rear delts.
- **AC-10:** A person's own Legs exercise without a muscle appears under "No main muscle" in Quads, Hamstrings, Glutes, Calves, Tibialis, Adductors and Abductors, and in no other area.
- **AC-11:** Adding an exercise from Quads starts with Legs and Quads chosen. From Chest it starts with Chest and no muscle. Both can be changed.
- **AC-12:** Every active exercise can be reached from All exercises, and also from the map, the Full body or Cardio button, or the Other row that matches its body region. Archived exercises and other people's exercises never appear.
- **AC-13:** All exercises keeps the grouping by body region, search and region filter, including both combined.
- **AC-14:** Opening an exercise from any list and going back returns to that list. A saved link to an area that doesn't exist shows a message and a way back to Exercises.

### Across the feature

- **AC-15:** Each area is announced once per view with its name, exercise count and as a button. The Front and Back control announces which is selected. The drawing itself is not announced.
- **AC-16:** At 360 × 780 in light and dark themes, the area buttons sit below the figure without overlapping, nothing scrolls sideways, and buttons are at least 40 px high. The touch label stays inside the screen and isn't covered by the finger. At large text sizes the area names stay complete.
- **AC-17:** Muscles stand out from the figure's outline, and the outline from the background, in both themes. Within the map, lime marks only the pressed muscle and the selected view.
- **AC-18:** Everything works without a connection. Loading, a failed read and a library that hasn't arrived yet are shown distinctly, without a map full of zeros.
- **AC-19:** With Reduce Motion on, switching view and pressing a muscle change without animation.
- **AC-20:** The user has approved the figure, front and back, in both themes.

## Clarifications

Decided by the user on 2026-12-27, from a clickable mockup: a front and back body with labels, search on top, and Recent, Full body, Cardio and All exercises below.

Decided by the user on 2026-12-27, after seeing the drawn figure:

- The figure is approved, front and back.
- Only one side shows at a time, never both, so the figure can be large on a phone. Its size comes before fitting names beside it.
- The area names go below the figure, not beside it.
- A finger held on the figure can slide to another muscle, with a small label showing which one it's on.

Decided by the user on 2026-12-27, after using the page:

- Full body and Cardio are buttons with the muscles, not rows further down.
- There is no Recent section. People reach the exercises they're doing from their plan (`weekly-plans`).

Defaults approved by the user on 2026-12-27:

- Exercises without a main muscle show in every list of their body region.
- The map ships after Training, on its own branch.

## Changes to the Training spec

When this ships, it replaces how these criteria in `specs/training-exercises/spec.md` are met. The data and rules behind them stay.

- **AC-5:** the grouped list moves to All exercises.
- **AC-6:** search by name stays on the opening page. Combining it with a body region moves to All exercises.
- **AC-7:** no longer applies. Recent is removed.

## Dependencies

- `feat/training-exercises` must be merged first.
- `weekly-plans` reuses exercise search and browsing for its picker. The two features should not change those files at the same time.

## Open questions

None.
