# Technical plan: Water tracking

Status: approved by the user on 2026-12-26. Implements the [approved spec](spec.md).

## Approach

Water is a new feature folder, `src/features/water/`, that follows the body weight feature: PowerSync watched queries, local writes, thin routes and pure model functions tested with Node. It adds two synced tables, one profile column, one tab, one Today card, one Profile setting and local notifications.

Keep the current stack: Expo SDK 58, Expo Router, Uniwind, Reanimated, `react-native-svg`, Drizzle and PowerSync. The only new dependency is `expo-notifications`.

### Approved decision

**Limit reminders to 15 a day.** iOS is known to keep only the 64 soonest pending notifications per app. The Apple and Expo pages read for this plan do not state the number, so it must be confirmed on a device. AC-44 needs today plus three more days to work without opening the app, and 4 × 15 = 60 fits. The limit only affects hourly reminders over a window longer than 14 hours, such as 07:00 to 22:00. The form explains it. The user approved the limit with this plan, and it is now in the spec's Reminders section and AC-37.

## Data model

Migration `supabase/migrations/<timestamp>_water_tracking.sql`. Choose the timestamp at implementation, after any sibling migration that has already merged.

| Object | Columns and rules |
| --- | --- |
| `water_entries` | `id uuid` primary key, `user_id uuid` to `profiles` with cascade delete, `drunk_at timestamptz`, `amount_ml double precision` from 10 to 3,000, `created_at`, `updated_at`. Index on `(user_id, drunk_at)`. |
| `water_goals` | `id uuid` primary key, `user_id uuid` to `profiles` with cascade delete, `effective_on date`, `goal_ml double precision` from 500 to 10,000 or null for "goal removed", `set_at timestamptz`, `created_at`, `updated_at`. Index on `(user_id, effective_on)`. |
| `profiles.volume_unit` | Nullable text, `ml` or `fl_oz`. Null means it follows `unit_pref`: ml for kg, fl oz for lb. |

- **Goal history:** every goal change inserts a row. The goal for a day is the row with the latest `effective_on` on or before that day, then the latest `set_at`, then `id`. There is no unique rule per day, because two offline devices could both set a goal and the second upload would be rejected for good. `effective_on` is a calendar date, so travelling does not move it.
- **Goal privacy:** the goal lives in its own table because active trainers and clients can read whole `profiles` rows. The unit preference reveals no intake and can stay on the profile.
- **Amounts:** stored in ml, rounded to 0.001. One US fluid ounce is 29.5735295625 ml. Goal comparisons use a 0.01 ml tolerance, so eight 8 fl oz drinks reach a 64 fl oz goal. Limits are checked in ml after conversion.
- **Future times:** refused by the app, not by the database, so a phone with a slightly wrong clock does not lose entries.

### Security and sync

- Enable RLS on both tables. Policies allow select, insert, update and delete only when `user_id` is the signed-in user, with no trainer or linked-user exception. Grant to `authenticated`, revoke from `anon`. Goals also need the update grant and policy, because the uploader sends inserts as upserts.
- Grant select to `powersync_role`, add both tables to the `powersync` publication, and add the shared `updated_at` trigger.
- Add one query per table to the `my_data` stream only. Do not touch `my_clients` or `my_trainers`.
- Mirror both tables and the new column in `src/db/schema.ts`. Neither table has boolean columns, so `connector.ts` does not change.
- Regenerate `src/lib/database.types.ts`. If a sibling branch also changed it, regenerate it after merging instead of merging by hand.

## Model and data access

`water-model.ts` is pure, with no runtime imports, so Node can test it like `today-model.ts`. It owns:

- local days, weeks, months and years with calendar arithmetic, never fixed 24-hour steps
- totals by day, the goal for a day, fill progress, period bars, the average and goal days
- time validation, moving an entry to another day, and older and newer limits

`use-water.ts` holds the watched reads and writes:

- **Reads:** entries for one day, entries for the visible period, the earliest entry, and all goal rows, always filtered by `user_id`. Query bounds are widened by one day and filtered again on parsed dates, because phone and server timestamps have different text forms and compare wrongly at exactly midnight.
- **Status:** loading, error and retry are exposed for each read. A total is `null`, not 0, until a read succeeds.
- **Writes:** add, change and delete an entry, and set or remove the goal. Each write returns failure to the caller.
- **Current day:** reuse `watchCalendarClock` from `today-model.ts`, which already covers midnight, returning to the foreground and clock changes.

`src/lib/volume.ts` holds conversion, formatting, parsing with a point or comma, limits and quick amounts. `use-volume-unit.ts` reads and saves the unit.

## Screens

### Water tab

`src/app/(tabs)/water.tsx` uses `PagedScreen` with Log and Trend. The tab is added before Progress, so the final order is right once Training merges. Add `water` to the tab bar's icon map and a drop icon and a reminder icon to `icon.tsx`.

`PagedScreen` keeps its page internally, but Water must always open on Log. Add one optional `resetKey` prop that returns to the first page when it changes. Progress does not pass it and is unaffected. Water changes the key and returns to the current day when the tab loses focus or a reminder is activated.

