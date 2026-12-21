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
- the button is `h-11 px-5`, with an icon and a one-word label
- an inline error goes underneath in `text-destructive text-sm`
- the text and placeholder are centred in the box: `<Input>` drops the line height on single-line inputs (iOS draws input text at the bottom of a line taller than the font, and `text-lg` sets one), and on Android also the font's extra padding. Size the text with `text-*` classes as usual

**List in a card** (`weigh-in-list.tsx`)
- rows are `flex-row items-center gap-3 py-2`
- rows are split by `<Separator />`
- row actions are small ghost icon buttons in `muted-foreground`

**Delete** (`weigh-in-list.tsx`)
- the Trash icon opens an `AlertDialog`
- the dialog title is a question ("Delete this weigh-in?")
- the description says exactly what will be deleted
- the confirm button is `variant="destructive"`

**Dialog with a field** (the goal weight)
- every `AlertDialog` moves up while the keyboard is open, so it's centred in the space above it (`useKeyboardInset` in `components/ui/alert-dialog.tsx`)
- on iOS the number pad has a Done bar above it that takes taps across the full width; without the lift it covered the dialog's Save button, and taps on Save did nothing

**Option picker** (`units-card.tsx`, Profile → Appearance)
- a row of `size="sm"` buttons
- the chosen option is `default` (lime) and the others are `secondary`

