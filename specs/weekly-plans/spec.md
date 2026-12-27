# Weekly plans

Status: approved by the user on 2026-12-26 (revision 2), with every item marked **default** confirmed.

## Problem

The Plans page is a placeholder, so nobody can create a plan in the app. The user thinks of a plan as a whole training week, with exercises chosen for each day and a rep range for each exercise, and expects to go through several plans in a year. Today currently treats every saved plan as a single workout and shows all of them at once, so it cannot tell a current plan from an old one.

## Terms

- **Plan:** the structure of a whole training week, Monday to Sunday, with an intended length. Example: "Winter strength", 12 weeks. A plan is never a single day's workout.
- **Day:** one weekday inside a plan. Each day has its own list of exercises, separate from every other day.
- **Planned exercise:** an exercise on a day, with its order and targets.
- **Active plan:** the one plan Today follows. Every other plan is inactive or archived.
- **Rest day:** a day with no exercises.

## Goals

- Build a whole training week by choosing the exercises for each day, with sets and a rep range for each exercise.
- Set how long the plan is meant to last.
- Reuse a day's training by copying it to other days.
- Keep several plans over time and choose which one is active.
- Make Today follow the active plan only, without changing what past days show.
- Work fully offline.

## Non-goals

- Starting or running a workout, logging sets, rest timers or personal records. Today's unavailable start actions stay as they are.
- The Training tab and its page labels, the exercise library, custom exercises, set logging and exercise history. `feat/training-exercises` owns these.
- Water tracking.
- Target weights, automatic progression, supersets, plan notes, rest times, different exercises from one week to the next within a plan, and automatic switching to another plan.
- Ready-made plan templates.
- Building the trainer feature. This spec only records what weekly plans mean for it.

## Dependency

Specification and technical planning can finish now. Implementation begins after `feat/training-exercises` is merged, because the Plans page sits in its Training tab and the exercise picker reuses its search and browse experience.

## User stories

- As a person planning my training, I want to choose exercises for each day of the week with a rep range, so I know what to do each day.
- As a person who trains the same way on two days, I want to copy Monday's exercises to Friday instead of adding them again.
- As a person following a plan, I want to set how long I intend to do it and see how far along I am.
- As a person who changes plans during the year, I want to switch plans and keep the old ones.
- As a person checking Today, I want to see only my current plan.
- As a person tracking consistency, I want past days to stay as they were when I change plans.
- As a person without a connection, I want to build and change plans normally.
- As a person using assistive technology, I want to build and reorder a plan without dragging.

## Functional requirements

### Plans page

- Show the active plan first, then inactive plans, with archived plans in a separate collapsed group.
- For each plan, show its name, intended length and training days. For the active plan, also show the current week, such as "Week 3 of 12". Identify the active plan with text, not colour alone.
- With no plans, explain what a plan is and offer to create one.

### Building a plan

- Creating a plan asks for a name and an intended length in weeks, from 1 to 52. The user can choose "No end date" instead. A new plan is inactive until the user activates it.
- The plan editor presents all seven days, Monday to Sunday. Each day shows its own exercises or "Rest".
- Each day is independent. Changing one day never changes another.
- A day can have an optional name, such as "Push". Without one, it is called by its weekday. (**default**)
- The user can copy a day's training to one or more other days in the same plan. The copy includes exercises, order, targets and the day's name.
- If a destination day already has exercises, the user chooses to replace them, add the copied ones after them, or cancel. (**default**)
- After copying, the days are separate and can be edited independently.
- The user can clear a day, which makes it a rest day.
- The user can duplicate a whole plan. The copy can be edited independently.
- Changes are saved as they are made, with no separate save step. (**default**)

### Plan length

- The length counts from the day the plan is activated. Week 1 is the first seven days. An inactive plan is not counting.
- The user can change the length at any time, including while the plan is active.
- When the intended length has passed, the plan stays active and Today keeps showing it. The app says the plan has reached its end and offers to extend it, choose another plan or stop it. (**default**)
- Activating a plan again starts its count from week 1.

### Exercises and targets

- The user adds library or custom exercises through the exercise picker, and can add several before leaving it.
- The same exercise can appear on several days, and more than once on one day, with separate targets.
- The user can reorder, edit and remove planned exercises.
- Targets are optional and depend on how the exercise is logged:

| Exercise type | Targets |
| --- | --- |
| Weight and reps | Sets and a rep range |
| Bodyweight | Sets and a rep range |
| Time | Sets and a duration for each set (**default**) |
| Distance | Sets and a distance for each set (**default**) |

