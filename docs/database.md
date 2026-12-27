# Database

Supabase Postgres is the server copy of the data. Each phone keeps its own copy in SQLite (PowerSync, Phase 1 step 4) and syncs when it has signal.

- Schema: `supabase/migrations/20261206120000_core_schema.sql`
- Security rules (RLS): `supabase/migrations/20261206120100_security_rules.sql`
- Water (drinks, goals, unit, and their rules): `supabase/migrations/20261227100000_water_tracking.sql`
- Sync to phones (PowerSync publication and role): `supabase/migrations/20261206140000_powersync_replication.sql`. The sync streams in `powersync/sync-config.yaml` must match the security rules; see [sync.md](sync.md).
- Tests: `supabase/tests/database/*.test.sql` (pgTAP)

## Tables

| Table | What it holds | Owner column |
|---|---|---|
| `profiles` | One per user (anonymous users included): display name, kg/lb, ml/fl oz (`volume_unit`, null until chosen), trainer mode. Created automatically on sign-up. | `id` |
| `exercises` | `owner_id` null = the global library; otherwise a user's custom exercise. `body_region` + optional `muscle`, equipment and kind. Archived (`archived_at`), never deleted. | `owner_id` |
| `plans` | Training plans ("Monday Chest"). `weekdays` is a bitmask: Mon = 1, Tue = 2, … Sun = 64. `source_assignment_id` is set when the plan is a copy of one a trainer sent. | `owner_id` |
| `plan_exercises` | The exercises in a plan, with target sets, rep range (`target_reps_min`–`target_reps_max`), weight and rest. | `owner_id` |
| `workouts` | One gym session. Keeps the plan's `name`, so history still reads well if the plan is renamed or deleted. `origin` is `exercise` for the workout that collects a day's sets logged from exercises, otherwise `workout` (see [exercises.md](exercises.md)). | `user_id` |
| `workout_sets` | One set: reps, weight, time or distance, RPE (1–10 in half steps), warm-up flag. `completed_at` null = planned, not done yet. | `user_id` |
| `body_weights` | Weigh-ins. | `user_id` |
| `water_entries` | One row per drink: when and how many millilitres (10–3,000). | `user_id` |
| `water_goals` | One row per change of the daily water goal (500–10,000 ml; null = removed), so past days keep the goal they had. A day uses the latest `effective_on` up to that day, then the latest `set_at`. | `user_id` |
| `trainer_clients` | Trainer ↔ client links: `invited` → `active` → `ended`. | `trainer_id`, `client_id` |
| `plan_assignments` | A plan a trainer sent to a client: `pending` → `accepted` / `declined`. | `trainer_id`, `client_id` |

PRs (personal records) aren't stored. The app computes them from `workout_sets`.

## Design rules (and why)

- **IDs are UUIDs made on the phone.** That lets a row be created offline and synced later without asking the server for an ID.
- **Weights are kilograms**, converted to pounds only for display. **Water is millilitres**, converted to US fluid ounces only for display.
- **The water goal isn't on `profiles`**, because a linked trainer or client can read the whole profile row. Water is private to its owner.
- **Measurements are `double precision`, not `numeric`.** PowerSync sends `numeric` to the phone as text. `double precision` stays a number.
- **Child rows store their owner's ID** (`plan_exercises.owner_id`, `workout_sets.user_id`). The security rules and the sync rules can then filter on one column without joins. A composite foreign key, e.g. `(plan_id, owner_id) → plans (id, owner_id)`, makes sure the copy always matches the parent.
- **No uniqueness rules on what users type.** If two offline phones both create "Hip Thrust", a unique rule would make the second upload fail forever. Only the global exercise library has unique names, because only migrations write it.
- **Plans and workouts may only use global exercises or the owner's own.** A database trigger checks this. When a client accepts a trainer's plan that uses the trainer's custom exercises, the app copies those exercises into the client's library.
- **Exercises are archived, not deleted.** Old workouts keep pointing at a real exercise.
- **Deleting an account deletes everything the user owns** (cascade from `auth.users`).

## The exercise library

109 global exercises (`owner_id` null), added by `supabase/migrations/20261206130000_exercise_library.sql` and `20261227110000_tibialis.sql`.

Each exercise has two levels (`supabase/migrations/20261206125000_exercise_muscles.sql`):
- **`body_region`**: the broad group the app shows first.
- **`muscle`**: the specific muscle inside that region. It's null when the exercise trains the whole region (full body, cardio), or when a user's custom exercise only names its region.

A check constraint keeps every muscle inside its own region. "chest / biceps" is rejected.

