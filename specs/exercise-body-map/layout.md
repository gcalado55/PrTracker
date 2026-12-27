# Exercises page: layout, sizes and alignment

Status: approved by the user on 2026-12-27 and built. Not independently validated. Adds to the approved [spec](spec.md) and [plan](plan.md). From a design critique of the finished page.

![Now and planned](layout.png)

Drawn from the app's figure, colors and font. [Small phones and large text](layout-sizes.png).

## Problem

- The names under the figure start below the visible area. On iPhone 17 the lower legs are cut off too.
- The name buttons have different widths and uneven rows.
- Controls have four heights (48, 40, 44 and 56), and the page alternates between left and centered.
- Front and Back look like the buttons that open lists.

## Kept as it is, on purpose

- Faint muscles stay drawn and keep doing what they do now. Decided by the user on 2026-12-27.
- No hint about tapping or holding the figure. Decided by the user on 2026-12-27.
- One side at a time, the figure's size, its touch areas, the label by the finger, and the list below the figure.

## Changes

1. **Header.** Remove "Your plans and exercises." The page names above the tab bar already say it. Training becomes the only tab without a subtitle, because it's the only one whose pages are named.
2. **Add exercise.** Outline instead of solid, so search leads. Same size and place.
3. **Front and Back.** One joined switch, 48 high, at the left margin beside the head. It keeps its lime tint. When it doesn't fit beside the head (larger text), it goes above the figure at full width.
4. **Muscle buttons.** Equal tiles from margin to margin, at least 56 high, with the name above the count, both left-aligned. Three columns, then two, then one as text grows, so a name never breaks. On Back, Calves sits alone in the last row.
5. **Full body and Cardio.** Two wide tiles in their own row after the muscles, on both sides.
6. **Under the tab bar.** On tabs with page lines or names (Training, Water, Progress), content ends where the tab bar starts, instead of fading out and showing again behind it. The background lines still reach the bottom.

Heights after this: 48 for search, Add and the switch, and 56 for tiles and rows.

## How

| File | Change |
| --- | --- |
| `src/app/(tabs)/training.tsx` | No subtitle |
| `src/features/exercises/exercises-page.tsx` | Outline Add button |
| `src/components/segmented-switch.tsx` (new) | The joined switch, with the radio roles `ChoiceChips` has |
| `src/features/exercises/body-map.tsx` | Switch beside the head, tiles, wide row |
| `src/features/exercises/body-map-shapes.ts` | `tileColumns(width, fontScale)` and `switchFits(width, figureWidth, fontScale)`, pure |
| `src/components/progress-paged-screen.tsx` | The pages end at the top of the tab bar, and need less space at the bottom |
| `scripts/test-body-map.mts` | Both functions, at 360 to 440 wide and text from 1 to 2 |
| `docs/style-guide.md` | Tiles, the switch, and where content ends |

- The switch lies over the empty corner of the touch area, so it's drawn after the figure. The label by the finger must still draw above it.
- `ChoiceChips` doesn't change: other screens use it for filters.
- No new packages, data or migrations. It doesn't need a new native build.

## Acceptance criteria

- **AC-25:** At normal text size, the whole figure shows above the page names without scrolling, at 402 × 874 and at 360 × 780.
- **AC-26:** Search, Add exercise and the switch are 48 high. Tiles and list rows are at least 56 high.
- **AC-27:** Title, search, switch, tiles and list rows share the left margin. The search row, tiles and list rows share the right margin. Muscle tiles are all the same width.
- **AC-28:** Front and Back read as one switch, announce which is selected, and never cover the head. Tapping them never opens a muscle.
- **AC-29:** Full body and Cardio have their own row after the muscles, in the same order on both sides.
- **AC-30:** At text sizes up to 2, no name is cut or broken inside a word, and nothing overlaps.
- **AC-31:** On Training, Water and Progress, no content shows behind or below the tab bar. The last item can still be scrolled fully into view, with and without the keyboard open.
- **AC-32:** The figure's size and touch results don't change: the existing touch tests pass without edits.

Changes to approved text: AC-16's "at least 40 px high" becomes 56 for the tiles. AC-1 and AC-4 to AC-24 still apply.

## Tasks

- **Batch F: the page**
  - [x] **T16: Header and Add button.** AC-26
  - [x] **T17: The switch, beside the head.** AC-25, AC-28. Needs T16
  - [x] **T18: Tiles and the wide row.** AC-27, AC-29, AC-30
- **Batch G: the tab bar**
  - [x] **T19: End the pages at the tab bar.** AC-31
- **Checks**
  - [x] **T20: Style guide, tests, and both platforms in both themes.** AC-25 to AC-32, plus AC-5, AC-8, AC-15 and AC-16 again

## Evidence (2026-12-27)

- `tsc`, `expo lint`, `git diff --check`, and every `scripts/test-*.mts` in Europe/Lisbon and America/New_York pass. The touch tests weren't edited (AC-32). New tests cover the switch and the tile columns from 360 to 440 wide, at text sizes 1 to 2.
- **iPhone 17 simulator, dark, 402 × 874:** the whole figure shows above the page names. Every muscle tile measures the same width. Water and Progress scroll to their last item.
- **Android emulator, light, 411 × 914 and 360 × 780:** the same. Measured at 360 wide: search, Add and the switch 48 high, tiles 56 high, all muscle tiles the same width. At text sizes 1.3 and 2 the switch moves above the figure, tiles go to two and one columns, and no name breaks.
- **Touch, Android:** the label draws over the switch. Tapping a muscle opens its list. Quick drags that start on the figure scroll, or change page. Water's field works with the keyboard open.
- **Found and fixed:** Calves, alone in its row, was wider than the other tiles.
- **Not tested:** a real phone, VoiceOver and TalkBack, dark on Android, light on iPhone.

## Risks

- **The tab bar change touches Water and Progress.** It's a separate task, so it can be left out if it causes trouble, above all with Water's fields and the keyboard.
- **The glass tab bar** will blur only the background lines on those tabs. Today and Profile keep content passing behind it.

## Branch

`feat/exercises-layout`, created from `main` (b2ec0f7) with the user's approval.
