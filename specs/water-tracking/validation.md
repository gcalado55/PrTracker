# Water tracking — independent validation

Verdict: **45 of 46 criteria pass. AC-1 fails because it is blocked: Training is not merged.** No criterion fails because of a defect. One new defect of low to medium severity (R1) remains.

Validated on 2026-12-27 on branch `feat/water-tracking` at `79808ca`, against base `1509634`. The backend was the local one. No physical phone was used.

**Update by the implementer, 2026-12-27, not independently validated:** Training is now merged into this branch (`main` at `a39c01e`), and AC-1 passes. The bar reads Today, Training, Water, Progress, Profile on web and Android. R1 is fixed, see below. Tab labels grow with the text size again, up to 1.2 times, and all five fit at 360 × 780 with Android's largest text. AC-47, the water that moves with the phone, was added after this report; see T24.

History: the first validation, at `8fef62b` on the same day, passed 41 of 46. AC-31, AC-41, AC-43 and AC-45 failed as defects and AC-1 was blocked. `79808ca` fixes those defects.

"Carried forward" marks evidence from `8fef62b` that was not collected again, because the fix does not change that behaviour.

Where the evidence comes from:

- **Web:** the browser preview at 360 × 780, light and dark.
- **Android:** an Android 17 emulator at 360 × 780 dp with the current debug build, including the new native module.
- **iOS:** an iPhone 17e simulator (iOS 27.2) with the existing debug build and the current JavaScript.
- **Model:** the project's test scripts.

## Checks

All commands ran from the worktree.

- `node scripts/test-water.mts` and `node scripts/test-water-reminders.mts` — PASS, exit 0, in the default zone and with `TZ=America/New_York`, `TZ=Pacific/Auckland` and `TZ=Europe/Lisbon`.
- `node scripts/test-today.mts` — PASS, exit 0.
- `node scripts/test-weigh-in-months.mts` — PASS, exit 0.
- `npx tsc --noEmit` — PASS, exit 0.
- `npx expo lint` — PASS, exit 0.
- `git diff --check 1509634..HEAD` — PASS, exit 0.
- `supabase test db` — PASS, exit 0: 5 files, 150 tests.
- `./scripts/test-sync-streams.py` — PASS, exit 0.
- `npx expo-doctor` — **FAIL, exit 1.** One check failed: 14 packages are behind the versions Expo expects, the same number as before. One is new in this branch (`expo-notifications` 58.1.11, expected `~58.1.12`). The implementer says the other 13 were already behind on the base; that was not checked here.
- No native rebuild was made.

## Acceptance criteria

### Navigation and Today

- **AC-1 — FAIL (blocked):** Training is not merged, so the required bar cannot be shown. The bar reads Today, Plans, Exercises, Water, Progress, Profile. Water has a visible label, an outlined icon when idle and a filled one when selected.
- **AC-2 — PASS:** Water opened on Log for today on all three platforms. The page indicators changed page on web and iOS, and expose their name and selected state on web, Android and iOS. Swiping is carried forward.
- **AC-3 — PASS:** Web and iOS show one water card with the total and, with a goal, the goal and progress. It has no graph, list, custom amount or goal form. *(Carried forward from `8fef62b`.)*
- **AC-4 — PASS:** On web, one quick-add created one 250 ml entry, updated the total and stayed on Today. The rest of the card opened Water on Log on iOS.
- **AC-5 — PASS:** Selecting Tuesday 22 December on web left the card on today's total. *(Carried forward from `8fef62b`.)*
- **AC-6 — PASS:** With the drinks read, and separately the unit read, forced to fail, workout content stayed visible and "Try again" restored the card. Use without plans or workouts was seen on all three platforms. The failed workout read is carried forward.

### Recording and changing drinks

