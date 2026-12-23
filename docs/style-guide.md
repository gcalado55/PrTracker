# Style guide: building a screen in the PrTracker style

This is the practical guide for adding a feature. Read it before you build any UI.
- **Why** the app looks this way: [brand.md](brand.md).
- **Exact token values:** [design-tokens.md](design-tokens.md).
- **Libraries and licences:** [ui-resources.md](ui-resources.md).

## The rules
1. **Use tokens, never hex.** Write `bg-card` or `text-muted-foreground`, never `#18191B`. Tokens switch between light and dark on their own.
2. **Lime appears about once per screen.** It marks the next action or an achievement (a PR). Everything else is midnight, white and greys.
3. **Lime is a fill.** If lime has to be text or an icon, use `primary-text`, never `primary`. Lime on white can't be read.
4. **Start from the existing pieces:** `<Screen>`, `<GlassCard>`, `<Button>`, `<Text>`, `<Icon>`. Don't restyle them per screen.
5. **Check both themes** in the Design Lab before you open a PR.

## Design priorities for every new screen

1. **Established PrTracker rules come first.** Preserve `GlassCard`, the topographic backdrop, Switzer, theme tokens, restrained lime accents, and the spacing and component patterns in this guide. Follow the documented exceptions for summaries and dense screens.
2. **Apply the mobile UX guidance below where relevant.** Adapt each idea to the screen and the platform. If it conflicts with an established rule, keep the established rule and omit or adapt the idea.
3. **Verify the result.** Check both themes, touch interaction, readability, and reduced motion. Review the screen in the Design Lab or the phone preview where available.

### Mobile interaction and layout

- Keep the primary action in a predictable place across related flows. Use specific, short verb labels such as “Save workout”. Reserve the lime action for the main action.
- Keep input labels visible while typing. Show formats and requirements before submission, and place actionable errors beside the relevant field.
- Show the current step and remaining steps in multistep flows. Preserve scroll position, filters, and selections when returning to a list where practical.
- Make selected and disabled states clear. Explain an unavailable action near the control when the requirement is not obvious.
- Separate destructive actions from routine actions. Keep the existing confirmation for consequential deletion. Consider Undo for safely reversible changes when recovery is supported.
- Explain empty states and offer a useful next action. Present dense comparisons as labeled rows or stacked cards on small screens.
- Check contrast in both themes and with larger text, including placeholders, errors, and selected and disabled states. Prefer touch targets of at least 48 × 48 dp; retain the existing minimum and hit slop guidance below for compact controls.

### Motion and scrolling

- **Rubber band scrolling** is a shared page interaction. Pulling beyond either page boundary should meet increasing resistance and spring back on release. Cards can follow the pull with a restrained spring delay. Keep the topographic lines unchanged, respect Reduce Motion, and avoid bouncing routine actions.
- Give immediate pressed or loading feedback. A subtle, brief pulse can confirm a successful action when useful; preserve the existing success haptic and avoid delaying the next action.
- Where expansion or navigation benefits from continuity, animate the same card or panel into its expanded state. Gentle icon crossfades and selective masked reveals can clarify a change. Use them sparingly.
- Dim the background behind a focused dialog. Keep common actions fast and avoid repeatedly animating frequent interactions. Respect Reduce Motion and use immediate state changes when motion is reduced.

### Buttons and icons

- **Use a check for familiar, unambiguous inline confirmation actions**, such as saving a weigh-in. Give icon-only buttons an accessible action label and a generous touch target. Keep descriptive labels for actions such as “Start workout”. Use lime for the main action.
- **Navigation to a named destination keeps its label.** Pair it with a recognizable icon when useful, such as the chart icon beside “Full trend”. Keep simple text labels where an icon adds little.
- **Add actions may use a simple plus**, such as “Add exercise”. A check can communicate completion. Keep these icons visually secondary to the label.
- **Navigation uses simple Phosphor shapes with bold outlines for idle tabs and filled icons for the selected tab**, with visible labels. Keep icon-only controls for familiar actions and give them an accessible label.
- Keep Phosphor through the shared `<Icon>` component. Use regular outlines for other idle states and fill for selected states. Choose simple, recognizable shapes with consistent visual weight.
- Start with the existing 18 px button icon size. Balance label spacing and padding, and check optical alignment. Keep the touch target generous even when the glyph is small. Give icon-only controls an accessible label.
- Use the appropriate theme token for contrast. Keep destructive icons distinct and retain confirmation for deletion. Consider a brief crossfade when the icon changes state, subject to Reduce Motion.
- Review variations in the Design Lab before changing shared icon styling across the app.

