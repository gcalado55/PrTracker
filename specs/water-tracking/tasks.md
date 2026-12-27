# Tasks: Water tracking

Status: approved by the user on 2026-12-26, all batches, with work pausing only to show interface changes. Follow the approved [spec](spec.md) and [plan](plan.md).

## Batches

| Batch | Tasks | Result | Needs |
| --- | --- | --- | --- |
| A. Data | T01 to T05 | Private, synced water data with tested calculations. Nothing visible in the app. | Local Supabase and PowerSync in Docker |
| B. Water tab | T06 to T10 | Logging, editing, goal and units | Batch A |
| C. Today card | T11 | Summary and quick-add on Today | Batch B |
| D. Trend | T12, T13 | Graph and summary values | Batch B |
| E. Reminders | T14 to T18 | Scheduled reminders on iOS and Android | Batches B and C, and native builds |
| F. Final checks | T19 to T21 | Offline, accessibility and documentation evidence | Batches A to E |

The user approved every batch and local commits on this branch. Work pauses when there are interface changes to show. Pushes, pull requests and changes to the hosted database are not part of these tasks.

Run `npx expo lint` and `npx tsc --noEmit` at the end of every batch. Tick a task only after its check passes.

## A. Data

- [x] **T01: Prepare the worktree.** Supports all ACs
  - **Files:** none tracked. Installs `node_modules` in this worktree.
  - **Dependencies:** none.
  - **Done when:** dependencies are installed from the lockfile, following the organization's registry rule. Lint, typecheck and `node scripts/test-today.mts` results are recorded as the baseline. `package.json` and `package-lock.json` are unchanged.

- [x] **T02: Add the water tables, volume preference and security rules.** AC-8, AC-15, AC-16, AC-24, AC-27, AC-28
  - **Files:** create `supabase/migrations/<timestamp>_water_tracking.sql` and `supabase/tests/database/05_water.test.sql`.
  - **Dependencies:** T01.
  - **Done when:** `supabase test db` passes on the local stack. Tests cover amount and goal limits, a removed goal, several goal rows for one day, upserts by the owner, and account deletion. They show that a stranger, an active trainer and an active client cannot read or change another user's entries or goals.

- [x] **T03: Sync the water data.** AC-25, AC-26, AC-27
  - **Files:** modify `powersync/sync-config.yaml`, `src/db/schema.ts`, `src/lib/database.types.ts` and `scripts/test-sync-streams.py`.
  - **Dependencies:** T02.
  - **Done when:** `./scripts/test-sync-streams.py` passes with entries and goals for all four test users. Each user downloads only their own, before and after a link ends.

- [x] **T04: Build the volume and water calculations.** AC-7, AC-8, AC-10, AC-13, AC-16 to AC-20, AC-22 to AC-24
  - **Files:** create `src/lib/volume.ts`, `src/features/water/water-model.ts` and `scripts/test-water.mts`.
  - **Dependencies:** T01.
  - **Done when:** `node scripts/test-water.mts` passes in the default time zone and with `TZ=America/New_York`. It covers the exact examples in AC-13, AC-16 and AC-22, week, month and year periods, goal history, unit round trips, eight 8 fl oz drinks reaching 64 fl oz, input limits, midnight in both timestamp forms, and both daylight saving changes.

- [x] **T05: Add the local reads and writes.** AC-7, AC-9 to AC-12, AC-16, AC-23 to AC-25, AC-29
  - **Files:** create `src/features/water/use-water.ts` and `src/features/water/use-volume-unit.ts`.
  - **Dependencies:** T03, T04.
  - **Done when:** in an isolated local database, adding, changing and deleting entries and changing the goal update the watched reads. Rows belonging to another user are excluded. Loading and failed reads return no total, retry works, a failed write reaches the caller, and the current day changes at midnight and on returning to the foreground.
  - **Result:** passed on 2026-12-26. Failed reads and saves were forced in the web preview. "Try again" did nothing at first, because live reads have no refresh function; fixed in 0cfae19 and passed again on Today, Log, Drinks and Trend. The day change was checked in the iOS simulator at a real midnight.

