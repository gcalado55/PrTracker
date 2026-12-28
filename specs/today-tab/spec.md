# Today tab

## Problem

Today is a placeholder. People cannot see their workout, browse the week or understand their consistency at a glance. The documented workout flow begins from a plan or an empty workout and is intended to work offline.

## Goals

- Show a prominent glass card for today's workout with a play action, exercise preview, sets and estimated duration.
- Provide a compact seven-day overview, a single consistency contribution graph and expandable upcoming-workout cards.
- Make locally available information usable offline and keep workout entry honest while execution is a separate feature.
- Preserve the established mobile experience, glass surfaces, topographic background, scrolling and motion conventions.

## Non-goals

- Building the detailed workout execution screen, logging sets, timers, PRs, finishing workouts or summaries.
- Redesigning Plans, History, Progress or Profile, or introducing a carousel.
- Redesigning shared visual components or deciding storage, scheduling or synchronization technology.

## User stories

- As a person preparing to train, I want to see today's workout and its exercises, sets and estimated duration before starting.
- As a person planning my week, I want to tap a day to preview its workout and expand upcoming workouts for more detail.
- As a person tracking consistency, I want one graph with understandable completion states.
- As a person without a plan or connection, I want clear information about what is available and an honest workout entry point.
- As a person using assistive technology or reduced motion, I want to understand and operate the dashboard.

## Functional requirements

- Replace the placeholder with a prominent today's workout GlassCard and play action. Show the workout name, exercise preview, sets and estimated duration when the corresponding information exists; identify unavailable information without fabricating it.
- Present seven days in a compact overview. Selecting any day changes the workout preview to that day, with an explicit selected state and a clear empty state when there is no workout to show.
- Present exactly one consistency calendar matching the approved preview, with a full 12-week rectangle, Monday-first weekday labels and a Done, Partial and Missed legend. Provide accessible descriptions of dates and states.
- Show upcoming workouts as expandable cards. Expansion reveals workout details and uses a subtle focus transition when motion is allowed; reduced motion changes state immediately. Do not use a carousel.
- Retain distinguishable entry points for starting an empty workout and starting from an available plan. Workout execution is separate scope: where execution is unavailable, make the action unavailable and explain why; do not create a workout, claim it started or navigate to a nonfunctional execution screen. When a functioning entry destination exists, preserve the chosen plan identity or the absence of a plan for an empty workout.
- Display locally available dashboard data without a network connection. Make missing local data and loading or retrieval failures clear; do not present missing or failed data as completed activity.
- Work in light and dark themes at 360 × 780 CSS pixels. Controls must be reachable, have at least 40 px touch targets and expose accessible names and states, including selected days and expanded cards.
- Preserve GlassCard, the existing topographic background and shared wave continuity, rubber-band scrolling and documented icon conventions. Respect Reduce Motion and Battery Saver behavior.

## Acceptance criteria

Existing IDs AC-1–AC-9 are retained. AC-3–AC-5 reflect the clarified boundary that the workout execution screen is separate; they do not require implementing it in this phase.

