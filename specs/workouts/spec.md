# Workouts

## Status

Draft for clarification and approval. This specification does not authorize implementation.

## Problem

People can browse exercises and preview workouts on Today, but cannot yet create reusable workouts, perform and record their sets, or follow their workout history and progress in a consistent flow. Training must remain usable without a network connection while respecting the existing privacy boundaries for personal exercises.

## Goals

- Create reusable workout templates and start actual sessions from a template or from scratch.
- Configure ordered exercises, working sets and repetition ranges; record actual sets individually using wheel pickers.
- Pause, resume, finish or discard a session and review recorded history and exercise progress.
- Suggest increasing an exercise's weight when all its working sets reach the top of the prescribed repetition range, allowing the person to choose a weight increase or a repetition-range change.
- Keep Today, history and progress consistent with recorded activity, support offline use, and preserve exercise privacy.
- Follow the existing PrTracker mobile, accessibility, glass, topographic and motion conventions.

## Non-goals

- Weekly scheduling and changes to schedule management.
- Duration or rest targets and timers, supersets, advanced timers and PR celebrations.
- Sharing personal exercise definitions or logs through workout sync, or changing the Exercises privacy contract.
- Choosing storage, synchronization implementation or other technical architecture.

## User stories

- As a person planning training, I can save and edit an ordered template with exercises and set targets for reuse.
- As a person training, I can start from a template or scratch, enter each set's actual repetitions and weight, pause and resume, and finish or discard my session.
- As a person progressing a lift, I can see when all working sets meet the top of a rep range and choose a weight increase or a repetition-range change.
- As a person reviewing training, I can see actual completed sessions and exercise progress and find matching activity on Today.
- As a person training offline, I can use locally available workouts and exercises and know whether a save failed.
- As a person using personal exercises, I can trust that their definitions and logs remain within the existing device and account privacy boundaries.

## Functional requirements

1. Provide a way to create, view and edit reusable templates, including a name and an ordered list of exercises selected from the available library. Configure a working set count and repetition range for each exercise; an initial target weight is not required. Use wheel pickers for working set counts, repetition ranges, actual repetitions and decimal weights. Support weight-and-repetitions exercises only for workout recording; explain when another metric cannot be recorded. Use positive whole numbers for set counts and repetitions, and nonnegative decimal weights including zero in the selected unit, using existing weight precision. Choose practical picker limits during planning. Validate input and show actionable errors without losing unsaved input.
2. Start a distinct session from an available template or from scratch. A template-based session begins with that template's configured exercises and targets; a scratch session has no template association. Support selecting and ordering exercises in a scratch session. Preserve the actual data of completed sessions when a template is subsequently edited. Confirm template deletion and retain associated sessions. Preserve historical exercise names and results, label archived or unavailable exercises, and prevent their new selection.
3. Record one working set at a time, with its actual repetitions and weight, and make completed and remaining sets distinguishable. The first logged weight establishes the exercise’s baseline; future workouts suggest its last logged weight. For a subsequent set, carry forward the previous set’s weight and leave repetitions unselected. Show a save failure without reporting the set as recorded and retain the entered values for retry.
4. Allow a person to add, remove, reorder and correct exercises and sets during a session, with confirmation before deleting recorded data. Allow a person to pause and resume an in-progress session, finish it after recording at least one set, or discard it with confirmation. Represent unrecorded planned sets as incomplete. Allow only one active or paused session at a time. Preserve successfully recorded session data across leaving and reopening the app. Do not count discarded sessions as completed activity.
5. For a prescribed repetition range, suggest increasing the exercise's weight when all its working sets meet or exceed the range's upper bound at the same weight. The person chooses whether to increase weight or change the repetition range; do not impose a fixed increment or automatically change a template. After finishing a template-based session, offer an optional template update with per-exercise selection and explicit confirmation.
6. Provide session history and exercise progress based on recorded actual sets. Show completed sessions newest first with date, exercises and actual sets, and allow opening them. Allow completed sets to be edited or individually deleted with confirmation and completed sessions to be deleted with confirmation; other completed-session details remain unchanged. Show an exercise’s actual set history over time using the existing Exercises progress time ranges. Keep Today activity consistent with the same sessions: completed sessions count as done, and in-progress sessions with recorded sets count as partial, in accordance with the existing Today specification. Do not fabricate missing activity or workout details.
7. Allow everyone, including people who are not signed in, to create templates and record sessions. Allow locally available templates, exercises and sessions to be used without connectivity; retain locally saved changes across restart. Ask before associating guest data with an account; keep it local until the person chooses. Keep guest logs, including personal exercise logs, in a separate device-local guest scope; retain them there if association is declined, without exposing them to an account or uploading them. Keep account-owned sessions accessible only to their owner, suspending an active session on sign-out or account change and restoring it when that account returns. Explain loading, empty and read/write failure states, with retry where applicable.
8. Respect Exercises' existing boundary: personal exercise definitions are device-wide; personal exercise logs are local and scoped to the signed-in account; shared exercise logs continue to sync where safe. Templates referencing personal exercises remain local; shared-only templates synchronize where safe. For mixed sessions, synchronize safely classified shared exercise data, keeping session-level information local whenever it could reveal personal exercise activity or safe classification is uncertain. Preserve existing cloud history and avoid exposing personal data through shared synchronization.
9. At 360 × 780 CSS pixels in light and dark themes, keep content readable and controls reachable without horizontal scrolling. Provide accessible names and states, keyboard operation where supported, and at least the existing 40 px touch target. Retain GlassCard, the topographic background, rubber-band scrolling and reduced-motion behavior described in the style guide.

