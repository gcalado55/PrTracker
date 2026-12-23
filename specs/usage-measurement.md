# Comparing Codex usage

Run equivalent tasks from the same project snapshot with the same approval
and verification requirements. Compare several runs where practical.

If needed, inspect the last cumulative token usage counter in the local Codex session JSONL under ~/.codex/sessions/.
Use fresh sessions or subtract a starting cumulative counter for a partial
session. Account for child sessions separately and check for inherited history
before summing. Reasoning tokens are included in output tokens. Record elapsed
time, repair cycles, approvals, and acceptance coverage alongside the counts.
Compare cost per successful feature only if applicable pricing or billing data
is available. Cached input and output have different cost weights.
