# Body weight

**Progress → Log / Trend.** Log a weigh-in in one tap; it's saved on the phone instantly (offline too) and syncs in the background ([sync.md](sync.md)).

## What the screen shows

Progress has two pages under its title: **Log** (first) and **Trend** (the chart). Swipe sideways to change page. Just above the tab bar, two thin lines (no text) show which page you're on: the current one is longer and lime, and you can tap a line to go to its page. Each page scrolls on its own, and the title stays put. Neither page has a glass container: both sit straight on the background, lined up with the title. Every single weigh-in is on its own screen, **Weigh-ins**.

The Log page, in the same order as Water's. **Weigh-ins**, in the header, opens every weigh-in.

- **This week**: only while there's a goal weight. The same tracker as on Water. Monday to Sunday. A lime check for each day with a weigh-in; a red X for a past day without one (only from your first weigh-in on, so a new user isn't marked for days before they started); today, until you weigh in, an hourglass; days still to come faded and empty. At the right, the streak: days in a row with a weigh-in. Today without one yet doesn't break it until the day is over.
- **The scale**: how far you are from the goal, at a glance. The goal weight is in the middle, at the top, with its number and a green line. Lighter is to the left and heavier to the right, so gaining comes from the left and losing from the right. It has no other numbers: at the ends of the dial they read as the lowest and highest weights logged.
  - The needle shows the last weigh-in, whichever day that was. The dial covers 10 kg (20 lb) on each side of the goal, or 20, 30, 40, 50 … when the starting or the last weight is further away. It counts the start so its reach stays the same on the way to the goal.
  - The lime arc runs from the end of the dial to the needle, and is full from the goal on. The needle's center turns lime once the goal is reached.
  - It swings to its place when Progress opens, a weight is logged or the goal changes, and then stays still. With Reduce Motion it appears there. It doesn't follow the phone's tilt: a needle that moves by itself would look like a change in weight.
  - Without a goal or a weigh-in it has no needle, and the text beside it says what to do.
