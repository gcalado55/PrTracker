# Progress page: a scale that points to the goal

Status: approved and built on 2026-12-27. Not independently validated. The user asked for Progress to be structured like Water, with a scale that moves as the goal gets closer.

![Now and planned](page.png)

Drawn from the app's colors, font and icons, with sample weights. [The needle in each case](scale.png). [Small phones and large text](sizes.png).

## Problem

- The goal is at the bottom of Log and is cut off on the first screen, while the week above it is about reaching it.
- The latest weight and the way to the goal are two separate sections, with the averages and the field between them.
- Progress and Water do the same job (log, compare with a goal, see the week) in different orders.

## Changes

**The page, from top to bottom**

1. **Weigh-ins** moves to the header, where Water has History. It shows on both pages.
2. **This week**, only with a goal, as now. The line "Weigh in today to start a streak." goes: the hourglass and the streak already say it.
3. **The scale.** Beside it: the latest weight, how long ago it was, the goal, what's left, and Set goal or Edit goal.
4. **Today's weight**, with its check.
5. **7-day average** and **vs last week**.
6. **The time estimate**, the starting weight and the share done since, only with a goal.

The Body weight and Goal headings and the progress bar go. The scale and the lines beside it show the same.

**The scale**

- Straight up is the goal. Lighter is to the left and heavier to the right, so someone gaining comes from the left and someone losing from the right.
- The goal is in the middle of the dial, with its number and a green line. The needle shows how far the last weigh-in is from it, whichever day that was. The dial covers 10 kg (20 lb) on each side, or more when the start or the last weigh-in is further away. **Changed three times on 2026-12-27 after the user tried it.** First the needle showed the share of the way since the goal was set, then the distance, then the dial had numbers at its ends, which read as the lowest and highest weights logged. The drawings still show the first version.
- **Past the goal,** it goes past the top. **Moving away from it,** it goes further out, and the dial reaches further when it needs to.
- A lime arc runs from the end of the dial to the needle, and never past the goal. It shows as soon as there's a goal, not only after some progress.
- At or past the goal, the needle's center is lime. The words "Goal reached" with a check say the same.
- There are ten marks on each side of the goal, evenly spaced.
- **Without a goal** there's no needle: a scale icon and "Set a goal to use the scale."
- **Without weigh-ins** it's the same, with "Log your first weigh-in, then set a goal weight." There's no goal button yet, as now.

**Movement**

- Opening Progress, logging, or changing the goal swings the needle to its place, with one small overshoot, in under a second. Then nothing runs.
- With Reduce Motion it appears in place.
- It doesn't react to tilting the phone. A needle that moves by itself would look like the weight changed.

**Numbers**

- The share is rounded down, so 100% never shows before the goal is reached. Today 99.6% shows as 100%.
- What's left is never "0.0 kg to go" before the goal is reached. It shows at least 0.1.

**The goal form**

- **Remove goal** asks first, and moves to the top, away from Save, as on Water. Removing it loses the starting weight, which can't be brought back.
- A failed save keeps what was typed and says so. Today it says nothing.

## Not included

- **Undo after logging (default).** A wrong weigh-in is deleted in Weigh-ins, as now.
- **The scale uses the latest weigh-in (default),** like the goal does today, so what it shows is what was just logged. Weight swings by 1 to 2 kg from day to day, so with a small goal the needle swings too. The alternative is the 7-day average, which is calmer but wouldn't move much after logging.
- Trend, Weigh-ins, Today, units, the week's rules, the pace and the estimate don't change.

## How