## B. Water tab

- [x] **T06: Add the Water tab and its two pages.** AC-1, AC-2, AC-35
  - **Files:** create `src/app/(tabs)/water.tsx`. Modify `src/app/(tabs)/_layout.tsx`, `src/components/glass/glass-tab-bar.tsx`, `src/components/icon.tsx` and `src/components/progress-paged-screen.tsx`.
  - **Dependencies:** T05.
  - **Done when:** Water sits directly before Progress with the correct idle and selected icons. Leaving on Trend and returning opens Log on the current day. Progress keeps its current page behavior. Trend shows its empty state until T13.

- [x] **T07: Build the day's total, visual and quick amounts.** AC-7, AC-8, AC-13, AC-14, AC-29, AC-30, AC-32 to AC-34
  - **Files:** create `water-visual.tsx`, `quick-add.tsx` and `water-log.tsx` in `src/features/water/`.
  - **Dependencies:** T06.
  - **Done when:** the four totals in AC-13 show the correct fill and number. Repeated quick taps are all recorded. Invalid custom amounts explain the problem and save nothing. A forced save failure keeps the typed amount. The new total is announced, and reduced motion removes the fill animation.
  - **Result:** passed in the web preview. The glass was empty, half, full, and full at 2,500 of 2,000 ml. A forced failure kept the typed amount. With reduced motion on in the iOS simulator, the level changed in one step. The announcement is in the code but was not heard with a screen reader; see T20.

- [x] **T08: Add the entry list, editing and earlier days.** AC-9 to AC-12, AC-23
  - **Files:** create `day-switcher.tsx`, `drink-list.tsx`, `period-switcher.tsx`, `entry-dialog.tsx` and `time-field.tsx` in `src/features/water/`, and `src/app/drinks.tsx`. Modify `src/app/_layout.tsx`.
  - **Dependencies:** T07.
  - **Done when:** entries can be added to an earlier day, changed, moved to another day and deleted after confirmation, with correct totals each time. Future times are refused. Time entry works in 12 and 24 hour styles.

- [x] **T09: Add the goal form.** AC-14 to AC-16
  - **Files:** create `src/features/water/water-goal-dialog.tsx`. Modify `water-log.tsx`.
  - **Dependencies:** T07.
  - **Done when:** the form suggests 2,000 ml or 64 fl oz and saves nothing until confirmed. Setting, changing and removing the goal work. Earlier days keep their results.

- [x] **T10: Add the volume setting to Profile.** AC-24
  - **Files:** modify `src/features/weight/units-card.tsx` and `src/features/auth/account-card.tsx`.
  - **Dependencies:** T07.
  - **Done when:** the volume unit follows kg or lb until chosen, then stays independent. Every water amount and quick amount updates. The account deletion text mentions water.

## C. Today card

- [x] **T11: Add the water card to Today.** AC-3 to AC-6, AC-14, AC-29, AC-31, AC-32
  - **Files:** create `src/features/water/water-card.tsx`. Modify `src/features/today/today-dashboard.tsx`.
  - **Dependencies:** T10.
  - **Done when:** the card appears once in the normal, empty, loading and failed workout states. Quick-add creates one entry and stays on Today. The rest of the card opens Water on Log. Selecting another day does not change it. A water failure leaves workouts usable. `node scripts/test-today.mts` still passes.
  - **Result:** passed in the web preview. The card appeared once while loading, with no workouts, with failed workout reads, and with a real plan and workout. Adding stayed on Today, and picking another day did not change it.

## D. Trend

- [x] **T12: Build the bar graph.** AC-17 to AC-19, AC-21, AC-32 to AC-34
  - **Files:** create `src/features/water/water-chart.tsx`.
  - **Dependencies:** T06.
  - **Done when:** week, month and year show the correct bars, empty positions and goal line. Dragging across bars shows their values without changing page. Every bar has an accessible period and value. Reached goals are marked without relying on color.

