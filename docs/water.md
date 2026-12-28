# Water

**Water → Log / Trend**, and a card on **Today**. Log a drink in one tap; it's saved on the phone instantly (offline too) and syncs in the background ([sync.md](sync.md)). Water is private: a linked trainer or client never sees it.

> **Release order:** the hosted migration first, then the sync streams, then the app. See [Releasing it](#releasing-it).

## What the screens show

**Today** has one card: the day's total, the goal with a bar, and a button for the smaller quick amount. It's always about today, whichever day is picked above it. Tapping the rest of the card opens Water on Log.

**Log** is about one day.

- **The shown day** is at the top, with ‹ › to move, never past today.
- **The week** shows under it only while there's a goal. Tap a day to show it; ‹ › then move by a week and keep the weekday. Without a goal they move by a day. Each day shows whether something was logged, with the same tracker as on Progress (`WeekTracker`), and how much:
  - **Logged:** a ring filled to the share of that day's goal, a check once it's reached, or a drop if the day had no goal.
  - **Nothing logged:** a red cross, or an hourglass for today. Days before the first drink ever logged stay blank.
- **The glass** fills up to the goal and stays full above it. Beside it: the total, the percentage and what's left.
  - **It tilts with the phone:** the surface stays level in the world, up to 30°, with a light slosh. It never changes how much water the glass holds. Still on the web, and with Reduce Motion or Battery Saver on.
- **Goal:** Set goal or Edit goal, beside the glass, only for today. 500 to 10,000 ml. The form starts at 2,000 ml or 64 fl oz. A new goal counts from today; earlier days keep the goal they had. Removing it asks first.
- **Adding:** two quick amounts (250 and 500 ml, or 8 and 16 fl oz) and any other amount from 10 to 3,000 ml. On an earlier day, adding asks for the time.
- **Undo** removes the drink added last. It has no timer: it's there until another drink is added, another day is shown, or Water is left.
- **Reminders:** see below.

**History** (in the header) lists a month at a time, newest day first. Tap a day to see its drinks, and a drink to change or delete it.

**Trend** shows a week, month or year. A bar is a day's total; in a year, a month's average over the days with a drink. The dashed line is the goal that applied at the time. Touch and drag to read a bar. Today's bar is an outline until its goal is reached, because the day isn't over.

- **Average:** over the days with a drink, leaving out today until it's over.
- **Goal days:** finished days with a goal, from the first drink ever logged. Today counts once it reaches its goal.

## Reminders

Off until you turn them on in **Water → Log → Reminders**. Only then does the app ask for notification permission. You choose the first and last time and 1 to 4 hours between them, up to 15 a day.

- They stop for the day once the goal is reached, and come back if a deleted drink takes the total below it.
- None comes within 30 minutes after a drink.
- Today's say how much is left. Later days say the full goal, because nothing is logged yet.
- Tapping one opens Water on Log, today.
- **Only the newest one stays on screen on Android.** The system groups two or more by itself, and a tapped group doesn't open Water. `modules/water-reminders`, a small Android module, removes the older ones, also with the app closed.
- **Old ones are cleared when the app is open:** those from another day, from before the last drink, or once the goal is reached.
- **If notifications are off**, or only the "Water reminders" category on Android, Reminders says so and opens the right settings page.
- **The settings stay on the phone**, per account, so two phones don't both remind you. Deleting the account or switching accounts removes the old account's reminders.
- **They need no server and no signal.** The phone holds up to 60 at a time: at least the next three days at 15 a day, longer with fewer. The list is renewed whenever the app is open.
- **A drink logged on another device** counts only after this phone opens the app and syncs.
- **Android needs a second permission for exact times**, "Alarms & reminders" (`SCHEDULE_EXACT_ALARM`). Recent Android versions start with it off, and it can only be allowed on a system page, so **Allow exact times** appears under Reminders once notifications are on. Without it, reminders still come, but up to an hour late while the phone is idle.
- **Taking that permission away on Android stops the waiting reminders** until the app is opened again, because Android cancels them. The app sets them again at every start.
- **Don't switch to `USE_EXACT_ALARM`.** It needs no question, but Google Play only accepts it from apps such as alarm clocks and calendars.
- **iPhone hides waiting reminders while notifications are off**, so ones that are out of date can only be cleared once notifications are on and the app has been opened.
- The web version has none.
- **After a time zone change**, the app restarts itself the next time it comes to the front (`src/lib/time-zone.ts`). `Date` keeps the zone the app started with, so without a restart the days and reminders would stay on the old one.

## Units

- Everything is stored in **millilitres**. US fluid ounces (1 fl oz = 29.5735295625 ml) are only for display.
- **Profile → Units** switches ml / fl oz, saved in `profiles.volume_unit`. Until someone chooses, it follows the weight unit: ml with kg, fl oz with lb.

## Large text

From the text size where screen titles stack (`STACK_HEADER_SCALE`), rows become columns (`useLargeText()`). The big total and the input fields stop growing where they still fit, and the forms scroll (`FormDialogContent`).

## Code

| File | What it does |
|---|---|
| `src/app/(tabs)/water.tsx` | The Water tab: the Log and Trend pages. |
| `src/app/drinks.tsx` | Water's History. |
| `src/features/water/water-card.tsx` | The card on Today. |
| `src/features/water/water-log.tsx` | Log. Uses `water-visual.tsx` (the glass), `quick-add.tsx`, `week-picker.tsx` and `water-goal-dialog.tsx`. |
| `src/features/water/water-visual.tsx` / `water-tilt.ts` | The glass and its motion sensor, and the math of the tilted surface. The sensor (`useAnimatedSensor`, gravity) runs only while the glass can be seen and has water in it. |
| `src/features/water/water-trend.tsx` / `water-chart.tsx` | Trend, and its bar graph (`react-native-svg`). |
| `src/features/water/drink-list.tsx` / `entry-dialog.tsx` | The days with their drinks, and the form to change one. |
| `src/features/water/water-model.ts` | Days, periods, goal history, totals and averages. No React, no database. |
| `src/features/water/use-water.ts` | Reads and writes drinks and goals; the clock that moves on at midnight. |
| `src/features/water/reminder-schedule.ts` | Which reminders should be waiting, and what to change. No React, no phone. |
| `src/features/water/reminder-host.tsx` | Mounted once for the whole app: keeps the schedule right and handles taps. |
| `src/features/water/reminders.ts` / `reminders.web.ts` | Talks to the phone (`expo-notifications`). Only touches notifications whose id starts with `water:`. |
| `src/features/water/reminder-settings.tsx` / `reminder-store.ts` / `reminder-permission.ts` | The form, the saved settings, and the two permissions. |
| `modules/water-reminders` | Android only: keeps just the newest reminder on screen. Its receiver replaces the one of `expo-notifications`. |
| `src/lib/time-zone.ts` | Restarts the app after a time zone change. For the whole app, not only Water. |
| `src/lib/volume.ts` | ml ↔ fl oz, formatting, parsing and limits. |

## Tests

```bash
node scripts/test-water.mts
```

```bash
node scripts/test-water-reminders.mts
```

Run both again with `TZ=America/New_York` in front to cover daylight saving. The security rules are in `supabase/tests/database/05_water.test.sql`, and `./scripts/test-sync-streams.py` checks that no drink or goal reaches anyone else.

Reminders need a development build (`npx expo run:ios` or `run:android`), because Expo Go doesn't include this app's notification setup.

## Releasing it

1. Apply `supabase/migrations/20261227100000_water_tracking.sql` to the hosted project ([database.md](database.md)). Training's migrations have earlier and later dates (`20261227090000`, `20261227110000`). They don't depend on this one, but if the later one is already there, `supabase db push` asks for `--include-all`.
2. Deploy `powersync/sync-config.yaml` ([sync.md](sync.md)).
3. Only then release the app, as a **new build**: `expo-notifications` is native code, so an over-the-air update isn't enough.

Skipping 1 or 2 is not harmless: the app keeps retrying the drinks it can't upload, and every later change from that phone waits behind them.
