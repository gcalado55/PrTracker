# Water page: layout, undo and consistency

Status: approved by the user on 2026-12-27 and built. Not independently validated. Adds to the approved [spec](spec.md) and [plan](plan.md). From a design critique of the finished page.

![Now and planned](layout.png)

Drawn from the app's colors, font and icons, with sample amounts. [Small phones and large text](layout-sizes.png).

## Problem

- A drink saved by mistake takes four taps to remove.
- Without a goal the glass stays empty whatever is logged, and Set goal is further down the page.
- The goal shows twice, and there are two rows of dates of which one can't be tapped.
- Controls have three heights (48, 44 and 40), and some look different from the same control elsewhere in the app.

## Changes

The numbers are the critique's.

**Adding**

- **1. Undo.** After adding on Log, a line under the add controls says "Added 250 ml" with Undo. It has no timer: it stays until another drink is added, another day is shown, or the person leaves Water. Undo removes exactly that drink, without asking.
- **9. Other amount.** The empty field uses regular weight; a typed amount stays bold. Its button is a plus, like the other two.

**Goal**

- **2, 3. One place for the goal.** Beside the glass: "Set goal" without one, "Edit goal" with one. The Daily goal section goes. The button shows only for today, because a change never affects earlier days.
- **7. Remove goal** asks first, in the same form, and moves to the top, away from Save.

**Days**

- **4. The week picks the day.** The week row moves to the top and replaces the day arrows. Tap a day to show it. Future days can't be tapped. The shown day has Today's lime highlight, and today's letter is bold. On 2026-12-27 the user asked for the week to show only while there's a goal. Without one, Log shows the date, and its arrows move by a day, so earlier days stay in reach.
- **4, 11. Arrows** move by a week and keep the weekday, but never go past today. They sit at the right, lined up with the margin, with the date at the left. Trend and the drinks screen use the same row for their periods.
- **8. Rings instead of red crosses.** A ring fills to that day's share of the goal, and a reached day keeps its lime check. A day without a goal shows a drop if something was logged. On 2026-12-27 the user asked for Progress's icons on days with nothing logged: a red cross for a past day from the first drink on, and an hourglass for today. These replace the empty rings in the drawings.

**Getting around**

- **12. History.** The Drinks button becomes History, in the header, as on Today. It shows on both pages and opens at the day Log shows. The screen's title becomes History too.
- **14. This week** leaves Log. It was built as a row that opened Trend, then removed on 2026-12-27 at the user's request: swiping already goes there, and Trend has the goal-day count. The drawings still show the row.

**Trend and the frame**

- **6. Week, Month, Year** becomes the joined switch from Exercises.
- **10. Today's bar** is an outline with a light fill until its goal is reached or the day ends.
- **5. Heights.** Controls on Log and Trend are 48. History stays 40, like Today's.
- **13. Page lines.** The strip behind them becomes solid, as on Training. This also applies to Progress and an exercise's page.

## Not included

- **Weigh-ins keep their red crosses (default).** A weigh-in is done or not done, so a ring has no share to show. On 2026-12-27 the user asked for one shared tracker, `WeekTracker`, and for Progress's to be at the top of its page and show only with a goal weight.
- **Today's 250 ml button** has no Undo either. The approved spec keeps that card to one action.
- The glass, its movement, the total, reminders, the graph's numbers and the order of the pages don't change.

## How