- Sets are whole numbers from 1 to 20 and reps from 1 to 100. The lowest rep value cannot exceed the highest. Equal values are shown as one number.
- Invalid values are explained beside the field and are not saved.
- An archived exercise stays in plans that already use it, is identified as archived and is not offered in the picker.

### Active plan

- At most one plan is active. Activating a plan makes the previous one inactive. (**default**)
- Activation takes effect on the current day. The user can also deactivate the active plan and have none.
- A plan with no exercises on any day cannot be activated, and the app explains why.
- Today, its upcoming workouts and its plan-based start entries use only the active plan's days.
- With plans but no active plan, Today says so and links to Plans.
- On a rest day, Today says it is a rest day.

### Past days

- Activating, deactivating, editing, archiving or deleting a plan never changes whether a past day is shown as done, partial, missed or neutral. (**default**)
- A past day counts as missed only if the plan active on that day scheduled a workout for it and none was recorded. Counting starts the day after a plan is activated.
- Recorded workouts and exercise history are never changed by a change to a plan.

### Archiving and deleting

- Archiving hides a plan from the main list and keeps its contents. An archived plan can be restored as inactive.
- Deleting a plan is permanent and asks for confirmation that names it. Clearing a day that has exercises also asks for confirmation.
- Archiving or deleting the active plan warns that Today will have no active plan.

### Existing plans and trainers

- Plans saved in the earlier single-workout form are not lost. Each becomes its own inactive weekly plan with the same name and no end date. Its exercises, order and targets are placed on each of its weekdays, or on Monday if it had none. (**default**)
- A trainer will send a whole weekly plan, including its length. An accepted plan arrives as the client's own inactive copy, so it never replaces their active plan without a choice. This is a constraint for the later trainer feature. (**default**)

### Quality

- Creating, editing, activating, archiving and deleting work offline and sync later without being repeated by the user.
- If two offline devices activate different plans, both devices settle on the same single active plan after syncing.
- Distinguish loading, failed and empty states. Offer retry after a failure.
- Follow `docs/style-guide.md` and `docs/brand.md` in light and dark themes, and respect Reduce Motion.

## Acceptance criteria

### Plans page

- **AC-1:** With no plans, the Plans page explains what a plan is and offers a create action that asks for a name and a length, then opens the new plan. An empty name, or one over 80 characters, is rejected with an explanation.
- **AC-2:** Given an active, an inactive and an archived plan, the active plan is first and labelled "Active", the inactive plan follows, and the archived plan appears only after its group is expanded. Each shows its name, length and training days.

### Building

- **AC-3:** A new plan is inactive, and creating it does not change Today.
- **AC-4:** The editor shows all seven days, Monday to Sunday, in order. Each day with exercises lists its own, and days without any show "Rest".
- **AC-5:** Exercises can be added to Monday and different ones to Tuesday. Adding, editing, reordering or removing an exercise on one day changes no other day.
- **AC-6:** Withdrawn in revision 2. A weekday has one list of exercises, not several workout days.
- **AC-7:** Withdrawn in revision 2. There are no unscheduled workout days.
- **AC-8:** Duplicating a plan copies its length and every day's name, exercises, order and targets. The copy is inactive, and changing it leaves the original unchanged.
- **AC-9:** After any valid change, closing and reopening the app shows the change without a save action.

- **AC-36:** Copying Monday to Friday, when Friday is a rest day, gives Friday the same name, exercises, order and targets. Later changes to either day leave the other unchanged.
- **AC-37:** One copy action can target several days, such as Wednesday and Friday.
- **AC-38:** Copying onto a day that has exercises offers replace, add and cancel. Replace leaves only the copied exercises, add places them after the existing ones, and cancel changes nothing.
- **AC-39:** Clearing a day that has exercises asks for confirmation, then shows that day as "Rest" and changes no other day.
- **AC-40:** A day named "Push" shows that name in the editor and on Today. An unnamed day shows its weekday.

### Plan length

- **AC-41:** A length accepts whole weeks from 1 to 52, or "No end date". Other values are explained and not saved.
- **AC-42:** A 12-week plan shows "Week 1 of 12" on the day it is activated and "Week 2 of 12" seven days later. A plan with no end date shows no total.
- **AC-43:** Changing an active plan from 12 to 8 weeks keeps its current week and updates the total.
- **AC-44:** After the last day of the intended length, the plan remains active, Today still shows its days, and the app offers to extend it, choose another plan or stop it.
- **AC-45:** Activating a plan again after it was inactive starts at week 1 and leaves earlier past days unchanged.

### Exercises and targets

