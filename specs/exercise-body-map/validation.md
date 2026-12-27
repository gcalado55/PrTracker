# Exercises page with a body map: independent validation

## Third validation: PASS

Recorded 2026-12-27 on `feat/exercise-body-map`, uncommitted, over 8e92a54. It rechecks only the label: AC-16 and the label part of AC-5. The other criteria keep their results from the [second](#second-validation-fail) and [first](#first-validation-history) validations. The validator changed no code.

The label no longer sits under the finger on the iPhone. No criterion is failing now. The change also caused one new defect, **in browsers only**.

| AC | Verdict | Evidence |
| --- | --- | --- |
| 16 | PASS | **iPhone 17, largest accessibility text:** the failing steps repeated, then Upper back, Lower back and Hamstrings, each held left and right of the middle under the title. The label was always inside the screen, below the title and 44 to 45 pt from the finger, or 40 pt for Lower back. Upper back was also held with room above, and the label sat above the finger. **Web, normal text:** 296 holds at 360 x 780 and 320 x 568, front and back, beside and above. Every label was inside the screen, below the title and at least 31 px from the finger once shown. See the browser defect below |
| 5, label | PASS | Name and count were both shown, whole, in every hold above |

**Text capped at 1.4 times: acceptable.** AC-16 asks for complete names, not a size. The names were complete at the largest iPhone text, and in a browser with the label's text enlarged 1.4 times, at 360 and 320 wide, no name broke inside a word. The buttons show the same names and counts at the full text size. The cost is that people with very large text get a smaller label than they asked for.

### New defect: the label jumps in browsers

**Low, web only.** Since the label can wrap (`flex-wrap` in `src/features/exercises/body-map.tsx:152`), a browser narrows it when it's close to the figure's right edge. The count then moves to a second line, and the taller label no longer fits above the finger. It moves beside the finger, unwraps, fits above again, and so on.

Steps, at normal text size: open Training > Exercises at 360 x 780, scroll 150 px, and hold the right shoulder at 251, 178. The label changed place in every one of 40 frames, between 194, 106 and 102, 150. It also happened on the forearm and at 320 x 568. Elsewhere near the right edge the count just wraps under a short name, such as "Chest".

It wasn't seen on iPhone. Labels wider than the space left to the figure's edge kept their width there, and a slow slide down the right arm moved the label once, from beside to above. It matters only if web becomes a target.

### Checks

`npx tsc --noEmit`, `npx expo lint`, `git diff --check` and `scripts/test-body-map.mts`: exit 0. The script now tries wide labels on three row widths. It can't find the browser defect, because it gives the label a fixed size.

### Not verified

- **Android.** Not used this time. The implementer reports checking it at 360 wide with 200% text. That is the implementer's evidence, not the validator's.
- The label at large text on a real 360 wide phone.
- Everything else listed in the second validation, such as real phones and double tap on iPhone.

## Second validation: FAIL

Recorded 2026-12-27 on `feat/exercise-body-map`, on the uncommitted working tree over 8e92a54, after the fixes listed in [implementation-evidence.md](implementation-evidence.md). It covers the four defects, the double tap and what the fixes touched. The other criteria keep their result from the [first validation](#first-validation-history). The validator changed no code.

**One criterion still fails: AC-16.** At the largest text size, the touch label can sit under the finger. Defects 2, 3 and 4 are fixed, and defect 1 is fixed at normal text size.

| AC | Verdict | Evidence |
| --- | --- | --- |
| 14 | PASS | Unknown link, then "Back to exercises", opened Training > Exercises from Today (iPhone, Android), from Progress with Plans last shown (iPhone), from two open lists (iPhone), and as a cold start (Android, web). The header arrow returned to Today (iPhone) and from Quads to Chest (Android) |
| 16 | **FAIL** | Normal text: 464 holds with real browser touches, front and back, four scroll positions, at 360 x 780, 375 x 667 and 320 x 568. The label was always visible, inside the screen, at least 12 px from the finger and below the title. Largest text: see [the defect](#defect-the-label-is-under-the-finger-with-large-text) |
| 18 | PASS | Empty database, and a database with only an own exercise: the page, search, muscle lists and All exercises said the library hasn't arrived. "No exercises match" and "No exercises here yet" never appeared, and own results still showed. With the library, "zzz" gave "No exercises match" and Add "zzz" on both pages. "No exercises here yet" was checked only in the code, because every list has exercises |
| 5 | PASS | Figure is 468 high at 360 x 780, 375 x 667 and 320 x 568. Hold, slide and letting go off the body worked on iPhone and Android |
| 23 | PASS, narrowly | Own geometry, from the drawn paths: upper back 70.2% of 100,000 taps at 468, the same at all three sizes. All other muscles 76% or more, the five named ones 82% or more |

## Defect: the label is under the finger with large text

**Low to medium, AC-16.** `labelPlace` in `src/features/exercises/body-map-shapes.ts:300-305` puts the label beside the finger when there's no room above. It then moves it to stay inside the screen, without checking whether that puts it back over the finger. With large text, the label is too wide to fit on either side.

Steps on iPhone 17:

1. Set the text size to the largest accessibility size and open Training > Exercises.
2. Scroll until the thighs are just under the title.
3. Hold the inner thigh.

In screenshot pixels (721 x 1568), the finger was at 335, 330 and the "Quads 10" label covered 252 to 683 across and 284 to 439 down. The finger is on top of the name.

On Android at text size 2.0 (411 dp wide), holding the middle of the lower back after scrolling put the finger on the label's edge. By calculation, a 360 wide screen starts to have this problem when the label is about 150 wide, which long names reach at a text size of about 1.4. When there's room above the finger, the label is clear.

`scripts/test-body-map.mts` doesn't find it because it only tries a label 100 wide.

## Double tap and navigation

- **Android:** double taps on the Chest button (gaps of 50, 150 and 350 ms), the chest on the figure, a row, Add exercise and All exercises each opened one page. One Back returned.
- **Web:** two instant taps on buttons and rows opened one page. With a slower second tap, or a double tap on the figure, the new page is already there and the second tap opens the exercise under the finger. The browser has no page transition. This matters only if web becomes a target.
- **Two different rows** clicked at once open two pages, so Back is needed twice (web).
- **`router.navigate`:** opening one exercise after another worked. Add exercise started with the right name, or none, after earlier visits, and with the right region and muscle from Quads. A link to a list from another list opened on top, and Back returned to the first.

## Short screens

At 320 x 568 and 375 x 667 the page is usable. Nothing scrolls sideways, all buttons are 44 high, and the last row stops above the tab bar. The whole figure doesn't fit at once, and the buttons need a scroll of about one screen.

## Regressions

- `CompactTitle` looked right on Weigh-ins, Progress, Profile, Chest and All exercises (web). Its height is still 96.
- `npx tsc --noEmit`, `npx expo lint` and `git diff --check`: exit 0. The five `scripts/test-*.mts`: 10 of 10 exit 0, with `TZ=Europe/Lisbon` and `TZ=America/New_York`.

## Not verified this time

- Double tap on iPhone. The user was using the simulator, so testing there stopped.
- Real phones, VoiceOver, TalkBack and haptics.
- The label on a real 360 wide phone with large text. That part is calculated.
- Two development messages: "Open debugger to view warnings" on iPhone after opening links quickly, and "Looks like you have configured linking in multiple places" on Android after changing the text size. Their causes weren't looked into.
- `supabase test db` wasn't run again. The fixes don't touch the database.

## First validation (history)

Recorded 2026-12-27 on `feat/exercise-body-map`, on the uncommitted working tree over 8e92a54. The validator didn't build the feature and changed no code.

### Verdict: FAIL

Three criteria fail on observed defects: **AC-14, AC-16 and AC-18**. AC-3 was removed. The other 20 pass. No check was failed only because it was blocked.

### Commands

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0, no warnings |
| `node --no-warnings --experimental-strip-types scripts/test-{body-map,exercises,today,topo-clock,weigh-in-months}.mts`, with `TZ=Europe/Lisbon` and `TZ=America/New_York` | 10 of 10 exit 0 |
| `supabase test db` | 5 files, 127 tests, PASS |
| `git diff --check`, and a search for trailing spaces in untracked files | clean |
| Own touch check, in a temporary folder | see [Touch check](#touch-check) |

Also used:

- **Web:** local preview at 360 × 780, dark and light, with a seeded browser database and synthetic pointer events.
- **iPhone:** iPhone 17 simulator, iOS 27.2, dark.
- **Android:** `emulator-5554`, 411 dp wide, light. It was slow: half of its frames took 150 ms or more, and the Mac's load was 11–17.

### Acceptance criteria

"Reproduced" means the validator saw it.

| AC | Verdict | Evidence | Reproduced |
| --- | --- | --- | --- |
| 1 | PASS | Order is search and Add, map, Other, All exercises, Archived. Other and Archived were absent with only the shared library, and appeared once seeded. Full body and Cardio follow the muscles in both views | Web; iPhone in part |
| 2 | PASS | "press" and "PRESS" gave 14 of 14 expected. "developpe" found "Développé Press". No archived or foreign rows. "zzz" offered Add "zzz", which filled in the name. Clearing returned to Back | Web |
| 3 | Removed | No query, rule, hook, component, test or text for Recent remains. Only the notes about its removal do | Search |
| 4 | PASS | All 23 buttons, front and back, opened a list with exactly the count shown, also with own exercises | Web |
| 5 | PASS | Tap, highlight, label, hold and slide, letting go on and off the body. The label can be hidden after scrolling: counted under AC-16 | Web, iPhone, Android |
| 6 | PASS | No difference between left and right at five figure heights. Taps on both sides opened the same list | Own check, web |
| 7 | PASS | Back view and scroll position kept after a list, and after a list and an exercise. The view also survived changing tab | Web, iPhone |
| 8 | PASS | iPhone: a 150 ms flick scrolled and a 150 ms sideways flick reached Plans, both from the figure; the page stayed still while sliding. Android: see [Quick flicks](#quick-flicks-on-android). No drag opened a list | iPhone, Android |
| 9 | PASS | Chest 13 (3, 7, 3), Shoulders 12 (5, 3, 4), Quads 10, Adductors 1, all A–Z | Tests, web |
| 10 | PASS | An own Legs exercise appeared under "No main muscle" in exactly the seven leg lists | Tests, web |
| 11 | PASS | Quads: Legs and Quads. Chest: Chest and Any. Tibialis: Legs and Tibialis, changed to Arms and Biceps. A mismatched pair in a link is ignored | Web |
| 12 | PASS | Every shared exercise is in exactly one list. Own exercises were reachable. Archived and foreign ones never appeared | Tests, web |
| 13 | PASS | Nine groups. "press" with Legs gave only Leg Press. "bench" with Legs gave the message that names the filter | Web |
| 14 | **FAIL** | Back from an exercise returns to its list. The unknown link shows its message, but "Back to exercises" can go to Today: defect 2 | Web, iPhone |
| 15 | PASS | Accessibility tree: one button per area with name and count, Front and Back as checked or unchecked radio buttons, no drawing. VoiceOver and TalkBack weren't listened to | iPhone, web |
| 16 | **FAIL** | The touch label is hidden after scrolling: defect 1. The rest passes: buttons 44 px, 16 px below the figure, none overlapping, inside 24–336 of 360, both themes; names whole at the iPhone's largest text | Web, iPhone |
| 17 | PASS | Contrast from the tokens. Muscle on body: 3.96 dark, 3.03 light. Outline on background: 4.38 and 3.27. Lime only on the pressed muscle and the selected view | Calculated, web |
| 18 | **FAIL** | Works without a backend. A failed read and Try again work on the page, areas, All exercises and Archived. Before the first sync there's no map of zeros, but search says nothing matches: defect 3 | Web |
| 19 | PASS | The new components have no animation code. Reduce Motion itself wasn't switched on | Code only |
| 20 | PASS | The spec records the user's approval | Relied on |
| 21 | PASS | Tibialis lists its three exercises. An own Legs exercise was saved with it. The database accepts it for Legs and refuses it for Arms | Tests, web |
| 22 | PASS | No exceptions at five heights, 22,929 points deeper than 4 pt and 177,309 further than 20 pt | Own check |
| 23 | PASS | At 360 × 780 the lowest is upper back, 70.3% of 200,000 taps, and the five named muscles are at 82% or more. Shorter screens fall below: defect 4 | Own check |
| 24 | PASS | 210 slow slides along borders with a trembling finger, no flicker | Own check |

### Defects

#### 1. Medium: the touch label disappears after scrolling (AC-16, also affects AC-5)

`src/features/exercises/body-map.tsx:129` keeps the label inside the screen sideways, but line 140 sets its top with no limit. The page's compact title (`CompactTitle` in `src/components/screen.tsx`) also covers the top of the screen.

- **iPhone 17:** open Exercises, scroll to the bottom, hold the upper thigh. Most of "Quads 10" is behind the title strip. Slide up to the obliques: the muscle is lime and there's no visible label.
- **Web, 360 × 780:** scroll 260 px, hold the chest at y 70. The label's top is at -1.7 px and none of it can be seen.

This is the normal position for reaching the buttons, not an extreme one.

#### 2. Low to medium: "Back to exercises" doesn't always go to Exercises (AC-14)

`src/app/exercise/group/[group].tsx:25` uses `goBack`, and `src/features/exercises/navigation.ts:5` goes to the previous screen when there is one.

With the app open on Today, open `prtracker://exercise/group/nope` and press "Back to exercises". It returns to Today. Reproduced on iPhone and web. The implementer's evidence doesn't say which screen was underneath.

#### 3. Low: before the first sync, search says nothing matches (AC-18)

`src/features/exercises/exercises-page.tsx:38` doesn't check whether the library has arrived.

With an empty database, type "press". The page says "No exercises match “press”" and offers to add it, although Bench Press and others are about to download. This is a regression: the previous page kept the "haven't reached this phone yet" message while searching.

Related: with one own exercise and no library, a link to Chest says "No exercises here yet" and All exercises gives no hint (`[group].tsx:51`, `exercise-browser.tsx:45`). The opening page uses a different test (`exercise-home.tsx:31`).

#### 4. Low: narrow miss on short screens (outside AC-23 as written)

`src/features/exercises/body-map.tsx:38` draws the figure 440 high on screens up to about 733 pt tall. There, upper back is hit 67.9% of the time, under the 70% limit. `scripts/test-body-map.mts` calls 468 "the smallest phone", so it doesn't cover this. Running the shipped test with 440 fails on upper back.

#### Observations

- **Two quick clicks on an area button** opened the list twice on web, so Back had to be pressed twice. Not confirmed on a device.
- **Exercise page, iPhone:** a simulated edge swipe did nothing in 3 of 3 tries, while it worked from an area's list. The page and its pager aren't changed by this feature. The Back button works.
- **Mobile browsers:** the figure has `touch-action: none`, so a finger drag that starts on it can't scroll the page there. This matters only if web becomes a target.

### Touch check

Written separately from the shipped test. It measures against the drawn paths, with its own geometry.

| Figure height | Average front | Average back | Lowest |
| --- | --- | --- | --- |
| 440 | 86% | 83% | Upper back 68% |
| 468 (360 × 780) | 87% | 84% | Upper back 70% |
| 502 | 88% | 85% | Upper back 72% |
| 524 (iPhone 17) | 89% | 86% | Upper back 74% |
| 540 (tallest) | 90% | 86% | Upper back 74% |

One step of a slide took about 0.06 ms in Node. It wasn't measured on a phone.

The shipped test asserts what AC-9, 10, 22 and 23 say. For AC-22 and AC-24 it checks only one size, and AC-24 only sideways steps.

### Quick flicks on Android

| Drag | On the figure | Beside it |
| --- | --- | --- |
| Vertical, 150 ms | 4 of 4 | 4 of 4 |
| Vertical, 200 ms | 10 of 16 | 10 of 16 |
| Vertical, 400 and 700 ms | 8 of 8 | 8 of 8 |
| Sideways across the screen, 700 ms | 5 of 5 | 5 of 5 |
| Sideways across the screen, 200 ms | 0 of 5 | 0 of 5 |
| Sideways across half the screen, 200 to 700 ms | 0 of 15 | 0 of 15 |

The same 200 ms sideways flick also failed 6 of 6 times on Progress, which has no figure. The figure isn't the cause. The likely cause is the emulator's slow frames, which leave the shared pager few finger positions to work with, but that wasn't proven. Nothing opened by mistake, so AC-8 passes. Quick flicks still need a real phone.

### Regressions checked

Logging a set, its graph and History, adding an own exercise and the Archived list worked on web. Editing, archiving and restoring were covered only by the scripts and the implementer’s checks. `docs/exercises.md`, `docs/database.md` and `docs/style-guide.md` match the code.

### Not verified

- Real phones, haptics, VoiceOver and TalkBack.
- Offline on a device. The implementer reports it for both platforms.
- Reduce Motion switched on.
- Tapping the figure to stop a page that is still scrolling. The simulators couldn't be timed well enough.
- Android at the largest text size. The implementer reports it.
- Tibialis on the hosted database. The migration must be there before an app version that offers it.