## Acceptance criteria

- **AC-1:** A person creates a named template containing two available exercises in a chosen order, sets working set counts and repetition ranges using wheel pickers without requiring target weights. Reopening the saved template shows the same order and values.
- **AC-2:** Editing a template's name, exercise order, set counts or repetition ranges and saving it changes the reopened template; previously completed sessions retain their recorded names, exercises and actual set values.
- **AC-3:** Starting from a selected template creates a distinct session with that template's ordered exercises and configured targets. Starting from scratch creates a session without a template association and allows exercises to be selected and ordered.
- **AC-4:** In an active session, entering repetitions and weight with wheel pickers and confirming one set records exactly that set, shows its actual values and distinguishes it from remaining sets. The first logged weight establishes the baseline and future workouts suggest the last logged weight. The next set carries forward the previous actual weight and leaves repetitions unselected. A failed save reports an error, retains the values and does not show the set as recorded.
- **AC-5:** After recording a set, pausing and leaving the app, reopening and resuming the session restores its recorded values and current state without requiring a network connection.
- **AC-6:** Finishing a session makes it available in history as completed. Confirming discard removes it from active sessions and does not count it as completed in history or Today; canceling discard retains it. Only one active or paused session can exist at a time. A session requires at least one recorded set to finish; unrecorded planned sets remain incomplete.
- **AC-7:** For an exercise prescribed three working sets of 5–8 repetitions at 20 kg, recording 8 repetitions on all three produces an increase suggestion for that exercise. Sets above 8 also qualify. If any working set is below 8, remains unrecorded, or uses a different weight, no such suggestion is shown. The person can choose to increase weight or change the repetition range; no fixed increment is required and the template is not changed automatically. After finishing a template-based session, the chosen change is offered as an optional source-template update with individual exercise selection and explicit confirmation; the current session is not automatically altered.
- **AC-8:** History displays completed sessions newest first with their date and actual recorded exercises, repetitions and weights. A person can open a session and delete it with confirmation. Completed sets can be edited or individually deleted with confirmation in History; other completed-session details remain unchanged. Exercise progress uses the existing Exercises progress time ranges. Exercise progress reflects recorded actual sets and does not present template targets as completed results.
- **AC-9:** A finished session appears as done on its activity date in Today; an in-progress session with a recorded set appears as partial, subject to Today's existing aggregation rules. Discarded sessions do not create done activity. Existing scheduled and neutral-day behavior remains intact.
- **AC-10:** With networking disabled, a locally available template can be reopened and used to start, record and finish a session; locally saved data is still available after app restart. Guest data remains in a separate device-local guest scope until the person chooses whether to associate it with an account; if declined, it remains there without account exposure or upload. Account-owned sessions are accessible only to their owner, and an active session suspended on sign-out or account switch is restored when that account returns. Read and write failures are distinguishable from empty data and offer retry without claiming success.
- **AC-11:** Personal exercise definitions remain visible device-wide, while personal exercise logs are accessible only to the signed-in account that recorded them and are not uploaded. A template containing a personal exercise remains local. Shared exercise logs and shared-only templates continue to sync where safe. For mixed sessions, safely classified shared exercise data may sync, while session-level information remains local if it could reveal personal exercise activity or safe classification is uncertain. Existing cloud history is preserved.
- **AC-12:** At 360 × 780 CSS pixels in light and dark themes, workout flows are readable and reachable without horizontal scrolling. Interactive controls expose accessible names and relevant states, support keyboard operation where available, and meet the existing 40 px minimum touch target.
- **AC-13:** Workout screens retain existing GlassCard and topographic styling and shared boundary scrolling behavior. With Reduce Motion enabled, transitions do not require motion to communicate state and motion-dependent transitions update immediately.
- **AC-14:** Invalid template or set input produces an actionable error and saves no invalid change; entered values remain available for correction.