**Paged screen** (`<PagedScreen pages={…}>`, Progress)
- for a tab with two (or a few) views of the same thing: the title, then the pages side by side
- the page lines: one thin line per page (3 px), centred just above the tab bar, with no text. Grey (`foreground` at 20%, 16 px long) for the other pages; the current one is `primary-text` (lime in dark mode, dark lime on white, where plain lime disappears) and 32 px long. Both follow the finger while swiping. Each line is a tab for screen readers, named after its page
- swipe sideways (15 pt) or tap a line; each page scrolls on its own, with room left at the bottom for the lines; the title stays put
- content scrolling down fades out in a band of the background colour just above the lines, so it never runs under them
- the swipe is a Gesture Handler pan (`usePanGesture`), not a paging `ScrollView`: a gesture inside a page that starts sooner (the chart's touch, 4 pt) wins over it. A paging ScrollView took the chart's drag on Android
- the gesture's callbacks run on the UI thread: capture plain numbers only. Capturing `pages` copied every page's props (500 weigh-ins) on each swipe

**Section** (Progress → Log: Goal and This week, in `log-sections.tsx`)
- no glass, lined up with the title; a header row with a muted 20 px icon and a `CardTitle`, and at most one small action on the right (a ghost `size="sm"` button such as "Edit", or a muted note such as the streak)
- an empty section says what it's for and offers one `outline` `size="sm"` button ("Set goal")
- a progress bar is an 8 px `bg-foreground/10` track with a `primary-text` fill, numeric radius 4

**Pinned card** (`<Screen pinned={…}>`; no screen uses it right now)
- when a screen has one main card and a long list, pass the card as `<Screen pinned={…}>`
- the title and the card stay put, and the children scroll below them, cut off cleanly under the card
- dragging up or down on the pinned part scrolls the list too, with the same momentum as a flick; taps on its buttons and input still work, and the drag only takes over once the finger clearly moves vertically
- a pinned card can be `variant="none"` (no glass), so the fixed part reads as part of the header
- keep the pinned part short (one card), so the list still gets most of a small phone's screen

**Dates:** a summary says how long ago ("Yesterday, 08:12", "3 days ago", `formatAgo`); rows in a list show the date ("Wed, 16 Dec", `formatDate`). Both are in `src/features/weight/format.ts`.

**Pushed screen** (`src/app/weigh-ins.tsx`)
- a screen opened on top of the tabs still uses `<Screen>`, and passes `onBack`
- that gives it a round glass back button above the title, and drops the space kept for the tab bar
- register it in the root `Stack` in `src/app/_layout.tsx`, so it slides in and the iOS edge swipe goes back
- open it from a card with an `outline` `size="sm"` button: an icon plus one word ("Weigh-ins")

**Date picker** (`range-picker.tsx`)
- an `AlertDialog` with a title, a row of quick picks (`secondary`, `size="sm"`; the one that matches the picked days turns `default`, lime), the month with ‹ ›, and a calendar grid, Monday first, always six rows so the dialog keeps its size
- the first and last day are lime circles (`bg-primary`); the days between sit on a `bg-primary/20` band. Today is bold. Days you can't pick are at 30% opacity
- below the grid, one muted line: the range and its length, or what to tap next
- footer: "Show" (`default`) and "Cancel"
- circles get a numeric `borderRadius`: `rounded-full` draws a square on Android. The circle view is keyed on whether it's filled: adding the fill to an existing view also drew a square there

**Long list:** show 50 rows, then a ghost "Show N more" button at the end of the card that adds 50. The card's description says the total ("502 weigh-ins").

**Chart** (`weight-chart.tsx`), styled after [BKLit UI](https://github.com/bklit/bklit-ui)'s line chart
- drawn with `react-native-svg` and `d3-shape` (curves only), on Progress → Trend, with no glass (`<GlassCard variant="none">`), on a screen with `backdrop="faded"`. Above it: ‹ the dates › as a ghost button with a calendar icon; tapping the dates opens the date picker. BKLit's own components are web-only (react-dom, Motion), so we copy the look, not the code
- the line is `chart-1` (lime in dark mode, dark lime on white), a smooth monotone curve (not BKLit's natural curve, which overshoots and would draw weights nobody weighed). It fades in from the left edge; the right end, the newest weigh-in, stays solid. A soft fill of the same colour fades to nothing below it. The grid stays `foreground`
- the key numbers are `primary-text`: the chart's average (or touched point) and the latest body weight. The tiles under them stay `foreground`
- grid lines are dashed `4 4`, `foreground` at 14% opacity, fading out at both ends. Axis text is `muted-foreground` at 11 px
- the line draws itself in from the left when the period or grouping changes (0.7 s; skipped with Reduce Motion)
- stat tiles under it: two rows of two (`Stat` in `weight-trend.tsx`): `bg-foreground/5`, `rounded-xl`, `px-4 py-3`, a `text-sm` muted label and a `text-2xl` bold value. Log uses the same tiles
- touch and drag to read a point (a Gesture Handler pan: shows the point on touch-down, moves with a sideways drag, lets go on an up-or-down drag so the page scrolls): the rest of the line dims to 30%, the stretch around the point stays bright, with a dashed guide and a haloed dot. The value shows above the chart in the big-number style. Letting go clears it
- in SVG gradients, put the opacity on the `Stop` (`stopOpacity`), never in the colour: `foreground/10` comes out fully opaque
- don't animate anything inside the SVG (clip paths, gradients): Android doesn't redraw it. Animate a plain view around the SVG instead, as the draw-in does

**Empty state:** one muted sentence inside the card. It says what's missing and what to do next. No illustration.
> No weigh-ins yet. Log one below; it's saved on your phone right away, even offline.

**Success:** after a save, use `Haptics.notificationAsync(Success)` (skip it on web), clear the input and close the keyboard. No toast.

**Completed set row:** `bg-accent`, with the done button filled lime (`bg-primary`) and an ink check. A set that isn't done yet has a `bg-muted` button with a muted check. The Design Lab → Set grid shows it.

## Background: topographic lines
- **Built in:** `<Screen>` draws it (`src/components/topo/topo-backdrop.tsx`), so every screen gets it without extra work.
- **Data-heavy screens** (logging sets, charts) pass `backdrop="faded"`, so the lines fade out from the top third down and numbers sit on a plain background. `backdrop="none"` turns it off; only use that for a real reason.
- **One background for the whole app:** every screen shows the lines in the same place, so switching tabs doesn't move them. One clock drives the drift for all screens; `useTopoDrift()` runs it from `src/app/_layout.tsx`.
- **Motion:** the lines drift slowly (about 2 pt a second at most). They hold still with Reduce Motion on and pause while the app is in the background.
- **Colours:** the lines use `topo-minor` and `topo-major`, never lime.
- **The artwork** is generated by `node scripts/generate-backdrops.mts` into `src/components/topo/topo-paths.ts`. Change the script (seed, number of lines, smoothness) and run it again; don't edit the paths by hand.
- **Cards are clear glass**, so the lines show through them, softly blurred.
- **Don't** add your own background images, gradients or patterns to a screen.

## Glass
- **Where glass goes:** floating chrome (the tab bar, and later sheets and floating headers) uses `<Glass>` from `@/components/glass/glass`, and every card uses `<GlassCard>`.
- **Every card is glass:** use `<GlassCard>` (`src/components/glass/glass-card.tsx`), a `<Card>` made of clear glass, never a plain `<Card>` on a screen. Same layout as `<Card>`, so `CardHeader` / `CardContent` go inside unchanged.
  - **Clear, not frosted:** Apple's glass has no opacity value, only `regular` (frosted) and `clear` (see-through). Cards use `clear`; the tab bar uses `regular`.
  - **Controls on glass go translucent by themselves:** inside a `<GlassCard>`, outline and secondary buttons and inputs switch to `bg-foreground/5` with a `border-foreground/10` edge (`src/components/glass/on-glass.ts`). Lime and destructive buttons stay solid. Your own tiles use `bg-foreground/5`, not `bg-muted`.
  - **Light mode:** `<GlassCard>` adds a hairline outline and a soft shadow, because glass over a white page has almost no edge. Dark mode shows the glass's own edge.
  - **The one exception: a screen's main summary** can drop the container with `<GlassCard variant="none">`. Progress does this on both pages: the big numbers, tiles, log form and chart sit straight on the topo lines, lined up with the title. Its controls stay translucent, and it still uses `CardHeader` / `CardContent`. Use it for at most one block per screen, at the top; everything below stays glass.
  - **Outside a `<Screen>`** (the Design Lab, dialogs) it falls back to a solid `<Card>`.
- **Glass inside a screen** (like `<GlassCard>`) blurs the layer behind the content on Android: the background and topo lines, which `<Screen>` provides via `useInScreenGlassTarget()`. Outside a `<Screen>`, `<GlassCard>` falls back to a solid `<Card>`.
- **The Android rule:** a `<Glass>` must never sit inside the view it blurs. Glass inside a screen needs its own `<GlassTarget>` beside it. See the comment in `src/components/glass/glass-backdrop.tsx` and the Design Lab glass samples.
- **Android blurs only what is inside a target, never the target's own background.** Give a `<GlassTarget>` its background with `className` (as `<Screen>` does with `bg-background`), not by wrapping it in a coloured view: `<GlassTarget>` redraws that colour inside itself so the blur picks it up. Otherwise Android glass blurs white, which shows as a pale grey slab in dark mode.

## Motion
- **Keep it short and useful:** pressed states, a haptic on success, and the slow drift of the topo lines.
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
