# Technical plan — Exercises

## Scope and decisions for approval

Implement the [approved specification](spec.md) in the existing Exercises tab. Keep Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router, Uniwind, Reanimated, PowerSync/Drizzle SQLite and Supabase. No new packages or native projects. Before source changes verify the installed Expo major and relevant APIs against [SDK 58](https://docs.expo.dev/versions/v58.0.0/) and use the [Expo index](https://docs.expo.dev/llms.txt) for unresolved questions. Follow `docs/style-guide.md` and `docs/design-tokens.md`.

Three constraints in the current code affect implementation.

- **First launch without a session.** Creating the initial Supabase anonymous account requires a connection. Offer immediate read-only access to all 106 shared exercises with search, filters and details during offline startup. Creating personal exercises offline requires a previously established account, including a saved anonymous session. Explain this next to sign-in retry. No temporary identities, reassignment to the next account or exposure of cached personal data. If AC-3 is intended to cover creation before any account exists, ownership and transfer require a specification decision first.
- **Optional classifications.** PostgreSQL and Drizzle currently require region, equipment and kind. Make them nullable for personal rows and send explicit nulls. Preserve the existing trimmed 1–80 character name constraint and all existing shared IDs. Show the limit in the form.
- **Conflict rule.** Use the time of the user's save across the whole row, including archive and restore. Break equal times deterministically by edit UUID. Server receipt time would let a late offline upload reverse a newer edit. Device clock skew remains a limitation.

## Read path and first launch

Generate a checked-in, typed, immutable catalog from `supabase/migrations/20261206130000_exercise_library.sql`. Copy the exact IDs, names, regions, muscles (including null), equipment and kinds. Validate the source shape, 106 unique IDs and field-for-field parity in a repeatable check. Supply null owner and archive fields. Never enqueue seed writes. Future catalog migrations must update the generator and parity check together.

In the pre-session startup error surface, provide a clearly labelled path to the bundled browser and back to connection retry. Handle thrown connectivity errors as well as returned auth failures. Keep configuration errors visible. Reuse the pure browser and a safe-area scroll layout with a sibling topographic glass target outside the authenticated navigator. This path must mount without session, navigation-dependent screen hooks, PowerSync queries or uploads. Keep the normal authenticated shell intact after retry.

Once signed in, use a parameterized PowerSync watched read for shared rows, rows owned by the session UUID, and that owner's local changes. The replica also carries linked trainer and client data. Restrict every query, detail lookup, mutation and status count by owner and repeat the check in the model. Merge by stable exercise ID in this order.

1. Start with the bundled catalog. Downloaded shared rows replace matching IDs, including archived rows, and extend the catalog. Merge before filtering to avoid resurrecting retired entries. An archive is retained by the service under the current library contract.
2. Add owned rows and reconcile the owner's local snapshots by edit version. Never collapse duplicate names. Retain stable IDs for selection and lookups even when archived. Scope the archived view to personal entries.
3. Derive active or archived results, then intersect trimmed case-insensitive name substring, exact specific muscle and exact equipment. Empty filters match all. A missing classification never matches a specific value. Keep full search results accessible without horizontal scrolling.

Show loading through the initial local read, independent of connection status. Surface a read error with retry even when the bundle is available. Identify partial data explicitly or withhold the failed list. Distinguish no exercises, no archived exercises and no filter matches. Retry via refresh or remount of the failed query. Never retain another owner's results.

## Storage and API contracts

Use a new forward migration after `20261220120000_goal_weight.sql`. Leave applied migrations unchanged.

| Contract | Planned behavior |
| --- | --- |
| `public.exercises` | Relax nullability of `body_region`, `equipment` and `kind`. Keep the existing kind default for legacy inserts and require all three on shared rows via a conditional check. Keep the existing enumerations and region/muscle mapping. Add an explicit non-null region requirement when muscle is supplied, since a SQL check can otherwise evaluate to unknown. Preserve the partial unique index on shared names, ownership rules, delete restriction and all foreign keys. |
| Version | Add `edited_at` (UTC timestamp with millisecond precision) and `edit_id` (UUID) as a nullable pair. Existing rows use their original `updated_at` normalized to milliseconds and a zero UUID until edited. Keep the server's `set_updated_at` audit trigger. Ensure legacy direct updates without a changed version acquire a fresh server version. Mirror fields and nullability in Drizzle and regenerate Supabase types from the migrated local schema. |
| `save_personal_exercise` RPC | Authenticated, security invoker, fixed search path, qualified objects, no public or anonymous execution. Require expected account ID to match `auth.uid()` and derive ownership from that identity. Accept exercise UUID, trimmed name, four explicit nullable classifications, nullable archive time and edit version. Reject malformed inputs, shared IDs and other owners under RLS. Atomically insert or conditionally replace an owned row only for a greater version tuple. On stale or repeated submission return the current owned winner without rewriting it. Never return a linked user's row. Return the full authoritative row and version for reconciliation. |
| Local-only `exercise_changes` | One full snapshot per owner and exercise, keyed by a stable composite text ID, with exercise UUID, owner UUID, editable fields, archive time, edit version, state and safe failure category. Register via DrizzleAppSchema's table options with `localOnly`. Exclude from server schema and streams. Persist pending, failed and acknowledged snapshots awaiting replication across restarts. |

Use the existing `newId()` and UTC timestamp helpers. Advance successive local edits at least one millisecond beyond the latest known version for that ID. Compare normalized instants and canonical UUIDs consistently on both sides. Reuse the edit version for transport retries. A deliberate edit creates a new version.

## Local save, sync and account lifecycle

- The feature repository exposes create, edit, archive, restore and retry operations. Validate a trimmed name by Unicode character count, optional classification keys and region/muscle compatibility. In one SQLite write transaction check the current owner and target against the latest local state, then persist the entire new snapshot as pending. Only creation may allocate a new exercise ID. Archive sets `archived_at` and restore clears it. Neither operation deletes a row or touches plan or workout references.
- Disable duplicate submission while writing. Dismiss the editor only after local commit. On validation or local write failure preserve all draft fields, show an actionable error and allow retry. Keep a failed archive or restore in its original view with a retry path. A committed local change is available offline immediately, with its sync state shown separately.
- Run one owner-scoped worker under SyncProvider, independent of the tab. Schedule on commit, sign-in, foreground, reconnect and explicit retry. Use bounded backoff for transport failures and clean up timers and requests on owner change. Process distinct IDs independently so a rejected record cannot block other edits. Use the existing authenticated Supabase client for the RPC and PowerSync for downloads. Never also write these mutations to the replicated SQLite view. The generic uploader drops rejected mutations and omits nulls on insert, so it cannot be the sole durable record. Other tables retain their existing upload path.
- Before sending, verify the active session against the snapshot owner. Validate the response identity and version. Update status only if owner, ID and submitted version still match. A late response cannot clear a newer edit. On success retain the winning snapshot until the watched replica contains that version or newer, then remove only that covered local change. Reconcile newer remote edits using the same rule even after a restart. A stale upload must converge to the server winner without retry loops or a temporary disappearance.
- Show pending or failed status in the relevant list and details, with an owner-scoped summary and retry reachable even for archived or filtered rows. Transient failures stay queued. For rejection retain the snapshot and safe error information for edit or retry. Include outstanding changes in Profile Sync so it cannot claim completion incorrectly. Keep local preview and unconfigured sync builds device-only with no upload or false success.
- Handle actual sign-out as well as replacement sessions. Immediately hide old screens, dialogs, drafts and subscriptions. Serialize disconnect, owner cleanup, initialization and connection, and mount account-bound readers and workers only when the initialized owner matches the current session. Ignore stale async completions. Surface initialization failures with retry. Preserve the preview namespace. The existing unconditional clear loses pending work. On ordinary account changes retain local-only rows via `disconnectAndClear` with `clearLocal` false and clear the replicated cache as today. Only the matching owner may resume its changes. After confirmed account deletion purge that owner's local changes as well, preserving other owners' pending work. Test interruption and rapid switches. Never migrate changes between accounts.

## Presentation

Keep the existing tab's `Screen`, collapsible Exercises title, backdrop route, glass targets, topographic lines, tab clearance and rubber-band behavior. Use open sections and restrained `GlassCard` groups with separated rows, Switzer, token colors, one lime primary action, and shared buttons, labels and inputs. Avoid an individual blur surface for each exercise. Use one scroll owner and progressively expose groups of results if needed, with a reachable control for every remaining result. Fit the 320 px content column at 360 px width. Wrap long names, filters, actions and status text. Keep controls reachable with larger text and the keyboard open.

Use local list, detail and editor state keyed by owner and selected ID. Keep filters when returning to the list. Label rows and details Shared or Personal. Only render supplied fields with human-readable labels. Offer no shared mutation controls. Provide optional, clearable choices from the SQL domains, including choices absent from the seed. Group muscles by region and clear incompatible selections on region changes. Confirm archive with the shared alert dialog and a safe cancel action. Offer restore from Archived. Avoid new decorative motion and suppress transitions under reduced motion.

Use visible labels, named buttons, announced selection, loading, errors and sync status, visible focus and generous targets (aim for 48 dp). Support keyboard traversal, activation, dismissal and focus restoration. Keep dialog focus contained and hidden controls out of traversal. Verify readable contrast over actual glass in both themes. Preserve the five tab destinations and Today’s History action.

## File scope and branching considerations

| Files | Responsibility |
| --- | --- |
| Modify `src/app/(tabs)/exercises.tsx` | Replace placeholder with a thin authenticated browser entry. |
| Create under `src/features/exercises/` | `catalog.generated.ts`, `exercise-model.ts`, `exercise-repository.ts`, `use-exercises.ts`, `exercise-browser.tsx`, `exercise-details.tsx`, `exercise-editor.tsx` and `offline-library.tsx` separate data, transformations, state and rendering. |
| Modify `src/features/auth/auth-provider.tsx`, `src/features/auth/startup-error.tsx`, `src/app/_layout.tsx` as needed | Session transitions, account deletion and restricted offline entry. |
| Modify `src/db/schema.ts`, `src/db/sync-provider.tsx`, `src/db/sync-card.tsx`. Create `src/db/exercise-sync.ts` | Local-only persistence, account boundary, upload worker, reconciliation and status. Keep `src/db/connector.ts` generic. |
| Create `supabase/migrations/<timestamp>_personal_exercises.sql`. Regenerate `src/lib/database.types.ts` | Constraints, versioning and atomic RPC. Existing publication and `powersync/sync-config.yaml` already include whole exercise rows. Verify replicated columns without widening visibility. |
| Create `scripts/generate-exercise-catalog.mts`, `scripts/test-exercises.mts`, `scripts/test-exercise-sync.mts`, `supabase/tests/database/05_personal_exercises.test.sql`. Update `docs/auth.md`, `docs/database.md`, `docs/sync.md` | Reproducibility, automated checks and changed operational contracts. |

This feature can ship independently of Plans, workout logging, History implementation and Progress motion work. It depends on a coordinated backend-first rollout of the migration and RPC, then schema replication verification and the client. Exercise data already joins to Today by ID without excluding archived rows. Keep those joins, tab layout and shared visuals unchanged. Watch for overlap with auth, startup, sync, schema, generated types, migration timestamps and Today readers. Nullable fields change the type contract for consumers expecting strings. Existing app readers use names and IDs. Test both fresh install and upgrade from populated data. Avoid destructive rollback or reinstating non-null constraints over valid nulls. Preserve queued data and prefer a corrective migration. No hosted deployment is part of planning. Local Git and GitHub assessment, branch selection and operations remain with the orchestrator.

## Verification and traceability

Use isolated local Supabase and PowerSync instances and disposable browser storage. Keep the Galaxy S24 FE preview at [localhost:8084](http://localhost:8084/) visible for design review. Use an isolated app origin or fixture for writes. Never edit live account data. Test the real pre-session path separately from the fake preview session. For offline web testing keep local bundle delivery available while blocking auth and sync endpoints. This tests offline app data access, not offline installation of a web site.

| ID | Component and required evidence |
| --- | --- |
| AC-1 | Browser and scoped read. Mix shared, own, linked and unrelated rows, including duplicate names. Verify visible origin and no foreign rows or detail access. |
| AC-2 | Model and details. Exercise all four fields, partial rows and absent values with no fabricated defaults. |
| AC-3 | Repository and watched read. With a saved account disconnected, create a personal exercise, switch tabs, reopen and reload offline. Verify ID and values persist. |
| AC-4 | UI, repository and RPC. Check missing shared actions and rejected direct shared mutations with unchanged rows. |
| AC-5 | Archive transaction, SQL and Today joins. Reference an exercise from a workout set and plan, archive and restore it, then verify the same IDs and resolvable names locally and after sync. |
| AC-6 | Browser and owner gate. Delay the initial read, supply empty and filtered fixtures, inject read and initialization failures, then retry successfully. |
| AC-7 | Editor and repository. Inject local write failure, verify no false success or partial row, retained values and exactly one successful retry. Distinguish remote failure. |
| AC-8 | 360 × 780 light and dark web preview. Inspect list, details, forms, confirmations, long names, enlarged text and errors. Measure overflow and reach all controls above the tab bar. |
| AC-9 | Screen and offline shell. Inspect glass and topo in both themes, scroll and toggle reduced motion. Verify no unwanted animation. |
| AC-10 | Navigate all tabs, open History from Today and return. Recheck after offline sign-in retry. |
| AC-11 | Browser and model. Combine case-insensitive name search, muscle and equipment filters, clear filters, open the correct duplicate by ID and return. |
| AC-12 | Editor, model, SQL and archive flow. Test whitespace, name limits, duplicates, no classification, all choices, invalid combinations, edit, clear fields, cancel and confirm archive, exclusion and restoration. |
| AC-13 | Catalog parity and startup. Verify 106 unique rows from clean offline startup, no seed uploads or duplicates on reconnect, then signed-in local commit and actual replication to a second client. Switch A to B and back while pending, including linked accounts, sign-out and deletion. |
| AC-14 | Worker, RPC and status. Simulate network loss, rejection, restart, explicit retry, unrelated successful uploads, stale callbacks and lost acknowledgements. Use two clients with reversed arrival order, equal times and edit/archive conflicts. Check winner, visible status and queue cleanup. |
| AC-15 | Run automated checks below. Exercise all flows by web keyboard and with an actual screen reader. Record platform, browser, reader, names, announcements, focus and measured contrast for text and controls in both themes. Accessibility tree inspection alone does not establish reader operation. Native testing is deferred. |

Run `node scripts/generate-exercise-catalog.mts --check`, `node scripts/test-exercises.mts`, `node scripts/test-exercise-sync.mts`, `node scripts/test-today.mts`, `supabase test db`, `python scripts/test-sync-streams.py`, `npx expo lint` and `npx tsc --noEmit`. Use Node assertions and controlled clock, storage and transport failures alongside actual local database and browser checks. Verify generated types with `npm run db:types` against the isolated migrated stack. Record commands, results and evidence per AC in validation. Required checks lacking evidence remain failed with the reason.
