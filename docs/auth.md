# Sign-in and accounts

## How sign-in works

- **First launch:** the app creates an **anonymous (guest) account** with `supabase.auth.signInAnonymously()`. There's no form, and the user can start logging right away. It's a real Supabase user (`is_anonymous = true`) with a profile, and the security rules treat it like any signed-in user.
- **Later launches:** the saved session is reused (AsyncStorage on iOS and Android, localStorage on web), online or offline. Tokens refresh automatically while the app is in the foreground.
- **The first launch needs signal to create an account.** While sign-in is pending or has failed, the startup screen offers the device exercise library. Shared exercises and personal definitions can be browsed, created, edited and shared without an account or network. The guest workout workspace also supports local templates and sessions without a signed-in owner.
- **Later (not built yet):** linking Apple, Google or email to the guest account. Linking keeps the same user ID, so no data has to move.

Code:
- `src/lib/supabase.ts`: the single Supabase client, with session storage and auto-refresh.
- `src/lib/database.types.ts`: types generated from the database. Run `npm run db:types` after changing a migration.
- `src/features/auth/auth-provider.tsx`: `AuthProvider`, `useAuth()` and `useSession()`.
- `src/features/auth/startup-error.tsx`: the screen shown when the first sign-in fails.
- `src/app/_layout.tsx`: offers the pre-session library while account setup is pending.

## Deleting an account

The App Store requires that people can delete their account inside the app. It's in **Profile → Account → Delete account**, with a confirmation dialog.

The app can't delete users through the API: the security rules forbid it. So it calls the Edge Function `supabase/functions/delete-account`, which:
1. Checks the caller's session with Supabase Auth (`GET /auth/v1/user`). Missing or forged tokens get `401`.
2. Deletes that user with the server key (`DELETE /auth/v1/admin/users/:id`). The database then deletes everything the user owns: profile, exercises, plans, workouts, sets, body weights, trainer links and sent plans.

The server key exists only inside Supabase; the app never has it. The function has no dependencies (plain `fetch`). Its `verify_jwt` setting is off because step 1 already verifies the caller.

After confirmed deletion the app hides account screens and purges that owner's local log and recovery records before starting a new guest account. Device-wide exercise definitions remain. Unclassified pending transactions block cleanup rather than being silently discarded; startup retries the pending cleanup.

Guest workouts stay in a separate device scope. After sign-in, the association prompt offers an explicit choice to associate them with that account or keep them on the device; a changed guest revision requires a fresh choice. Account transitions serialize preservation, disconnection and initialization. Device definitions remain visible across account changes; personal log data is scoped to its owner. A queued transaction from a previous owner blocks cache clearing and account initialization until it can be recovered safely.

## Running against the local Supabase

`.env.local` points the app at the hosted project. To test against the local stack instead (no test accounts on the hosted project):

```bash
supabase start
```

```bash
supabase functions serve
```

```bash
./scripts/powersync-local.sh
```

```bash
./scripts/dev-local-supabase.sh --web
```

`--ios` works the same way. On Android, also run `adb reverse tcp:54321 tcp:54321` and `adb reverse tcp:8080 tcp:8080`. PowerSync is optional here: see [sync.md](sync.md).

The script writes a temporary `.env.development.local` with the local URL and key, and deletes it when it stops. In development, Expo applies `.env` files on top of shell variables, and that file is the one that wins.

## Deploying the function

```bash
supabase functions deploy delete-account
```

Run it from the project folder. It uses the CLI login and the linked project.