## Where code goes
| What | Where |
|---|---|
| A screen (route) | `src/app/…`. Tabs live in `src/app/(tabs)/`. Keep route files thin |
| Feature UI, hooks and logic | `src/features/<feature>/`, for example `src/features/weight/weight-card.tsx` |
| Shared building blocks | `src/components/` (`screen.tsx`, `icon.tsx`, `glass/`, `ui/`) |
| Colours, font, radius | `src/global.css` (tokens) |

## A new screen
Every tab screen uses `<Screen>`. It provides:
- the large title and subtitle
- scrolling
- the page padding (20 px)
- a 16 px gap between cards
- room for the floating tab bar
- the hookup that lets the glass tab bar blur the screen on Android

```tsx
// src/app/(tabs)/plans.tsx
import { Screen } from '@/components/screen';
import { PlanList } from '@/features/plans/plan-list';
import { NewPlanButton } from '@/features/plans/new-plan-button'; // illustrative: the Plans feature doesn't exist yet

export default function PlansScreen() {
  return (
    <Screen title="Plans" subtitle="Your programs and this week's sessions." action={<NewPlanButton />}>
      <PlanList />
    </Screen>
  );
}
```

The screen body is a stack of **glass cards** (`<GlassCard>`). One card holds one topic (Body weight, History, Units). Copy this layout:

```tsx
// src/features/plans/plan-list.tsx
import { View } from 'react-native';
import { Icon } from '@/components/icon';
import { GlassCard } from '@/components/glass/glass-card';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';

export function PlanList() {
  return (
    <GlassCard testID="plan-list">
      <CardHeader>
        <View className="flex-row items-center gap-2">
          <Icon name="plans" size={20} color="muted-foreground" />
          <CardTitle>This week</CardTitle>
        </View>
        <CardDescription>3 sessions planned.</CardDescription>
      </CardHeader>
      <CardContent className="gap-4">{/* rows, stats, buttons */}</CardContent>
    </GlassCard>
  );
}
```

Give every card, row and button that a test might tap a `testID`.

## Colour: which class for which job
| Job | Class | Notes |
|---|---|---|
| Screen background | `bg-background` | `<Screen>` sets this already |
| Card or panel | `<GlassCard>` | Clear glass; never `bg-card` on a screen |
| Tile inside a card (a stat, a chip) | `bg-foreground/5 rounded-lg` | Translucent, so the glass shows through. See "Stat tile" below |
| Main text | default `<Text>` | `text-foreground` is the default |
| Labels, dates, units, helper text | `text-muted-foreground` | |
| The main action on the screen | `<Button>` (default variant) | Lime fill with an ink label. One per screen |
| Other actions | `variant="secondary"`, `"outline"` or `"ghost"` | |
| Lime text or icon (link, "Exercise 2 of 6", check icon) | `text-primary-text`, `<Icon color="primary-text">` | Never `text-primary` |
| Selected or completed row | `bg-accent` (+ `text-accent-foreground`) | A soft lime tint |
| Personal record | `bg-pr` + `text-pr-foreground`, `<Icon name="pr" color="pr">` | |
| Errors, delete | `text-destructive`, `variant="destructive"` | Always with a confirm step |
| Hairlines | `<Separator />` or `border-border` | |

**Don't:**
- set lime as a large background, such as a whole card or a header
- put lime text on white
- use more than one lime button per screen
- use colours for meaning that the tokens don't define, such as green for "up" or red for "down" in progress. Use the sign and an arrow icon instead.

## Type
Switzer is the only font. Use the classes below; don't add other sizes.

| Use | Classes |
|---|---|
| Screen title | `<Screen title>` (bold 34 px) |
| Card title | `<CardTitle>` |
| Exercise name | `font-semibold text-2xl` |
| Body | default `<Text>` (16 px) |
| Helper or label | `text-muted-foreground text-sm` (or `text-xs` in a stat tile) |
| Big number (latest weight, a lift) | `font-bold text-[44px] leading-[52px]`, with the unit beside it in `text-muted-foreground font-medium text-lg` |
| Small all-caps label (exercise counter) | `text-xs font-semibold uppercase text-primary-text` |

- **Numbers** are the hero. Switzer's digits are tabular, so a changing weight doesn't jump sideways.
- **Number formats:** always format weights with `src/lib/units.ts` (`formatWeight`, `formatWeightValue`). Never format by hand, because units and decimals depend on the user's settings.
- **Case:** use sentence case everywhere ("Start workout", not "Start Workout").

