# Training and exercises: implementation evidence

Recorded 2026-12-26 on `feat/training-exercises`, uncommitted. Written by the implementer. It doesn't replace the independent validation.

## Automated checks (final code)

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0, no warnings |
| `scripts/test-{exercises,today,topo-clock,weigh-in-months}.mts`, with `TZ=Europe/Lisbon` and `TZ=America/New_York` | 8 of 8 exit 0 |
| `supabase test db` | 5 files, 125 tests, PASS |
| `git diff --check` | clean |

## Where each part was checked

- **Web:** local preview at 360 × 780, separate browser database, test data removed afterwards. Batches B to D covered the flows. After the last fixes, the set editor was measured for all four types in both themes, and the light calendar and Today were viewed. No console errors, page width 360.
- **iPhone:** iPhone 17 simulator, iOS 27.2, development build, against the local Supabase and PowerSync. Offline was simulated with a proxy that cut only this app's connections.
- **Progress chart regression:** 37 captured states (themes, ranges, goal positions, touch, pounds) before and after sharing the chart. Identical, ignoring the width of the draw-in animation, which differs between any two runs.

## Offline and sync (AC-29)

1. With both services cut (0 open connections), created a distance exercise, logged a 70 kg set and a 2.5 km set.
2. Force-quit and reopened, still offline: all rows on the phone, 5 changes waiting, none on the server.
3. Reconnected: everything on the server 2 seconds later, with exact values and `origin = 'exercise'`.
4. Editing and deleting a set afterwards, online, reached the server too.

A first attempt was discarded: the app was still connected directly, because the bundled `.env.development.local` overrode the test addresses.

## Found on the iPhone and fixed

- **Set editor layout:** labels overlapped the fields, because a stretch rule collapsed their height inside a dialog.
- **Set editor and screen readers:** the whole dialog was one element, so its controls couldn't be reached. The cause was the shared `alert-dialog.tsx`, so the goal, date, weigh-in and account dialogs had the same problem. The set editor was rechecked on the phone; the others were not opened there.
- **Set editor with the keyboard:** the distance form was too tall. Cancel and Save now share a row, and it fits.

## Requirements

| AC | Evidence |
| --- | --- |
| 1, 3 | Web and iPhone |
| 2 | Web and iPhone, including the selected state in the accessibility tree |
| 4 | Web. On iPhone, `prtracker://exercises` opened the Exercises page |
| 5, 6, 7, 8, 9 | Logic tests, web. Creating and Recent also on iPhone |
| 10, 11, 12 | Logic tests, web |
| 13, 14, 15 | Logic tests, web. Weight and distance also on iPhone |
| 16, 17 | Logic tests, web |
| 18, 19 | Logic and database tests, web. Edit and delete also on iPhone |
| 20, 21, 22 | Logic tests, web with two plans, a deleted plan and no plan |
| 23, 24, 25, 26 | Logic tests with the spec's figures, web |
| 27, 28 | Logic tests, web |
| 29 | iPhone, as above. Search and editing a set were not repeated while offline |
| 30 | Web with forced read and save failures |
| 31 | Web in both themes. iPhone keyboard on the create form and set editor |
| 32 | Chart summaries, names and states in the iPhone accessibility tree. Reduce Motion: the app recognised the setting and the screens worked; the absence of movement was not measured |
| 33 | Web and iPhone: dragging on the Progress chart kept the page, swiping below it changed the page |

## Not verified

- **Android:** no free emulator. The one running belonged to other work, and the Mac had too little memory for a second.
- **VoiceOver itself:** only the accessibility tree it reads was inspected.
- **Light theme on the iPhone:** checked on the web only.
- **Physical phones and release builds.**

## Existing behaviour to know about

Text sent to a field in one instant burst loses its last letters in the development build, including in the unchanged body weight field, while the iOS Settings search keeps them. Typing in short pieces worked. Not caused by this feature, and not checked in a release build.

## Exercise page split (T21, T22), 2026-12-27

- **iPhone 17 simulator, dark, 93 sessions:** the exercise opens on Progress with no individual sets. Tapping a page's name (since replaced by plain lines, T23) and swiping both ways change page, and swiping back from Log sets stays in the exercise. Dragging along the chart keeps the page. History opens on its own screen, and Back returns.
- **Checks:** typecheck, lint, the four test scripts in two time zones and the 125 database tests pass.
- **Not checked:** light theme, 360 px width, the keyboard on the new page, an archived exercise, and Android.
- `validation.md` was written before these changes and does not cover AC-34 and AC-35.
- **History like Weigh-ins (T24), iPhone 17 simulator, dark:** both screens use one shared layout. Year buttons, month summaries and opening a session work, and a set opens for editing. Weigh-ins looks as before. The month grouping has its own assertions in `scripts/test-exercises.mts`. Checked with a weight-and-reps exercise only, not the other three types on screen.

## Fixes after the third and fourth validation runs (2026-12-27)

- **D1:** reproduced in the web preview. A swipe that settled on the same page set the page state to the value it already had, and React replayed that update over the next page change. Skipping only that update made the fault disappear. `PagedScreen` now has one owner for the current page: the caller's `activePage`, or its own state without one.
- **D2:** page lines have a 40 × 40 px touch area.
- **D3, D4:** the spoken label of a session includes its change, and months from another year show it (`formatMonthBefore`, tested in `scripts/test-weigh-in-months.mts`).
- **D5, D6:** `useExercise` keeps the exercise last read while a read fails or repeats. With forced failures in the web preview, typed values stayed on Log sets, in the set editor and on Edit exercise, during the failure and after Try again. The edited set then saved. A deleted or unknown exercise still says so.

D6 was changed after the fourth validation run, so it is checked here but not by the validator. 

iPhone 17 simulator, dark, after a restart of the app, nothing saved:

- **Keyboard on Log sets:** the fields, the warm-up switch and Log set stay visible above it.
- **Swiping back** from Log sets opens Progress and closes the keyboard. The typed value is still there on return.
- **D1:** on an exercise without sets, after a small swipe that settled on Progress, "Log a set" opened Log sets with the right page selected, and did so again after swiping back.
