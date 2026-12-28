# Water tracking

Status: approved by the user on 2026-12-26. Items marked **(default)** were proposed by Claude and confirmed by that approval.

Changed at the user's request on 2026-12-26: individual drinks are on their own Drinks screen, opened from Log, instead of being listed on Log. This changes AC-9 to AC-11. Log also shows the current week's goal days (AC-46). On 2026-12-27 the user added that the water moves with the phone (AC-47), and approved a new layout with Undo: [layout.md](layout.md) (AC-48 to AC-59) changes AC-9, AC-12 and AC-46.

## Problem

PrTracker has no way to record water intake. People who want to drink enough have to use another app, and cannot see whether their intake is improving. Drinks are recorded several times a day, so logging must be quick, but charts and history on Today would clutter a screen meant to summarize the app.

## Goals

- Record a drink in one tap, with or without a connection.
- Give water its own tab, with a visual of the day's intake and a graph of intake over time.
- Show a compact water summary on Today, with the detail kept in the Water tab.
- Let people set a daily goal and see how often they reach it.
- Remind people to drink, on a schedule they choose, until they reach their goal.
- Keep the existing look, motion, accessibility and offline behavior.

## Non-goals

- Reminders for anything other than water, reminders sent by a trainer, and logging a drink from the notification itself.
- Drinks other than water, caffeine, calories, or hydration estimates from food.
- Recommending an intake from body weight, activity or weather, or giving medical advice.
- Apple Health, Health Connect, widgets or watch apps.
- Streaks, badges or sharing.
- Showing water data to a trainer or a client.
- Changing Plans, Exercises or Training, or redesigning Today, Progress or Profile beyond the additions below.

## User stories

- As a person who just had a drink, I want to record it in one tap from Today.
- As a person tracking intake, I want to see at a glance how close I am to today's goal.
- As a person building a habit, I want a graph of my intake over weeks, months and a year.
- As a person who logged a wrong amount or forgot a drink, I want to correct it.
- As a person who forgets to drink, I want reminders at times that suit me, which stop once I reach my goal.
- As a person in a gym without signal, I want logging to work and sync later.
- As a person using a screen reader, large text or reduced motion, I want the same information and actions.

## Terms

- **Entry:** one recorded drink, with an amount and a time.
- **Day:** local midnight to the next local midnight, in the phone's current time zone.
- **Daily total:** the sum of a day's entries.
- **Logged day:** a day with at least one entry.
- **Goal day:** a day whose total is equal to or above the goal that applies to it.

## Functional requirements

### Navigation

- Add a Water tab with a label and an icon that follows the existing icon conventions.
- The final tab order is Today, Training, Water, Progress, Profile. Training comes from a separate feature that merges Plans and Exercises.
- Water has two pages, **Log** and **Trend**, changed by swiping or by tapping an indicator, as in Progress **(default)**. The first page is called Log, as in Progress, to avoid confusion with the Today tab.

### Today summary

- Show one compact water card with the current day's total, the goal if set, and progress toward it.
- The card has one quick-add action for 250 ml, or 8 fl oz **(default)**. Activating the rest of the card opens the Water tab's Log page **(default)**.
- The card always describes the current date, even when another day is selected in Today's week overview.
- The card appears after the selected day's workout. It is also present in Today's empty state, and does not depend on workout or plan data being available.
- Charts, entries, other amounts and goal editing are not shown on Today.

### Log page

- Lead with the day's total and a visual that fills in proportion to the goal. At or above the goal the visual is full, while the number keeps showing the real total.
- Offer quick amounts of 250 ml and 500 ml, or 8 and 16 fl oz, and a custom amount **(default)**.
- Every addition creates its own entry at the current time **(default)**. Repeated taps create repeated entries.
- Do not list individual entries on Log. A Drinks button opens a separate screen with one month at a time: a row per logged day with its total and whether that day's goal was reached. Opening a day lists its entries, newest first, with time and amount. An entry's amount and time can be changed. An entry can be deleted after a confirmation.
- Opening Water shows the current day. The person can step back to earlier days to see their result or add an entry, and forward again up to the current day **(default)**. An entry added to an earlier day requires a chosen time. Entries cannot be in the future.
- Accept entries from 10 ml to 3,000 ml, or the equivalent. Accept a decimal point or a decimal comma. Explain an invalid amount beside the field and save nothing.

### Goal

- There is no goal until the person sets one. The goal form suggests 2,000 ml, or 64 fl oz, as an editable starting value and does not present it as health advice **(default)**.
- The goal can be changed or removed. Accept goals from 500 ml to 10,000 ml, or the equivalent.
- A change applies from the current day onward. Earlier days keep the goal they had, so past results do not change **(default)**. Days before the first goal have no goal and are neither reached nor missed.
- Without a goal, totals, entries and graphs still work. Progress and goal days are replaced by an invitation to set a goal.

