# Training tab and exercises

Status: approved on 2026-12-26. Branch: `feat/training-exercises`.

## Problem

Plans and Exercises are separate placeholder tabs. People cannot browse exercises, add their own, record a set or see how an exercise has progressed. Someone who changes plans several times a year needs one continuous history per exercise, whichever plan, if any, each set came from.

## Goals

- Combine Plans and Exercises in one Training tab, with both pages easy to discover.
- Make the exercise library searchable and let people add their own exercises.
- Let people record sets for an exercise without a plan.
- Show an exercise's whole history and progress, independent of plans.
- Work offline and preserve the established look and motion.

## Non-goals

- Creating, editing or activating plans (`weekly-plans`).
- Water tracking (`water-tracking`).
- Starting a workout from a plan or Today, rest timers, live PR celebrations and workout summaries (later feature).
- The full workout History screen.
- Showing a client's exercise history to a trainer.
- Importing data, exercise photos, videos or instructions.

## User stories

- As a person training, I want to find an exercise quickly and record what I just lifted.
- As a person whose gym has unusual equipment, I want to add an exercise that is not in the library.
- As a person who used four plans this year, two with chest press, I want to see all my chest press history in one place.
- As a person tracking progress, I want to see how much I lifted for an exercise over the last year.
- As a person who made a typing mistake, I want to correct or delete a recorded set.

## Functional requirements

### Training tab

- Replace the Plans and Exercises tabs with one Training tab containing a Plans page and an Exercises page. Show both names as visible labels. People can switch by tapping a label or swiping.
- Until `weekly-plans` ships, the Plans page says that plans are not available yet and offers no nonfunctional action.

### Exercise library

- List the shared exercises and the person's own active exercises, grouped by body region. Support searching by name and filtering by body region.
- Make exercises the person has recorded recently quick to reach.
- Let people create an exercise with a name, body region, equipment and type (weight and reps, bodyweight, time or distance), and optionally a specific muscle. While they type a name, suggest similar existing exercises to avoid splitting their history. Suggestions never block creation.
- Let people edit and archive their own exercises. Shared exercises cannot be edited or archived. Archiving keeps all history.
- The type cannot change once an exercise has recorded sets, since old sets would lose their meaning.

### Recording sets

- Keep set logging on the exercise's second page, reached by swiping or tapping its line at the bottom. An archived exercise has no logging page.
- From an exercise, let people record one or more sets for today or an earlier date. Fields follow the exercise type: weight and reps; reps with optional added weight; time; or distance with optional time.
- For dumbbell exercises, a hint says to enter the weight of one dumbbell. Offer the most recent working set's values as a starting point. Allow a set to be marked as a warm-up.
- Sets recorded for the same exercise on the same day outside a plan belong to one session. If a workout is in progress, sets recorded for today join it.
- A recorded session counts as workout activity on its day in Today.
- Let people edit and delete recorded sets. Deleting a session's last set removes that session if it was created by recording from an exercise.

### History and progress

- An exercise opens on its Progress page: the best result, the chart and its summary. Individual sets are not shown there. A History button opens them on their own screen, as Weigh-ins does for body weight.
- In History, show every completed set the person has recorded for the exercise, from any plan, deleted plan or no plan, grouped by session with the newest first. Lay it out like Weigh-ins: one year at a time, by month, each month led by its best result and how that compares with the month before.
- Show a progress chart with month, year and all-time ranges, opening on year. Each session contributes one point.
- For weight-and-reps exercises, chart the heaviest set by default and offer estimated one-rep max. For other types, chart the best result: most reps for bodyweight, longest time for time, and longest distance for distance.
- Show the person's best result and the change across the selected range.
- Leave warm-up sets out of charts and bests, but show them, identified as warm-ups, in history.
- Display weights in the person's chosen unit.

## Acceptance criteria

### Training tab

- **AC-1:** The tab bar shows Training in place of Plans and Exercises. Other tabs keep their order and behavior.
- **AC-2:** Training shows visible Plans and Exercises labels. Tapping a label or swiping changes page, and the selected page is identified visually and to assistive technology.
- **AC-3:** Before `weekly-plans` ships, the Plans page explains that plans are not available yet and shows no nonfunctional action.
- **AC-4:** Links or saved routes to the former Plans and Exercises tabs open the matching Training page instead of an error.

### Exercise library

Since 2026-12-27, [the body map](../exercise-body-map/spec.md) changes how AC-5 and AC-6 are met, and removes the recent section (AC-7).

- **AC-5:** Exercises lists all shared exercises and the person's own unarchived exercises by body region. Another person's exercises never appear.
- **AC-6:** Searching "press" lists every exercise with "press" in its name, ignoring case. Combining search with a body region applies both. No matches shows an empty state offering to create an exercise with that name.
- **AC-7:** After recording Bench Press, it appears in a recent section, with the most recently recorded exercise first. The section is hidden while there are no recorded exercises.
- **AC-8:** Creating an exercise with a valid name, body region, equipment and type adds it to the library immediately. A blank name or one over 80 characters cannot be saved, and the reason is shown.
- **AC-9:** Typing "chest press" while creating an exercise suggests Chest Press Machine. Choosing the suggestion opens that exercise without creating another. The person can ignore it and continue.
- **AC-10:** A person can edit and archive their own exercise. Shared exercises offer neither action.
- **AC-11:** An archived exercise leaves the library and search but keeps its history. The person can find archived exercises and restore them.
- **AC-12:** The type of an exercise with recorded sets cannot be changed, and the reason is shown.