| File | Change |
| --- | --- |
| `src/features/weight/log-insights.ts` | `weightDial` (pure): the needle's angle and the goal's number. The share and what's left rounded as above |
| `src/features/weight/weight-scale.tsx` (new) | The scale: a still SVG, with the needle turning as its own view |
| `src/components/goal-summary.tsx` (new) | The row both pages share: a drawing, the big number, the lines and the goal button. A column with large text |
| `src/features/water/water-log.tsx` | Uses `GoalSummary`. Nothing should look different |
| `src/features/weight/weight-log.tsx` (new, replaces `weight-card.tsx` and `log-sections.tsx`) | The page in the order above |
| `src/features/weight/goal-dialog.tsx` | Confirm step, failed save |
| `src/app/(tabs)/progress.tsx` | Weigh-ins in the header |
| `src/components/progress-paged-screen.tsx`, `week-tracker.tsx` | The header's button and the streak go to their own line when large text leaves no room |
| `src/features/water/use-large-text.ts` | Moves to `src/components/`, because both features use it |
| `src/features/water/form-dialog-content.tsx` | Moves to `src/components/` too, for the goal form with large text |
| `src/components/use-keyboard-room.ts` (new), `elastic-scroll-page.tsx`, `water.tsx` | Added while building: keeps a field above the keyboard on Android, on Progress, Water and an exercise's page |
| `scripts/test-weight-goal.mts` (new) | The needle, arc, share and what's left |
| `docs/body-weight.md`, `docs/style-guide.md` | The new page and `GoalSummary` |

- The needle is a turning view, like the water's surface. An animated part inside an SVG may not redraw on Android, so T1 tries the arc there first. If it doesn't work, the arc appears at its final place while the needle swings.
- No new packages, data, migrations or native build.

## Acceptance criteria

- **AC-1:** Log shows, in order: the week (with a goal), the scale with its numbers, today's weight, the averages, and the estimate. Nothing on today's page is lost except the headings, the bar and the streak hint.
- **AC-2:** The goal is in the middle of the dial with its number, the only one on it. The needle shows the last weigh-in, whichever day it was logged, coming from the left to gain and from the right to lose. Changing the goal moves it.
- **AC-3:** Past the goal the needle is past the top. The dial covers more when the weight is outside it, so the needle never leaves it, and what it covers doesn't change on the way to the goal.
- **AC-4:** The arc covers the way from the end of the dial to the needle, and ends at the goal, whose line is green.
- **AC-5:** Logging a weight, changing the goal, and a change from another phone all move the needle. With Reduce Motion it's in place at once. Nothing keeps running afterwards.
- **AC-6:** 100% shows only once the goal is reached, and "0.0 to go" never shows, in kg and lb.
- **AC-7:** Without a goal or without weigh-ins the scale has no needle, and the text beside it says what to do.
- **AC-8:** Set goal and Edit goal are in the same place beside the scale.
- **AC-9:** Remove goal asks first, and Cancel changes nothing. A failed save keeps the text and says so.
- **AC-10:** Weigh-ins opens from the header on both pages, and going back returns to the same page.
- **AC-11:** Screen readers skip the drawing and hear the weight, when it was, the goal, the share and what's left. After logging they hear the new weight and what's left.
- **AC-12:** At 360 × 780, the week, scale, goal button and today's weight show without scrolling at normal text size, in kg and lb. At text sizes up to 2, nothing is cut or overlaps, including the header's button.
- **AC-13:** Controls on Log are at least 48 high, except Weigh-ins at 40. With the keyboard open, today's weight and its check stay visible.
- **AC-14:** Water works as before. Its glass and goal button fill two equal halves, as on Progress.

## Tasks

- **Batch A: the scale**
  - [x] **T1: Needle, arc and rounding rules, with tests, and the scale itself.** AC-2 to AC-7
  - [x] **T2: The shared row, used by Water first.** AC-14. Needs nothing
- **Batch B: the page**
  - [x] **T3: The new order, and Weigh-ins in the header.** AC-1, AC-8, AC-10, AC-11. Needs T1, T2
  - [x] **T4: The goal form.** AC-9
- **Checks**
  - [x] **T5: Documents, tests, and both platforms.** AC-1 to AC-14

## Checks