### Reminders

- Reminders are off until the person turns them on in the Water tab. The phone's notification permission is requested only at that moment, never when the app or the Water tab first opens.
- The person chooses a start time, an end time and how often to be reminded: every 1, 2, 3 or 4 hours. The form suggests 09:00 to 21:00, every 2 hours **(default)**. The end must be later than the start on the same day. A schedule can have at most 15 reminders a day, and the form explains the limit when a choice exceeds it.
- Reminders come at the start time and then at each interval, up to and including the end time, every day, in the phone's current time zone.
- With a goal, a reminder states how much is left today. Once the goal is reached, the remaining reminders that day are not shown, and they resume the next day. If a change to entries or the goal puts the total below the goal again, the day's remaining reminders return.
- Without a goal, reminders still work with a general message, and the reminder settings suggest setting a goal.
- A reminder is skipped when a drink was recorded in the 30 minutes before it **(default)**.
- Activating a reminder opens Water on Log for the current day.
- Reminder settings apply to the phone they were set on **(default)**, so a person with two devices is not reminded twice.
- If notifications are blocked, Water explains that reminders cannot be shown and offers a way to the phone's settings. It never shows reminders as working while they are blocked.
- Messages are short and neutral. They do not blame the person for missing a goal or urge drinking beyond it.

### Trend page

- Show a bar graph for a calendar week (Monday to Sunday), a calendar month or a calendar year **(default)**. It opens on the current week.
- Week and month show one bar per day with its total. Year shows one bar per month with the average of that month's logged days.
- Draw the goal as a line that follows goal changes over time. In the year view, a month uses the goal in effect on its last day, or today for the current month.
- Older and newer controls move by one period. Newer is unavailable on the current period, and older is unavailable when no earlier entries exist.
- Touching or dragging across the graph shows a bar's date or month and value. This does not change page.
- Show two summary values for the visible period:
  - **Average on logged days:** the average total of logged days. The current day is left out until it ends, because it is incomplete.
  - **Goal days:** goal days out of the days that had a goal, from the first entry ever recorded up to today. The current day counts only once its goal is reached.
- A day without entries is described as having nothing logged, not as a day when the person drank nothing.

### Units

- Show amounts in millilitres or US fluid ounces. The choice is separate from kg and lb and sits in Profile's Units section. It starts as ml for people using kg, and fl oz for people using lb **(default)**.
- Changing units changes only how amounts are shown and the quick amounts offered. It never changes recorded intake.

### Data, offline use and privacy

- Adding, changing and deleting entries, setting the goal, and viewing the graph work without a connection and sync later. Reminders also work without a connection.
- Entries recorded offline on two devices are all kept after syncing.
- Entries, totals and the goal are visible only to their owner. An active trainer or client link does not expose any of them **(default)**.
- Deleting the account deletes all water data.

### States, accessibility and motion

- Distinguish loading, empty and failed states. A failed read is never shown as 0 ml, and a failed save is never shown as recorded.
- Work in light and dark themes at 360 × 780 CSS pixels, and with large text.
- Follow the shared glass, background, scrolling, icon and motion conventions. Respect Reduce Motion.

## Acceptance criteria

### Navigation and Today

- **AC-1:** With Training merged, the tab bar shows Today, Training, Water, Progress and Profile in that order. Water has a visible label, an outlined icon when idle and a filled icon when selected.
- **AC-2:** Water opens on Log for the current day. Swiping or activating a page indicator moves between Log and Trend. Each indicator exposes its name and selected state to assistive technology.
- **AC-3:** Today shows exactly one water card with the current day's total and, when a goal is set, the goal and progress. Today shows no water graph, entry list, custom amount or goal form.
- **AC-4:** Activating the card's quick-add once creates exactly one entry of the default amount at the current time, updates the total on Today and in Water, and stays on Today. Activating the rest of the card opens Water on Log.
- **AC-5:** Selecting another day in Today's week overview leaves the water card on the current date's total.
- **AC-6:** The water card appears and works when there are no plans or workouts, and when workout or plan data fails to load. A water read failure does not hide or block workout content.

### Logging

