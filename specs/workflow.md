# SDD workflow

Start with the user's feature idea and explicit setup approval. Before specification,
run the initial branch assessment in specs/branch-gate.md. Ask about any needed
commit, push, branch creation or pull request separately, and carry out only the
operations the user approves. Create artifacts
under specs/<slug>/ as phases run. Preserve existing work.

Run one named agent at a time in order: sdd-specify, sdd-clarify, sdd-plan,
sdd-tasks, sdd-implement, sdd-validate. Give each a fresh context with the
assignment, artifact paths, relevant IDs and user feedback. Do not launch nested
Codex processes or substitute roles if dispatch fails. Report availability
problems before proceeding.

After each phase, relay the report and wait for explicit approval. Revisions
return to the same agent. Clarification relays up to five questions with
recommended defaults per round. Answers alone do not approve the spec.
Record resolved ambiguities or explicitly accepted uncertainties. Obtain
approval before planning.

After Plan, refresh the branch assessment if scope or Git state materially changed.
Obtain plan and branch approval before Tasks. Reuse an unchanged approved branch
decision. Plan approval grants no additional Git permissions.

Tasks may suggest coherent batches with dependencies, AC references and
individual done checks. The user must explicitly approve a batch or all tasks.
Otherwise assign one task at a time. Check dependencies as work proceeds and
stop on failures or decisions outside the approved scope. Wait for approval
before validation.

Implementation reads global constraints, approved decisions, assigned tasks,
dependencies, relevant ACs and plan sections. Read complete artifacts if
needed to resolve uncertainty. Run task-specific checks and shared lint and
typecheck at the approved checkpoint, earlier for risky shared changes.
Tick tasks only after their required checks pass.

Validation independently reviews all approved artifacts and implemented code.
Run applicable tests, lint, typecheck and required builds or native checks.
Record exact commands, evidence and PASS or FAIL for every AC. Mark blocked
required checks as FAIL with the reason. Do not repair code during validation.
On failure, report IDs and evidence and wait for the user to choose a phase.
After successful validation, obtain final approval. Follow the commit proposal
and Git permission rules in specs/branch-gate.md.

## Reports

For routine success, include completed IDs, checks, outstanding risks and the
next approval. Omit unchanged context. Explain decisions with options and
tradeoffs. For failures, include evidence, affected ACs or tasks, impact and
the decision needed. Keep detailed evidence in artifacts. The orchestrator
relays readable summaries without losing information needed for approval.