- [x] **T13: Build the Trend page.** AC-17 to AC-22, AC-30
  - **Files:** create `src/features/water/water-trend.tsx`. Modify `src/app/(tabs)/water.tsx`.
  - **Dependencies:** T09, T12.
  - **Done when:** Trend opens on the current week, moves by exact periods and stops at the correct limits. The average and goal days match AC-22. New users see the empty state without invented values.

## E. Reminders

- [x] **T14: Build the reminder schedule.** AC-37 to AC-40, AC-42, AC-44, AC-45
  - **Files:** create `src/features/water/reminder-schedule.ts` and `scripts/test-water-reminders.mts`.
  - **Dependencies:** T04.
  - **Done when:** `node scripts/test-water-reminders.mts` passes in the default time zone and with `TZ=America/New_York`. It covers the exact times in AC-37, 15 accepted and 16 refused, the remaining amount, goal reached and undone, the 14:20 and 14:40 cases, no goal, later days, at most 60 pending reminders, and three full following days at the daily limit.

- [x] **T15: Add notifications and apply the schedule.** AC-36, AC-42, AC-44
  - **Files:** modify `app.json`, `package.json` and `package-lock.json`. Create `reminders.ts` and `reminders.web.ts` in `src/features/water/`.
  - **Dependencies:** T14.
  - **Done when:** `expo-notifications` is installed with `npx expo install`, following the registry rule, and `npx expo-doctor` reports no new problem. Development builds start on iOS and Android. Scheduled lists show no duplicates or leftovers after changes, and notifications not created by Water are left alone.
  - **Result:** passed on iOS 27.2 and Android 17, both simulated. `expo-doctor` still fails: 13 packages were already behind, and `expo-notifications` 58.1.11 is one patch behind because the company registry does not have 58.1.12.

- [x] **T16: Add the reminder settings.** AC-31, AC-32, AC-36, AC-37, AC-43
  - **Files:** create `src/features/water/reminder-settings.tsx`. Modify `water-log.tsx`.
  - **Dependencies:** T08, T09, T15.
  - **Done when:** permission is requested only on turning reminders on. Invalid times and more than 15 reminders are explained. Blocked, withdrawn and restored permission are shown correctly. The web version says that reminders are not supported.

- [x] **T17: Keep reminders up to date and handle taps.** AC-38 to AC-42, AC-45
  - **Files:** create `src/features/water/reminder-host.tsx`. Modify `src/app/_layout.tsx` and `src/features/auth/auth-provider.tsx`.
  - **Dependencies:** T11, T16.
  - **Done when:** entries from Log and Today, goal, unit, settings, day and time zone changes update the schedule. Tapping a reminder opens Water on Log with the app open, in the background and closed, and only once. Account change and account deletion remove the old account's reminders.
  - **Result:** passed in the iOS simulator, including goal, unit, day and time zone changes and account deletion. Account change passed on Android.

- [ ] **T18: Check reminder delivery on both platforms.** AC-36 to AC-45
  - **Files:** evidence only.
  - **Dependencies:** T17.
  - **Done when:** reminders arrive on iOS and Android with the app closed and networking disabled. The pending list covers the following three days at 15 a day, which also checks the assumed iOS limit. Device, system version and any delay are recorded. Checks that could not run are listed as not passed.
  - **Result:** not fully passed. Measured on 2026-12-26 with a reminder due at 22:02, 15 a day, 60 waiting through 30 December.
    - **Android 17 emulator:** passed. App process ended, airplane mode on, screen off. It arrived at 22:08:39, 6 min 39 s late. Android could have held it until 22:20:06. One measurement only.
    - **iPhone 17e simulator, iOS 27.2:** arrived 1.7 s late with the app closed. Only the backend was cut off, because the simulator cannot turn off the phone's own networking.
    - **Not run:** iOS with networking off, and any physical phone.

