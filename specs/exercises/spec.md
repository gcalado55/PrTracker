# Exercises tab — local sharing revision

## Status
Proposed revision for user approval. Previous account-sync design and evidence are preserved in history/pre-offline-sharing/. No implementation is authorized by this revision alone.

## Goals
- Keep the 106 bundled official exercises available from first launch without a connection.
- Create, edit, archive, restore and import personal exercises entirely on the device, including before account setup.
- Share a self-contained code that another person can paste offline to create an independent local copy.

## Requirements
1. Browse shared and personal entries with existing search, muscle and equipment filters and details. Shared entries remain read-only.
2. Store personal entries on the device. Exercise creation, editing, import and sharing require no account or network. The local library is device-wide after migration and remains visible across account changes or sign-out.
3. Share only the exercise definition, including name, optional classifications, kind and supported metric settings or defaults. Never include workout history, personal records, account identifiers or statistics.
4. Generate a versioned, unencrypted, copyable code containing the full definition. Import validates the code, previews the definition and saves only after confirmation. The copy gets a new local ID and starts with no recorded statistics.
5. Editing the copy must never affect the source or other copies. Show an appropriate empty statistics state when no separately stored statistics exist. Defer statistics reset until separate statistics exist; a future reset must not erase workout history or affect the definition, source or other copies.
6. Preserve stable IDs and references when archiving and restoring. Show save failures and retain drafts for retry.
7. Use the existing glass and topographic design, accessible controls, light and dark themes and reduced motion. Preserve the four-tab navigation, Training pages and Today’s History action.
8. Personal exercise definitions, statistics and personal exercise logs must not be uploaded to Supabase or PowerSync. Personal logs are local and scoped to the signed-in account; shared exercise logs continue to sync. Preserve existing cloud history, using local overrides for edits and deletes of previously synced personal logs. Retain the existing shared catalog contract and unrelated account sync.

## Acceptance criteria
- **AC-1** Shared and personal entries are distinguishable and only this device’s personal entries appear.
- **AC-2** Details show available classification and metric configuration without inventing missing values.
- **AC-3** Create and reopen a personal exercise on a clean offline installation without a session.
- **AC-4** Shared entries cannot be edited or archived through the UI.
- **AC-5** Archive and restore preserve IDs and existing workout or plan references. Personal exercise logs remain account-scoped and local, including local overrides for edits or deletes of previously synced personal logs; existing cloud history is preserved.
- **AC-6** Loading, empty, no-match and read errors are distinct, with retry for failures.
- **AC-7** Failed local writes retain drafts and never report success.
- **AC-8** The phone preview is usable at 360 × 780 in both themes without horizontal overflow.
- **AC-9** Glass, topo and reduced-motion behavior match the style guide.
- **AC-10** The four tabs (Today, Training, Progress and Profile), the Plans and Exercises Training pages, and Today’s History remain reachable.
- **AC-11** Search and muscle/equipment filters intersect and details open the matching ID.
- **AC-12** Personal definitions support optional classifications, duplicate names, editing and confirmed archive/restore.
- **AC-13** The bundled 106 entries work on first offline launch; personal definitions and personal exercise logs never enter remote sync, while shared exercise logs continue to sync.
- **AC-14** A valid code imports a new independent local copy with no recorded statistics. Invalid or unsupported codes show an error and save nothing. When no separately stored statistics exist, an empty state is shown; statistics reset is deferred.
- **AC-15** Verify web keyboard access, labels, screen-reader behavior and contrast. Native testing remains deferred.

## Decisions and boundaries
- No Supabase lookup, encryption, account requirement or cloud backup for custom exercises.
- Codes carry definitions only. Encoding is for portability, not secrecy. A longer code is acceptable.
- Local data can be lost on uninstall or device loss. Sharing a definition is not a backup of statistics or history.
- Existing personal rows and references require a safe migration to local storage before removing their sync path. Migrate only locally available data for the active owner, preserving IDs and references. Preserve other legacy and cloud data, report data that cannot be migrated, and do not automatically download or delete server rows.
- Workout execution and a full statistics dashboard remain outside scope. Use the existing metric kinds and fields; do not invent a new logging system.
- Native testing, illustrations, favorites and future Plans selection remain deferred.

## Clarifications
- After migration, the personal library is device-wide and remains visible after account changes or sign-out. Other accounts' cached legacy entries must not be exposed during migration.
- Migrate the active owner's locally available data only. Preserve other legacy and cloud data, and report data that cannot be migrated; do not automatically download or delete server rows.
- No separate exercise-statistics store currently exists. Show an empty statistics state and defer reset until separate statistics exist. Never erase workout history as part of a statistics reset.
- Export and import the complete exercise-level metric configuration supported today: kind and classifications. Do not include plan targets or add metric fields.
- Keep main's four-tab navigation and its Plans and Exercises Training pages, with Today’s History accessible.
- Definitions are device-wide; personal exercise logs are local and scoped to the signed-in account. Shared exercise logs continue syncing. Preserve existing cloud history, with local overrides for edits and deletes of previously synced personal logs.
- Proceed locally despite the unavailable branch protection check. This explicitly accepts that uncertainty; it does not authorize Git mutations or a hosted rollout.

## Open questions
None.

