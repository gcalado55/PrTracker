# Exercises local implementation evidence

This is implementation evidence, not independent AC validation. The isolated server fixture is a prototype, not a hosted migration or release approval.

## Checks

- `node scripts/generate-exercise-catalog.mts --check`: PASS, 106 unique rows.
- `node scripts/test-exercises.mts`: PASS, device library assertions.
- `node scripts/test-exercise-code.mts`: PASS, codec assertions.
- `node scripts/test-today.mts`: PASS, calendar and exercise reference assertions.
- `python scripts/test-sync-streams.py`: PASS against isolated exercises-fresh Supabase and PowerSync services with a local key. Trainer, active client, former client and stranger streams passed before and after unlinking; the fixture covers trusted provenance, classification changes and backfill.
- `python scripts/test-exercise-integration.py`: PASS against the same isolated services, including connector preservation/migration assertions, private row exclusion, shared and unrelated sync, and unchanged legacy server history.
- `node node_modules/typescript/bin/tsc --noEmit`: PASS.
- `node node_modules/expo/bin/cli lint`: PASS with one existing `react-hooks/exhaustive-deps` warning in `auth-provider.tsx:133`.

## Observed preview and limits

The implementation review observed the light library at 360 × 780 and the dark pre-session library in an isolated 360 × 780 web preview. In the latter, creation, reload persistence, sharing, cancel and repeated confirmed imports, editing, archive and restore, empty history, invalid-code retention and keyboard submission/escape were observed. Dialog backing was visually checked. These observations were reported by the implementation orchestrator.

Actual screen-reader audio, runtime Reduce Motion behavior and a complete contrast audit remain unverified. Native testing is deferred. Real logger, progress, History, mixed-workout and upgrade-lineage evidence and AC-10 require separately authorized integration with main. Fixtures do not establish those passes. Independent validation must record blocked required evidence as failures rather than infer passes from this file.

Account sync remains paused by default. The local classifier and backfill need independent review, production authorization and verified provenance before any compatible endpoint rollout; unknown legacy data remains unclassified. The legacy stream is unchanged and must not be opted into as compatible.
