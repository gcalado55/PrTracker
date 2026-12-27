# Exercises page with a body map: implementation evidence

Recorded 2026-12-27 on `feat/exercise-body-map`, uncommitted. Written by the implementer. It doesn't replace the independent validation.

## Automated checks (final code)

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0, no warnings |
| `scripts/test-{exercises,today,topo-clock,weigh-in-months}.mts`, with `TZ=Europe/Lisbon` and `TZ=America/New_York`, and `scripts/test-body-map.mts` | 9 of 9 exit 0 |
| `supabase test db` | 5 files, 127 tests, PASS |
| `git diff --check` | clean |

## Where each part was checked

- **iPhone:** iPhone 17 simulator, iOS 27.2, development build, dark theme, against the local Supabase and PowerSync.
- **Android:** API 37 emulator (411 × 914), development build, light and dark, against the same local services. See [Android](#android).
- **Web:** local preview at 360 × 780 in both themes, with a separate browser database. Test data removed afterwards.

| AC | Evidence |
| --- | --- |
| 1 | iPhone and web, after Full body and Cardio became buttons |
| 2 | Logic tests, web, iPhone |
| 3 | Removed by the user |
| 4 | Logic tests, web, iPhone |
| 5, 6 | Logic tests. iPhone: taps, hold and slide, letting go off the body |
| 7 | iPhone and web |
| 8 | iPhone: vertical drags and a page swipe that start on the figure opened nothing |
| 9, 10, 11, 12, 13 | Logic tests, web. Adding from Tibialis also on iPhone |
| 14 | iPhone: Back, the edge swipe, a link to Hamstrings and a link to an unknown area |
| 15 | The iPhone accessibility tree: one button per area with name and count, the selected view, no drawing |
| 16 | Web, measured: buttons 44 px high, no overlap, page width 360. iPhone at the largest text size: names and touch label whole and on screen |
| 17 | Web in both themes. Muscle on body 3.96 dark, 3.03 light; outline on background 4.38 dark, 3.27 light |
| 18 | iPhone, below. Web: forced read failures on the page, an area and All exercises, each with Try again and recovery; the message before the first sync |
| 19 | The map and lists contain no animation code. The app was also used with Reduce Motion on |
| 20 | Approved by the user |
| 21 | Database and logic tests, iPhone |
| 22, 23, 24 | Logic tests: 3,000 simulated taps per muscle, all at least 71%, narrow ones at least 82%. Tried by the user on the simulator |

## Offline (AC-18)

With both services cut for this app only, and from a cold start: the map and its counts, a list opened from the figure, an exercise and search all worked.

## Android

No code change was needed. "Paused" means the moving background was stopped with battery saver, because the Mac was overloaded: frames took about 200–400 ms with it moving, on Today and Plans as much as on Exercises.

| Checked | Result |
| --- | --- |
| Map, front and back, light and dark | Same as iPhone and web |
| Hold and slide, label, lime muscle, letting go off the body | Works, also with the background moving |
| Tap beside the shin (tibialis) | Opens Tibialis |
| Quick up and down drags from the figure (paused) | 3 of 3 scroll, nothing opens. Beside the figure 2 of 2 |
| Page swipe, 700 ms (paused) | On the figure 3 of 4, beside it 2 of 4. Nothing opens |
| Page swipe, 200 ms flick | Paused: 0 of 4 on the figure and 0 of 4 beside it. With animations off: 2 of 4 and 3 of 4. Follows the frame rate, not the figure |
| Repeated with the Mac less busy, background moving (frames 113–300 ms) | 200 ms flicks: 3 of 4 on the figure, 3 of 4 beside it. 200 ms vertical drags: 1 of 4 moved the page on the figure, 1 of 4 beside it. 400 ms drags beside it: 2 of 2 |
| Android Back, links to a list and to an unknown list | Work. Back keeps the scroll position |
| Search with the keyboard, no match | Work |
| Largest text (200%) and 360 × 780 | Nothing cut off or overlapping |
| Accessibility tree | One button per area with name and count, 44 dp high; Front and Back are radio buttons; the drawing is not announced |
| Offline from a cold start | Tibialis list and map open |
| Log a set today and on an earlier day, graph and its touch, History, edit dialog above the keyboard, delete | Work |
| Own exercise: add from Tibialis, missing equipment message, edit, archive, restore | Work |

The test sets and the test exercise were deleted, and the emulator's settings put back.

**Stale styles from the development server.** At first the body was black and the + button half as wide. The server was sending Android a stylesheet compiled before this branch used `text-muted`, `w-12` and five other classes; iOS had the current one. A file change while the app was connected recompiled it, and both platforms then had the same classes. If it happens again, restart with `npx expo start --clear`.

**Quick flicks, corrected:** the lost flicks in the table came from the test tool. `adb shell input swipe` is starved when this emulator is busy. Sent through the emulator's own touch device, all quick flicks that began on the figure worked: 5 of 5 sideways in 180 ms changed page, 6 of 6 vertical in 150 ms scrolled, and none opened a muscle.

## Fixes after the first validation

The user asked for all four defects in [validation.md](validation.md) to be fixed, on 2026-12-27.

| Defect | Change | Checked |
| --- | --- | --- |
| Label hidden under the title after scrolling | `labelPlace`: beside the finger when there's no room above, never under the title | Obliques and quads held after scrolling, iPhone and Android; positions swept in `test-body-map.mts` |
| "Back to exercises" went to Today | `goToLibrary` uses `dismissTo`. The header's back arrow still goes to the previous screen | Link opened from Today, iPhone and Android |
| "No exercises match" before the first sync | `hasLibrary`, used by the opening page, its search, the muscle lists and All exercises. Own results still show | Web with an empty database, then with one own exercise |
| Upper back missed too often on short screens | The figure is never drawn under 468 points (was 440), so short screens scroll a little more. Touch areas unchanged | Taps simulated at the smallest and largest figure: every muscle at least 70% |

**Large text, after the recheck:** a wide name beside the finger was pushed back over it. The label is now never wider than the space beside the finger (`labelMaxWidth`): the count moves under the name, and the label's text stops growing at 1.4 times. The buttons still grow fully. Checked on Android at 360 points wide and 200% text with Lower back and Hamstrings, the longest names, and swept in `test-body-map.mts` with the widest label on rows of 288, 328 and 370 points.

**Label jumping in browsers, after the third validation:** wrapping let a browser narrow the label near the right edge, so it moved back and forth. It's now placed with a transform, which doesn't affect its width. In a headless Chrome at 360 x 780 and 320 x 568, front and back, it stayed still in all 62 holds. With the old placement put back as a control, it moved in 17 of the 62. The label was also in the right place on iPhone and Android, above the finger, and on Android beside it.

**Double tap:** two quick taps on Chest opened its list twice on Android too, so Back had to be pressed twice. Pages now open with `router.navigate`, which skips a page that's already on top. One Back returns, from a button and from the figure. The archived list, an exercise's own History and Edit, Today and the weight pages still use `push`; they aren't part of this change.

## Found and fixed

- **Largest text size:** "All exercises" broke inside a word. The count now moves under the label.

## Not verified

- **Smoothness on Android:** the emulator is too slow to judge. Needs a real phone.
- **Offline on Android:** opening an exercise and searching were not repeated there.
- **Real phones:** none tried. That includes haptics and how the touch areas feel under a thumb.
- **VoiceOver and TalkBack themselves:** only the accessibility tree was inspected.

## Seen once, not a defect found in the app

Typing "tib" by automation while the keyboard was still opening kept only "t". Repeating it once the keyboard was open worked, as did typing letter by letter. Worth trying on a real phone.