- **AC-1:** Opening Today replaces the placeholder with a prominently placed today's workout glass card and play action, an identifiable plan-based entry point and a clearly labelled empty-workout entry point.
- **AC-2:** When no plans or scheduled workouts are available, Today communicates the empty state and still shows the empty-workout entry point; it does not display fabricated workout details. With no plans and no workouts, one empty state replaces the week overview, calendar and upcoming sections, and links to body weight logging.
- **AC-3:** If an empty-workout destination is available, its entry opens a workout without a plan association. If it is unavailable, the entry explains that it is unavailable and creates no workout.
- **AC-4:** Given two available plans and a functioning workout destination, starting either selected plan opens a workout associated with that plan, not the other. If the destination is unavailable, the plan's play action explains that it is unavailable and creates no workout.
- **AC-5:** With networking disabled, locally available Today data, including plans and scheduled workouts, is displayed and day selection and card expansion work without waiting for connectivity. If a functioning workout destination is available, starting from locally available data and starting empty do not require connectivity; otherwise AC-3 and AC-4's unavailable behavior applies.
- **AC-6:** When dashboard data cannot be retrieved or a workout cannot be started, the user is informed of the failure; no failed start is presented as successful and missing data is not represented as completed activity.
- **AC-7:** At 360 × 780 CSS pixels in light and dark themes, Today labels are readable and controls are reachable without horizontal scrolling. Controls have at least 40 px touch targets and icon-only controls have accessible action names.
- **AC-8:** Today retains the existing glass appearance and topographic background; switching between Today and another tab preserves shared wave continuity. The backdrop holds still with Reduce Motion or Battery Saver enabled, and scrolling retains the shared boundary resistance and return behavior.
- **AC-9:** Today follows existing icon conventions: labelled navigation retains its label, idle tab icons use bold outlines, the selected tab icon is filled, and icon-only actions expose accessible names.
- **AC-10:** Given a workout for today with exercise names, set counts and an estimated duration, its prominent card displays each of those supplied details and an accessible play action. If any detail is unavailable, the card identifies it as unavailable rather than inventing a value. A workout that has already begun shows whether it was finished, its recorded duration and its sets, without a play action; its plan is not offered again that day.
- **AC-11:** The overview displays seven individually selectable days. Selecting a day visibly and accessibly identifies it as selected and displays that day's workout preview; selecting a day without a workout shows a clear empty state.
- **AC-12:** Exactly one contribution calendar is displayed with weeks as columns, Monday–Sunday as rows, the preview's lime, dim lime and red states, and a Done, Partial and Missed legend. It fills the section's width on phones, names the months, outlines today, fades future days and states how many days were trained. Partial is half filled, so it doesn't depend on color. States have accessible descriptions. The calendar is hidden while it has nothing to show.
- **AC-13:** Given upcoming workouts, each is shown in an expandable card; activating its control reveals details and activating it again hides them. The control exposes its expanded or collapsed state to assistive technology.
- **AC-14:** With motion enabled, expanding an upcoming card provides a focus transition. With Reduce Motion enabled, expansion and collapse update immediately without that transition. No carousel is used for the workout card, week overview or upcoming cards.
- **AC-15:** The overview covers the current Monday through Sunday. Selecting a date shows all supplied workouts for that date, including past and future dates, or an empty state; no assignment is created.
- **AC-16:** Starting a workout has one place: the workout section. Each plan of the selected day has its start entry there, and today also has a clearly labelled empty-workout entry. There is no separate list of plans, and upcoming cards show details only. Unavailable execution is explained once, without creating a workout. (Changed 2026-12-28.)
- **AC-17:** The calendar covers 12 complete Monday–Sunday weeks including the current week. Done and partial reflect recorded workouts. A past scheduled weekday without a recorded workout is missed, counting from the day after its plan was created. Unscheduled and future dates remain neutral.
- **AC-18:** All supplied future workouts, and weekday plans falling in the next seven days, appear in chronological order as expandable cards. A plan is left out on a day that already has a dated workout from it. Supplied exercise names, set counts and duration are shown, and absent details are identified as unavailable. Duration and schedules are not invented.
- **AC-19:** While data is being read, a loading indicator appears. Offline, locally available data remains visible and missing data is identified; retrieval failures show an error and a retry action.

## Clarifications

- Full offline testing is deferred to the future APK build at the user's request. Offline support remains a product requirement. Web validation records local-data and interaction evidence without claiming a full offline test.

- The week runs Monday through Sunday. Selecting any day previews all supplied workouts for that date, or an empty state. This dashboard does not create workout assignments.
- On 2026-12-28 the user approved merging “Start a workout” into the workout section, showing each day's status in the overview with the week component from Progress and Water, and removing the History button. As on those pages, today shows an hourglass until a workout is recorded, even with nothing planned; past days with nothing planned stay blank, as in the calendar. Selecting a day keeps that day's plan startable, so another day's workout can still be done today.
- Today links to plans and starting a workout. It never links to Exercises or logging sets, which people open themselves.
- Explain when execution is unavailable. In-progress and reopen behavior belongs to the separate execution scope.
- The user requested the contribution graphic from the original Today preview. Use its Monday-first square grid and color treatment. Use current weekday plans to identify past missed workouts, from the day after each plan was created. Keep unscheduled and future dates neutral.
- List all supplied future workouts in chronological order as expandable cards. Show supplied exercise names, set counts and duration; identify absent details as unavailable. Weekday plans are listed for the next seven days, without a time. Do not calculate duration or create workout assignments.
- Show a loading indicator while reading data, locally available data when offline, a clear unavailable or error message for missing or failed data, and a retry action after a retrieval failure.

## Resolved direction

- Use a prominent today's workout glass card, a compact seven-day overview, one contribution graph and expandable upcoming cards with subtle focus animation. Discarded prototypes and carousel behavior are not requirements.
- The detailed workout execution screen is a separate scope. Safe entry behavior applies until a functional destination exists.
- Retain glass, topo motion, rubber-band scrolling, reduced-motion support and established icon conventions.

## Open questions

None for the approved dashboard scope. Scheduling, plan management, and workout execution, including in-progress and reopen behavior, remain outside this specification.
