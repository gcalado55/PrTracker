# PrTracker — Tech Stack & Architecture Plan

## Context
PrTracker (working name) is a new mobile app for iOS and Android that does three things:
- logs gym sessions: training plans such as "Monday Chest", with exercises, sets, reps and weight
- tracks body weight
- lets personal trainers build schedules and send them to clients, who add them to their own training

Goals: as simple and intuitive as possible, a clean Liquid Glass-style design, and it must work in gyms with bad signal.

Decisions you made:
- Language: TypeScript.
- **Look: as close as possible on iOS and Android.** One design system, one icon set, one font, and our own tab bar and headers.
- Offline-first: every set is saved on the phone first and synced later.
- Trainer features: in the same mobile app, free in v1.

There's no existing code. This is a greenfield project.

**React Native + Expo and iOS quality:**
- React Native draws real native views. It doesn't use a web view.
- Expo supports Apple's real Liquid Glass material (`expo-glass-effect`).
- To make both platforms look the same, we draw the **app chrome ourselves**: tab bar, headers, cards. We don't use the system tab bar, which looks different on each OS.
- The glass *material* inside those components is Apple's real Liquid Glass on iOS 26. On Android, and on iOS versions before 26, it's a matched frosted-glass effect (`expo-blur` + tint + edge highlight).
- Shapes, spacing, icons, fonts and colors are identical on both. Only the light refraction of real Liquid Glass is iOS-exclusive, and the Android version is tuned to look as close as possible.

---

