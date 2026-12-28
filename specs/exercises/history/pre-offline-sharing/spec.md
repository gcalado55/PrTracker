# Exercises tab

## Problem

Exercises currently opens a coming-soon placeholder. People need a way to find mainstream gym exercises and keep more specific exercises of their own available for future training workflows.

## Goals

- Make the existing shared library of mainstream exercises accessible from Exercises.
- Support personal custom exercises, including when offline.
- Fit the established mobile-first PrTracker experience and preserve historical exercise references.

## Non-goals

- Building Plans, workout logging, or per-exercise progress as part of this feature.
- Changing the shared library into a user-editable catalog.
- Building exercise illustrations, favorites, instructions, aliases, or selection for future Plans in this phase.

## User stories

- As a person preparing a workout, I want to browse the shared library so I can find a familiar exercise.
- As a person whose exercise is not in the shared library, I want to create a personal exercise offline so it is available on my device.
- As a returning user, I want to distinguish my exercises from shared exercises and see the information available for each.

## Functional requirements

1. Replace the Exercises placeholder with access to the available shared library and the current user's personal exercises.
2. Show each available exercise's name and distinguish shared from personal entries. Display existing classification information where available without inventing missing values.
3. Allow a user to create a named personal exercise while offline and find it again after leaving and reopening Exercises on the same device.
4. Keep shared entries read-only to ordinary users. Allow personal exercises to be edited, archived, and restored, while preserving existing workout references.
5. Present loading, empty and read or save failure states without presenting failed operations as successful; retain entered data after a save failure so it can be retried.
6. Follow the existing style guide, including mobile layout, glass surfaces, topographic background, light and dark themes, and reduced-motion behavior. Preserve the existing Exercises tab and Today access to History.
7. Provide name search, muscle and equipment filters, and an exercise details view with name, shared or personal status, and available classification fields.
8. Require a nonblank name after trimming for personal exercises, allow duplicate names, and offer existing classification choices optionally.
9. Make the existing 106 shared exercises available on the first offline launch. Store personal exercises locally first and sync them to the signed-in account when online.
10. Hide archived exercises from the active list, confirm before archiving, and provide an archived view for restoration.
11. Hide other accounts' personal exercises when switching accounts. Keep pending or failed sync changes locally available, show their status and allow retry. Resolve conflicting edits using the most recent edit.

## Acceptance criteria

- **AC-1:** Given available shared and personal exercises, opening Exercises displays both sets with their names and a visible distinction between shared and personal entries; another user's personal entries are not displayed.
- **AC-2:** Given an exercise with classification information, its available body region, specific muscle, equipment and kind can be viewed; absent values are not fabricated.
- **AC-3:** Given an offline device, a user can create a named personal exercise, see it in Exercises, navigate away, and find it again after reopening Exercises on that device.
- **AC-4:** Given a shared exercise, the user cannot edit or remove that shared entry through Exercises.
- **AC-5:** When an exercise is removed from active use, any existing workout references to it remain resolvable rather than being deleted or reassigned.
- **AC-6:** While exercises are loading, a loading state is shown; when there are no available exercises, an empty state is shown; when reading fails, an error is shown rather than an empty or successful result.
- **AC-7:** When saving a personal exercise fails, the user sees an error, the unsaved values remain available for retry, and the exercise is not represented as successfully saved.
- **AC-8:** At a 360 × 780 CSS-pixel phone viewport, Exercises remains usable without horizontal page scrolling, and its content and controls are readable and operable in both light and dark themes.
- **AC-9:** Exercises uses the established glass-card and topographic visual language and respects the system's reduced-motion preference.
- **AC-10:** Exercises remains in the bottom navigation and History remains accessible from Today after this feature is introduced.
- **AC-11:** Users can search exercises by name, filter by muscle and equipment, and open details showing name, shared or personal status, and available classification fields.
- **AC-12:** A personal exercise can be created with a nonblank name after trimming and without classification; duplicate names are allowed and existing classification choices are available. Users can edit personal exercises, confirm before archiving them, and restore them from an archived view; archived entries are hidden from the active list.
- **AC-13:** All 106 shared exercises are available on the first offline launch. Personal exercises are stored locally first and sync to the signed-in account when online; switching accounts hides other accounts' personal entries.
- **AC-14:** Pending or failed personal-exercise sync changes remain locally available, their status is visible, and retry is available. Conflicting edits resolve to the most recent edit.
- **AC-15:** Verification covers accessible labels, screen-reader operation, contrast, keyboard access on web, and automated checks. Native testing is deferred.

## Clarifications

- Browsing includes name search, muscle and equipment filters, and details showing name, shared or personal status, and available classification. Sorting and region filters are not required.
- A custom exercise requires a nonblank name after trimming; duplicates are allowed and existing classification choices are optional. Personal exercises can be edited, archived after confirmation, and restored from an archived view. Archived entries are hidden from the active list, and historical references remain intact.
- Personal exercises are local-first, belong to the signed-in account, and sync when online. Switching accounts hides other accounts' entries. Pending or failed changes remain locally available with visible status and retry; the most recent edit wins conflicts. The existing 106 shared exercises are available on first launch without connectivity.
- Illustrations, favorites, instructions, aliases, and selection for future Plans are deferred. Deferring illustrations means adding visuals later.
- Verification includes the web preview, accessible labels, screen-reader operation, contrast, keyboard access on web, and automated checks; native testing is deferred.

## Open questions

None.
