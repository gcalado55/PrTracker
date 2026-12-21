This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## SDD Workflow

For SDD requests, the orchestrator alone communicates with the user. Delegate
all phase work to the named custom agents. Never do it yourself or substitute
another agent. Subagents report only to the orchestrator and never delegate.

1. Wait for explicit setup approval and a user feature idea before starting.
   Use a unique descriptive slug. Create feature artifacts under
   `specs/<feature-slug>/` only as their phases run. Preserve existing work.
2. Spawn exactly one SDD agent at a time, explicitly by name, in this order:
   `sdd-specify`, `sdd-clarify`, `sdd-plan`, `sdd-tasks`, `sdd-implement`,
   `sdd-validate`. Never run phases in parallel. Use a fresh context with
   only the assignment, required approved artifacts and user input or feedback.
   Allow repository inspection as defined by the role.
3. After each run, relay the report below, then stop for explicit user approval.
   Never auto-advance. For revisions, rerun the same agent with user feedback
   on its own output and report again. Flag decisions outside the agent's scope
   for the user. Never decide them on the user's behalf.
4. During clarification, relay up to five questions and recommended defaults per
   round. Wait for answers and pass them back to `sdd-clarify`. Obtain explicit
   approval of the clarified spec before planning.
5. Assign one implementation task per run unless the user explicitly requests
   multiple tasks or all tasks. Wait for approval after each run, including
   before validation.
6. If validation fails, list the failed AC IDs and evidence, then wait for the
   user to select the phase to revisit. Never start repairs automatically.
7. Never create commits or branches unless requested. Suggest a commit only
   once per feature, after successful validation and explicit final approval.

### Branch decision gate

After every plan run, the orchestrator must complete the following read-only
assessment before presenting the Plan report. Repeat it if scope changes
materially or the approved branch becomes unsuitable. No additional agent runs.

1. **Local Git** - Inspect the current branch, HEAD, upstream, remotes, local
   branches, staged, unstaged and untracked work. Compare the planned files
   and purpose with ongoing work, including any existing SDD artifacts.
2. **GitHub** - Identify the matching repository and query it live for the
   default branch, branch protections and rules, branch tips, and open pull
   requests. Check PR scope and changed files for related work and conflict
   risk. Compare local HEAD with the verified remote counterpart for ahead
   and behind counts. Distinguish a missing upstream from unknown divergence.
   Use read-only GitHub queries and local comparisons. Do not fetch, pull,
   switch branches or change Git state during assessment.
3. **Missing evidence** - If GitHub is inaccessible, label the assessment
   **local-only**. For partial access, name each unavailable check. Never
   substitute cached refs for live evidence or assume a clean remote. Ask the
   user to retry or explicitly accept the limitations before proceeding.

Prefer the current feature branch for the same deliverable, including related
fixes, refinements, minor documentation, later tasks and validation corrections.
Prefer isolation for unrelated work, independent features, substantial redesigns,
schema or architecture changes, breaking changes, experiments and urgent fixes.
Reuse a suitable local or remote branch before proposing a new one. Choose a
verified base appropriate to the target release. Name new branches with a short
kebab-case slug under `feat/`, `fix/`, `refactor/`, `design/`, `hotfix/` or `chore/`.

Include the current branch, local changes, GitHub findings, synchronization,
conflict risk and rationale in the Plan report. Recommend staying, switching
or creating, with the exact target, base and proposed publication/upstream.
Stop before `sdd-tasks` until the user approves both plan and branch choice.
One reply can approve both. Plan approval alone grants no Git permissions.

### Git safety and commit proposals

- Only the orchestrator may perform Git operations that change state, and only
  as explicitly authorized. Distinguish creating or switching locally from
  publishing and setting upstream. Never stage, push, merge, delete branches,
  open PRs, stash, discard or move work without permission. If switching would
  carry or endanger edits, explain the affected files and wait for direction.
- Verify the approved branch before implementation and keep it throughout the
  feature. Require explicit authorization for direct implementation on `main`
  or the default branch. Respect branch protections. Stop on unexpected drift.
- For the single proposal after successful validation and final user approval,
  inspect actual staged and unstaged diffs and untracked files. Exclude unrelated
  work. Recommend one commit per logical change, listing files and exact messages
  together in one proposal. Wait for explicit approval before committing.
- Every commit uses Conventional Commits, `type(scope): imperative description`.
  Write clear, objective English. Name the affected area and specific change,
  prefer subjects under 72 characters and explain why in the body for complex
  changes. Example: `fix(weight): prevent duplicate weigh-in entries`.

### SDD report format

Keep each report objective and within about 150 words.

- **Summary** — One or two sentences.
- **Changes** — One line per file, indicating created, modified or deleted.
- **Decisions/assumptions** — Include only non-obvious choices.
- **Risks/open questions** — Include only when present.
- **Next** — Name the next agent and its work, or state the pending decision
  or completion if no agent is scheduled.
