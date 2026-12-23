# Organic topographic waves across tabs

## Problem

The original Progress background moved a fixed contour pattern along a figure eight, making the pattern appear to drift rather than wave. The approved design uses coordinated, staggered motion through nested contours. The background must remain secondary to the app's content and controls.

## Goals

- Use the approved 60-second staggered topographic wave as the default background motion across all tabs.
- Make neighboring contours reshape, expand and contract together, with spacing that changes over time.
- Preserve the current visual hierarchy, fade, line styling and GlassCard appearance.
- Keep Progress responsive, reduce rendering work in Battery Saver and respect Reduce Motion, app focus and backdrop visibility.

## Non-goals

- Further visual redesign, changing weight tracking behavior or restyling GlassCard.
- Native device validation in this phase; native evidence is deferred.
- Reproducing an exact sequence from the reference video.

## User stories

- As someone reviewing progress, I want to see gentle waves move through the contour lines while I can still read my chart and history.
- As someone recording a weigh-in, I want the controls to respond promptly while the background moves.
- As someone using Battery Saver, I want the decorative background to require less rendering work.
- As someone using Reduce Motion, I want a still topographic background.
- As someone navigating the app, I want visible topographic waves to continue while the app has focus and motion is permitted, and hidden backdrops to stop animating.

## Clarifications

- **Design scope** — The current approved visual design and staggered wave motion are the default across all tabs. Leaving Progress is not a global pause condition. No further redesign is requested.
- **Motion** — The approved wave has a 60-second loop, with neighboring contours bending in a staggered, coordinated sequence. It replaces the former figure-eight drift. Earlier validation used a 12-second loop; the user subsequently approved the slower timing. The earlier width and gap percentage targets no longer apply.
- **Battery Saver** — The native requirement remains to keep contours stationary with zero backdrop animation updates after Battery Saver settles, comparing 60 seconds in Battery Saver with 60 seconds of normal motion. This measures animation activity, not battery consumption. Native Battery Saver testing is deferred and is not required for this web-only validation batch.
- **Web motion controls** — In the web preview, use the browser or operating system's reduced-motion preference and browser tab visibility and focus to check motion changes. Web validation does not establish native Battery Saver behavior.
- **Responsiveness** — Validate in the 360 × 780 Galaxy S24 FE web preview. At least 95% of interactions must show feedback within 100 ms and scrolling must have no stalls longer than 100 ms. Native Galaxy S24 FE testing is deferred; web results do not establish native behavior.
- **Interruptions** — Pause a backdrop when the app loses focus or the backdrop is fully covered or otherwise hidden. Continue beneath a partial overlay while the app retains focus and motion preferences permit animation.

## Functional requirements

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| FR-1 | Apply the approved topographic motion as the default across all tabs. | AC-1 |
| FR-2 | Replace the figure-eight drift with coordinated waves that change the shapes and relative spacing of nested contours. | AC-2, AC-3 |
| FR-3 | Preserve the approved visual design, backdrop visibility, layout, GlassCard and content readability. | AC-4, AC-5 |
| FR-4 | Keep chart interaction, weight logging and history scrolling responsive during motion. | AC-6 |
| FR-5 | On native, keep contours stationary and stop backdrop animation updates after Battery Saver takes effect; native verification is deferred. | AC-7 |
| FR-6 | Keep the contours static whenever Reduce Motion is enabled; the combination with native Battery Saver is deferred. | AC-8 |
| FR-7 | Govern each backdrop’s motion by its visibility, app focus and current motion preferences, independently of the selected tab. | AC-9, AC-10 |

## Acceptance criteria

- **AC-1** — With normal motion enabled, visit each tab. Each tab displays the approved staggered contour waves by default; switching tabs does not require enabling them again.
- **AC-2** — In a recording of active Progress with Battery Saver and Reduce Motion off, follow a group of nested contours through a complete expansion and contraction. At least one contour changes shape, the group expands and contracts, and the gap between adjacent contours changes. The previous figure-eight drift is absent.
- **AC-3** — In a recording covering at least two 60-second loops, neighboring lines bend in a staggered, coordinated sequence and retain their nested order. The loop transitions smoothly, without visible jumps, flicker or abrupt resets.
- **AC-4** — Compare each tab with the approved visual design at the same viewport size. Contour styling, backdrop fade, layout and GlassCard appearance are preserved; contours remain visible in the intended background area throughout the motion.
- **AC-5** — With the same content displayed at multiple points in the wave, chart labels, weight values, input text, history entries and tab content remain legible and controls remain distinguishable.
- **AC-6** — In the 360 × 780 Galaxy S24 FE web preview, interact with the chart, enter and save a weight, and scroll history while the waves move. At least 95% of interactions show visible feedback within 100 ms of input and no scrolling stall exceeds 100 ms. Inputs are neither lost nor duplicated and the saved weight appears once. Native device evidence is deferred and is not implied by a web pass.
- **AC-7** — Deferred native evidence: with Reduce Motion off and Progress visible and focused, compare 60 seconds of normal motion with 60 seconds after native Battery Saver settles, using the same device, screen content and interaction sequence. Normal motion produces backdrop animation updates; in Battery Saver the contours remain stationary and produce zero animation updates. Turning Battery Saver off restores normal motion. This criterion is not required to pass the web-only batch, and a web result does not count as native evidence.
- **AC-8** — In the web preview, enable the browser or operating system reduced-motion preference before opening Progress and again while waves are moving. In both cases the styled contours remain visible and stationary. Disable the preference while Progress is visible and the browser has focus; normal motion resumes. The combination with native Battery Saver remains deferred.
- **AC-9** — In the web preview with motion permitted, switch app tabs and open the full trend view. A backdrop that becomes hidden or fully covered stops advancing and generating animation updates; visible backdrops continue moving. Separately move focus away from the browser and hide the browser tab: the affected backdrop stops advancing and generating animation updates in each case. A backdrop visible beneath a partial overlay continues moving while the browser retains focus. Changing the selected app tab alone does not globally pause visible waves.
- **AC-10** — In the web preview, restore browser focus and tab or backdrop visibility after each applicable pause in AC-9, including after changing the reduced-motion preference while away. The background follows the current preference without a visible jump from replaying elapsed motion or a burst of accelerated movement. Changes to native battery preferences while away are deferred to native validation.

## Open questions

None for the approved web validation scope. Native Galaxy S24 FE behavior and responsiveness remain unverified until separate native testing is performed.