- [x] **T22: Deliver Android reminders at exact times.** AC-36, AC-37, AC-42 to AC-44. Added by the user on 2026-12-27
  - **Files:** modify `app.json`, `reminders.ts`, `reminders.web.ts`, `reminder-permission.ts`, `reminder-host.tsx`, `reminder-settings.tsx` and `reminder-schedule.ts`.
  - **Dependencies:** T17.
  - **Done when:** Water offers Android's exact alarm permission once reminders are on. Waiting reminders become exact when it is allowed, and are all set again after it is taken away and the app is opened. None is missing while they are being changed. A reminder arrives on time with the app closed, airplane mode on and the screen off.
  - **Result:** passed on 2026-12-27, on the Android 17 emulator.
    - **Delivery:** the 10:30 reminder arrived at 10:30:18, 18 s late, with the app closed, airplane mode on and the screen off. The day before, without the permission, one was 6 min 39 s late. One measurement each, and the computer was overloaded during this one.
    - **Permission:** the offer opened Android's page and disappeared once allowed. All 60 waiting reminders became exact. Taking it away closed the app and removed all 60; opening the app set all 60 again as inexact.
    - **Found and fixed:** changed reminders were cancelled before being set again, so closing the app halfway could lose some. They are now replaced in place, and 60 stayed waiting throughout.
    - **iPhone 17e simulator, iOS 27.2:** all 60 texts changed in place without duplicates, and the offer is not shown.
    - **Not run:** any physical phone.

- [x] **T23: Fix what the validation of 2026-12-27 found.** AC-31, AC-41, AC-43, AC-45, D1 to D3 and the smaller findings in `validation.md`
  - **Files:** create `modules/water-reminders/` and `src/lib/time-zone.ts`. Modify water files, `volume.ts`, `_layout.tsx`, `progress-paged-screen.tsx`, `glass-tab-bar.tsx`, `.gitignore` and both water test scripts.
  - **Dependencies:** T22.
  - **Done when:** each reproduction in `validation.md` no longer shows the defect.
  - **Result:** passed, checked by the implementer on the Android 17 emulator and on web.
    - **AC-45:** back in the app after changing from Recife to Tokyo, reminders moved to 09:00, 11:00 and 13:00 Tokyo time within 15 s, without ending the process.
    - **AC-41:** three reminders in a row with the app closed left only the newest. With the app left on Drinks, a tap after two reminders opened Water on Log. A tap right after a zone change does too.
    - **AC-43:** with only "Water reminders" turned off, Water says so, and its button opens that page. Turning it on again set all 60 reminders.
    - **AC-31:** the page indicators measure 40 and 44 by 40 px on web. All six tab labels fit at Android's largest text.
    - **Web:** eight 8 fl oz drinks show 100%. An unchanged goal stays 2,000 ml. The current month says "average starts tomorrow". Two instant custom adds save one drink. Editing an amount keeps the seconds. The Today card announces its total.
    - **Tests only:** the repeated hour of a clock change. **Code only:** the spoken total on phones, and the unit's loading and error states.
    - **Independent recheck at `79808ca`:** 45 of 46 criteria pass, and AC-1 waits for Training. It found that the indicators' row blocked touches beside it (R1). Fixed and checked on Android and web, along with the selected unit in Profile on web.
    - **Not run:** physical phones; the R1 fix on iPhone.

- [x] **T24: Let the water move with the phone.** AC-47, requested on 2026-12-27
  - **Files:** create `water-tilt.ts`. Modify `water-visual.tsx`, `progress-paged-screen.tsx` (`usePageActive`) and `scripts/test-water.mts`.
  - **Dependencies:** T23.
  - **Done when:** AC-47 is seen on Android, and the amount in the tilted glass is tested from empty to full.
  - **Result:** passed on the Android 17 emulator with simulated gravity.
    - **Tilt:** the surface stays level at 25° both ways at 20%, 50% and 100%, and lies level with the phone flat. A recording shows it swing over and settle.
    - **Sensor:** on only on Log with water in the glass. Off on Trend, Drinks and Today, in the background, with Reduce Motion and with Battery Saver.
    - **Web:** 0, 25, 50, 75 and 100% show at their marks, without motion. A full glass now stops 10 px under the rim.
    - **Not run:** iPhone (the simulator has no motion sensor) and physical phones, so the strength of the slosh is not judged by hand.