## Recommended stack

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** (strict) everywhere: app, backend functions, shared types | One language, types shared end to end |
| App framework | **React Native via Expo** (latest SDK, New Architecture) | One codebase for iOS and Android, managed builds |
| Navigation | **Expo Router** (file-based), native stack for screens, **custom glass tab bar and headers** | Same look on both platforms, deep links for invites |
| Glass | `<Glass>` wrapper: `expo-glass-effect` on iOS 26; **`expo-blur`** + tint + edge highlight on Android and older iOS (Skia can't blur React Native views behind it) | One component and one API, as close a look as possible |
| Styling | **Uniwind** (Tailwind v4 for React Native; replaced NativeWind during the Phase 0 spike) with CSS-variable theme tokens, light and dark | Uses the same token names that tweakcn and shadcn use |
| Components | **React Native Reusables** (shadcn/ui ported to React Native) | We draw every component ourselves, so it looks identical on both platforms. We own the code |
| Icons | **Phosphor Icons** (`phosphor-react-native`) | The same icons on both platforms; six weights including fill and duotone; MIT license |
| Fonts | **Fontshare** fonts for everything: one display face and one text face, or a single family | Identical typography on both platforms |
| Animation / gestures / feel | `react-native-reanimated`, `react-native-gesture-handler`, `expo-haptics` | Smooth swipes such as swipe-to-complete a set, plus haptics when a set is done |
| Charts | `victory-native` (Skia) | Fast weight and PR charts (Skia gets added in Phase 3) |
| Local database | **SQLite on device** through **PowerSync**, with **Drizzle ORM** for typed queries | Offline-first: the UI only reads and writes local SQLite |
| Sync | **PowerSync** ↔ Supabase Postgres | A proven Postgres↔SQLite sync, with sync rules per user, trainer and client |
| Backend | **Supabase**: Postgres, Auth, Row Level Security, Edge Functions (Deno/TS), Storage | Relational data fits trainer↔client↔plan, and security is enforced in the DB |
| Auth | Supabase Auth: **Sign in with Apple**, Google, email OTP; **anonymous sign-in first**, linked to a real account later | No friction on first launch. Apple sign-in is required by the App Store once social login exists |
| UI-only state | `zustand` for active-workout state (timer, current set) | Small and simple |
| Validation | `zod` | Validates forms and Edge Function payloads |
| Push notifications | `expo-notifications` + Expo Push Service, sent from a Supabase Edge Function | "Your trainer sent you a new plan" |
| Build / release | **EAS Build, EAS Submit, EAS Update** (OTA JS updates) | Store builds and submission without managing Xcode signing by hand |
| Monitoring | Sentry (`@sentry/react-native`) | Crash reports from day one |
| Testing | Jest + React Native Testing Library, **Maestro** (end-to-end and screenshots), pgTAP / SQL tests for RLS | Covers sync, permissions, the logging flow, and visual consistency |
| CI | GitHub Actions: typecheck, lint, tests, then EAS build on tags | |
| Packages | **npm**, installed with `npx expo install`. The repo's `.npmrc` sets `omit-lockfile-registry-resolved=true`, so `package-lock.json` holds no registry URLs. Each developer's own npm config decides which registry is used | Nothing machine-specific is committed |

**Repo:** a single repo, no monorepo tooling needed.
```
prtracker/
  src/
    app/               # Expo Router screens
      (tabs)/today, training, progress, profile
      exercise/        # details, create, edit, archived
      workout/[id].tsx # live workout logger
      plan/[id].tsx    # plan editor
      invite/[code].tsx # deep link: trainer invite
      (dev)/lab.tsx    # Design Lab (dev builds only)
    db/                # Drizzle schema (local), PowerSync setup, queries
    features/          # workout, plans, weight, trainer, prs
    ui/                # tokens, <Glass>, <Icon>, TabBar, Header, RN Reusables components
    lib/               # units (kg/lb), e1RM math, dates
  docs/ui-resources.md, docs/design-tokens.md
  supabase/
    migrations/        # SQL schema + RLS
    functions/         # Edge Functions: accept-invite, send-plan, push
    seed.sql           # global exercise library
  powersync/sync-rules.yaml
```

---

## UI resources and how each is used
Current details, licenses and test status: [ui-resources.md](ui-resources.md).
**Rule:** one design system on both platforms. We draw all the chrome ourselves. The only platform difference is inside `<Glass>`: real Liquid Glass on iOS 26, `expo-blur` frosted glass everywhere else.

| Resource | How we use it |
|---|---|
| **tweakcn** | Design the palette, radius and shadows here, in light and dark. Export the colors as **HSL or hex**, not oklch, because React Native can't read oklch. Paste them into `global.css`. React Native Reusables uses the same variable names (`--background`, `--primary`…). |
| **Fontshare** | Used for all text. Pick a family with good tabular figures so weight and rep numbers don't jump around. Embed it at build time with the `expo-font` config plugin. Record each font's license in the docs. |
| **Phosphor Icons** | Same icons on iOS and Android, MIT license. It has fitness icons such as `Barbell`, `Timer`, `Scales` and `Trophy`, which works for PRs. Regular weight for idle tabs, Fill for the active tab. Always imported through our `<Icon>` wrapper. |
| **React Native Reusables** | The component library: the shadcn/ui component set and API, ported to React Native and Uniwind. Copy-paste ownership, and it looks identical on both platforms. Logging uses a **compact set grid** (`Set · kg · reps · ✓`), and the PR history uses the same row pattern (React Native Reusables has no Table). |

**Documenting the resources:** write `docs/ui-resources.md` with one entry per resource:
- what it's for and where it's used in the app
- iOS / Android support
- license (including commercial use in an app)
- how it's integrated (package or file path)
- test status

Also write `docs/design-tokens.md` with the tweakcn export, a link to the saved tweakcn theme, the type scale, and the icon list (each Phosphor icon name and what it means in the app).

**Testing the resources: a "Design Lab" screen** (`app/(dev)/lab.tsx`, only in dev builds) shows:
- the font type scale, including tabular-number checks with changing weights and reps
- every Phosphor icon we use, in Regular and Fill
- the token swatches in light and dark mode
- `<Glass>` over a photo and over a scrolling list, to compare iOS real glass with the fallback glass
- each React Native Reusables component we adopt
- the custom tab bar and header
- a prototype of the set grid

We check it on the iOS 26 simulator, iOS 18 (fallback path), and an Android emulator. A Maestro flow captures the same screenshots on each platform, so the two can be compared side by side and visual regressions show up when the theme changes.

---

## Data model (Postgres, mirrored to SQLite on the device)
- All IDs are **UUIDs generated on the device**, so rows can be created offline.
- Weights are stored in **kg** as numbers and converted to lb only for display.

- `profiles`: id (= auth user), display_name, unit_pref (kg/lb), is_trainer, push_token
- `exercises`: id, owner_id (null = global library), name, muscle_group, equipment, kind (weight_reps | bodyweight | time | distance)
- `plans`: id, owner_id, name ("Monday Chest"), notes, weekday(s) optional, source_assignment_id (set when copied from a trainer)
- `plan_exercises`: id, plan_id, exercise_id, position, target_sets, target_reps, target_weight, rest_seconds, notes
- `workouts`: id, user_id, plan_id (nullable), started_at, ended_at, origin (workout | exercise), notes
- `workout_sets`: id, workout_id, exercise_id, position, reps, weight_kg, rpe, is_warmup, completed_at
- `body_weights`: id, user_id, measured_at, weight_kg
- `trainer_clients`: id, trainer_id, client_id, status (invited | active | ended), invite_code
- `plan_assignments`: id, plan_id, trainer_id, client_id, message, status (pending | accepted | declined), sent_at
- **PRs are derived, not stored.** They're computed locally from `workout_sets`: best weight, best reps at a weight, best estimated 1RM (Epley). The app flags a PR live while you log. This is the app's signature moment.

**Security (RLS):**
- Users read and write only their own rows.
- A trainer can read a client's workouts and weights only while `trainer_clients.status = active`.
- A client can read plans assigned to them.
- PowerSync sync rules apply the same buckets, so each phone only downloads its own data.

---

## Key flows
1. **Log a workout (offline):**
   - Start from a plan or an empty workout.
   - Each exercise is prefilled with last time's weight and reps.
   - Tap to complete a set, which triggers haptics and an auto rest timer.
   - When a set is a PR, a PR badge appears.
   - Finish, then see a summary.
   - Everything is written to local SQLite and syncs when signal returns.
2. **Weight:** log a weight in one tap from the Progress tab. The chart shows raw weigh-ins plus a 7-day moving average.
3. **Trainer → client:**
   1. The trainer turns on "Trainer mode" in Profile.
   2. The trainer shares an invite link (deep link / universal link to `invite/[code]`).
   3. The client accepts through an Edge Function, which sets the link to `active`.
   4. The trainer builds a plan and taps **Send to client**, which creates a `plan_assignments` row and a push notification.
   5. The client sees it in an inbox and taps **Add to my plans**, which copies the plan into the client's own plans.
   - Because the client gets a copy, the client's history stays stable if the trainer edits the plan later.

**Navigation (tabs):** Today · Training · Progress · Profile. Training holds the Plans and Exercises pages; a Water tab is planned between Training and Progress. It's a custom floating glass tab bar with Phosphor icons, and it's the same on both platforms.

---

## Build phases
0. **UI resource spike (about 3–4 days):**
   - Set up the Expo project (done: Expo SDK 58, React Native 0.88), Uniwind, React Native Reusables, the tweakcn tokens, the Fontshare font, Phosphor and the `<Icon>` wrapper.
   - Build `<Glass>` (iOS real glass plus the `expo-blur` fallback), the custom tab bar and header, and the Design Lab.
   - Write `docs/ui-resources.md`.
   - Decide go / no-go on each resource before building features.
1. **Foundation:**
   - Create the Supabase project and schema with RLS.
   - Add anonymous auth plus Apple and Google sign-in.
   - Wire up PowerSync.
   - Build the tab shell.
2. **Core logger:**
   - Seed the exercise library.
   - Build plan create/edit.
   - Build the live workout screen with the rest timer and PR detection.
   - Build History.
3. **Weight & progress:** weight logging, weight chart, per-exercise progress charts, PR list.
4. **Trainer features:** trainer mode, invites, sending plans, client inbox, push notifications.
5. **Release:**
   - App icon and onboarding (three screens at most).
   - TestFlight and Play Internal Testing.
   - Store listings, privacy labels (body weight counts as health data), EAS Update channel.
6. **Later:** Apple Health / Health Connect weight sync, a paid trainer tier (RevenueCat), a web dashboard for trainers, a home-screen widget, a Watch app.

**Accounts and costs to set up:**
- Apple Developer: $99/yr
- Google Play Console: $25 one time
- Supabase: free tier, then Pro at $25/mo
- PowerSync: free tier
- Expo EAS: free tier at the start
- Sentry: free tier

---

## Verification (per phase)
- **UI spike:**
  - The Design Lab renders on iOS 26, iOS 18 and Android, in light and dark mode.
  - Side-by-side Maestro screenshots of iOS and Android match in layout, icons, fonts and colors. Only the glass material differs, and only slightly.
  - The custom font loads with no fallback flash.
  - Every resource's license is recorded in `docs/ui-resources.md`.
- Run on the **iOS 26 simulator** and an **Android emulator** after each phase.
- **Offline test:**
  1. Turn on airplane mode and log a full workout plus a weigh-in.
  2. Kill the app and reopen it. The data is still there.
  3. Turn the network back on. The rows appear in Supabase.
- **RLS tests** with `supabase test db`:
  - User A can't read user B's data.
  - A trainer can read a client's data only while the link is active.
- **Maestro E2E flows:** start workout → log sets → finish; trainer sends plan → client accepts.
- Unit tests for e1RM / PR detection and kg↔lb conversion.
