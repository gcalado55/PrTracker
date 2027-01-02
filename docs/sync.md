# Offline sync (PowerSync)

PrTracker uses a **SQLite database on the phone** for offline work. Personal exercise definitions are device-wide and personal exercise logs are local to the signed-in account. Neither is backed up to Supabase. Uninstalling the app or losing the device can lose this data; sharing a definition is not a backup of history.

**Local revision status:** account PowerSync is hard-paused in `src/db/connector.ts`, even when a URL and both `EXPO_PUBLIC_POWERSYNC_PRIVACY_COMPATIBLE=1` and `EXPO_PUBLIC_POWERSYNC_WORKOUTS_COMPATIBLE=1` are configured. Shared and unrelated account sync are unavailable in this build. Never use the existing legacy endpoint for this revision: it can download personal definitions and logs. The flags alone do not enable transport.

```
phone (SQLite) ── writes ──► Supabase API (RLS checks them) ──► Postgres
      ▲                                                            │
      └──── rows this user may see ◄── PowerSync Service ◄─────────┘ (logical replication)
```

- **Writes** go into the local database first. Personal exercises and personal logs use local-only tables; the old personal exercise RPC worker is retired. The generic uploader classifies a complete queued transaction before sending and keeps ambiguous operations queued for recovery.
- **Downloads** come from the PowerSync Service. It reads Postgres changes and sends each phone only the rows its **sync streams** allow.
- **Profile → Sync** shows the status: *Up to date*, *Syncing…*, or *Offline* with the number of changes waiting.

## Code

| File | What it does |
|---|---|
| `src/db/schema.ts` | The local tables (Drizzle), mirroring the Supabase tables. |
| `src/db/database.ts` / `database.web.ts` | Opens the database: op-sqlite on iOS/Android, WebAssembly SQLite in a worker on web. |
| `src/db/index.ts` | `db`: typed Drizzle queries on the local database. |
| `src/db/connector.ts` | Hands PowerSync the user's Supabase token; uploads queued changes to Supabase. |
| `src/db/sync-provider.tsx` | Preserves cache data before serialized account transitions and gates connection on a compatible endpoint. |
| `src/db/exercise-sync.ts` / `exercise-migration.ts` | Owner-transition coordination and private migration recovery. |
| `src/db/personal-exercise-logs.ts` | Owner-scoped local exercise log and legacy override operations. |
| `src/db/sync-card.tsx` | Profile → Sync status. Dev builds also show local row counts. |
| `src/db/time.ts` | Writing and parsing timestamps in the local database. |
| `powersync/sync-config.yaml` | The sync streams: which rows each user downloads. |
| `supabase/migrations/*_powersync_replication.sql` | The `powersync` publication and the `powersync_role` that PowerSync reads with. |

**Reading and writing in a screen:**

```tsx
import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery } from '@powersync/react';
import { desc } from 'drizzle-orm';
import { bodyWeights, db } from '@/db';
import { newId } from '@/db/ids';
import { toTimestamp } from '@/db/time';

const { data } = useQuery(toCompilableQuery(db.select().from(bodyWeights).orderBy(desc(bodyWeights.measured_at))));
await db.insert(bodyWeights).values({ id: newId(), user_id, measured_at: toTimestamp(new Date()), weight_kg: 82.5 });
```

`useQuery` re-runs by itself whenever the rows change, whether the change was local or synced.

## Rules worth knowing

- **IDs are made on the phone** (`newId()`, a UUID), so rows can be created offline.
- **Only text, integer and real exist locally.**
  - Timestamps are ISO text: `2026-12-06T18:30:00.000Z` when written on the phone, `2026-12-06T18:30:00.000000Z` when synced from Postgres. Both sort correctly as text. Read them with `parseTimestamp()` (`src/db/time.ts`): Hermes can't parse the 6-digit form.
  - Booleans are 0/1. Drizzle maps them back to `true`/`false`, and the uploader converts them for Postgres.
- **Postgres defaults only apply once a row reaches the server.** Set every column you read back when you insert. `created_at` and `updated_at` are left to the server.
- **Rejected or unclassifiable queued operations remain queued.** A mixed transaction is classified before any network request; no operation is acknowledged until private handling is durable. Pending work from another owner blocks a cache clear and must be recovered before switching.
- **Migration** preserves locally available legacy rows and queued operations privately before connection or cache clearing. It converts only a verified active owner's eligible definitions with stable IDs. Cloud-only rows cannot be recovered automatically; invalid, conflicting or foreign data stays in private recovery. Existing server history is not deleted.
- **Account switching** retains device-wide definitions and scopes personal logs to their owner. Confirmed account deletion purges that owner's local log records but preserves device definitions. Unclassified queued work blocks cleanup rather than being silently discarded.
- **Web** syncs in one tab at a time. Multi-tab sync uses a SharedWorker, and some embedded browsers block network requests from SharedWorkers. Web is only for development.

## Who sees what (sync streams)

PowerSync reads Postgres with a role that **bypasses RLS**. The existing `powersync/sync-config.yaml` is the legacy deployed baseline and still includes personal rows; it is not compatible with this local revision. Do not deploy or connect this revision to it. The following table describes that legacy baseline, not the local privacy candidate:

