# Technical plan — Today dashboard

## Scope and architecture

Implement the [approved Today specification](spec.md) as a read-only dashboard in the existing Expo Router index tab. Keep Expo SDK 58, React Native 0.88, TypeScript, Uniwind, Reanimated 4.7, Phosphor, Drizzle and PowerSync. Before implementation verify the installed Expo major and relevant APIs against [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) and consult the [Expo index](https://docs.expo.dev/llms.txt) for unresolved questions. Follow `docs/style-guide.md`, `docs/brand.md` and `docs/design-tokens.md`.

The route owns the existing Screen. A Today hook reads signed-in local data. Pure transformations prepare the calendar, workout previews, ordered plans, activity cells and future list. Small presentation components consume those results and keep selection and expansion local to Today. No fetching on press, dashboard writes, new routes, execution callbacks, scheduling service, sync changes, storage migrations or dependencies are needed.

## Data sources and proposed interpretations

The local schema in `src/db/schema.ts`, core SQL migration, `docs/database.md` and `powersync/sync-config.yaml` establish the following limits. These choices should be visible at plan approval.

| Source | Display contract and limits |
| --- | --- |
| `plans` | Select the session owner's ID, name and weekday mask. Preserve the order delivered by the plan read through grouping and display. There is no plan rank column or existing ordered Plans hook. Do not apply an alphabetical, recency or weekday sort. No cross-device order guarantee is possible without an ordering contract. |
| `plan_exercises` and `exercises` | Group by plan ID, order exercises by position with ID as a stable tie-breaker. Keep the plan even if the exercise lookup is incomplete. Use names from shared or owner exercises and nullable target sets. Never substitute reps, rest seconds or zero for missing set counts. |
| `plans.weekdays` | Monday is bit 1 through Sunday bit 64. Zero means no fixed day. Show matching **weekday plans** as templates beside the chosen day's dated previews, clearly labelled as such. They remain available in the plan list. Do not materialize occurrences or create assignments. For the consistency graph, the user approved marking past scheduled weekdays without a recorded workout as missed using the current plan. Unscheduled and future dates remain neutral. |
| `workouts` and `workout_sets` | Read the user's sessions by local start date, preserving workout ID, stored name and optional plan ID. Use recorded set rows, position and exercise identity for session details. Label recorded counts distinctly from target counts. Never replace historical details with a subsequently edited plan. Keep all sessions even when several share a date, name or plan. A future-dated record can be shown with its supplied time and provenance, without claiming a schedule or completed activity. |
| Dated schedules and duration | No dedicated scheduled-workout source or estimated-duration field exists. Trainer `plan_assignments` are invitations. Set duration and elapsed session time do not supply an estimate. The display contract accepts explicitly supplied dated items and optional estimates. Show localized unavailable text for absent fields and an honest empty or unavailable upcoming section when none are supplied. Verify richer inputs through isolated fixtures. Fixtures must never populate the live dashboard. |
| Completion | No explicit workout-level partial flag exists. Preserve supplied statuses. For local session evidence use a valid finish timestamp for completed, and at least one completed set in an unfinished session for partial. An open session alone, planned sets, future records and weekday masks provide no completion evidence. Keep unavailable or failed history distinct from a successful read with no recorded activity. |
| Workout entry | `src/app/_layout.tsx` has no working workout destination. The current branch of AC-3 and AC-4 is unavailable. Represent a plan entry by its exact ID and empty entry by an explicit absence of plan. Render disabled controls with an adjacent visible and accessible explanation. No insert, navigation, fake start, success message, or resume action. A future execution feature must honor the ID or absence offline and report failed starts before any enablement. |

## Local reads, dates and state

- Follow `src/features/weight/use-weigh-ins.ts` using `useSession`, `db`, `toCompilableQuery` and PowerSync `useQuery`. Read plans and ordered details separately so a join cannot reorder plans or drop plans with no exercises. Scope parent and child rows by owner/user and join on IDs. The local replica can contain trainer, client and pending invitation data. Exclude those records. Preserve shared exercise rows with null owner. Resolve names with left joins to retain unavailable details.
- Read sessions from the earlier of the week start and history start onward, including all future rows. Limit set reads to those session IDs through joins, avoiding one query per card. Select only needed fields. Normalize timestamps with `src/db/time.ts` and compare parsed instants. Account for local and synced timestamp formats in any query bound. Group once by ID and local calendar date. Avoid recomputing for each selection or animation frame.
- Give each section available data plus loading, refreshing, error and retry state. Show a labelled indicator during reads, preserve verified same-user data during refresh or disconnection and show successful sections independently. Distinguish no local records, incomplete details and failed reads. Use the watched query's refresh function where available and recreate a failed subscription if necessary. Retry only the failed local reads. Clear prior data and UI state when the session owner changes. Never wait for sync or treat a disconnected sync service as proof of an empty database.
- Follow the calendar arithmetic in `src/features/weight/periods.ts`. Use local midnight boundaries and calendar-day addition across daylight saving changes. The week starts Monday and ends Sunday. Default to today, retain a chosen date through data refreshes, and recompute on local midnight, foreground return and date or zone changes. Reset to today when the week rolls over. Dispose timers and listeners on unmount.
- A preview carries a stable source ID, source kind, local date when supplied, optional time and plan ID, name, ordered exercise names and nullable set counts, and optional supplied duration with units. Display every dated item for the selected date. Sort all supplied future items by date and then time, preserving input order for ties. Include later times today where provided and future dates beyond Sunday. Keep date-only items for today in today's preview. No arbitrary list cap.
- Use 12 full local calendar weeks for the preview's square calendar. Align columns to Monday–Sunday. Show weekday initials and distinct Done, Partial and Missed colors. Use current weekday plans to identify past missed days. Keep unscheduled and future dates neutral. Preserve mixed counts in accessible descriptions and suppress the graph when required data is unavailable.

## Presentation and interaction

1. Keep `Screen` with the Today title, collapsible header, `backdropRoute="index"`, existing line backdrop, glass targets and one vertical scroll container. Remove placeholder copy. Use the existing comfortable content width on larger screens. Preserve floating tab clearance, shared rubber-band resistance, return and card motion. Leave the shared wave phase, visibility, Reduce Motion and native Battery Saver handling intact.
2. Place the compact seven-day row and prominent selected-day GlassCard at the top. Keep all seven press targets in the 320 px content width available at 360 px with Screen's 20 px side insets. Use short day labels and dates, distinct today and selected markers, full accessible dates and selected state. Give each control at least 40 × 40 CSS px without overlapping targets. Allow a wrapped fallback for enlarged text. Show all matching items vertically with clear labels, supplied details, explicit missing fields and a named play control. Keep the empty presentation concise and explain the unavailable action.
3. Group the separate “Start empty workout” entry and available plans near the preview. Keep each name readable, including duplicates and long names. Pair play icons with action labels and an explanation available without activating a disabled control. Keep disabled states distinguishable in both themes. Use existing theme tokens and Switzer, compact spacing and restrained lime emphasis. Add a semantic play icon to the central map via the installed Phosphor per-icon import. Leave labelled tab navigation and bold idle/filled selected icon behavior unchanged.
4. Render one consistency GlassCard with the preview's rectangular calendar, weekday initials and a Done, Partial and Missed legend. Use the preview's lime, dim lime and red colors and provide date and state descriptions grouped into accessible weekly summaries. Explicitly describe empty history. Do not paint failed reads as empty activity. Fit the calendar within the phone width. The calendar remains noninteractive.
5. Render each upcoming workout as its own GlassCard keyed by stable identity. A full-width disclosure header names the workout and date and exposes expanded state. Toggling reveals or removes the same detail content used in the preview. Keep keyboard focus on the header, remove collapsed content from accessibility traversal and allow independent expansion. Apply a short, subtle Reanimated emphasis to the inner content on expansion. Reuse the existing motion permission signal from `useTopoMotion` with Today visibility so reduced motion, power saving or lost focus suppress it. Cancel an in-flight effect when permission changes. Immediate expansion and collapse must work without animation. No carousel, horizontal scrolling or nested scroll owner.

## File scope

| Action | File | Responsibility |
| --- | --- | --- |
| Modify | `src/app/(tabs)/index.tsx` | Preserve the Screen shell and compose Today content in place of the placeholder. |
| Modify | `src/components/icon.tsx` | Add only the semantic play mapping. |
| Create | `src/features/today/use-today.ts` | Session-scoped watched reads, independent read status, retry, local date refresh and lifecycle cleanup. |
| Create | `src/features/today/today-model.ts` | Typed input and display records, local calendar and evidence transformations, grouping and ordering. |
| Create | `src/features/today/today-dashboard.tsx` | Week controls, selected date, read status, retry, plan list and empty entry. |
| Create | `src/features/today/workout-card.tsx` | Shared workout details, disabled play presentation and expandable upcoming card. |
| Create | `src/features/today/consistency-graph.tsx` | Single 12-week grid, legend, accessible summaries and empty state. |
| Create | `scripts/test-today.mts` | Deterministic checks of pure model behavior with Node's built-in assertions and synthetic inputs. Keep the tested model independent of React Native and runtime path aliases. |
| Later SDD phases | `specs/today-tab/tasks.md`, `specs/today-tab/validation.md` | Approved tasks, evidence, limitations and independent verdicts. |

No edits planned to routing layouts, other tabs, shared Screen, GlassCard, GlassTabBar, topo, rubber-band hooks, database schema, backend, preview server, package files or generated native directories.

## Verification and acceptance mapping

The user deferred full offline testing until the APK build. For this web checkpoint, record available local-data and interaction evidence. A Metro outage provides partial evidence only. Full offline behavior remains unverified and must be checked with the APK.

Run `node scripts/test-today.mts` with the available Node 24 runtime. Include owner isolation, missing joins, duplicate names, same-day sessions, boundary dates, Sunday to Monday rollover, daylight saving transitions, 84-day cutoffs, mixed activity and future ordering. Exercise the mounted dashboard with supplied data and controlled read delays/errors in an isolated test harness. Separately verify the real local query path with synthetic rows in a disposable sample database. Remove temporary fixtures, instrumentation and harness files after collecting anonymized evidence. Verify that the ordinary app has no demo fallback.

Keep the interactive [Galaxy S24 FE preview](http://localhost:8084/) visible for review and select Today from the tab bar. Use [sample mode](http://localhost:8084/?sample=1) with verified local preview on port 8083, an isolated profile and no remote sync for test data. Never write to the live account. Measure the actual app viewport. If the frame reserves 12 px for navigation, also test an exact 360 × 780 app viewport with supported browser sizing. Record dimensions, theme, data, browser, screenshots, interaction results and accessibility evidence. Disable networking after the sample shell and local database are ready, then revisit Today and exercise local reads and UI.

| ID | Component and required evidence |
| --- | --- |
| AC-1 | Index and dashboard show the prominent glass preview, play control, plan path and empty entry on opening. |
| AC-2 | With no plans or dated items, verify the explicit empty state, retained empty entry and absence of sample details. |
| AC-3 | Inspect the disabled empty entry, its explanation, null plan identity, unchanged route and unchanged workout count. |
| AC-4 | Verify two plan identities including equal names, separate disabled play actions, clear explanation and zero inserts or navigation. |
| AC-5 | Inspect local data, day selection, expansion and safe entries in the web fixture. Record Metro-outage evidence separately from full offline testing, deferred to the APK. |
| AC-6 | Force individual read failures. Verify actionable errors, preserved good data, no invented activity and no start or success on unavailable actions. |
| AC-7 | Check light and dark at exact size, long labels, large text, vertical reach, tab clearance, measured target sizes, accessible action names, keyboard order and focus. |
| AC-8 | Compare glass and backdrop to the existing app, switch tabs during waves, check both scroll boundaries, return and reduced-motion stillness. Verify Battery Saver on a supported native device, including restoration. |
| AC-9 | Inspect labelled navigation, selected and idle icon weights and accessible names for all icon actions. |
| AC-10 | Compare complete and incomplete supplied previews, exercise names, counts, duration and named play action. Confirm actual local estimates remain unavailable. |
| AC-11 | Activate all seven controls and inspect visual selection, accessibility state and the corresponding populated or empty preview. |
| AC-12 | Count one rectangular calendar, inspect Monday-first alignment, the preview's status colors and legend, accessible date and state descriptions, and empty history. |
| AC-13 | Toggle each upcoming card twice by touch and keyboard. Verify details, expanded state, stable focus and collapsed accessibility tree. |
| AC-14 | Observe the brief focus transition in normal motion, immediate changes with Reduce Motion initially and live, and absence of carousels. |
| AC-15 | Check current Monday through Sunday including past and future, multiple records per date, zero-mask plans and no assignment writes. |
| AC-16 | Compare plan IDs in source and displayed order. Verify the nearby labelled empty action and unavailable explanation. |
| AC-17 | Check 12 complete calendar weeks, completed, partial, mixed and past scheduled missed days. Verify future and unscheduled dates stay neutral. |
| AC-18 | Supply unsorted future items including ties, later today, beyond Sunday and missing details. Verify all cards, chronology and no generated occurrences or estimates. |
| AC-19 | Delay, fail and retry individual reads. Verify loading, retained local rows, missing-data labels, error and recovery. Full network disconnection testing is deferred to the APK. |

At the approved checkpoint run `npx expo lint` and `npx tsc --noEmit` from PrTracker. Independently repeat applicable checks during validation. Record exact commands, failures and unavailable checks. The web observer assumes normal power. Web results cannot establish native Battery Saver or native glass behavior. Proposed scope for approval is web-only validation, with native device checks deferred. Inspect the existing native motion integration in code and report native behavior as unverified. If this scope is not approved, required device evidence remains a validation blocker.

## Risks and branching considerations

The Today dashboard can ship independently with honest unavailable states. Rich scheduled data, estimated duration, explicit completion flags, persistent plan ordering and actual starts depend on future sources or features. Do not extend this batch to provide them. Keep fixture-only evidence distinct from production capability. Long local lists may increase glass composition cost. Check a dense sample and avoid truncation, per-card queries or animation work on collapsed cards.

The scope matches the assigned `feat/today-dashboard` deliverable. The main overlap risks are the index route, central icon map, parallel plan or workout work and any changes to shared motion or local data contracts. No breaking API, new dependency, migration, backfill or related deployment is proposed. The orchestrator coordinates branch assessment and decisions. Assigned agents may execute explicitly approved Git operations and report results for verification. Revisit scope if shipping requires a new data producer or execution route.