## Clarifications

- Workouts include reusable templates and actual sessions; a session can start from scratch or a template.
- Working set counts, actual repetitions, repetition ranges and weights use wheel pickers. Duration and rest targets are excluded. Sets are recorded one at a time.
- When all working sets reach the top of the prescribed repetition range, suggest a weight increase; the person chooses the amount.
- Offline use is a priority; shared data syncs where safe. Personal exercise definitions are device-wide, and personal exercise logs are account-local.
- The next set carries forward the previous set's weight; repetitions remain unselected.
- After finishing a template-based session, updating the template is optional, with per-exercise selection and explicit confirmation.
- Only one active or paused session is allowed at a time. Completed sets can be edited or individually deleted with confirmation in History; other completed-session details remain unchanged. Exercise progress uses the existing Exercises progress time ranges.
- Everyone can create templates and record sessions, including without signing in.
- Shared-only templates and safely classified shared exercise data synchronize where safe. Mixed-session details that could reveal personal exercise activity, or whose safe classification is uncertain, remain local.
- During a session, exercises and sets can be added, removed, reordered and corrected; deleting recorded data requires confirmation. Finishing requires at least one recorded set, and unrecorded planned sets remain incomplete.
- Weights support decimals. Workout recording supports weight-and-repetitions exercises only; explain when another exercise metric cannot be recorded.
- Progression is a suggestion; the person chooses whether to increase weight or change the repetition range. Sets at or above the upper bound qualify only if all working sets use the same weight. Offer the chosen change as an optional source-template update after finishing, with per-exercise selection and explicit confirmation; do not automatically alter the current session.
- Ask before associating guest data with an account; preserve guest data locally until a choice. Account-owned sessions are accessible only to their owner. Suspend an active session on sign-out or account switch and restore it when that account returns.
- History shows completed sessions newest first with dates, exercises and actual sets, and allows opening them. Exercise progress shows actual set history over time; Today follows its existing aggregation rules.
- Preserve historical names and results for archived or unavailable exercises, label them and prevent new selection. Confirm template deletion without deleting sessions; allow completed-session deletion with confirmation.
- Templates define each exercise’s set count and repetition range without requiring an initial target weight. The first logged weight establishes the baseline; future workouts suggest the last logged weight.
- When recorded set weights differ, leave any proposed template-update weight unselected and require the person to choose it.
- Completed sets may be individually deleted with confirmation; other completed-session details remain unchanged. Exercise progress uses the existing Exercises progress time ranges.
- Guest logs, including personal exercise logs, remain in a separate device-local guest scope before association; if association is declined, retain them there without exposing them to an account or uploading them.
- Set counts and repetitions are positive whole numbers; weights are nonnegative decimals including zero, in the selected unit and existing weight precision. Practical picker limits may be chosen during planning.

## Open questions

None.
