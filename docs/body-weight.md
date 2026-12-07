# Body weight

**Progress → Body weight.** Log a weigh-in in one tap; it's saved on the phone instantly (offline too) and syncs in the background ([sync.md](sync.md)).

## What the screen shows

- **Latest weigh-in**, big, with when it was taken ("Today, 08:12", "Yesterday, 21:40", "Mon, 1 Dec").
- **7-day average**: the average of every weigh-in in the last 7 days. Daily weight swings by 1–2 kg with water and food, so the average is the number to watch.
- **vs last week**: this week's 7-day average minus the previous 7 days' average. Shows "–" until both weeks have at least one weigh-in.
- **Log**: type the weight and tap Log (or press return). Accepts "82.5" and "82,5". Weighed now; picking another date/time comes later.
- **History**: the latest 30 weigh-ins, each deletable after a confirmation.

The chart (raw weigh-ins plus the moving average) comes in Phase 3, with Skia charts.

## Units

- Everything is stored in **kg** (`body_weights.weight_kg`). Pounds are only for display.
- **Profile → Units** switches kg / lb. It's saved in `profiles.unit_pref` and syncs, so it follows the account. Until the profile has synced to the phone, the switch is disabled and kg is shown.
- Pounds are converted with the exact definition (1 lb = 0.45359237 kg) and stored rounded to the gram, so 180 lb is saved as 81.647 kg and shows as 180.0 lb again.
- The database accepts 20–500 kg; the form checks the same range in the user's unit before saving.

## Code

| File | What it does |
|---|---|
| `src/app/(tabs)/progress.tsx` | The screen. |
| `src/features/weight/use-weigh-ins.ts` | Reads weigh-ins (newest first), adds and deletes; `summarize()` computes the latest / 7-day average / weekly change. |
| `src/features/weight/use-weight-unit.ts` | The user's unit from the profile, and changing it. |
| `src/features/weight/weight-card.tsx` / `weigh-in-list.tsx` | The summary + log form, and the history list. |
| `src/features/weight/units-card.tsx` | Profile → Units. |
| `src/lib/units.ts` | kg ↔ lb conversion, formatting, parsing what the user types. |
| `src/db/time.ts` | Timestamps in the local database (ISO text) and parsing them safely on Hermes. |
