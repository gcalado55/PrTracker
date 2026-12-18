# Brand

What PrTracker looks and sounds like, and why. The exact values are in [design-tokens.md](design-tokens.md). How to build a screen in this style is in the [style guide](style-guide.md).

## Who it's for
Serious lifters and everyday gym-goers. The app is used between sets, with sweaty hands and a raised heart rate. It must be quick to read and calm to look at.

## Name
**PrTracker**, for now. The app ID is still the Expo template's `com.anonymous.PrTracker`. Replace it before the first store build; it can't change after release.

## Colour: Midnight and lime
- **Midnight `#0B0B0C`:** dark background and text.
- **White `#FFFFFF`:** light background.
- **Lime `#C6F432`:** the one accent. It marks what to do next (Start workout, finish a set) and what you achieved (a PR).

Rules:
- **Lime is used rarely.** About one lime element per screen, so it always means "this".
- **Lime is a fill.** Lime buttons get an ink label. When lime has to be text or an icon on white, use `primary-text` (dark lime).
- **PRs use lime.** There is no separate gold: a PR is the brand's moment.
- **Delete is red.** It is clearly different from lime, and always comes with the Trash icon and a confirm step.
- **Light and dark both exist.** The app follows the phone's setting, and the user can override it in Profile.

## Background: topographic lines
Contour lines, like a hiking map, sit behind most screens. They fit the idea of progress as terrain: each PR is a new summit.

- **Look:**
  - thin lines (`topo-minor`), with every 4th line heavier (`topo-major`)
  - drawn in the text colour at low strength, never in lime
- **Movement:**
  - the lines drift slowly
  - with Reduce Motion on, they hold still
  - they pause when the app is in the background
  - it's one background for the whole app: every screen shows the lines in the same place, so switching screens doesn't move them
- **Fading:** behind dense data (the set grid while logging, charts), the lines fade out from the top third down, so numbers always sit on a plain background.
- **How it's built:**
  - a build-time script (`scripts/generate-backdrops.mts`) generates the contour lines as SVG paths. They're drawn with `react-native-svg` in the theme colours.
  - the drift moves the whole drawing in a slow figure-of-eight with Reanimated, on the UI thread, so the lines are never redrawn. The code is the same on iOS and Android. The lines sit inside the screen's blur target, so the Android glass should blur them too (checked on iOS so far, not yet on Android).
  - the lines don't change shape as they move. If that's wanted later, it could become a Skia shader (Skia is already planned for the Phase 3 charts).

The thermal gradients were explored and set aside. They may come back for one-off moments, such as the splash screen or a PR celebration.

## Type: Switzer
One family, weights 400 to 700. Titles are bold and tight. Numbers use tabular digits, so weights don't shift sideways as they change.

## Icons: Phosphor
- Regular weight for idle, Fill for active.
- Icons follow the text colour. They are lime (`primary-text`) only when they mark the next action or a PR.

## Glass
Liquid Glass (iOS 26+), with a blur fallback elsewhere, is used only for chrome that floats over content: the tab bar and sheets. It shows the topo lines through it. Cards and rows are solid, never glass.

## Voice
_Proposed; to confirm._ Short, plain and direct, like a training partner rather than a coach yelling.
- Say what happens: "Start workout", "Log set", "Saved".
- Numbers first: "102.5 kg · new PR".
- No hype, no exclamation marks, no emoji in the interface.
- Sentence case everywhere.

## Still open
- Logo and app icon. The splash and Android icon background will move to midnight `#0B0B0C` once the icon exists.
- Final app ID.
- The voice above.