### Recording sets

- **AC-13:** Recording 60 kg × 10 for Chest Press Machine shows that set in its history immediately, without a plan.
- **AC-14:** The form shows only the fields that apply to the exercise type. Invalid or missing required values cannot be saved, and the reason is shown. Zero added weight is valid for bodyweight exercises.
- **AC-15:** With earlier sets recorded, the form starts with the values of the most recent working set. Without earlier sets, no values are invented.
- **AC-16:** A set can be recorded for an earlier date and appears on that date in history and the chart. Future dates cannot be chosen.
- **AC-17:** Two sets of one exercise recorded on the same day outside a plan appear as one session. With a workout in progress, a set recorded for today appears in that workout instead.
- **AC-18:** After recording a set outside a plan, Today shows a completed workout for that day and the consistency calendar marks the day Done.
- **AC-19:** Editing a set updates history, best result and chart. Deleting asks for confirmation. Deleting the last set of a session created from an exercise removes the session from Today and the consistency calendar. A workout created any other way is kept.

### History and progress

- **AC-20:** Given chest press sets recorded under two different plans, under a since-deleted plan and without a plan, the exercise shows all of them in one history and one chart.
- **AC-21:** History lists sessions newest first, by month and one year at a time, each with its date, best working set and change since the session before. Tapping a session shows its completed sets. Planned sets that were not completed do not appear.
- **AC-22:** The chart opens on the last year and can switch to the last month or all time. It plots one point per session within the range.
- **AC-23:** For a session of 60 kg × 10, 70 kg × 5 and a 90 kg warm-up, the heaviest-set chart shows 70 kg. History shows all three sets with the warm-up identified.
- **AC-24:** Estimated one-rep max uses weight × (1 + reps ÷ 30), and exactly the lifted weight for one rep. It is labelled as an estimate. For the working sets in AC-23, it shows 81.7 kg, from 70 kg × 5.
- **AC-25:** Bodyweight, time and distance exercises chart most reps, longest time and longest distance respectively. They do not offer a one-rep max.
- **AC-26:** The exercise shows its all-time best with its date, and the change between the first and last sessions in the selected range. With fewer than two sessions in the range, no change is shown.
- **AC-27:** An exercise with no sets shows an empty state with an action to record the first one. A range with no sessions says so without implying there is no history at all.
- **AC-28:** Weights are entered and displayed in the person's chosen unit. Changing the unit changes the display without altering recorded lifts.

- **AC-34:** An exercise opens on Progress, with Log sets as its second page. Two plain lines at the bottom stand for the pages, as in the Progress tab. Swiping or tapping a line changes page, and screen readers hear the page's name and which one is selected. What was typed stays when changing page. Swiping from Log sets returns to Progress instead of leaving the exercise.
- **AC-35:** Progress shows no individual sets. A History button there opens every session on its own screen, and Back returns to the exercise.

### Across the feature

- **AC-29:** Without a connection, people can browse, search, create exercises, record and edit sets and view history. Changes survive restarting the app and reach the account once a connection returns.
- **AC-30:** Loading, missing and failed data are shown distinctly. A failed save is reported, keeps what was typed and is never shown as saved.
- **AC-31:** At 360 × 780 CSS pixels in light and dark themes, content is readable without horizontal page scrolling. Touch targets are at least 40 px and controls expose accessible names and states. The keyboard does not cover the active field or make saving unreachable.
- **AC-32:** Chart information is also available as text to assistive technology. With Reduce Motion enabled, changes happen without decorative movement.
- **AC-33:** The tab keeps the existing glass surfaces, topographic background, shared wave continuity and scrolling behavior. Touching the chart does not change the Training page by accident.

## Clarifications

Decided by the user:

- Exercises becomes a page beside Plans, similar to the pages in Progress.
- Exercise history covers all recorded sets, not one plan.
- Water has its own tab. The final order is Today, Training, Water, Progress, Profile. This feature alone delivers Today, Training, Progress, Profile.

Approved by the user on 2026-12-26 with the recommended defaults:

- "Log new exercises" means both adding an exercise and recording sets for one.
- The chart opens on the heaviest set, with estimated one-rep max as an option.
- Recording sets outside a plan counts as a workout that day.
- Sets can be recorded for earlier dates.
- Dumbbell weight is the weight of one dumbbell, with a hint beside the field.
- Bodyweight exercises chart most reps. Added weight is visible in history.

Changed by the user on 2026-12-27, after trying the app:

- The exercise page is split in two: the chart first, set logging second.
- Most people only want the chart, so the set history moved behind a button (AC-34, AC-35).
- History follows the format of Weigh-ins. A month leads with its best result, since an average would mix heavy and light days.
- The pages carry plain lines without names, and History sits beside the best result, to save height.

## Dependencies

- `weekly-plans` fills the Plans page and reuses exercise search and browsing. Its implementation follows this feature.
- `water-tracking` adds a tab and a Today card. It can proceed in parallel, but both features change the tab bar, so whichever merges second must reconcile it.

## Open questions

None.