- **AC-7 — PASS:** Eight fast quick-adds created eight entries with exactly their total. Three instant activations of the custom add created one, as intended for one typed amount.
- **AC-8 — PASS:** `12,5`, `330.5`, `10` and `3000` were saved. Empty, `abc`, `9`, `9.99` and `3000.1` showed a message beside the field and saved nothing. *(Carried forward from `8fef62b`.)*
- **AC-9 — PASS:** Log lists no entries. Drinks opened with the shown day open, days and entries newest first, with totals and a check mark for reached days. Going back returned to the same day on Log. *(Carried forward from `8fef62b`.)*
- **AC-10 — PASS:** Changing only the amount on web updated the total and kept the exact saved time. Changing the time or day, and refusing a future time, are carried forward; model tests cover the new `editedTime`, including the repeated hour.
- **AC-11 — PASS:** The confirmation names amount and time ("500 ml · Today, 13:52" on iOS). Cancel changed nothing. Confirm removed the entry and updated the totals. *(Carried forward from `8fef62b`.)*
- **AC-12 — PASS:** Stepping back and forward works, and next is disabled on today. Adding on an earlier day requires a time (empty and `25` were refused) and is recorded on that day. The day is always named. *(Carried forward from `8fef62b`.)*
- **AC-46 — PASS:** The week runs Monday to Sunday with cross, check and hourglass symbols and a spoken status for each day ("Sunday: goal not reached yet"). Its counts matched Trend at "1 of 3" and "2 of 4" goal days. *(Carried forward from `8fef62b`.)*

### Goal

- **AC-13 — PASS:** Model fills are 0, 0.25, 1 and 1. On web the water was 42 of 168 px at 500 ml and 168 px at 2,000 and 2,600 ml, with the number reading 2,600. *(Carried forward from `8fef62b`.)*
- **AC-14 — PASS:** Without a goal, Log shows the total and an invitation, with no percentage or result. *(Carried forward from `8fef62b`.)*
- **AC-15 — PASS:** The form starts at 2,000 ml and saves nothing until confirmed. Opening it in fl oz and saving unchanged kept exactly 2,000 ml. The limits are carried forward; the parsing they use did not change.
- **AC-16 — PASS:** After changing 2,000 to 3,000 ml, a past day with 2,500 ml stayed reached and today with 2,500 ml was not. Removing the goal left earlier results unchanged. Checked in the model and on web. *(Carried forward from `8fef62b`.)*

### Trend

- **AC-17 — PASS:** Trend opened on the current week. Week showed 7 positions, month 30 or 31, year 12, with future positions empty. *(Carried forward from `8fef62b`.)*
- **AC-18 — PASS:** With 321 entries over 400 days, the year bars equalled separately calculated averages of logged days without today. *(Carried forward from `8fef62b`.)*
- **AC-19 — PASS:** With four goal changes, the line stepped at each change and was absent in the months without a goal. *(Carried forward from `8fef62b`.)*
- **AC-20 — PASS:** Older and newer moved by exactly one week, month or year. Newer was disabled on the current period and older in the first one. *(Carried forward from `8fef62b`.)*
- **AC-21 — PASS:** The current month with drinks from today only now reads "average starts tomorrow", and an empty month "nothing logged". Dragging is carried forward.
- **AC-22 — PASS:** The exact scenario gave 1,500 ml and 1 of 3, then 2 of 4, in the model and on web. *(Carried forward from `8fef62b`.)*

### Time and units

- **AC-23 — PASS:** Entries at 23:59:59 and 00:00 fell on different days. Moving the browser clock past midnight changed Today and Water without a restart. Model tests in four zones found no duplicate or missing day around clock changes. *(Carried forward from `8fef62b`.)*
- **AC-24 — PASS:** Changing to fl oz on web updated every amount and the quick amounts. Water now waits for the unit before showing amounts. Defaults and switching back are carried forward.

### Storage, sync and privacy

