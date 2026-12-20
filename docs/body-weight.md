# Body weight

**Progress → Body weight.** Log a weigh-in in one tap; it's saved on the phone instantly (offline too) and syncs in the background ([sync.md](sync.md)).

## What the screen shows

- **The body weight summary stays in view**: the title and the summary don't move, and the history list scrolls below them. Dragging on the summary scrolls the history too. The summary has no glass container; it sits straight on the background, lined up with the title.
- **Latest weigh-in**, big, with how long ago it was taken: "Today, 08:12", "Yesterday, 21:40", then "2 days ago" … "60 days ago" (calendar days, in the phone's time zone), then the date ("Mon, 1 Sep", "16 Dec 2025"). The **Trend** button beside it opens the chart (below).
- **7-day average**: the average of every weigh-in in the last 7 days. Daily weight swings by 1–2 kg with water and food, so the average is the number to watch.
- **vs last week**: this week's 7-day average minus the previous 7 days' average. Shows "–" until both weeks have at least one weigh-in.
- **Log**: type the weight and tap Log (or press return). Accepts "82.5" and "82,5". Weighed now; picking another date/time comes later.
- **History**: the latest 30 weigh-ins, each deletable after a confirmation. Rows always show the date ("Wed, 16 Dec"; "16 Dec 2025" for other years), never "Today" or "Yesterday": relative times belong to the card only.

## Trend (the chart)

**Progress → Body weight → Trend** pushes a screen with a line chart of every weigh-in.

- **Day / Week / Month / Year** sets what one point is: the average of that day's, week's (Monday to Sunday), month's or year's weigh-ins. Each shows a window of points that ends now:

  | Grouping | One point | Window |
  |---|---|---|
  | Day | a day | 30 days |
  | Week | a week | 26 weeks |
  | Month | a month | 12 months |
  | Year | a year | 5 years |

- **‹ ›** move one window back or forward. "Older" turns off when there's nothing before the window; "Newer" when you're at the present.
- **Touch and drag** the chart to read one point: its value, what it covers ("Week of 1 Dec"), and how many weigh-ins it averages. There's a light haptic tick per point. Letting go shows the window's average again.
- Days with no weigh-in are gaps along the time axis, not squeezed out, so the slope stays honest.
- **Below the chart:** the change from the first to the last point, the number of weigh-ins, and the lowest and highest single weigh-in in the window.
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
- **Profile → Units** switches kg / lb. It's saved in `profiles.unit_pref` and syncs, so it follows the account. Until the profile has synced to the phone, the switch is disabled and kg is shown.
- Pounds are converted with the exact definition (1 lb = 0.45359237 kg) and stored rounded to the gram, so 180 lb is saved as 81.647 kg and shows as 180.0 lb again.
- The database accepts 20–500 kg; the form checks the same range in the user's unit before saving.

## Code

| File | What it does |
|---|---|
| `src/app/(tabs)/progress.tsx` | The screen. |
| `src/app/weight-history.tsx` | The Trend screen: grouping, paging, the touched point, the stats. |
| `src/features/weight/use-weigh-ins.ts` | Reads weigh-ins (newest first), adds and deletes; `summarize()` computes the latest / 7-day average / weekly change. `useWeighInHistory()` reads all of them, oldest first, for the chart. |
| `src/features/weight/periods.ts` | Grouping by day / week / month / year, the windows and paging, per-window stats, date labels. |
| `src/features/weight/weight-chart.tsx` | The SVG line chart and touch-to-read. |
| `scripts/seed-weigh-ins.py` | Local test data (see above). |
| `src/features/weight/use-weight-unit.ts` | The user's unit from the profile, and changing it. |
| `src/features/weight/weight-card.tsx` / `weigh-in-list.tsx` | The summary + log form, and the history list. |
| `src/features/weight/units-card.tsx` | Profile → Units. |
| `src/lib/units.ts` | kg ↔ lb conversion, formatting, parsing what the user types. |
| `src/db/time.ts` | Timestamps in the local database (ISO text) and parsing them safely on Hermes. |
