# Database

Supabase Postgres is the server copy of the data. Each phone keeps its own copy in SQLite (PowerSync, Phase 1 step 4) and syncs when it has signal.

- Schema: `supabase/migrations/20261206120000_core_schema.sql`
- Security rules (RLS): `supabase/migrations/20261206120100_security_rules.sql`
- Tests: `supabase/tests/database/*.test.sql` (pgTAP)

## Tables

| Table | What it holds | Owner column |
|---|---|---|
| `profiles` | One per user (anonymous users included): display name, kg/lb, trainer mode. Created automatically on sign-up. | `id` |
| `exercises` | `owner_id` null = the global library; otherwise a user's custom exercise. Archived (`archived_at`), never deleted. | `owner_id` |
| `plans` | Training plans ("Monday Chest"). `weekdays` is a bitmask: Mon = 1, Tue = 2, … Sun = 64. `source_assignment_id` is set when the plan is a copy of one a trainer sent. | `owner_id` |
| `plan_exercises` | The exercises in a plan, with target sets, rep range (`target_reps_min`–`target_reps_max`), weight and rest. | `owner_id` |
| `workouts` | One gym session. Keeps the plan's `name`, so history still reads well if the plan is renamed or deleted. | `user_id` |
| `workout_sets` | One set: reps, weight, time or distance, RPE (1–10 in half steps), warm-up flag. `completed_at` null = planned, not done yet. | `user_id` |
| `body_weights` | Weigh-ins. | `user_id` |
| `trainer_clients` | Trainer ↔ client links: `invited` → `active` → `ended`. | `trainer_id`, `client_id` |
| `plan_assignments` | A plan a trainer sent to a client: `pending` → `accepted` / `declined`. | `trainer_id`, `client_id` |

PRs (personal records) aren't stored. The app computes them from `workout_sets`.

## Design rules (and why)

- **IDs are UUIDs made on the phone.** That lets a row be created offline and synced later without asking the server for an ID.
- **Weights are kilograms**, converted to pounds only for display.
- **Measurements are `double precision`, not `numeric`.** PowerSync sends `numeric` to the phone as text. `double precision` stays a number.
- **Child rows store their owner's ID** (`plan_exercises.owner_id`, `workout_sets.user_id`). The security rules and the sync rules can then filter on one column without joins. A composite foreign key, e.g. `(plan_id, owner_id) → plans (id, owner_id)`, makes sure the copy always matches the parent.
- **No uniqueness rules on what users type.** If two offline phones both create "Hip Thrust", a unique rule would make the second upload fail forever. Only the global exercise library has unique names, because only migrations write it.
- **Plans and workouts may only use global exercises or the owner's own.** A database trigger checks this. When a client accepts a trainer's plan that uses the trainer's custom exercises, the app copies those exercises into the client's library.
- **Exercises are archived, not deleted.** Old workouts keep pointing at a real exercise.
- **Deleting an account deletes everything the user owns** (cascade from `auth.users`).

## Who can see and change what (RLS)

Every table has Row Level Security. Signed-out requests (`anon`) can't read or write anything.
Anonymous sign-in users are normal signed-in users (`authenticated`).

| Data | Owner | Linked trainer (active link) | Client | Everyone else |
|---|---|---|---|---|
| Profile | read, update | read | read the trainer's | – |
| Global exercises | read | read | read | read |
| Custom exercises | read, create, update, archive | read | read the trainer's | – |
| Plans + plan exercises | everything | – | read a plan sent to them while it's pending | – |
| Workouts, sets, body weights | everything | **read only** | – | – |
| Trainer links | trainer: create invite, cancel invite, end; client: end | | | – |
| Sent plans | trainer: send (own plan, active client only), unsend while pending | | accept or decline | – |

Things only the server can do (an Edge Function using the service role):
- **Accept an invite.** It sets `client_id` and makes the link `active`. Through the API, nobody can attach themselves to someone else's invite.
- **Delete an account.**
- **Add to the global exercise library** (migrations and the seed).

Two triggers limit what the API can change, even on rows a user can update:
- A trainer link can only be **ended**. It can't be reopened or changed otherwise.
- A sent plan can only be **accepted or declined**, once. The client can't change its plan or message.

## Running it locally

Needs the Supabase CLI and a Docker engine (we use Colima):

```bash
brew install supabase/tap/supabase colima docker
```

```bash
colima start --cpu 4 --memory 6
```

```bash
supabase start
```

```bash
supabase test db
```

`supabase start` applies every migration to a fresh local database. `supabase test db` runs the pgTAP tests.
After you change a migration, rebuild the local database from scratch with `supabase db reset`.

To start faster and skip services the tests don't need:

```bash
supabase start -x realtime,storage-api,imgproxy,mailpit,studio,edge-runtime,logflare,vector,supavisor,postgres-meta
```

## Applying it to the hosted project

```bash
supabase login
```

```bash
supabase link --project-ref nzofdivnpvlxbcgukfst
```

```bash
supabase db push
```

`supabase login` opens the browser, and `link` asks for the database password. Type both yourself: don't paste them into chats or files.