- **AC-10:** The picker offers library and custom exercises, excludes archived ones, and lets the user add at least two exercises in one visit. They appear in the order chosen.
- **AC-11:** A weight-and-reps or bodyweight exercise accepts 3 sets of 8–12 and shows "3 × 8–12". Equal bounds of 5 show "3 × 5".
- **AC-12:** Sets outside 1–20, reps outside 1–100, or a lowest value above the highest are explained beside the field, and the last valid value is kept.
- **AC-13:** A time exercise accepts sets and a duration, and a distance exercise accepts sets and a distance. Neither shows rep fields.
- **AC-14:** An exercise can be added without targets. The app shows that no target is set and invents no value.
- **AC-15:** Planned exercises can be reordered, and the new order remains after reopening and on Today.
- **AC-16:** Archiving an exercise used in a plan leaves it in that plan, labelled as archived, with its targets.

### Active plan and Today

- **AC-17:** Activating plan B while plan A is active leaves only B active. A remains in the list with its contents unchanged.
- **AC-18:** With plan A active and plan B inactive, Today's day preview, upcoming workouts and plan-based start entries contain only A's days. After B is activated, they contain only B's, including on the current day.
- **AC-19:** A plan with no exercise on any weekday cannot be activated, and the reason is shown.
- **AC-20:** With plans but none active, Today says no plan is active and links to Plans. The empty-workout entry and recorded workouts remain visible.
- **AC-21:** On a day without exercises in the active plan and without a recorded workout, Today shows a rest day.

### Past days

- **AC-22:** Given past days shown as done, partial, missed and neutral, each keeps its state after the user switches plans, changes, copies or clears days in the active plan, deactivates it, archives it or deletes it.
- **AC-23:** A plan activated on Wednesday creates no missed days on or before that Wednesday. From Thursday, a scheduled day that passes without a recorded workout is missed.
- **AC-24:** After a plan is deleted, workouts recorded from it keep their name, sets and place in exercise history.

### Archiving and deleting

- **AC-25:** An archived plan can be restored with its contents intact, and it returns as inactive.
- **AC-26:** Deleting a plan asks for confirmation that names it. Cancelling changes nothing.
- **AC-27:** Archiving or deleting the active plan first warns that Today will have no active plan. After confirmation, AC-20 applies.

### Existing data, offline and quality

- **AC-28:** Each earlier single-workout plan appears as its own inactive weekly plan with its name, exercises, order and targets on its original weekdays, or on Monday if it had none. An account without any gets no extra plan.
- **AC-29:** With networking disabled, the user can create, edit, activate, archive and delete plans, and Today updates immediately. The changes remain after a restart and sync when the connection returns.
- **AC-30:** After two offline devices activate different plans and reconnect, both show the same single active plan, and neither plan is lost.
- **AC-31:** Loading, failed and empty states are distinct. A failed read never appears as "no plans", and offers retry.
- **AC-32:** At 360 × 780 CSS pixels in light and dark themes, plan screens are readable without horizontal page scrolling, and touch targets are at least 40 px.
- **AC-33:** With a screen reader, every action is available and named, including moving an exercise up or down without dragging. The active plan, selected days and expanded groups expose their state.
- **AC-34:** With Reduce Motion enabled, reordering, expanding and activating update without movement animation.
- **AC-35:** One user cannot see or change another user's plans, except where the trainer feature explicitly shares them.

## Clarifications

- The user asked to choose exercises for each day of the week, set a rep range for each exercise and have several plans in a year.
- The user confirmed that a plan is the structure of the whole week, never a single day, and includes how long they intend to follow it.
- The user confirmed that each day has its own exercises. To repeat a day, they copy it, for example from Monday to Friday. This replaces the shared workout days in the first draft.
- Exercise history covers every plan and any sets logged outside a plan. It belongs to `feat/training-exercises`.
- The current app has no screen that creates plans, so earlier single-workout plans are expected to be rare. They are still preserved.
- On approval, this spec replaces these parts of `specs/today-tab/spec.md`:
  - AC-2, for the case where plans exist but none is active.
  - AC-16 and AC-18, which list workouts from every saved plan.
  - AC-17, which counts missed days from the day after a plan was created and uses current weekday plans for past days.

## Resolved questions

The user approved these defaults on 2026-12-26:

1. **End of a plan:** it stays active after its intended length, with an offer to extend, switch or stop.
2. **Copying onto a day that has exercises:** the app asks whether to replace, add or cancel.
3. **Time and distance:** these exercises have sets plus a duration or distance target, both optional.
4. **Past days and saving:** edits save as they are made, and past days keep the schedule they had at the time.
5. **Trainer plans:** a trainer sends a whole weekly plan, which arrives inactive.

Also confirmed: optional day names, one active plan at a time, and each earlier single-workout plan becoming its own inactive weekly plan.

## Open questions

None.
