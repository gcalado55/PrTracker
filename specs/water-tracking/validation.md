# Water tracking — independent validation

Verdict: **FAIL — 41 of 46 criteria pass, 5 fail.** Four failures are observed defects (AC-31, AC-41, AC-43, AC-45) and one is blocked (AC-1). AC-41, AC-43 and AC-45 fail on Android only as far as tested.

Validated on 2026-12-27 on branch `feat/water-tracking` at `8fef62b`, against base `1509634`. The backend was the local one. No physical phone was used. Where an entry relies on the implementer's notes in `tasks.md` instead of an independent check, it says so.

Where the evidence comes from:

- **Web:** the browser preview at 360 × 780, light and dark.
- **Android:** an Android 17 emulator at 360 × 780 dp with the current debug build.
- **iOS:** an iPhone 17e simulator (iOS 27.2) with the current debug build. This was a short pass, limited to what is stated below.
- **Model:** the project's test scripts and a separate throwaway script.

## Checks

All commands ran from the worktree.

- `node scripts/test-water.mts` — PASS, exit 0. Also exit 0 with `TZ=America/New_York`, `TZ=Pacific/Auckland` and `TZ=Europe/Lisbon`.
- `node scripts/test-water-reminders.mts` — PASS, exit 0, in the same four zones.
- `node scripts/test-today.mts` — PASS, exit 0.
- `node scripts/test-weigh-in-months.mts` — PASS, exit 0.
- `npx tsc --noEmit` — PASS, exit 0.
- `npx expo lint` — PASS, exit 0.
- `git diff --check 1509634..HEAD` — PASS, exit 0.
- `supabase test db` — PASS, exit 0: 5 files, 150 tests.
- `./scripts/test-sync-streams.py` — PASS, exit 0, while a trainer and client are linked and after unlinking.
- `npx expo-doctor` — **FAIL, exit 1.** One check failed: 14 packages are behind the versions Expo expects. One is new in this branch (`expo-notifications` 58.1.11, expected `~58.1.12`). The implementer says the other 13 were already behind on the base and that the registry did not have 58.1.12; neither was checked here.
- No native rebuild was made. The existing Android and iOS debug builds were installed and ran.

## Acceptance criteria

### Navigation and Today

- **AC-1 — FAIL (blocked):** Training is not merged, so the required bar cannot be shown. The bar reads Today, Plans, Exercises, Water, Progress, Profile. Water has a visible label, an outlined icon when idle and a filled one when selected.
- **AC-2 — PASS:** Water opened on Log for today, including after leaving from Trend. Swiping and the page indicators both changed page. Android's screen reader said "selected. Log. Tab", and iOS exposes the names and the selected state. On web the selected state is not exposed (see Other findings).
- **AC-3 — PASS:** Web and iOS show one water card with the total and, with a goal, the goal and progress. It has no graph, list, custom amount or goal form.
- **AC-4 — PASS:** On web, one quick-add created one 250 ml entry, updated the total and stayed on Today. The rest of the card opened Water on Log on web and iOS.
- **AC-5 — PASS:** Selecting Tuesday 22 December on web left the card on today's total.
- **AC-6 — PASS:** The card worked on an empty Today and with the workout read forced to fail (1,450 → 1,700 ml). With the water read forced to fail, workout content stayed visible and the card offered "Try again", which restored it.

### Recording and changing drinks

- **AC-7 — PASS:** Three fast activations created three entries and added exactly 750 ml.
- **AC-8 — PASS:** `12,5`, `330.5`, `10` and `3000` were saved. Empty, `abc`, `9`, `9.99` and `3000.1` showed a message beside the field and saved nothing.
- **AC-9 — PASS:** Log lists no entries. Drinks opened with the shown day open, days and entries newest first, with totals and a check mark for reached days. Going back returned to the same day on Log.
- **AC-10 — PASS:** Editing amount and time updated the list and totals, and moving the day moved the entry. A future time was refused with "That time hasn't happened yet."
- **AC-11 — PASS:** The confirmation names amount and time ("500 ml · Today, 13:52" on iOS). Cancel changed nothing. Confirm removed the entry and updated the totals.
- **AC-12 — PASS:** Stepping back and forward works, and next is disabled on today. Adding on an earlier day requires a time (empty and `25` were refused) and is recorded on that day. The day is always named.
- **AC-46 — PASS:** The week runs Monday to Sunday with cross, check and hourglass symbols and a spoken status for each day ("Sunday: goal not reached yet"). Its counts matched Trend at "1 of 3" and "2 of 4" goal days.

### Goal