| Region | Muscle | Count | Exercises |
|---|---|---|---|
| chest | upper_chest | 3 | Incline Bench Press, Incline Dumbbell Press, Low-to-High Cable Fly |
| | mid_chest | 7 | Bench Press, Dumbbell Bench Press, Dumbbell Fly, Cable Crossover, Chest Press Machine, Pec Deck, Push-up |
| | lower_chest | 3 | Decline Bench Press, Chest Dip, High-to-Low Cable Fly |
| back | lats | 5 | Pull-up, Chin-up, Lat Pulldown, Dumbbell Row, Straight-Arm Pulldown |
| | upper_back | 5 | Barbell Row, Pendlay Row, T-Bar Row, Seated Cable Row, Chest-Supported Row |
| | traps | 3 | Barbell Shrug, Dumbbell Shrug, Rack Pull |
| | lower_back | 2 | Deadlift, Back Extension |
| shoulders | front_delts | 5 | Overhead Press, Seated Dumbbell Shoulder Press, Arnold Press, Shoulder Press Machine, Front Raise |
| | side_delts | 3 | Lateral Raise, Cable Lateral Raise, Upright Row |
| | rear_delts | 4 | Rear Delt Fly, Reverse Pec Deck, Face Pull, Band Pull-Apart |
| arms | biceps | 7 | Barbell Curl, Dumbbell Curl, Hammer Curl, Incline Dumbbell Curl, Concentration Curl, Preacher Curl, Cable Curl |
| | triceps | 7 | Close-Grip Bench Press, Skull Crusher, Triceps Pushdown, Overhead Cable Triceps Extension, Dumbbell Overhead Triceps Extension, Triceps Kickback, Triceps Dip |
| | forearms | 3 | Wrist Curl, Reverse Curl, Farmer's Carry |
| core | abs | 6 | Plank, Crunch, Hanging Leg Raise, Cable Crunch, Ab Wheel Rollout, Dead Bug |
| | obliques | 3 | Side Plank, Russian Twist, Pallof Press |
| legs | quads | 10 | Back Squat, Front Squat, Goblet Squat, Smith Machine Squat, Leg Press, Hack Squat, Leg Extension, Bulgarian Split Squat, Walking Lunge, Step-up |
| | hamstrings | 6 | Romanian Deadlift, Dumbbell Romanian Deadlift, Good Morning, Lying Leg Curl, Seated Leg Curl, Nordic Curl |
| | glutes | 4 | Hip Thrust, Sumo Deadlift, Glute Bridge, Cable Kickback |
| | calves | 3 | Standing Calf Raise, Seated Calf Raise, Dumbbell Calf Raise |
| | tibialis | 3 | Tibialis Raise, Tib Bar Raise, Tibialis Raise Machine |
| | adductors | 1 | Hip Adduction Machine |
| | abductors | 1 | Hip Abduction Machine |
| full_body | – | 7 | Power Clean, Clean and Jerk, Snatch, Thruster, Kettlebell Swing, Turkish Get-up, Burpee |
| cardio | – | 8 | Running, Walking, Cycling, Rowing Machine, Swimming, Elliptical, Stair Climber, Jump Rope |

Each exercise lists only its **main** muscle. For example, Bench Press also works the triceps, but it's filed under mid chest.

An exercise's **kind** decides which fields the logger shows:

| Kind | Logged as | Examples |
|---|---|---|
| `weight_reps` | weight × reps | Bench Press, Lateral Raise |
| `bodyweight` | reps, with optional added weight | Pull-up, Chest Dip, Crunch |
| `time` | duration | Plank, Elliptical, Jump Rope |
| `distance` | distance (and time) | Running, Rowing Machine, Farmer's Carry |

- **It's a migration, not `seed.sql`.** `supabase db push` never applies `seed.sql` to the hosted project, so a seed file would leave Supabase without a library.
- **IDs are fixed.** Each ID is `uuid5('6f1c3a52-6a3e-4c55-9d1e-7b0e5c2f9a10', slug(name))`, e.g. `bench-press`. An exercise has the same ID locally, on Supabase and on every phone, so workouts can point at it safely. A test checks every ID against this rule.
- **Changing it later:** add a new migration. Never change an existing ID or delete a library exercise, because users' workouts point at them. Set `archived_at` instead.
- Users can still create a custom exercise with the same name as a library one. Names are unique only within the library.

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
| Water drinks and goals | everything | – | – | – |
| Trainer links | trainer: create invite, cancel invite, end; client: end | | | – |
| Sent plans | trainer: send (own plan, active client only), unsend while pending | | accept or decline | – |

Things only the server can do (an Edge Function using the service role):
- **Accept an invite.** It sets `client_id` and makes the link `active`. Through the API, nobody can attach themselves to someone else's invite.
- **Delete an account.**
- **Add to the global exercise library** (migrations only).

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

For a change that adds tables, the order matters: apply the migration, then deploy the [sync streams](sync.md), and only then release the app that writes to them. An app that writes to a table the server doesn't have keeps retrying that upload, which blocks every later change from that phone.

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
