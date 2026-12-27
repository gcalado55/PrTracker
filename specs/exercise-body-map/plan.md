# Technical plan: Exercises page with a body map

Status: approved by the user on 2026-12-27. Implements the [approved spec](spec.md).

## Approach

Draw the figure with `react-native-svg`, already used for the charts and the topographic lines. Exercises already store a body region and a muscle, so there is no sync or security change, no new dependency and no new native build. The one database change adds tibialis and its three exercises ([touch areas and tibialis](touch-and-tibialis.md)).

Before writing code, check the Expo Router APIs used against the [SDK 58 docs](https://docs.expo.dev/versions/v58.0.0/).

## Decisions

1. **Our own artwork.** `react-native-body-highlighter` (MIT) was considered. Its list of body parts has no separate lats, its shoulders and chest are single parts, and its pages don't say where the artwork came from. Our own figure also matches the app's look.
2. **One set of points per muscle.** Each shape is a list of points for one half of the body, mirrored for the other. The drawn curve and the touch test both come from those points, so they can't drift apart, and Node can test them.
3. **Labels are ordinary buttons, not drawn text.** They grow with the phone's text size and work with screen readers. The drawing is an extra touch target, hidden from screen readers.
4. **Lists are pushed screens**, like Archived. Back, the iOS edge swipe and the map's scroll position then work without extra code.

## Logic

### `src/features/exercises/exercise-groups.ts`

Pure, tested with Node.

- `GROUPS`: the 18 map areas plus `full_body`, `cardio` and `other`. Each has an id, a label, a region and its muscles. Labels sit in the order of the spec's table.
- `exercisesIn(group, active)`: sections of exercises. Chest and Shoulders are split by muscle. Exercises of the region without a muscle come last, under "No main muscle". For Chest and Shoulders this happens once, since the area is the whole region. Full body, Cardio and Other have no muscles, so their lists have no headings.
- `countIn(group, active)`: the number of exercises in those sections, so a count always matches its list.
- `groupOf(id)`: the group for a route parameter, or null.

### `src/features/exercises/body-map-shapes.ts`

- The outline and each muscle as points, per view, for the right half. Coordinates use one fixed box.
- `areaAt(view, x, y)`: the muscle a touch is most likely meant for, or null when it's far from all of them. The method and its limits are in [touch areas and tibialis](touch-and-tibialis.md).
- Paths are built with the closed curve from `d3-shape`, already installed.

## Screens

| Route or component | Content |
| --- | --- |
| `exercises-page.tsx` | Search and Add, then `ExerciseHome` or results |
| `exercise-home.tsx` (new) | Map, and rows for Other, All exercises and Archived |
| `body-map.tsx` (new) | Front and Back control, figure, labels, Full body and Cardio. Takes counts and `onPressArea` |
| `src/app/exercise/group/[group].tsx` (new) | One area's list, with Add exercise |
| `src/app/exercise/all.tsx` (new) | Today's `ExerciseBrowser`: search, region filter, grouped list |
| `src/app/exercise/new.tsx` | Also accepts `region` and `muscle`, ignored unless they belong together |

- **Shared parts:** move the search field and the no-results message out of `exercise-browser.tsx` so the page and All exercises use the same ones. Recent leaves the browser. (It moved to `ExerciseHome` at first. The user removed it on 2026-12-27, with its query and rules.)
- **Layout:** the figure is centered and sized from the screen's height, with the areas as a wrapped set of buttons under it. (Changed by the user on 2026-12-27: they were beside it.)
- **Touch:** two competing Gesture Handler gestures cover the figure and ask `areaAt`. A tap opens a muscle. A pan with `activateAfterLongPress` slides between muscles; moving before that time fails it, so scrolling and page swipes win. The highlight and label start on touch, with a selection haptic at each new muscle while sliding. (Sliding added by the user on 2026-12-27.)
- **View:** Front or Back is kept in memory for the session, not saved to the account.
- **Color:** existing tokens only: `muted` and `border` for the body, a stronger neutral for muscles, `primary` for the pressed one. If the neutrals are too close in either theme, add a token to `global.css` and `docs/design-tokens.md`.
- **States:** `ReadMessage` and the existing first-sync text replace the map until exercises are there.

### Weekly plans' picker

The picker needs to choose several exercises inside another screen. `ExerciseHome`, `BodyMap` and `ExerciseBrowser` therefore never navigate themselves: they report the area or exercise pressed, and the page decides. Choosing several stays in `weekly-plans`, as its plan says.

## Files

| Action | File |
| --- | --- |
| Create | `src/features/exercises/`: `exercise-groups.ts`, `body-map-shapes.ts`, `body-map.tsx`, `exercise-home.tsx`, `exercise-search.tsx` |
| Create | `src/app/exercise/group/[group].tsx`, `src/app/exercise/all.tsx`, `scripts/test-body-map.mts` |
| Modify | `src/features/exercises/exercises-page.tsx`, `exercise-browser.tsx`, `src/app/exercise/new.tsx`, `src/app/_layout.tsx` |
| Modify | `docs/exercises.md`, `docs/style-guide.md`, and `docs/design-tokens.md` if an icon or token is added |

## Build order

Each step is a separate approval batch.

1. **Figure:** shapes, the touch test and the drawn front and back, shown to the user in both themes. **Nothing else starts until the figure is approved.** If it isn't good enough after two rounds, stop and choose between a designer redrawing it and a simpler figure.
2. **Lists:** groups, area screens, All exercises, and adding from an area.
3. **Page:** map with labels, search and the remaining rows.
4. **Final checks:** large text, screen readers, both platforms and documentation.

## Verification

- **Logic:** `node scripts/test-body-map.mts` checks that all 22 muscles in `REGIONS` belong to exactly one area, that every exercise in the shared library is reachable, the counts in AC-9, exercises without a muscle, and that the middle of every shape finds its own area on both sides. It also simulates imprecise taps on every muscle. `scripts/test-exercises.mts` still passes.
- **App:** web preview at 360 × 780, light and dark, then large text.
- **Devices:** iOS Simulator and an Android emulator, for scrolling and swiping that start on the map, Back, scroll position and offline use. VoiceOver and TalkBack order needs a device or simulator with them on.
- **Shared:** `npx expo lint` and `npx tsc --noEmit`.

Any required check that cannot run is reported as not passed.

## Acceptance criteria mapping

| ACs | Satisfied by | Evidence |
| --- | --- | --- |
| AC-1 | `exercise-home` | App |
| AC-2 | `exercise-search`, `searchExercises` | Logic, app |
| AC-4 | `GROUPS`, `countIn`, `body-map` | Logic, app |
| AC-5, AC-6 | `areaAt`, mirrored shapes | Logic, app |
| AC-7 | Pushed screens, session view state | Device |
| AC-8 | One pressable that yields to drags | Device, iOS and Android |
| AC-9, AC-10 | `exercisesIn` | Logic, app |
| AC-11 | `exercise/new` parameters | App |
| AC-12 | `GROUPS`, `useExercises` | Logic with every shared exercise |
| AC-13 | `exercise/all`, `ExerciseBrowser` | App |
| AC-14 | `groupOf`, `goBack` | App, deep link on a device |
| AC-15 | Label buttons, hidden drawing | Screen reader |
| AC-16 | Label layout, large-text layout | App at 360 × 780, device at large text |
| AC-17 | Tokens | App in both themes, measured contrast |
| AC-18 | `ReadMessage`, local reads | Device offline, forced read failure |
| AC-19 | Reanimated's reduced-motion handling | Device |
| AC-20 | Build step 1 | The user's approval |

## Risks

- **The drawing is the main risk.** A poor figure makes the app look worse than a list. That is why it comes first and needs approval alone.
- **Narrow muscles:** biceps, triceps, adductors and abductors are only about 20 px wide on a small phone. Labels are the main target, and the touch margin helps.
- **Gestures:** the map sits inside a vertical scroll and a sideways page swipe. Android handles these differently from iOS, so both are tested.
- **Weekly plans:** its picker builds on `exercise-browser.tsx`, which this feature splits. Building this first avoids doing the picker twice. If weekly plans starts first, whichever merges second reconciles.

## Branch

Create `feat/exercise-body-map` from `main` after `feat/training-exercises` is merged. It changes files that exist only in that unmerged work, and can ship on its own afterwards.

Checked on 2026-12-27: the checkout is on `feat/training-exercises` at 1509634, with all Training work uncommitted. GitHub's `main` is two commits ahead, with weekly plans documents only. There are no open pull requests and no rulesets on `main`. GitHub returned "not found" for its branch protection, which can also mean this account may not see it. Until the new branch exists, this folder sits uncommitted beside the Training work and must be left out of Training's commits.