- **AC-25 — PASS (emulator):** In airplane mode with the backend unreachable, adding, editing, deleting, changing the goal and viewing Trend worked and survived two restarts. After reconnecting, the server had exactly the expected rows, without duplicates. *(Carried forward from `8fef62b`.)*
- **AC-26 — PASS (Android and web):** Each added one drink while offline on the same account. After reconnecting, both showed 950 ml and the server had 3 distinct rows. The second device was the web build, not a second phone. *(Carried forward from `8fef62b`.)*
- **AC-27 — PASS:** `05_water.test.sql` covers strangers, an active trainer and an active client, for reading and changing. The sync script confirms that the rows are not sent to them. *(Carried forward from `8fef62b`.)*
- **AC-28 — PASS:** Covered by the database tests. Deleting the account in the Android app also left no entries or goals on the server. *(Carried forward from `8fef62b`.)*
- **AC-29 — PASS:** A forced failure of the unit read now also shows an error and retry on Water and on the Today card, with "–" instead of 0. A failed save showed an error and did not add. The save error clears after a successful retry. While only the unit is loading, Water is blank for a moment, without a loading text (see Other findings).
- **AC-30 — PASS:** Log explains the first drink and Trend says that there is no graph yet. Neither shows an average or result. *(Carried forward from `8fef62b`.)*

### Display and accessibility

- **AC-31 — PASS:** The page indicators measure 44 and 40 by 40 on web, Android and iOS. At Android's largest text size all six tab labels are complete, because they no longer grow while there are six tabs. Nothing scrolls sideways at 360 px in either theme. Defect R1 below concerns the area beside the indicators; every control can still be scrolled clear of it. Water and Trend at the largest text are carried forward.
- **AC-32 — PASS (Android):** With TalkBack on, adding 500 ml on Log announced "Added. 500 ml in total.", now read from the database, and the indicators read "Trend. Tab" and "selected". On web the Today card's live text changed to "Water: 250 ml". Reading the whole of Log and each bar is carried forward. VoiceOver was not run.
- **AC-33 — PASS:** Reached and missed use a check, a cross or an hourglass, plus words. *(Carried forward from `8fef62b`.)*
- **AC-34 — PASS (iOS):** With Reduce Motion on, a screen recording showed the water jump to its new level in one step. The graph uses the same `withTiming` behaviour (`water-chart.tsx:85`), confirmed by reading only. Fast repeated adds were not delayed. *(Carried forward from `8fef62b`.)*
- **AC-35 — PASS:** Water uses the shared paged screen, background route and elastic scrolling, as Progress does (`src/app/(tabs)/water.tsx`). Changing tabs showed no visible break. Background position was not measured frame by frame. *(Carried forward from `8fef62b`.)*

### Reminders

- **AC-36 — PASS:** On new installs on Android and iOS, opening the app and Water asked nothing. The phone's question appeared only after "Turn on".
- **AC-37 — PASS:** The form starts at 09:00 to 21:00 every 2 hours. iOS had exactly the seven times on each full day, and Android the matching times. 15 a day was accepted, and 16 was refused with "16 reminders a day is too many. 15 at most." The refusal of an end that is not later than the start is covered by the model test. *(Carried forward from `8fef62b`.)*
- **AC-38 — PASS:** The model test gives exactly "750 ml left to reach your goal today." Real reminders gave "1,550 ml left…" on Android and "1.500 ml left…" waiting on iOS. *(Carried forward from `8fef62b`.)*
- **AC-39 — PASS (Android):** Reaching the goal removed the rest of that day's reminders, kept the next day's, and took the shown reminder off the phone's list. Bringing them back by deleting an entry is carried forward.
- **AC-40 — PASS:** The model test covers 14:40 and 14:20 exactly. On Android a drink at about 16:37 also held back the 17:00 reminder.
- **AC-41 — PASS:** Three reminders in a row with the Android app closed left only the newest, and tapping it opened Water on Log and today. It did the same with the app left on Drinks after two reminders, and right after a time zone change. iOS opened Water on Log from closed. Tapping with the app already open is carried forward.
- **AC-42 — PASS:** On iOS a changed schedule left 60 waiting with no old times. Deleting the account on Android left 0. "Turn off" is carried forward. The app has no sign-out control, so signing out could not be tried; its code clears them by the same change of account.
- **AC-43 — PASS (Android):** With only the "Water reminders" category off, Water says so and its button opens that category's page. Turning it on and going back set all 60 reminders. Refusing the app's permission is carried forward.
- **AC-44 — PASS (Android):** Offline and without opening the app, reminders arrived within a second of 09:00 and 11:00 on 29 December and of 09:00 on 1 January, stating only the day's goal. The clock was moved through the days between, whose reminders were replaced by the newest before being checked one by one. They also came back after a restart of the phone and after installing the app again over itself, without duplicates. On iOS one was delivered with the app closed; networking was on.
- **AC-45 — PASS (Android):** After changing from Recife to Tokyo and coming back to the app, reminders moved to 09:00, 11:00, 13:00 and 15:00 Tokyo time in the same process, with one restart of the app's JavaScript. Three quick changes also caused one restart, with no loop or crash. While the app stays open without leaving it, the old times remain until the next return to it. Not run on iOS.

