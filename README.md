# PrTracker

A simple gym tracker for iOS and Android: log workouts and body weight, spot personal records, and let personal trainers send plans to their clients.

Built with Expo (React Native) + TypeScript. See [docs/tech-stack-plan.md](docs/tech-stack-plan.md) for the full plan.

## New developer setup

### 1. Access
Ask the project owner for:
- **GitHub:** collaborator access to this repo.
- **Supabase:** an invite to the organization (Organization settings → Team), with the **Developer** role. You only need it to work with the hosted project (steps 5–6); local development needs no account.
- **PowerSync Cloud:** an invite, once the hosted instance exists.

Nobody needs to send you keys or passwords for steps 2–5.

### 2. Tools
- Node.js (we use 24) and npm.
- Xcode for iOS, Android Studio for Android.
- Supabase CLI and a Docker engine (we use Colima):

```bash
brew install supabase/tap/supabase colima docker docker-compose
```

### 3. Install

```bash
npm install
```

This also downloads the Switzer font (`scripts/fetch-fonts.sh`) and copies PowerSync's web worker files into `public/@powersync`.

iOS and Android need a development build, because the fonts and the native glass are compiled in. Build it once, and again after adding a library with native code:

```bash
npx expo run:ios --no-bundler
```

```bash
npx expo run:android --no-bundler
```

### 4. Run everything locally (the usual way to work)
The database, sign-in and sync all run on your Mac in Docker, with every migration applied. Nothing you do touches the hosted project.

```bash
colima start --cpu 4 --memory 6
```

```bash
supabase start
```

```bash
./scripts/powersync-local.sh
```

```bash
./scripts/dev-local-supabase.sh --ios
```

Use `--web` for the browser. Android also needs `adb reverse tcp:54321 tcp:54321` and `adb reverse tcp:8080 tcp:8080`. More in [docs/auth.md](docs/auth.md) and [docs/sync.md](docs/sync.md).

### 5. Run against the hosted project (optional)
Copy `.env.example` to `.env.local` (git-ignored) and fill in:
- `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase dashboard → Project Settings → API Keys. Both are public: they're built into the app.
- `EXPO_PUBLIC_POWERSYNC_URL`: PowerSync dashboard → the instance → Connect. Leave it out and the app keeps data on the phone only.

Then `npx expo start`.

### 6. Push changes to the hosted project
Applying migrations or deploying functions to hosted needs `supabase login` (your own account) and `supabase link`, which asks for the **database password**. Supabase can't show it again after it's set, so ask the project owner to share it through a password manager. Don't reset it in the dashboard: that replaces everyone's copy. Steps for migrations are in [docs/database.md](docs/database.md), and for the `delete-account` function in [docs/auth.md](docs/auth.md).

### Secrets
These never go into the repo, the app, or a chat message:
- the Supabase secret / `service_role` key
- the database password
- the `powersync_role` password

### Before opening a PR

```bash
npx tsc --noEmit
```

```bash
npx expo lint
```

```bash
supabase test db
```

`tsc` needs the dev server to have run once first, so Uniwind generates `src/uniwind-types.d.ts`. If you changed who can see what, also run `./scripts/test-sync-streams.py` ([docs/sync.md](docs/sync.md)).

### Configuration

Copy `.env.example` to `.env.local` and supply the Supabase project URL and publishable key. Enable anonymous sign-ins in Supabase Auth. PowerSync is optional and enables cloud sync when its service URL is set. See [sign-in](docs/auth.md) and [offline sync](docs/sync.md) for backend setup.

For a local visual preview without a backend, set `EXPO_PUBLIC_LOCAL_PREVIEW=1` in your shell before starting Expo for web. This development-only mode uses a separate browser database and disables cloud sync and account deletion. Remove the flag to use normal sign-in.

## Docs
- [Tech stack plan](docs/tech-stack-plan.md)
- [UI resources](docs/ui-resources.md): fonts, icons, components, glass, licenses, test status
- [Design tokens](docs/design-tokens.md): colors, type scale, icon list
- [Database](docs/database.md): tables, security rules, running and testing Supabase locally
- [Water](docs/water.md): drinks, goal, trend and reminders, and the release order
- [Sign-in and accounts](docs/auth.md): guest sign-in, account deletion, running the app against local Supabase
- [Body weight](docs/body-weight.md): the Progress screen, units, how the averages are calculated
- [Training and exercises](docs/exercises.md): the exercise library, logging sets, progress
- [Offline sync](docs/sync.md): the on-device database, PowerSync, who sees what, running sync locally, connecting the hosted project

## Design Lab
Dev builds have a Design Lab (Profile → *Open Design Lab*) that shows every UI resource on one screen, for checking iOS and Android side by side.