| Stream | Rows |
|---|---|
| `my_data` | Your profile, exercises, plans, plan exercises, workouts, sets and weigh-ins |
| `my_links_as_trainer` / `my_links_as_client` | Your trainer links and sent plans, on either side |
| `exercise_library` | The shared exercises (no owner) |
| `my_clients` | For each **active** client: profile, custom exercises, workouts, sets, weigh-ins |
| `my_trainers` | For each **active** trainer: profile and custom exercises |
| `plans_sent_to_me` | Plans a trainer sent you that are still **pending**, while the link is active |

Child tables (`plan_exercises`, `workout_sets`) carry the owner's id themselves. That keeps each stream at one bucket per user, which matters because PowerSync allows 1,000 buckets per phone.

**Test it** whenever you change the streams or the security rules. With the local stack and local PowerSync running:

```bash
./scripts/test-sync-streams.py
```

The local exercise test uses the isolated `exercises-fresh` service on ports 56621 and 5680 and `powersync/local/exercise-visibility-test.yaml`. `powersync/local/exercise-visibility-fixture.sql` provisions a **test-only** classifier and backfill: a matching-owner set of a verified shared definition or a trusted ordinary-workout provenance record makes the parent visible; unknown, empty and personal-only workouts remain hidden. The prototype maintains false-by-default visibility fields on workouts and sets and prevents app roles from writing the trusted provenance table. The test covers classification changes, forged visibility flags, verified ordinary and mixed workouts, unclassified and personal-only workouts, private sets, and linked-account isolation.

The separate Workouts fixture also tests owner-derived projections, withdrawals and mixed history in disposable local services. A previously withdrawn legacy session that returns to shared-only membership can lack its original targets; it remains local and pending because the current projection requires those targets. A reviewed contract and complete second-replica verification are required before lifting the transport pause. See `specs/workouts/implementation-evidence.md` for evidence and limitations.

The prototype has not been reviewed, hardened or provisioned in production; existing legacy data has not been classified there. Backfilling ambiguous data needs verified provenance, and old clients need a compatible rollout. A separately reviewed migration, server-side authorization and classifier, endpoint configuration, data-preservation checks and coordinated rollout are required before opting in. No hosted streams, server migrations or generated types were changed in this work.

## Adding a table

1. In the migration: `grant select on public.<table> to powersync_role;` and `alter publication powersync add table public.<table>;`
2. Add a stream query to `powersync/sync-config.yaml` that matches the table's RLS read rule.
3. Add the table to `src/db/schema.ts`. If it has boolean columns, list them in `BOOLEAN_COLUMNS` in `src/db/connector.ts`.
4. Run `npm run db:types`, then `./scripts/test-sync-streams.py` after extending it.

## Running locally

```bash
supabase start
```

```bash
./scripts/powersync-local.sh
```

```bash
./scripts/dev-local-supabase.sh --ios
```

- **`powersync-local.sh`** runs `journeyapps/powersync-service` in Docker (`powersync/local/`), next to the Supabase containers. It sets a local-only password on `powersync_role` and keeps PowerSync's own storage in a separate `powersync_storage` database. Use `./scripts/powersync-local.sh logs` to follow its logs and `down` to stop it.
- **Edited `sync-config.yaml`, or ran `supabase db reset`?** Run `./scripts/powersync-local.sh` again to restart the service.
- **Account deletion** also needs `supabase functions serve`.
- **Android emulator:** run `adb reverse tcp:8080 tcp:8080`, in addition to the Supabase port.
- **Without `EXPO_PUBLIC_POWERSYNC_URL`** the app still works, but keeps everything on the device. Profile shows *This device only*.

## Connecting the hosted project (PowerSync Cloud)

One-time setup. Steps 1 and 2 change the hosted database.

1. Apply the migration: `supabase db push --remote`. It creates the `powersync` publication and `powersync_role`, which can't log in yet.
2. Give the role a password in the Supabase dashboard's SQL editor. Use a long random password, and keep it in your password manager. It never goes into the repo or the app.
   ```sql
   alter role powersync_role with login password '<long random password>';
   ```
3. In the [PowerSync dashboard](https://dashboard.powersync.com), create a project and instance. The free tier is fine, but free instances pause after about a week without use. Pick a region close to the Supabase project; it can't be changed later.
4. **Connect the database:**
   1. In Supabase, open Connect → **Direct connection**.
   2. Paste that connection string into PowerSync.
   3. Change the user to `powersync_role` and use the password from step 2.
   4. Keep SSL on (`verify-full`).
5. **Client auth:** tick **Use Supabase Auth**. Leave the JWT secret empty: the project signs with asymmetric keys, which PowerSync reads from Supabase's JWKS.
6. Do not deploy the local exercise-visibility fixture or enable the compatibility opt-in as-is. A trusted classification mechanism, migration of existing workouts, stream validation, old-client compatibility and coordinated rollout need separate approval.
7. A separately authorized cutover must resolve the Workouts contract and replica gaps, validate trusted backfill, old-client compatibility and rollback, and review the transport gate before any compatible endpoint or flags are enabled. Do not treat the flags as a release switch.