- **AC-13 — PASS:** Model fills are 0, 0.25, 1 and 1. On web the water was 42 of 168 px at 500 ml and 168 px at 2,000 and 2,600 ml, with the number reading 2,600.
- **AC-14 — PASS:** Without a goal, Log shows the total and an invitation, with no percentage or result.
- **AC-15 — PASS:** The form starts at 2,000 ml (64 in fl oz) and saves nothing until confirmed. 500 and 10,000 were accepted. 499, 10,001, empty and `abc` were refused with an explanation.
- **AC-16 — PASS:** After changing 2,000 to 3,000 ml, a past day with 2,500 ml stayed reached and today with 2,500 ml was not. Removing the goal left earlier results unchanged. Checked in the model and on web.

### Trend

- **AC-17 — PASS:** Trend opened on the current week. Week showed 7 positions, month 30 or 31, year 12, with future positions empty.
- **AC-18 — PASS:** With 321 entries over 400 days, the year bars equalled separately calculated averages of logged days without today.
- **AC-19 — PASS:** With four goal changes, the line stepped at each change and was absent in the months without a goal.
- **AC-20 — PASS:** Older and newer moved by exactly one week, month or year. Newer was disabled on the current period and older in the first one.
- **AC-21 — PASS:** Dragging named the bar and its value ("Thu, Dec 24 · nothing logged") without changing page. Defect D2 below concerns the current month's wording in Year.
- **AC-22 — PASS:** The exact scenario gave 1,500 ml and 1 of 3, then 2 of 4, in the model and on web.

### Time and units

- **AC-23 — PASS:** Entries at 23:59:59 and 00:00 fell on different days. Moving the browser clock past midnight changed Today and Water without a restart. Model tests in four zones found no duplicate or missing day around clock changes.
- **AC-24 — PASS:** An unset preference gave ml with kg and fl oz with lb, and was independent once chosen. All amounts and the quick amounts changed (8 and 16 fl oz), and totals were unchanged after switching back.

### Storage, sync and privacy

- **AC-25 — PASS (emulator):** In airplane mode with the backend unreachable, adding, editing, deleting, changing the goal and viewing Trend worked and survived two restarts. After reconnecting, the server had exactly the expected rows, without duplicates.
- **AC-26 — PASS (Android and web):** Each added one drink while offline on the same account. After reconnecting, both showed 950 ml and the server had 3 distinct rows. The second device was the web build, not a second phone.
- **AC-27 — PASS:** `05_water.test.sql` covers strangers, an active trainer and an active client, for reading and changing. The sync script confirms that the rows are not sent to them.
- **AC-28 — PASS:** Covered by the database tests. Deleting the account in the Android app also left no entries or goals on the server.
- **AC-29 — PASS:** Forced read failures showed an error and retry, with "–" instead of 0. Forced save failures showed an error, left the total alone and kept the typed amount. The loading state was confirmed by reading `water-log.tsx`.
- **AC-30 — PASS:** Log explains the first drink and Trend says that there is no graph yet. Neither shows an average or result.

### Display and accessibility

- **AC-31 — FAIL (defect, low):** The page indicator that is not selected is a 28 px wide touch target, below the required 40 px (`src/components/progress-paged-screen.tsx:170-171` extends only its height). The component is shared with Progress and predates this work. At Android's largest text size, tab labels are also cut to "Exerci…" and "Progre…". The rest passes: no horizontal scrolling at 360 px in either theme, and Log, Trend and Today stay usable at the largest text.
- **AC-32 — PASS (Android):** With TalkBack on, every Log element was reachable and read in order: "950. ml. of 2,500 ml · 38%. 1,550 ml to go". Adding announced "Added. 1,200 ml in total.", and each bar was read without dragging. VoiceOver itself was not run; the iOS labels were read from the accessibility tree.
- **AC-33 — PASS:** Reached and missed use a check, a cross or an hourglass, plus words.
- **AC-34 — PASS (iOS):** With Reduce Motion on, a screen recording showed the water jump to its new level in one step. The graph uses the same `withTiming` behaviour (`water-chart.tsx:85`), confirmed by reading only. Fast repeated adds were not delayed.
- **AC-35 — PASS:** Water uses the shared paged screen, background route and elastic scrolling, as Progress does (`src/app/(tabs)/water.tsx`). Changing tabs showed no visible break. Background position was not measured frame by frame.

### Reminders