- `node scripts/test-weight-goal.mts`: gaining and losing, at the start, halfway, at the goal, past it, moving away, a goal equal to the start, and rounding in kg and lb.
- Every `scripts/test-*.mts` in two time zones, `tsc`, `expo lint`.
- Android emulator and iPhone simulator, light and dark: each drawing here, logging with the keyboard open, setting, changing and removing a goal, 360 × 780, and text at 1.35 and 2.
- Any sample weigh-ins and goals are removed afterwards.

## Evidence

Android emulator (411 × 914 unless noted), iPhone 17 simulator, and the web version for a new user and failed saves.

| AC | Result | Evidence |
| --- | --- | --- |
| AC-1, AC-8 | Pass | Both phones: the order above, with the goal button in the same place with and without a goal |
| AC-2, AC-3 | Pass | Test script in kg and lb. Android: last weigh-in 8 days old, a goal of 76.4 from 81.6, then on the way, at the goal, past it, and in lb. iPhone: gaining, last weigh-in 11 days old |
| AC-4 | Pass | Android and iPhone: the arc shows before any progress, follows the needle and is full from the goal on |
| AC-5 | Pass | Android recording: needle and arc swing together after logging. Before the last changes to the dial, with animations off, a weigh-in deleted in the database moved it in one step. Steady frames afterwards |
| AC-6 | Pass | Test script in kg and lb. Android, before the dial's last changes: 78.02 kg for a goal of 78 shows 99% and "0.1 kg to go"; 78 shows "Goal reached" |
| AC-7 | Pass | Android without a goal; web as a new user without weigh-ins |
| AC-9 | Pass | Android: Cancel kept the goal and Remove cleared it. Web, with the save made to fail: both steps say so, the text stays, and trying again works |
| AC-10 | Pass | iPhone from Trend, back to Trend; Android from Log |
| AC-11 | Partly | iPhone's accessibility tree skips the drawing and reads the text as one item. The announcement after logging is written but wasn't heard with a screen reader |
| AC-12 | Pass | Android at 360 × 780 in kg and lb, and at text 1.35 (without a goal) and 2 (with one) |
| AC-13 | Pass | Android at 360 × 780 and iPhone. It failed at first on Android: the keyboard covered the field and its error, which `use-keyboard-room.ts` fixes |
| AC-14 | Changed | The user asked for the row to fill the page's width, so Water's glass is wider too (see below). Before that, every element was at the same place and size without a goal |

- `tsc`, `expo lint`, and every `scripts/test-*.mts` in Lisbon and New York time pass.
- Sample goals, weigh-ins and the web guest were removed; the 501 weigh-ins on the Android account are the same ones as before.

## After the critique (2026-12-28)

The user asked for the empty space beside the scale to be filled, then for all six points of the critique to be fixed. [The options](width.png); C was built.

1. **Two equal halves** on Progress and Water, in line with the tiles and buttons under them. The drawing and the goal button fill theirs. Both drawings are 188 high, like the text beside them. They stop growing at 200 wide, for tablets.
2. **The subtitle** is "Your weight, day by day." There are no personal records on Progress.
3. **The estimate** says "toward your goal" instead of "toward it".
4. **Tiles without a value** say what they need instead of showing a dash.
5. **This week** is closer to its days.
6. **"No streak"** instead of "No streak yet".

Checked on Android at 411 × 914, 360 × 780 and with text at 2 on both pages, with the glass tilted, and on the iPhone with the user's own goal. At 360 × 780 everything on Progress fits on the first screen.

## Branch

`feat/progress-scale`, from `main` (dfb5a6e). When it was created there were no open pull requests, and no other checkout on this computer has unmerged work on these files.

## Risks

- **The needle swings with daily weight.** The page keeps the 7-day average in view, and the week rewards weighing in, not the number.
- **A shared row touches Water,** which has just been finished. T2 compares screenshots before and after.
