# Training tab and exercises: independent validation

Validated 2026-12-27 on `feat/training-exercises`, uncommitted working tree over 1509634. Fourth run, on the code after D1 to D5 of the third run were changed.

**Verdict: PASS.** All 35 criteria pass. The validator passed 34 and left AC-31 waiting for one check, the iPhone keyboard on Log sets. The implementer, not the validator, then ran it and it passed (see AC-31). D6 was also fixed afterwards and checked by the implementer only. The limits under "Not verified" still apply, Android above all.

The fourth run repeated every automated check, the reproductions of D1 to D5, and AC-2, 4, 21, 27, 30, 31, 33, 34 and 35. Other verdicts stand from the third run, earlier the same day; the files changed since then do not affect them.

"Reproduced" means observed by this validator in the third or fourth run. "Recorded" means taken from `implementation-evidence.md` or an earlier run and compared with the code.

## Checks

Results of the fourth run. The third run gave the same results.

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0, also after cleanup |
| `npx expo lint` | exit 0, no warnings |
| `TZ=Europe/Lisbon node --no-warnings scripts/test-{exercises,today,topo-clock,weigh-in-months}.mts` | 4 of 4 exit 0 |
| The same with `TZ=America/New_York` | 4 of 4 exit 0 |
| `supabase test db` | 5 files, 125 tests, PASS |
| `git diff --check` | exit 0 (does not cover untracked files) |
| Throwaway script outside the repo (third run), both time zones: `sessionsByMonth` against a simple second implementation on 2,000 random histories, plus year boundaries, skipped months, one session, warm-ups only, all four types, lb and maximum values | Values and differences correct. Showed D4, since fixed |

Web preview, both runs: `EXPO_PUBLIC_LOCAL_PREVIEW=1 npx expo start --web --port 8086`, 360 × 780. The third run was seeded with the 106 shared exercises, five private ones (one belonging to someone else), 24 workouts and 48 weigh-ins; the fourth with a smaller set spanning three years. Most flows ran in dark; the exercise pages, History and Weigh-ins were also viewed in light. Input was simulated DOM and pointer events, and the pane drew only about 2 frames a second, so smoothness was not judged. The only console errors were the forced read failures.

**Do the tests assert the criteria?** Yes for the rules, queries, actions and month grouping, with the spec's figures. `test-weigh-in-months.mts` now also covers the year in a comparison (D4). Nothing automated covers the pager, touch sizes or spoken labels (D1, D2, D3).

## Acceptance criteria