## Blocked and not run

- **AC-1:** needs Training to be merged.
- No physical phone and no release build were used. Battery saving, real delays, two real phones, and the new module and the restart in a release build are not covered.
- iOS was not tested for a time zone change (the simulator uses the Mac's zone), networking off, refused permission, VoiceOver, the largest text or offline sync.
- Updating from a build without the new module was not tested, only installing the current build over itself.
- Deleting the account while a reminder is showing was not tested.

## Remaining defects

- **R1 (low to medium, made worse by `79808ca`):** The row that holds the page indicators spans the whole width and takes every touch, so the 40 pt above the tab bar are dead on both sides of the indicators. It was 19 pt before. On a 360 × 780 screen with no goal set, "Set goal" rests exactly there when Water opens: three taps on it on Android did nothing, and it worked after scrolling up. On iOS, scrolling that starts there does nothing either. Progress uses the same row. The cause is in `src/components/progress-paged-screen.tsx:117-121`, where the container does not let touches through.
  - **Fixed after this validation, checked by the implementer only:** the row now lets touches through beside the indicators. On Android at 360 × 780 with no goal, one tap on "Set goal" without scrolling opened the form, a scroll and a sideways swipe that start in that band worked, and both indicators still changed page. On web, the points beside the indicators reach the page. Not repeated on iOS.

## Checked and fixed since `8fef62b`

- **D1:** eight 8 fl oz drinks with a 64 fl oz goal show 100%, and seven show 87%.
- **D2 and D3:** see AC-21 and AC-15.
- Fixed and seen: reminders clearing from the phone's list (Android and iOS), double custom add, the spoken total, the Today card's announcement and selected states on web, seconds kept when editing, the unit's failed read, "You had no goal in this period." in Trend, and the lingering save error.
- "Allow exact times" on Android, not tested before: with it off, reminders had windows of up to an hour and Water offered it. The button opened Android's page, and allowing it set all 60 again at exact times.

## Other findings (low)

- After a time zone change, coming back to the app restarts it on Today, so anything half typed is lost (`src/lib/time-zone.ts:20-25`).
- If the unit read fails while Water is open, the page is replaced by the error and a typed amount is lost (`src/app/(tabs)/water.tsx:29-41`).
- While the unit is loading, Water and Drinks are blank instead of showing a loading text (`src/app/(tabs)/water.tsx:30`, `src/app/drinks.tsx:25-27`). Found by reading; it lasts only a moment.
- With six tabs, the tab labels no longer follow the phone's text size at all, on every tab (`src/components/glass/glass-tab-bar.tsx:27`).
- On web, the unit choices in Profile still do not expose which one is selected (`src/features/weight/units-card.tsx`). Fixed after this validation: they now expose it, seen on web by the implementer.