### Log page

| Component | Behavior |
| --- | --- |
| `water-visual.tsx` | A glass that fills from the bottom, using theme lime tokens because the style guide allows no other accent color. Move and turn a still drawing inside a clipped view, not an SVG clip path, which does not redraw on Android. The surface follows gravity (`water-tilt.ts`, Reanimated's `useAnimatedSensor`; AC-47). Announced as one element with total, goal and progress. |
| `quick-add.tsx` | Two quick amounts and a custom amount with inline errors. Buttons are never disabled by animation. |
| `day-switcher.tsx` | Previous and next day, with the shown date. |
| `src/app/drinks.tsx`, `drink-list.tsx`, `entry-dialog.tsx` | The Drinks screen, opened from Log like Weigh-ins from Progress: one month at a time, a row per day, and the opened day's entries. Entry rows open a dialog to change amount, day and time, or to delete with confirmation. Adding on an earlier day uses the same dialog. |
| `goal-week.tsx` | This week's goal days, with the same circles as weigh-ins on Progress (`src/components/week-circles.tsx`). |
| `water-goal-dialog.tsx` | Set, change or remove the goal, following the weight goal dialog. |
| `time-field.tsx` | Hour and minute inputs that follow the phone's 12 or 24 hour style. Shared by entries and reminders, so no date picker dependency is needed. |

### Trend page

- `water-trend.tsx` has the week, month and year choice, older and newer controls, the selected value, and the two summary tiles.
- `water-chart.tsx` draws bars from zero and a stepped goal line. The scale includes both the highest bar and the goal.
- Touch uses the weight chart's pan settings, so a sideways drag selects bars and does not change page. Each bar also has an accessible label with its period and value. The bar at the goal has a marker, so the result does not depend on color.

### Today card and Profile

- `water-card.tsx` appears after the selected day's workout, and also in Today's loading and empty states. It has its own reads, so workout failures do not affect it.
- The link to Water and the quick-add button sit side by side as separate controls. Nesting them would hide the button from screen readers.
- Extend `units-card.tsx` with the volume choice. Mention water in the account deletion text.

## Reminders

`reminder-schedule.ts` is pure: it takes the settings, goal, entries and current time, and returns the wanted notifications. `reminders.ts` applies that list on phones, and `reminders.web.ts` reports that reminders are not supported.

- **Settings:** kept in AsyncStorage per user on this phone, not synced.
- **Schedule:** one-off date triggers for today and the following days, up to 60 in total. A repeating daily trigger cannot be skipped for one day after the goal is reached.
- **Today's reminders:** left out once the goal is reached, or when an entry falls in the 30 minutes before them. The text states the amount left.
- **Later days:** nothing is recorded yet, so the text states the full goal. It is never yesterday's remainder.
- **Applying:** each reminder has a stable identifier for user, date and time. Compare the wanted list with what is scheduled, then cancel only water reminders that changed and add missing ones. Run one update at a time. Never use the call that cancels every notification.
- **When it updates:** app start, return to the foreground, entry, goal, unit or settings changes, day change, and account change.
- **After a long absence:** with the suggested schedule of 7 reminders a day, they continue for at least 8 days without opening the app. At the 15-a-day limit, they continue through the third following day.
- **Permission:** requested only when reminders are turned on. On Android, create the channel first, because the prompt does not appear without one. Recheck permission on returning to the foreground, and link to the phone's settings when blocked.
- **Timing:** use normal delivery, which may be a few minutes late. Do not request Android's exact alarm permission.
  - **Correction on 2026-12-26:** Android may hold a normal alarm for 75% of the time left until it is due, at most one hour.
  - **Changed by the user on 2026-12-27:** use exact times. Declare `SCHEDULE_EXACT_ALARM`, offer it under Reminders, and set waiting reminders again after each start and each time the permission changes. `USE_EXACT_ALARM` is ruled out by Google Play's policy.
- **Activation:** a listener under the signed-in app shell opens Water on Log, then clears the response so it is not handled twice. It covers a closed app through `useLastNotificationResponse`.
- **Added after validation on 2026-12-27:**
  - `modules/water-reminders` is a local Android module that extends the notification service of `expo-notifications`, so only the newest reminder is shown. JavaScript cannot do this with the app closed.
  - `src/lib/time-zone.ts` restarts the app's JavaScript when it returns in another time zone, because `Date` keeps the zone it started with.
  - The permission also covers Android's "Water reminders" category.
- **Account deletion:** cancel water reminders inside `deleteAccount`, because the app shell may unmount before it can react. On account change, cancel reminders of any other user.
- **Configuration:** add the `expo-notifications` plugin with `enableRemoteNotifications: false`. No push service or server work is needed.

## Files

| Action | Files |
| --- | --- |
| Create | `supabase/migrations/<timestamp>_water_tracking.sql`, `supabase/tests/database/05_water.test.sql` |
| Create | `src/app/(tabs)/water.tsx`, `src/features/water/*` as named above, `src/lib/volume.ts` |
| Create | `scripts/test-water.mts`, `scripts/test-water-reminders.mts`, `docs/water.md` |
| Modify, shared with sibling branches | `src/db/schema.ts`, `powersync/sync-config.yaml`, `src/lib/database.types.ts`, `src/app/(tabs)/_layout.tsx`, `src/components/glass/glass-tab-bar.tsx`, `src/components/icon.tsx`, `src/features/today/today-dashboard.tsx` |
| Modify | `src/components/progress-paged-screen.tsx`, `src/features/weight/units-card.tsx`, `src/features/auth/auth-provider.tsx`, `src/features/auth/account-card.tsx`, `src/app/_layout.tsx`, `scripts/test-sync-streams.py` |
| Modify for reminders | `app.json`, `package.json`, `package-lock.json` |
| Modify docs | `docs/database.md`, `docs/sync.md`, `docs/design-tokens.md`, `docs/style-guide.md` |

Do not touch Plans, Exercises or Training, and do not edit the generated `ios` and `android` folders.

## Build order

1. **Data:** migration, security, sync, local schema, model and tests.
2. **Water Log:** tab, visual, logging, editing, earlier days, goal and units.
3. **Today card.**
4. **Trend.**
5. **Reminders:** dependency, schedule, settings, activation and native builds.

Each step is a separate approval batch. Steps 1 to 4 do not need a new native build.

## Verification

- **Model:** `node scripts/test-water.mts` and `node scripts/test-water-reminders.mts`, also run with `TZ=America/New_York` for daylight saving changes.
- **Database:** `supabase test db`. **Sync:** `./scripts/test-sync-streams.py` with both tables added.
- **Shared:** `npx expo lint`, `npx tsc --noEmit` and `npx expo-doctor`.
- **Interface:** web preview at 360 × 780 in both themes, using isolated sample data.
- **Native:** iOS Simulator and Android emulator for reminders, offline use and reduced motion. Real delivery timing with the app closed is best checked on a phone.

| ACs | Satisfied by | Evidence |
| --- | --- | --- |
| AC-1, AC-2 | Tab layout, tab bar, `water.tsx`, `resetKey` | Tab order after Training merges, page changes, reopening on Log |
| AC-3 to AC-6 | `water-card.tsx`, Today dashboard | Card in normal, empty, loading and failed Today states |
| AC-7 to AC-12 | Log components, `use-water.ts`, `volume.ts` | Model tests, limits, edit, move, delete and earlier days |
| AC-13, AC-14 | `water-visual.tsx`, model | The four stated totals, and no goal |
| AC-15, AC-16 | Goal dialog, `water_goals` | Limits, history and removal tests |
| AC-17 to AC-22 | Trend components, model | Exact period, average and goal day tests, drag check on a phone |
| AC-23 | Model, `watchCalendarClock` | Midnight, both timestamp forms and daylight saving tests |
| AC-24 | `volume.ts`, `use-volume-unit.ts`, Profile | Round trips, null preference and independent choice |
| AC-25, AC-26 | Local writes, PowerSync, separate entries | Offline restart and two-device checks on native builds |
| AC-27, AC-28 | RLS, sync stream, cascade delete | Database and sync tests for trainer, client and stranger |
| AC-29, AC-30 | Read status, form errors, empty states | Forced read and save failures, new account |
| AC-31 to AC-35 | All water components | Both themes, large text, screen reader, reduced motion, scrolling and backdrop |
| AC-36, AC-37 | Reminder settings, schedule | Permission timing and exact time tests |
| AC-38 to AC-40 | Schedule | Remaining amount, goal reached, entry deleted, and 14:20 and 14:40 cases |
| AC-41 | Response listener | App open, in the background and closed |
| AC-42 | Applying the schedule, `deleteAccount` | List scheduled reminders before and after each change |
| AC-43 | Permission status | Refuse, withdraw and restore permission |
| AC-44, AC-45 | Schedule, foreground update | Pending list over the following days, app closed and offline, time zone change |

The app has no sign-out control today. AC-42's sign-out case is checked through account change and account deletion.

## Risks

- **Deployment order:** the hosted migration and sync rules must be live before an app that writes water. Otherwise uploads for the missing tables keep retrying and block all later changes from that phone. Hosted changes need separate explicit permission.
- **Six tabs:** do not release Water before Training merges.
- **Merge conflicts:** three branches edit the tab bar, Today, schema and sync rules. Keep each edit to a few added lines.
- **Offline goal on two devices:** the latest change wins for the day, judged by each phone's clock.
- **Reminders and other devices:** a phone does not know about drinks logged elsewhere until it opens and syncs.
- **New dependency:** follow the organization's registry rule when installing `expo-notifications`. The project itself does not configure a registry.

## Branch considerations

`feat/water-tracking` still equals `origin/main` at 1509634, checked on 2026-12-26, with only this spec folder uncommitted. The branch suits the scope, so no change is recommended. Steps 1 to 4 can be reviewed independently of Training, but release waits for it. The schema changes only add objects, so nothing existing breaks.