## Shape and spacing
- **Cards:** `rounded-xl` (12 px). `<GlassCard>` already sets it.
- **Tiles, inputs and buttons:** `rounded-lg` or `rounded-md`. Buttons come with their own radius.
- **Pills:** only for glass chrome (the tab bar) and for badges.
- **Spacing:** steps of 4: `gap-1.5` for a label and its value, `gap-3` for rows of tiles, `gap-4` inside a card, 16 px between cards.
- **Tap targets:** at least 40 px. For small icon buttons, add `hitSlop={8}`.

## Icons
Use `<Icon>` from `@/components/icon`. Don't import Phosphor directly.

```tsx
<Icon name="weight" size={20} color="muted-foreground" />   // decoration next to a title
<Icon name="add" size={18} color="primary-foreground" />     // inside a lime button
<Icon name="pr" size={20} weight="fill" color="pr" />        // personal record
```

- **Weight:** `regular` when idle, `fill` when active or selected.
- **Colours:** `foreground`, `muted-foreground`, `primary-text`, `primary-foreground` (only on lime), `pr`, `destructive`.
- **Sizes:** 18 inside buttons, 20 next to card titles, 24 by default.
- **A new icon:** add it to `ICONS` in `src/components/icon.tsx` **and** to the icon table in [design-tokens.md](design-tokens.md). Give it a name that says what it means (`timer`), not what it shows (`clock`).

## Patterns to copy
These already exist in `src/features/weight/`; reuse their shape.

**Stat tile** (`weight-card.tsx`)
```tsx
<View className="bg-foreground/5 flex-1 rounded-lg px-3 py-2">
  <Text className="text-muted-foreground text-xs">7-day average</Text>
  <Text className="font-semibold text-base">82.1 kg</Text>
</View>
```

**Input and action on one line** (`weight-card.tsx`)
- the input is `h-11`
- the button is `h-11 px-5`, with a short text label and an icon only when useful
- an inline error goes underneath in `text-destructive text-sm`

**List in a card** (`weigh-in-list.tsx`)
- rows are `flex-row items-center gap-3 py-2`
- rows are split by `<Separator />`
- row actions are small ghost icon buttons in `muted-foreground`

**Delete** (`weigh-in-list.tsx`)
- the Trash icon opens an `AlertDialog`
- the dialog title is a question ("Delete this weigh-in?")
- the description says exactly what will be deleted
- the confirm button is `variant="destructive"`

**Option picker** (`units-card.tsx`, Profile → Appearance)
- a row of `size="sm"` buttons
- the chosen option is `default` (lime) and the others are `secondary`

**Pinned card** (`src/app/(tabs)/progress.tsx`)
- when a screen has one main card and a long list, pass the card as `<Screen pinned={…}>`
- the title and the card stay put, and the children scroll below them, cut off cleanly under the card
- dragging up or down on the pinned part scrolls the list too, with the same momentum as a flick; taps on its buttons and input still work, and the drag only takes over once the finger clearly moves vertically
- Progress pins its body weight summary as `variant="none"` (no glass), so the fixed part reads as part of the header
- keep the pinned part short (one card), so the list still gets most of a small phone's screen

**Dates:** a summary says how long ago ("Yesterday, 08:12", "3 days ago", `formatAgo`); rows in a list show the date ("Wed, 16 Dec", `formatDate`). Both are in `src/features/weight/format.ts`.

**Pushed screen** (`src/app/weight-history.tsx`)
- a screen opened on top of the tabs still uses `<Screen>`, and passes `onBack`
- that gives it a round glass back button above the title, and drops the space kept for the tab bar
- register it in the root `Stack` in `src/app/_layout.tsx`, so it slides in and the iOS edge swipe goes back
- open it from a card with an `outline` `size="sm"` button and a clear label ("Trend")

**Chart** (`weight-chart.tsx`)
- drawn with `react-native-svg`, inside a `<GlassCard>`, on a screen with `backdrop="faded"`
- the line is `foreground`, with a soft fill of the same colour fading to nothing below it. No lime: the screen's one lime element is the chosen option
- grid lines are `foreground/10`, axis text is `muted-foreground` at 11 px
- touch and drag to read a point; the value shows above the chart in the big-number style. Letting go clears it

**Empty state:** one muted sentence inside the card. It says what's missing and what to do next. No illustration.
> No weigh-ins yet. Log one below; it's saved on your phone right away, even offline.

**Success:** after a save, use `Haptics.notificationAsync(Success)` (skip it on web), clear the input and close the keyboard. No toast.

