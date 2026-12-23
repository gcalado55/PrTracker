# Spec-driven development

The operating rules are in [workflow.md](workflow.md) and the branch decision
and Git safety rules are in [branch-gate.md](branch-gate.md).

Open PrTracker as the Codex project. After approving setup, give the orchestrator
a feature idea. For example, “Start SDD for workout notes. I want to record a
short note after each workout.” You can supply a slug such as `workout-notes`.

The orchestrator runs one named agent at a time. Each feature gets a directory
under `specs/<feature-slug>/`. Files appear as the work progresses.

| Phase | Result |
| --- | --- |
| sdd-specify | Requirements and numbered acceptance criteria in `spec.md` |
| sdd-clarify | Questions relayed through the orchestrator and answers recorded in `spec.md` |
| sdd-plan | Technical design and AC coverage in `plan.md` |
| sdd-tasks | Ordered checklist in `tasks.md` |
| sdd-implement | Source, tests and completed checkboxes in `tasks.md` |
| sdd-validate | Evidence and a verdict for every AC in `validation.md` |

Reply “Approve” to advance one step or “Revise AC-2 to cover empty notes”
to rerun the current agent with feedback. Answer clarification questions directly
or explicitly accept a proposed default. Answers alone do not approve the phase.

Tasks may suggest coherent batches. Implementation pauses after each task unless
you explicitly approve a batch or all tasks. If validation fails, choose the phase to revisit. Approve successful
validation to close the feature. Branches and commits require a separate request.

## Approving the plan and branch

At the Plan step, approve both the plan and the branch decision before Tasks.
The orchestrator checks local work and live GitHub branches, protections,
synchronization and open PRs for overlap. Related fixes usually stay on the
feature branch. Independent changes usually need a separate branch. A suitable
existing branch takes priority over a duplicate.

Choose a reply that matches the recommendation.

- "Approve the plan and continue on the current feature branch."
- "Approve the plan and switch to the existing feat/workout-notes branch."
- "Approve the plan, create and switch to feat/workout-notes from main locally."
- "Also publish that branch to origin and set its upstream."

New branch prefixes are `feat/`, `fix/`, `refactor/`, `design/`, `hotfix/` and
`chore/`. Direct implementation on main or the default branch needs explicit
permission. The gate repeats if scope changes significantly. If GitHub access
is limited, review the unknowns and request a retry or explicitly accept the
limitations along with your branch decision.

## Reviewing commits

After you approve successful validation, the orchestrator reviews the actual
changes and proposes logical commits once. Review each file list and message.
For example, `feat(workouts): add notes to completed workouts` identifies both
the area and behavior. Complex changes include a body explaining the reason.
Reply "Stage the listed files and create the proposed commits" to authorize
that work. Pushing, opening a pull request and merging each need authorization.