- [x] **T25: Bring in Training and finish AC-1.** AC-1, AC-31
  - **Files:** merge of `main` at `a39c01e`. Conflicts in `progress-paged-screen.tsx`, `glass-tab-bar.tsx`, both `_layout.tsx` files, `alert-dialog.tsx` and `style-guide.md`.
  - **Dependencies:** T24.
  - **Done when:** the bar reads Today, Training, Water, Progress, Profile, and Water and Training both work on the shared paged screen.
  - **Result:** passed on web and the Android 17 emulator.
    - **Tab bar:** five tabs in that order. The labels grow again and fit at Android's largest text.
    - **Paged screen:** Training switches between Plans and Exercises and remembers its page, and `/exercises` opens it there. Water starts over on Log after a tab change. Touches beside the indicators reach the page on both.
    - **Water:** adding, the goal, Drinks and the tilting glass work as before.
    - **Checks:** water and reminder tests in four zones, body map, exercise, Today, background clock and weigh-in tests, 157 database tests, the sync test, typecheck and lint pass. `expo-doctor` still fails on the same 14 outdated packages.
    - **Not run:** iPhone.

## F. Final checks

- [ ] **T19: Check offline use and sync.** AC-23, AC-25, AC-26
  - **Files:** evidence only.
  - **Dependencies:** T13, T17.
  - **Done when:** on native builds with networking disabled, all water actions survive a restart and sync once without duplicates. Offline entries from two devices on the same account both appear on each. If this cannot run, report it as not passed, or as deferred by the user.
  - **Result:** not fully passed.
    - **iOS simulator, backend cut off:** adding, changing, deleting and the goal survived two restarts, then synced once.
    - **Two devices, one account:** a drink logged offline on each appeared on both, and the server held each once. Android was in airplane mode and restarted offline.
    - **Not run:** iOS with networking off; changing, deleting and the goal in airplane mode on Android.

- [ ] **T20: Check layout, accessibility and motion.** AC-1, AC-6, AC-31 to AC-35
  - **Files:** evidence, and corrections within water files only.
  - **Dependencies:** T13, T16.
  - **Done when:** Water and Today pass at 360 × 780 in both themes, with the largest supported text, a screen reader and reduced motion. Touch targets are at least 40 px. Progress, Profile and Today behave as before. The final tab order is checked after Training merges and stays open until then.
  - **Result:** not fully passed.
    - **Passed:** 360 × 780 in both themes and the largest text on Android, the largest text and reduced motion on iOS, and forms above the iPhone keyboard. Progress, Profile and Today looked as before.
    - **Found and fixed:** large text cut off numbers and buttons. That fix then left the rows in Drinks off center at normal size, also fixed.
    - **Not run:** a real screen reader. Only labels and roles were checked. The final tab order waits for Training.

- [ ] **T21: Update documentation and close implementation.** Supports all ACs
  - **Files:** create `docs/water.md`. Modify `docs/database.md`, `docs/sync.md`, `docs/design-tokens.md` and `docs/style-guide.md`.
  - **Dependencies:** T18 to T20.
  - **Done when:** the documents match the finished behavior and include the hosted deployment order. All water, Today, database and sync tests, lint, typecheck and `npx expo-doctor` are run again, with results recorded. Test data is removed. Independent validation then waits for separate approval.
  - **Result:** the documents are updated. On 2026-12-26 the water, reminder, Today, weigh-in, database (150) and sync tests passed, with lint and typecheck. `expo-doctor` fails on 14 outdated packages; see T15. Test data is removed. Stays open until T18 to T20 pass or the user defers what was not run.
