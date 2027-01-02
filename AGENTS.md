This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Consult the matching versioned docs (reuse verified references for the same SDK and API): `https://docs.expo.dev/versions/v<major>.0.0/`
3. For unresolved API questions, consult https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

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

For source changes, run relevant checks and lint/typecheck at the end of
the approved work or batch. Run earlier checks when shared interfaces change
or a failure could invalidate dependent work. For read-only or documentation
work, verify the relevant evidence and references. Report unavailable checks.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- Design mobile first. Verify controls at 360 px phone width, keep touch targets at least 40 dp (prefer 48 dp), and check spacing, reachability, and dismissal for menus and dialogs.
- Preserve rubber-band edge scrolling and the shared delayed surface motion on new or revised screens and scrollable dialogs. Respect Reduce Motion and verify scrolling on both short and long content.

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project context

The context vault is C:/Users/Gabriel Calado/Documents/GymAppVault.
For substantial work or resumption, read _active-context.md and consult
00-INDEX.md. Search note summaries and open only relevant notes. Verify
important claims against current code and Git. Skip vault reads for small,
self-contained tasks. Never access .obsidian/. Approved SDD artifacts live
in specs/ in this repository. Update vault context only for durable decisions
or meaningful handoffs, with authorization for external writes.

## SDD

For requested or resumed SDD, follow specs/workflow.md. Use the six named
agents sequentially, with explicit user approval at each phase or approved
implementation batch. Preserve stable AC IDs, task checks and decisions.
Assess the branch at the start using specs/branch-gate.md. Recheck after planning
when scope or Git state changes. The orchestrator coordinates Git and assigned
agents execute explicitly approved operations. Preserve existing work and require
explicit permission for Git mutations. Read specs/branch-gate.md before any Git mutation, including outside
SDD. Failed validation returns to the user for a decision.

## Context and checks

Read relevant artifact sections, global constraints and dependencies. Expand
reads when uncertain. Pass paths and IDs instead of copying full documents.
Use targeted searches and bounded output. Show actionable failure diagnostics.
Run task-specific checks and final independent AC validation. Never mark
unavailable required evidence as passed.

## Reporting

Keep routine reports brief with completed IDs, checks, risks and next approval.
Expand for decisions, failures and blockers. Keep detailed evidence in the
relevant artifact. The orchestrator gives the user readable summaries.

## Graphify

Use the local Graphify graph for broad dependency and architecture questions.
From this checkout, run `& .\scripts\graphify.ps1 update` at the start of
SDD work and after source changes before validation or further graph queries.
The wrapper uses the shared repository's Python environment and writes a
separate graph in this checkout. Query with
`& .\scripts\graphify.ps1 query "question" --budget 1200`.
Use `explain "symbol"` or `path "A" "B"` through the same wrapper.
Verify important findings against source. Use targeted searches for simple
lookups or if the graph is unavailable or stale. Graphify is advisory and
does not replace required tests or approval gates. Do not run semantic document
or media extraction without an explicit request.

## UI design guidance

For interface work, read `.agents/skills/ui-ux-pro-max/SKILL.md` and use its
local search tools. Consult `docs/style-guide.md` and existing PrTracker
components and tokens. When the guide conflicts with a justified usability
or accessibility improvement, prioritize the skill and document the reason.