| File | Change |
| --- | --- |
| `src/app/(tabs)/water.tsx` | Holds the shown day. History in the header |
| `src/features/water/water-log.tsx` | New order, goal button, Undo line |
| `src/features/water/week-picker.tsx` (new, replaces `goal-week.tsx`) | Water's week: its days, arrows and marks |
| `src/features/water/water-model.ts` | `weekMarks` (each day's state and share) and `sameDayInWeek` (what the arrows do), both pure |
| `src/features/water/use-water.ts` | `add` returns the new drink's id, so Undo can remove it |
| `src/components/week-tracker.tsx` (new, replaces `week-circles.tsx`) | The week and its circles, shared with Progress |
| `src/app/(tabs)/progress.tsx`, `src/features/weight/log-sections.tsx` | The week moves to the top, and shows only with a goal weight |
| `src/features/water/quick-add.tsx` | Field, plus icon, heights |
| `src/features/water/water-goal-dialog.tsx` | Confirm step, as when deleting a drink |
| `src/features/water/period-switcher.tsx`, `arrows.tsx` (new) | Date at the left, arrows at the right |
| `src/features/water/water-trend.tsx`, `water-chart.tsx` | Joined switch, today's bar |
| `src/features/water/reminder-settings.tsx` | Heights only |
| `src/app/drinks.tsx` | Title |
| `src/components/progress-paged-screen.tsx` | Solid strip, and the action on the title's line on tabs |
| `src/components/segmented-switch.tsx` | `fill`, for equal parts across the row |
| `scripts/test-water.mts` | Both new functions |
| `docs/water.md`, `docs/style-guide.md` | The new behavior, rings and the period row |

- `DaySwitcher` stays for the drink form, and `WeekPicker` fills in `WeekTracker` for Water.
- Undo deletes like any other change, so totals, Trend and reminders update as they do now. It works offline.
- No new packages, data, migrations or native build.

## Acceptance criteria

- **AC-48:** After adding by a quick amount, another amount or the earlier-day form, Log shows the added amount and Undo. Undo removes only that drink and updates the total, week and Trend. After several quick taps it removes only the last. A failed Undo says so and keeps the drink. Screen readers hear both the addition and the removal.
- **AC-49:** Without a goal, Set goal is beside the glass, above the add controls. With one, Edit goal is in the same place. Earlier days show neither. The goal appears once on Log.
- **AC-50:** Remove goal asks for confirmation, and Cancel changes nothing.
- **AC-51:** The week shows only while there's a goal today, and appears or goes as soon as the goal is set or removed. Tapping a day in the week shows that day. The shown day and today are marked by more than color and announced. Future days can't be chosen.
- **AC-52:** Without a goal the arrows move exactly one day, and the next arrow is off on today. With one, they move exactly one week and keep the weekday, but stop at today. The next arrow is then off in the current week. This holds across a year's end and a daylight saving change.
- **AC-53:** Each ring matches its day's share of that day's goal. Reached, partly reached, logged without a goal, missed, still open today and still to come look different without color and are described to screen readers. A past day with nothing logged is missed, with or without a goal, but never before the first drink.
- **AC-54:** History opens with the shown day open, and going back returns to Log on that day.
- **AC-55:** Withdrawn on 2026-12-27 with the This week row.
- **AC-56:** Today's bar looks unfinished until its goal is reached, and is described as "so far".
- **AC-57:** Controls on Log and Trend are at least 48 high, except History at 40. Text, the glass, buttons and arrow icons keep the 20 margins. The week's highlight may reach 4 further.
- **AC-58:** At 360 × 780, the week, glass, goal button and add controls show without scrolling at normal text size. At text sizes up to 2, nothing is cut or overlaps.
- **AC-59:** No content shows through the page lines on Water, Progress or an exercise's page, and the last item still scrolls fully into view.

Changes to approved text:

- **AC-9:** the Drinks button becomes History, in the header.
- **AC-12:** days are chosen in the week row, and the arrows move by a week.
- **AC-46:** the week shown is the one with the shown day, it shows while there's a goal today, and today reads as unfinished by its ring or hourglass. A day without a goal can be missed too. The count of goal days is only on Trend.

All other criteria still apply.

## Tasks

- **Batch G: Log**
  - [x] **T26: Week marks and arrows, with tests.** AC-52, AC-53
  - [x] **T27: The week picks the day.** AC-51 to AC-53. Needs T26
  - [x] **T28: The goal beside the glass, and its confirm step.** AC-49, AC-50
  - [x] **T29: Undo and the add controls.** AC-48
- **Batch H: getting around, and Trend**
  - [x] **T30: History in the header.** AC-54. Needs T27. The This week row was built, then removed
  - [x] **T31: Trend's switch, period row and today's bar.** AC-56
  - [x] **T32: The solid strip.** AC-59
- **Checks**
  - [x] **T33: Documents, tests, and both platforms.** AC-48 to AC-59, plus AC-7 to AC-16, AC-20 to AC-23 and AC-47 again

## Evidence (2026-12-27)

- `tsc`, `expo lint`, `git diff --check`, and every `scripts/test-*.mts` in Europe/Lisbon and America/New_York pass. New tests cover the week's rings, the arrows across a year's end and daylight saving changes, and today's unfinished bar.
- **Android emulator, 411 × 914, light, with sample drinks:**
  - Three quick taps added three drinks, and Undo removed only the last. Undo also shows after a typed amount and after the earlier-day form. A drink deleted in History takes its Undo with it.
  - Tapping a day, and the previous week. History opened with the shown day open, and back returned to it.
  - Remove goal asks first. Set goal and Edit goal share one place. Today's bar is an outline and reads "so far".
  - Measured: controls 48 high, History 40, week days 54 × 64, everything from 20 to 391 wide except the week's highlight.
  - Log and Trend in dark as well.
- **Android, 360 × 780:** the week, glass, goal button and add controls show without scrolling. At text size 2 nothing is cut or overlaps.
- **iPhone 17 simulator, dark:** Log without a goal or drinks. Nothing shows beside or behind the page lines on Water or Progress. An exercise's page looks as before.
- **Found and fixed:** the subtitle was squeezed beside History at large text. The strip was solid only below the page lines, so words still showed beside them.
- **Behavior added while building:** if the earlier-day form saves to another day, Log goes to that day, so the drink and its Undo are in view.
- **After the user's review, same day:** the This week row was removed, days with nothing logged got Progress's icons, the week shows only with a goal, and Progress uses the same tracker at its top. Checked on Android by setting and removing both goals, adding a drink and tapping an earlier day, and on iPhone with a goal weight and without a water goal. The type check, lint and all test scripts pass again.
- **Not tested:** a real phone, VoiceOver and TalkBack, a failed Undo, Undo offline, Trend and a filled Log on iPhone, and light on iPhone.

## Risks

- **An earlier day takes one more tap when it's in another week**, for example Sunday when today is Monday: arrow, then day.
- **The Undo line moves what's below it down** when it first appears. The add buttons above it stay in place.
- **The solid strip touches Progress and an exercise's page.** It's a separate task, so it can be left out.

## Branch

`feat/water-layout`, created from `main` (a5e3b58) with the user's approval.
