# PrTracker

A simple gym tracker for iOS and Android: log workouts and body weight, spot personal records, and let personal trainers send plans to their clients.

Built with Expo (React Native) + TypeScript. See [docs/tech-stack-plan.md](docs/tech-stack-plan.md) for the full plan.

## Setup

```bash
npm install          # also downloads the Switzer font (scripts/fetch-fonts.sh)
npx expo start       # dev server; press w for web, i for iOS, a for Android
```

- **iOS / Android** need a development build, because the fonts and the native glass are compiled in: `npx expo run:ios` / `npx expo run:android`.
- **TypeScript:** run the dev server once first, so Uniwind generates `src/uniwind-types.d.ts`. Then run `npx tsc --noEmit`.

### Configuration

Copy `.env.example` to `.env.local` and supply the Supabase project URL and publishable key. Enable anonymous sign-ins in Supabase Auth. PowerSync is optional and enables cloud sync when its service URL is set. See [sign-in](docs/auth.md) and [offline sync](docs/sync.md) for backend setup.

For a local visual preview without a backend, set `EXPO_PUBLIC_LOCAL_PREVIEW=1` in your shell before starting Expo for web. This development-only mode uses a separate browser database and disables cloud sync and account deletion. Remove the flag to use normal sign-in.

## Docs
- [Tech stack plan](docs/tech-stack-plan.md)
- [UI resources](docs/ui-resources.md): fonts, icons, components, glass, licenses, test status
- [Design tokens](docs/design-tokens.md): colors, type scale, icon list
- [Database](docs/database.md): tables, security rules, running and testing Supabase locally
- [Sign-in and accounts](docs/auth.md): guest sign-in, account deletion, running the app against local Supabase
- [Body weight](docs/body-weight.md): the Progress screen, units, how the averages are calculated
- [Offline sync](docs/sync.md): the on-device database, PowerSync, who sees what, running sync locally, connecting the hosted project

## Design Lab
Dev builds have a Design Lab (Profile → *Open Design Lab*) that shows every UI resource on one screen, for checking iOS and Android side by side.