- **AC-36 — PASS (Android):** On a new install, opening the app and Water asked nothing. The phone's question appeared only after "Turn on". On iOS nothing was asked on opening, and reminders turned on without a visible question, so the iOS question itself was not verified.
- **AC-37 — PASS:** The form starts at 09:00 to 21:00 every 2 hours. iOS had exactly the seven times on each full day, and Android the matching times. 15 a day was accepted, and 16 was refused with "16 reminders a day is too many. 15 at most." The refusal of an end that is not later than the start is covered by the model test.
- **AC-38 — PASS:** The model test gives exactly "750 ml left to reach your goal today." Real reminders gave "1,550 ml left…" on Android and "1.500 ml left…" waiting on iOS.
- **AC-39 — PASS (Android):** Reaching the goal removed the rest of that day's reminders and kept the next day's. Deleting an entry brought back 19:00 and 21:00.
- **AC-40 — PASS:** The model test covers 14:40 and 14:20 exactly. On Android a 12:36 drink removed only the 13:00 reminder.
- **AC-41 — FAIL (defect, medium, Android):** A single reminder opens Water on Log and today from closed, background and open; iOS from closed also passes. But Android groups two or more waiting reminders by itself. Tapping that closed group opened the app on its last screen (Drinks) and cleared them all. Reproduced twice, with 19 and with 2 reminders. `src/features/water/reminders.ts:102-109` handles only taps on a single reminder.
- **AC-42 — PASS:** Changing the schedule left 60 waiting, with no duplicates or old times (Android and iOS). "Turn off" left 0 on iOS. Deleting the account left 0 on Android. The app has no sign-out control, so signing out could not be tried; its code clears them by the same change of account.
- **AC-43 — FAIL (defect, medium, Android):** Refusing permission works: once shows "Allow notifications", twice shows "Open phone settings", and other features kept working. But if only the "Water reminders" category is turned off in Android's settings, Water still says that reminders run every 2 hours, and the 19:00 reminder was not shown. `src/features/water/reminders.ts:21-28` checks only the permission for the whole app.
- **AC-44 — PASS (Android):** In airplane mode with the app closed, the 15:00 reminder arrived about 2 seconds late. Reminders continued through three following days, by moving the clock, without opening the app. Those days said only "Your goal today is 2,500 ml." On iOS one reminder was delivered with the app closed; networking was on.
- **AC-45 — FAIL (defect, medium to high, Android):** After changing the zone from Recife to Tokyo, reminders stayed on the old times (03:00, 05:00… in Tokyo) and Log stayed on the old day. This held after more than 65 seconds in the open app and after leaving and reopening it. Only ending the app's process and starting it again corrected it. The running app appears to keep the zone that it started with (`src/features/water/use-water.ts:38-52`). Not tested on iOS, because the simulator uses the Mac's zone. The reminder controls themselves met the size and screen reader checks.

## Blocked and not run

- **AC-1:** needs Training to be merged. This is the only criterion that fails for this reason.
- No physical phone was used, so battery saving, real delays and two real phones are not covered.
- iOS was not tested for networking off, a time zone change, refused permission, VoiceOver, the largest text, or offline sync.
- Android's "Allow exact times" offer was not tested, because the emulator already allowed exact times. Its behaviour is the implementer's claim.

## Other defects

No criterion fails because of these.

- **D1 (medium):** Eight 8 fl oz drinks with a 64 fl oz goal show "64 fl oz of 64 fl oz · 99%" beside "Goal reached". The percentage ignores the small tolerance that the goal result uses (`src/features/water/water-log.tsx:133`).
- **D2 (medium to low):** In Year, the current month reads "nothing logged" when its only drinks are from today; 4,553 ml had been logged. The average correctly leaves today out, but the words are wrong (`water-chart.tsx:35`, `water-trend.tsx:111`).
- **D3 (low):** Opening the goal form in fl oz and saving it unchanged turns 2,000 ml into 2,000.058 ml. Eight 250 ml drinks then read "99% · 1 ml to go" and do not reach the goal (`water-goal-dialog.tsx:35,48`). The drink form already protects unchanged amounts.

## Other findings (low)

- Delivered reminders stay in Android's list for days, including "…left to reach your goal today" after the goal is reached.
- Two immediate activations of the custom add save the amount twice (`quick-add.tsx:33`).
- The spoken total can be wrong after a failed read or fast repeated adds (`water-log.tsx:50`, `water-card.tsx:47`).
- On web, the Today card does not announce the new total (`announce.ts:8`), and page indicators, tabs and radio buttons do not expose their selected state.
- Editing only an entry's amount drops its seconds. In the repeated hour of a clock change, it moves the entry one hour earlier (`entry-dialog.tsx:72`, `water-model.ts:99`).
- The volume unit ignores loading and errors, so a fl oz user can briefly see ml (`use-volume-unit.ts`).
- Trend suggests "Set a daily goal…" for past periods without one, even if a goal exists now (`water-trend.tsx:132`).
- A save error on the Today card stays after a successful "Try again" of the read (`water-card.tsx`).