**Completed set row:** `bg-accent`, with the done button filled lime (`bg-primary`) and an ink check. A set that isn't done yet has a `bg-muted` button with a muted check. The Design Lab → Set grid shows it.

## Background: topographic lines
- **Built in:** `<Screen>` draws it (`src/components/topo/topo-backdrop.tsx`), so every screen gets it without extra work.
- **Data-heavy screens** (logging sets, charts) pass `backdrop="faded"`, so the lines fade out from the top third down and numbers sit on a plain background. `backdrop="none"` turns it off; only use that for a real reason.
- **One background for the whole app:** screens share the wave phase, so switching tabs preserves the motion.
- **Motion:** staggered waves bend the contours and change their spacing. Motion pauses with Reduce Motion or Battery Saver on, while unfocused, or when the backdrop is covered.
- **Colours:** the lines use `topo-minor` and `topo-major`, never lime.
- **The artwork** is generated by `node scripts/generate-backdrops.mts` into `src/components/topo/topo-paths.ts` and `topo-wave-data.ts`. Change the generator or `wave-geometry.ts` and run it again; don't edit the generated paths by hand.
- **Cards are clear glass**, so the lines show through them, softly blurred.
- **Don't** add your own background images, gradients or patterns to a screen.

## Glass
- **Where glass goes:** floating chrome (the tab bar, and later sheets and floating headers) uses `<Glass>` from `@/components/glass/glass`, and every card uses `<GlassCard>`.
- **Every card is glass:** use `<GlassCard>` (`src/components/glass/glass-card.tsx`), a `<Card>` made of clear glass, never a plain `<Card>` on a screen. Same layout as `<Card>`, so `CardHeader` / `CardContent` go inside unchanged.
  - **Clear, not frosted:** Apple's glass has no opacity value, only `regular` (frosted) and `clear` (see-through). Cards use `clear`; the tab bar uses `regular`.
  - **Controls on glass go translucent by themselves:** inside a `<GlassCard>`, outline and secondary buttons and inputs switch to `bg-foreground/5` with a `border-foreground/10` edge (`src/components/glass/on-glass.ts`). Lime and destructive buttons stay solid. Your own tiles use `bg-foreground/5`, not `bg-muted`.
  - **Light mode:** `<GlassCard>` adds a hairline outline and a soft shadow, because glass over a white page has almost no edge. Dark mode shows the glass's own edge.
  - **The one exception: a screen's main summary** can drop the container with `<GlassCard variant="none">`. Progress → Body weight does this: the big number, tiles and log form sit straight on the topo lines, lined up with the title. Its controls stay translucent, and it still uses `CardHeader` / `CardContent`. Use it for at most one block per screen, at the top; everything below stays glass.
  - **Outside a `<Screen>`** (the Design Lab, dialogs) it falls back to a solid `<Card>`.
- **Glass inside a screen** (like `<GlassCard>`) blurs the layer behind the content on Android: the background and topo lines, which `<Screen>` provides via `useInScreenGlassTarget()`. Outside a `<Screen>`, `<GlassCard>` falls back to a solid `<Card>`.
- **The Android rule:** a `<Glass>` must never sit inside the view it blurs. Glass inside a screen needs its own `<GlassTarget>` beside it. See the comment in `src/components/glass/glass-backdrop.tsx` and the Design Lab glass samples.

## Motion
- **Keep it short and useful:** pressed states, a haptic on success, and the gentle waves of the topo lines.
- **No** bouncing, confetti or looping attention-grabbers. The one planned exception is a PR celebration.
- **Reduce Motion:** follow the system setting. Anything that loops must stop when it's on.

## Words
- **Short and plain.** Buttons are verbs: "Log", "Start workout", "Save".
- **Numbers first:** "102.5 kg · new PR".
- **No** exclamation marks, hype or emoji.
- **Errors** say how to fix the problem: "Enter a weight between 20 and 500 kg."
- **Offline:** never tell people they're offline unless something is actually blocked. Data saves on the phone first.

## Before you open a PR
- [ ] It works in **light and dark**. Switch in Profile → Appearance, or open the Design Lab (Profile → Open Design Lab, dev builds only).
- [ ] No hex colours in components. Search your diff for `#`.
- [ ] Lime only once on the screen, and never as text on white (`text-primary` doesn't appear).
- [ ] New icons are added to `icon.tsx` and to the table in design-tokens.md.
- [ ] Taps work while the keyboard is open, and nothing hides under the tab bar (`<Screen>` handles both).
- [ ] `testID`s are on anything a test taps.
- [ ] `npx tsc --noEmit` and `npx expo lint` pass.