| AC | Verdict | Evidence |
| --- | --- | --- |
| AC-1 | PASS | Reproduced: Today, Training, Progress, Profile. |
| AC-2 | PASS | Reproduced again: tap, swipe and quick repeated swipes change page; `aria-selected` and `?page=` follow. |
| AC-3 | PASS | Reproduced: message only, no action. |
| AC-4 | PASS | Reproduced again: `/plans` and `/exercises` open the matching page, also after a swipe that settled back. Back returns to Today: third run. iPhone link: recorded. |
| AC-5 | PASS | Reproduced: grouped by region. Another person's exercise is not found by search or by address. |
| AC-6 | PASS | Reproduced: "PRESS" lists 14 (13 shared, 1 own); with Legs, only Leg Press. No match offers to add that name, and the form starts with it. |
| AC-7 | PASS | Reproduced: Recent leads with the exercise just logged for an earlier day. Hidden when empty: earlier run; `exercise-browser.tsx` still shows it only with rows. |
| AC-8 | PASS | Reproduced: created and opened at once. Blank, 81 characters, no region and no equipment are refused with a reason. |
| AC-9 | PASS | Reproduced: "chest press" suggests Chest Press Machine; choosing it opens it and adds none. |
| AC-10 | PASS | Reproduced: own exercise archived; a shared one's edit address refuses. Saving an edit: script. |
| AC-11 | PASS | Reproduced: archive, Archived list, kept history, restore. |
| AC-12 | PASS | Reproduced: type disabled with the reason. The action also refuses (script). |
| AC-13 | PASS | Reproduced: 60 kg × 10 appears at once without a plan. |
| AC-14 | PASS | Reproduced: each type shows its own fields; missing and zero weights are refused. Zero added weight: script. |
| AC-15 | PASS | Reproduced: starts at 70 kg × 5, not the later 90 kg warm-up. Empty without earlier sets. |
| AC-16 | PASS | Reproduced: a set for 24 Dec is stored and shown on that day. Later days are disabled. |
| AC-17 | PASS | Reproduced: same-day sets share a session; with an unfinished workout started today, sets joined it. |
| AC-18 | PASS | Reproduced: Today shows "Logged exercises, Done · 3 sets". Calendar mark: `test-today.mts`, earlier run. |
| AC-19 | PASS | Reproduced: an edit updates the history and chart; deleting confirms first; the last logged set clears Today; an ordinary workout stays when emptied. |
| AC-20 | PASS | Reproduced: two plans, a workout without its plan and no plan in one history and chart. Another person's 300 kg set is absent. |
| AC-21 | PASS | Reproduced again: by month and year, with date, best and change. Comparisons across years name the year. Opening a session, and planned sets staying out: third run. |
| AC-22 | PASS | Reproduced: opens on Year. Month, Year and All time gave 9, 11 and 12 sessions, as seeded. |
| AC-23 | PASS | Reproduced: 70 kg charted; three sets listed, the 90 kg one marked Warm-up. |
| AC-24 | PASS | Reproduced: 81.7 kg, labelled as an estimate. One rep equals the weight (script). |
| AC-25 | PASS | Reproduced for bodyweight, time and distance; none offers a one-rep max. |
| AC-26 | PASS | Reproduced: best 80 kg on Dec 3, 2025 in every range; change +14, +20 and −5 kg; none with one session. |
| AC-27 | PASS | Reproduced again: "Log a set" works every time, including after swipes that settle back. Separate texts for no sets and warm-ups only: reproduced. For an empty range: earlier run; the text is still in `exercise-progress.tsx`. |
| AC-28 | PASS | Reproduced: editing the reps of a set shown as 132.28 lb keeps exactly 60 kg. History and chart follow the unit. |
| AC-29 | PASS | Offline, restart and sync: recorded on the iPhone, **not reproduced**. Every read and write is still local. Reproduced: data survives a full page reload. |
| AC-30 | PASS | Reproduced again: loading, failed and missing exercises read differently, and Try again recovers. Failed logging and deleting keep the values: third run. Failed editing and creating: earlier run. See D6. |
| AC-31 | PASS | Page lines are 40 × 40 px, other targets at least 40 px, no clipped text on phone layouts, controls named: reproduced. iPhone 17 simulator, dark, checked by the implementer after this run: with the keyboard open on Log sets, the fields, the warm-up switch and Log set all stay visible above it. |
| AC-32 | PASS | Reproduced: chart summary as text. Reduce Motion: not reproduced; the new row animation uses Reanimated's default, which follows the system setting. |
| AC-33 | PASS | Reproduced again: a chart drag keeps the page. Shared wave and native glass: earlier run and recorded. |
| AC-34 | PASS | Reproduced again: opens on Progress; swipe, line and button agree with the selected page, also with quick swipes. Typed values stay. Swiping back stays in the exercise. |
| AC-35 | PASS | Reproduced again: no sets on Progress, History opens every session, Back returns. |

## Defects

### D6, low, fixed after this run (checked by the implementer): two other forms lose what was typed when the exercise can't be read

`src/app/exercise/[id]/history.tsx:50` and `src/app/exercise/[id]/edit.tsx:31`. The same cause as D5, on the two screens its fix does not cover. It existed in the third run and was missed there.