- **AC-7:** Each quick amount on Log creates one entry of that amount. Three activations create three entries, and the total increases by exactly their sum.
- **AC-8:** A valid custom amount, typed with a decimal point or comma, creates one entry. An empty, non-numeric or out-of-range amount shows an explanation beside the field and creates nothing. The limits, 10 ml and 3,000 ml, are accepted.
- **AC-9:** Log shows no individual entries. Its Drinks button opens the Drinks screen with the shown day open. Days are listed newest first with their total and a non-color mark when that day's goal was reached, and an open day lists its entries newest first with time and amount. Going back returns to Log on the same day.
- **AC-46:** When any day of the current week has a goal, Log shows the week from Monday to Sunday, whichever day is shown above it. Each day is marked as goal reached, not reached, today still open, or still to come, by symbol as well as color, and is described to assistive technology. Days without a goal or before the first entry are not marked as missed. The count equals Trend's goal days for the same week.
- **AC-47:** On a phone, tilting it left or right keeps the water's surface in the Log glass level in the world, up to 30°, with a light slosh that settles. The glass holds the same amount at every tilt. Lying flat, the surface is level in the glass. With Reduce Motion or Battery Saver on, on the web, and while Log is not showing, the water does not move and the motion sensor is off.
- **AC-10:** On the Drinks screen, changing an entry's amount or time updates the list, totals and graph. If a changed time belongs to another day, the entry moves to that day. A future time is refused with an explanation.
- **AC-11:** On the Drinks screen, deleting an entry asks for confirmation naming its amount and time. Confirming removes it and updates the totals. Cancelling changes nothing.
- **AC-12:** From Log, the person can step to earlier days and back to the current day, but not beyond it. Adding on an earlier day asks for a time and records the entry on that day. The shown date is always identified.

### Visual and goal

- **AC-13:** With a 2,000 ml goal, totals of 0, 500, 2,000 and 2,600 ml show the visual as empty, one quarter full, full and full. The number reads 2,600 ml in the last case.
- **AC-14:** With no goal, Log shows the total and an invitation to set a goal, and shows no percentage or goal result.
- **AC-15:** The goal form starts at 2,000 ml, or 64 fl oz, when no goal exists, and nothing is saved until confirmed. Goals from 500 to 10,000 ml are accepted. Others are refused with an explanation.
- **AC-16:** After changing the goal from 2,000 to 3,000 ml today, a past day with 2,500 ml is still a goal day, and today with 2,500 ml is not. Removing the goal leaves earlier results unchanged.

### Trend

- **AC-17:** Trend opens on the current Monday to Sunday week. Week shows 7 daily positions, month shows one per calendar day, and year shows 12 monthly positions. Future positions are empty.
- **AC-18:** Daily bars equal their daily totals. A year bar equals the average of that month's logged days, leaving out the current day.
- **AC-19:** The goal line matches the goal that applied to each day or month and is absent where there was none.
- **AC-20:** Older and newer move by exactly one week, month or year. Newer is unavailable on the current period, and older is unavailable when no earlier entries exist.
- **AC-21:** Touching or dragging across the graph identifies the bar's date or month and its value. A horizontal drag on the graph does not change page. A day without entries reads as nothing logged.
- **AC-22:** For completed logged days of 1,000 and 2,000 ml, one completed day without entries between them, and a current day of 500 ml, the average is 1,500 ml. With a 2,000 ml goal on all four days, goal days reads 1 of 3. It becomes 2 of 4 when the current day reaches 2,000 ml.

### Day boundary and units

- **AC-23:** An entry at 23:59 local time belongs to that day and one at 00:00 belongs to the next. If the app stays open past midnight, or returns to the foreground on a new day, Today and Water show the new day without a restart. Days with a daylight saving change keep one position in the graph.
- **AC-24:** The volume unit starts as ml with kg and fl oz with lb. Once chosen, it is independent of the weight unit. Changing it updates every water amount and the quick amounts. Switching away and back leaves every displayed total as it was.

### Offline, privacy and failures

- **AC-25:** With networking disabled, a person can add, change and delete entries, set the goal and view Trend. Changes survive closing and reopening the app, and sync once the connection returns, without duplicates.
- **AC-26:** One entry added offline on each of two devices using the same account results in both entries and their combined total on both devices after syncing.
- **AC-27:** A user cannot read or change another user's entries or goal. This includes an active trainer reading a client's, and a client reading a trainer's.
- **AC-28:** Deleting an account removes its entries and goals.
- **AC-29:** While data is first read, a loading state is shown instead of 0 ml. A read failure shows an error and a retry action. A failed save shows an error, does not add to the total, and keeps a typed amount.
- **AC-30:** With no entries at all, Log explains how to record the first drink, and Trend explains that the graph appears after logging. Neither shows an invented average or goal result.

### Accessibility, layout and motion