- **Beside it:** the latest weigh-in, big; when it was ("Today, 08:12", "Yesterday, 21:40", then "2 days ago" … "60 days ago" in calendar days in the phone's time zone, then the date); the goal; and what's left, never "0.0" before then.
- **Set goal / Edit goal**: the target weight, within the same 20–500 kg limits as a weigh-in. Saved in `profiles.goal_weight_kg` with `profiles.goal_start_kg` (the latest weigh-in when the goal was set), so it syncs and follows the account. Both are set or cleared together. Editing keeps the start weight while the goal still points the same way; otherwise the journey restarts from today's weight. Removing asks first, because the start weight goes too.
- **Today's weight**: type it and tap the check (or press return). Accepts "82.5" and "82,5". Weighed now; picking another date/time comes later.
- **7-day average**: the average of every weigh-in in the last 7 days. Daily weight swings by 1–2 kg with water and food, so the average is the number to watch. Without a weigh-in in those days it says "Weigh in to see it".
- **vs last week**: this week's 7-day average minus the previous 7 days' average. Until both weeks have at least one weigh-in it says "Needs two weeks".
- **The estimate**, with a goal: "About 3 months at your recent pace (−0.2 kg a week)." The pace is the slope of a straight line through the last 4 weeks' weigh-ins, so daily swings average out. It needs at least 4 weigh-ins over at least a week; until then it says to keep logging. A pace slower than 0.05 kg a week, or the wrong way, gets "Your weight hasn’t been moving toward your goal over the last 4 weeks." Estimates past 2 years aren't shown. Under it, the start weight and the share of the way done since then, rounded down so it's never 100% before the goal is reached.

## Weigh-ins (the list)

**Progress → Log → Weigh-ins** pushes a screen with every weigh-in, grouped by month, straight on the background (no glass):

- **Years:** buttons at the top show one year at a time, the newest first. The end of a year has a button to the year before ("See 2025"); changing year goes back to the top. With only one year of weigh-ins there are no buttons.
- **Each month:** its average, and the change from the closest earlier month that has weigh-ins ("−0.5 kg vs Nov", or "vs Dec 2025" when it's from another year), then its latest 5 weigh-ins. **Show all 13** opens the rest (a month of 6 shows all 6 right away).
- **Each row:** the day, the weekday, the change since the weigh-in before it, and the weight. Changes are subtracted from the rounded numbers on screen (`formatWeightDifference`), so they always add up. They're grey with a sign, never green or red: whether up is good depends on the goal.
- **Tap a row** to see the time, what the change is measured from ("−1.9 kg since Thu, 17 Dec"), and **Delete**, which asks first. One row is open at a time.

## The chart

The Trend page: a line chart of every weigh-in. The line, the average above it and the latest body weight are lime (dark lime in light mode). With a goal set, a dashed lime line marks it, labelled "Goal 86.0 kg"; the value range still follows the weigh-ins. A goal near them (within 40% of their range past either end) widens the range to sit at its value; a goal further away is pinned to the top or bottom edge with a small arrow pointing its way, so the line keeps the chart's height.

- **The dates** above the chart: it opens on the last 30 days. Tapping the dates opens a calendar: tap the first day, then the last (the same day twice for one day). Quick picks: 1, 3 and 6 months, 1 and 2 years, all ending today; the one that matches the picked days is lime. No day after today, and **at most 2 years**: once the first day is tapped, days more than two years away are greyed out.
- **What one point is** follows from the range's length, the average of that day's, week's (Monday to Sunday) or month's weigh-ins:

  | Range | One point |
  |---|---|
  | up to 62 days | a day |
  | up to a year | a week |
  | up to 2 years | a month |

- **‹ ›** move the range one length back or forward (a range of whole months moves by months, anything else by its number of days). Moving forward never goes past today: the range then ends today instead. "Older" turns off when there's nothing before the range; "Newer" when it already ends today.
- **Touch and drag** the chart to read one point: its value, what it covers ("Week of 1 Dec"), and how many weigh-ins it averages. There's a light haptic tick per point. Letting go shows the window's average again. Dragging sideways on the chart never changes page; dragging up or down on it scrolls the page.
- Days with no weigh-in are gaps along the time axis, not squeezed out, so the slope stays honest.
- **Under the chart, two rows of two big tiles:** **Change** (first to last point), **Per week** (that change spread over the weeks between the first and last point: how fast weight is moving; "–" until the points are a week apart), **Lowest** and **Highest** (single weigh-ins in the window). Per week replaced the weigh-in count, which said little about progress.
- All dates are in the phone's local time.

The chart is drawn with `react-native-svg` (already in the app), not the Skia / victory-native set from the original plan. One line chart didn't justify a new native library and a rebuild. Revisit that if the charts get heavier (per-exercise progress, thousands of points with animation). Its look follows BKLit UI's line chart; the curve comes from `d3-shape` (plain JavaScript, no rebuild). See the style guide's "Chart" pattern.

## Test data

To fill a **local** account with about two years of realistic weigh-ins (a cut, a plateau, a small regain, a second cut, a three-week holiday gap, heavier Mondays):

```bash
./scripts/seed-weigh-ins.py 54c96c32
```

- Pass the user's id, or its first characters: Profile → Account ID.
- It only talks to the local Supabase container (`supabase_db_PrTracker`), never the hosted project. PowerSync syncs the rows to the phone in a few seconds.
- Running it again adds nothing. Days that already have a weigh-in, and today, are left alone.
- `--remove` deletes exactly the rows it added.

## Units

- Everything is stored in **kg** (`body_weights.weight_kg`). Pounds are only for display.
- **Profile → Units** switches kg / lb (the goal is stored in kg too). It's saved in `profiles.unit_pref` and syncs, so it follows the account. Until the profile has synced to the phone, the switch is disabled and kg is shown.
- Pounds are converted with the exact definition (1 lb = 0.45359237 kg) and stored rounded to the gram, so 180 lb is saved as 81.647 kg and shows as 180.0 lb again.
- The database accepts 20–500 kg; the form checks the same range in the user's unit before saving.

## Code

| File | What it does |
|---|---|
| `src/app/(tabs)/progress.tsx` | The Progress tab: the Log and Trend pages (`PagedScreen` in `src/components/screen.tsx`). |
| `src/features/weight/weight-log.tsx` | The Log page, and the form to log a weight. |
| `src/features/weight/weight-scale.tsx` | The scale and its needle. |
| `src/components/goal-summary.tsx` | The drawing, big number, what's left and goal button, shared with Water. |
| `src/components/week-tracker.tsx` | The week with a circle per day, shared with Water. |
| `src/features/weight/goal-dialog.tsx` | Set, change or remove the goal. |
| `src/features/weight/log-insights.ts` | The week's days, the streak, the 4-week pace, goal progress, the scale's needle and the time estimate. Test: `node scripts/test-weight-goal.mts`. |
| `src/features/weight/use-goal-weight.ts` | Reads and saves the goal on the profile. |
| `supabase/migrations/20261220120000_goal_weight.sql` | The goal columns. |
| `src/features/weight/weight-trend.tsx` | The Trend page: the dates and arrows, the touched point, the stat tiles (`Stat`, also used on Log). |
| `src/features/weight/range-picker.tsx` | The calendar for picking the chart's dates. |
| `src/app/weigh-ins.tsx` | The Weigh-ins screen (every weigh-in, by month, one year at a time). |
| `src/features/weight/use-weigh-ins.ts` | Reads weigh-ins (newest first), adds and deletes; `summarize()` computes the latest / 7-day average / weekly change. `useWeighInHistory()` reads all of them, oldest first for the chart or newest first for the list. `removeWeighIn()` deletes one. |
| `src/features/weight/periods.ts` | Date ranges (moving them, the 2-year limit), grouping by day / week / month, per-range stats, date labels. |
| `src/features/weight/weight-chart.tsx` | The SVG line chart and touch-to-read. |
| `scripts/seed-weigh-ins.py` | Local test data (see above). |
| `src/features/weight/use-weight-unit.ts` | The user's unit from the profile, and changing it. |
| `src/features/weight/weigh-in-list.tsx` | The Weigh-ins list by month. Its layout is shared: `src/components/month-history.tsx`. |
| `src/features/weight/weigh-in-months.ts` | Groups weigh-ins into months with averages. Test: `node scripts/test-weigh-in-months.mts`. |
| `src/features/weight/units-card.tsx` | Profile → Units. |
| `src/lib/units.ts` | kg ↔ lb conversion, formatting, parsing what the user types. |
| `src/db/time.ts` | Timestamps in the local database (ISO text) and parsing them safely on Hermes. |