1. Open a set from History and change its weight, or change the name on Edit exercise.
2. Make the next read of the exercise fail (forced here).
3. The set editor closes, or the form disappears. After Try again the set editor is still closed, and the name is back to the saved one.

It needs a failed read of the on-device database, so it is rare. No criterion fails: AC-30 covers failed saves.

### Third run and fixes

| Defect in the third run | Change | Fourth run |
| --- | --- | --- |
| **D1, medium, failed AC-27 and AC-34.** After a swipe that settled back, "Log a set" left Progress selected, and later did nothing. | `progress-paged-screen.tsx`: the page has one owner, the caller if it passes `activePage`. `index.tsx`: archiving resets the page. | Fixed. Same steps, wrong-way swipes, quick swipes and taps, archive, swipe and restore: the selected page always matched the one shown. |
| **D2, low, failed AC-31.** The unselected page line was 28 px wide. | `progress-paged-screen.tsx:205` | Fixed: 40 × 40 px on the exercise page and on Progress, clear of the tab bar. |
| **D3, low.** The change was not spoken. | `exercise-history.tsx` | Fixed: "Sun, Dec 20, 70 kg, 1 set, +2 kg since the session before". Left out for first and warm-up-only sessions. Also right for time and reps. |
| **D4, low.** "December … vs Dec" without a year. | `formatMonthBefore` in `format.ts`, used by both screens | Fixed: "vs Dec 2024" in History, "vs Nov 2025" in Weigh-ins. Same-year months stay short. |
| **D5, low.** A failed exercise read cleared Log sets. | `index.tsx` keeps the exercise last read | Fixed: 44 stayed through the failure, a second failure, loading and recovery. A deleted exercise still says it no longer exists. |

Side effects checked:

- **Progress**, which passes no `activePage`, swipes and taps as before.
- **Training** follows its route, and opens on Plans without a parameter.
- **After Restore** the exercise now stays on Progress, instead of jumping to Log sets.
- **Page lines** sit about 4 px off centre as a pair, because the longer line is centred in its own 40 px area. Cosmetic.

### Web preview only

- `src/components/month-history.tsx:38` and `:149`: the selected year and open rows are not exposed in a browser, because only `accessibilityState` is set. Phones use it. Weigh-ins was the same before.
- On the exercise page the back button's top 4 px sit under the strip that covers the page edge.
- A change like "+2201.86 lb" is cut off in its box. Phones shrink it to fit.

## Regressions

None found in Weigh-ins, Progress, Training, Today or the library.

- **Weigh-ins:** the extracted layout matches the version in Git; the only intended difference is the year in comparisons across years. Years, months, "Show all", details and delete were used.
- **`screen.tsx`:** only the space between back button and title changed (T21). Screens without a back button are unaffected.
- **Progress:** both pages and swiping work. The 37 before and after chart captures were not repeated.
- **Docs** match the code.

## Not verified

- **iPhone:** not used by the validator in either run. The implementer checked the keyboard on Log sets, swiping back to Progress and the D1 fix there. Light theme and the left-edge swipe on the iPhone were not checked.
- **Android:** nothing was run. The approved plan and T20 allow this.
- **Offline and sync, Reduce Motion, VoiceOver, physical phones and release builds.**

## Earlier runs

- **First run, 2026-12-26: FAIL.** AC-7: Recent used the day a set was for. AC-31: day picker cells were 39.7 px wide. One more low defect: 0.001 kg was saved and shown as 0 kg.
- **Second run, 2026-12-26: PASS 33 of 33**, after those three were fixed. The fixes still hold: Recent order and 40.9 px cells were reproduced, and the weight rule is covered by the script.
- **Third run, 2026-12-27: FAIL.** The first to cover T21 to T24. AC-27 and AC-34 (D1), AC-31 (D2, and the unchecked keyboard), plus D3 to D5.
- The first two runs predate T21 to T24. Two observations remain: the warm-up switch stays on after logging a warm-up, and names like "pullup" or "squats" suggest nothing.