- **AC-31:** At 360 × 780 CSS pixels in both themes, all water content and all tab labels are readable, and nothing requires horizontal scrolling. Controls have at least 40 px touch targets. Log, Trend and the Today card stay usable at the largest text size supported by the app.
- **AC-32:** Screen readers can perform every action. The visual is announced with the total, and the goal and progress when set. The graph provides each bar's period and value without a drag gesture. A successful addition announces the new total.
- **AC-33:** Goal results are never communicated by color alone.
- **AC-34:** With Reduce Motion on, the visual and graph change to their final state without fill or growth animation. With motion allowed, animation never delays the next addition.
- **AC-35:** Water keeps the shared background continuity when changing tabs, and the shared scrolling behavior.

### Reminders

- **AC-36:** Reminders are off for a new user. Opening the app or the Water tab does not request notification permission. Turning reminders on does, if it has not been decided yet.
- **AC-37:** The reminder form starts at 09:00 to 21:00, every 2 hours. With those settings, no goal and no entries, reminders appear at 09:00, 11:00, 13:00, 15:00, 17:00, 19:00 and 21:00 local time, and at no other time. An end time that is not later than the start is refused with an explanation. Every hour from 08:00 to 22:00, which is 15 reminders, is accepted. Every hour from 07:00 to 22:00, which is 16, is refused with an explanation of the limit.
- **AC-38:** With a 2,000 ml goal and 1,250 ml recorded, the next reminder says that 750 ml is left, in the person's chosen unit.
- **AC-39:** After the goal is reached, no more reminders appear that day, and they resume the next day. Deleting an entry so that the total drops below the goal brings back that day's remaining reminders.
- **AC-40:** With a reminder due at 15:00, a drink recorded at 14:40 prevents it, and one recorded at 14:20 does not. Later reminders keep their times.
- **AC-41:** Activating a reminder opens Water on Log for the current day, whether the app was open, in the background or closed.
- **AC-42:** Changing the schedule replaces the old one with no leftover or duplicate reminders. Turning reminders off, signing out or deleting the account stops them on that phone.
- **AC-43:** If permission is refused or later withdrawn, Water shows that reminders are blocked and offers a way to the phone's settings. All other water features keep working.
- **AC-44:** Reminders appear with the app closed and networking disabled, and continue on following days without the app being opened, for at least 3 days. A reminder prepared before a new day never states an amount left over from an earlier day.
- **AC-45:** After the phone changes time zone, reminders follow the new local time once the app has been opened. Reminder controls meet AC-31 and AC-32.

## Clarifications

- The user asked for reminders to drink water, based on the person's own goal and on settings chosen inside the app.

- The user decided that water has its own tab, with a visualization of intake and a graph.
- The user decided that Today only summarizes water, so that Today does not become cluttered.
- Totals use the phone's current time zone, as body weight does. After travelling, an entry close to midnight can therefore appear on a neighboring day.
- Quick-add stays on Today as the only water action there, because opening another tab for each drink would slow down the most frequent action.
- The user approved a limit of 15 reminders a day on 2026-12-26, with the technical plan. It lets reminders continue for at least 3 days without opening the app.

## Dependencies and constraints

- Training replaces the Plans and Exercises tabs in a separate feature. Water should be released after it, because adding Water first would put six tabs in the bar.
- The training and weekly plans features also change the tab bar and Today. Water's changes there must be additions that leave their behavior intact.
- A profile is currently shared in full with an active trainer or client. Planning must account for this so that the goal stays private under AC-27.
- A full offline check on a phone needs a native build. If one is not available at validation, AC-25 and AC-26 must be reported as not passed or explicitly deferred by the user.

- Reminders need a notification capability the app does not have yet, so they require a new native build and must be checked on iOS and Android. Reminders are not supported in the web version, which must say so.
- A phone only knows about drinks recorded on another device after it has synced. Until then its reminders use the entries it has.
- Phones may deliver a reminder a few minutes late to save battery, or silence it in a focus mode. This is not a failure of AC-37.
  - **Found on 2026-12-26, during implementation:** on Android 12 and later the delay can be longer than a few minutes, up to an hour while the phone is idle. Exact times need an extra permission.
  - **Decided by the user on 2026-12-27:** use exact times. On Android, Water offers the "Alarms & reminders" permission once reminders are on. Without it, reminders still work but may be late.

## Resolved questions

The user approved the spec with every recommended default on 2026-12-26:

1. **Today card:** a one-tap 250 ml button, with a tap elsewhere opening Water.
2. **Daily goal:** people start without a goal, and the form suggests 2,000 ml.
3. **Goal changes:** past days keep the goal they had at the time.
4. **Earlier days:** people can add and correct drinks on past days.
5. **Units:** ml or fl oz is a separate choice that starts from the kg or lb setting.
6. **Reminder timing:** a fixed schedule the person picks, stopping when the goal is reached and skipping when they just drank.
7. **Reminder devices:** reminders are set separately on each phone.

## Open questions

None.
