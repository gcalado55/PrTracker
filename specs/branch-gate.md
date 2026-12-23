# Branch decisions and Git safety

### Branch decision gate

After a new plan or a material plan revision, the orchestrator must complete the following read-only
assessment before presenting the Plan report. Refresh live evidence if relevant Git or GitHub state changes, scope changes
materially, or the approved branch becomes unsuitable. Reuse verified findings
for editorial revisions when still current. No additional agent runs.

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
