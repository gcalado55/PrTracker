# Style guide: building a screen in the PrTracker style

Use the open layout from Progress and Today across the app. Group information with typography and spacing, and reserve glass for distinct interactive surfaces.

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
| Feature UI, hooks and logic | `src/features/<feature>/`, for example `src/features/weight/weight-log.tsx` |
| Shared building blocks | `src/components/` (`screen.tsx`, `icon.tsx`, `glass/`, `ui/`) |
| Colours, font, radius | `src/global.css` (tokens) |

## A new screen

Use `<Screen>` for the title, subtitle, topographic backdrop, scrolling, 20 px page padding, tab bar clearance and Android glass target. Use `collapsibleTitle` for the centered title on scroll. Tabs keep the default full-page lines. Use `backdrop="faded"` only for dense pushed screens, such as Weigh-ins, and `backdropOpacity` when lines compete with content.

### Open sections

Progress places the week, the scale and today's weight directly on the background. Follow that hierarchy for informational sections.

- Align headings and content with the screen title. Use a muted 20 px icon and a concise heading where helpful.
- Lead with the most important value or workout. Place supporting details immediately below it.
- Separate sections with spacing. Use a hairline when adjacent rows need separation.
- Use small translucent stat tiles for side-by-side comparisons.
- Keep the next action clear. Use a restrained lime accent for the selected day or important action.
- Reserve clear glass for distinct interactive surfaces, such as expandable upcoming workouts.

```tsx
<View className="gap-3">
  <View className="flex-row items-center gap-2">
    <Icon name="today" size={20} color="muted-foreground" />
    <Text className="font-semibold text-base">Today's workout</Text>
  </View>
  <Text className="font-bold text-2xl">Upper body</Text>
  <Text className="text-muted-foreground text-sm">Workout details</Text>
</View>
```

Use `<GlassCard variant="none">` with `CardHeader` and `CardContent` for aligned sections that follow Progress. Plain views may also be used for compact sections. Preserve the shared rubber-band response.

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
- **Number formats:** always format weights with `src/lib/units.ts` (`formatWeight`, `formatWeightValue`) and water with `src/lib/volume.ts` (`formatVolume`). Never format by hand, because units and decimals depend on the user's settings.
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

**Progress** (`src/app/(tabs)/progress.tsx`, `src/features/weight/`)
- Log has the same order as Water's: the week, a drawing with the value and the goal beside it (`GoalSummary`), adding, then the rest.
- The drawing and the numbers beside it are two equal halves with 12 px between them, in line with the pairs of tiles or buttons under them. The goal button fills its half.
- A tile without a value says what it needs, not a dash (`empty` on `Stat`).
- The latest value is large. Supporting averages use small translucent tiles.
- Log and Trend keep their own scroll positions and share the compact title behavior.
- A familiar inline save uses a check icon with an accessible label. Named destinations retain text and a useful icon.

**Water** (`src/app/(tabs)/water.tsx`, `src/features/water/`)
- The week, the day's total and what's left come first. A page with a goal has its week at the very top, using `WeekTracker` (`src/components/week-tracker.tsx`), and no week without a goal. Today uses it too, for workouts. Don't build another one. Individual drinks are in History.
- A day's result against an amount is a ring that fills to its share, with a check at the goal. A red cross is for a past day with nothing recorded, and an hourglass for today until something is, as in the week on Progress and Water. Days before the first record have neither. Never use a cross for a partial result.
- A quick add offers Undo in place, without a timer, instead of asking first.
- With large text, rows become columns (`useLargeText()`), and forms scroll (`FormDialogContent`).
- Show a reached goal with a check as well as color. A share of a goal is rounded down, so 100% means reached.

**Today** (`src/features/today/`)
- The workout comes first, in one open section: the week (`WeekTracker` with `canPickFuture`), the selected day's workout, then starting it. Keep every start action there; upcoming workouts show details only.
- Today links to plans and starting a workout, never to Exercises or logging sets.
- The consistency graph fills the section's width on phones.
- Present consistency as an open section. Use glass for expandable upcoming workouts.
- Retain loading, error, unavailable and empty states. Keep unavailable actions visibly disabled.

**Training** (`src/app/(tabs)/training.tsx`, `src/features/exercises/`)
- `PagedScreen` with `showLabels` names its pages, because Plans and Exercises are places of their own. Progress keeps bare lines. With named pages, the title needs no subtitle.
- On tabs with pages (Training, Water, Progress), content ends where the tab bar starts. Only the background lines continue behind it.
- Long lists use plain rows with `<Separator />`, not glass. Filters use `ChoiceChips`, which wrap: a sideways-scrolling row would compete with the page swipe.
- To switch between views of the same thing (Front and Back, or Week, Month and Year), use `SegmentedSwitch`: one joined control, so it doesn't look like buttons that open something.
- The body map shows one side at a time, large, with its buttons below as equal tiles from margin to margin, name above count. `tileColumns` drops from three columns to two or one before a name would break. Muscles are neutral; lime marks only the one being touched. Everything the drawing does, a button does too.
- When a finger covers what it's choosing, name the choice in a small label above the finger (`TouchLabel` in `body-map.tsx`). When the page's title leaves no room above, put it beside the finger.
- Forms keep what was typed when a save fails, and say so beside the button.

**Profile** (`src/features/profile/`)
- Use open sections for Account, Sync, Units and Appearance. Pair muted icons with section headings and keep descriptions close to their controls.
- Use compact, translucent choices with a clear selected state. Keep destructive actions separate from routine settings and preserve their confirmation dialogs.
- Retain the selection pulse, expandable details and reduced-motion behavior.

**Lists and deletion**
- Separate compact rows with `<Separator />`. Use a muted icon for a row action.
- Group a long history into months and show one year at a time (`src/components/month-history.tsx`, used by Weigh-ins and an exercise's History). Lead each month with its summary, preview a few rows, and offer "Show all".
- Keep delete off the rows: tap a row to open its details, with Delete there.
- When a filter swaps the whole list, pass it as `<Screen scrollKey>` so the screen goes back to the top.
- Confirm deletion with an `AlertDialog` that names the item and uses a destructive confirm button.

**Dates and success**
- Format dates through the feature's shared formatters.
- After a successful save, clear the input, dismiss the keyboard and use the existing native success haptic.

**Pushed screens**
- Use `<Screen onBack={…}>` for a round glass back button and register the route in the root stack.
- `<PagedScreen onBack={…}>` does the same for pages side by side (an exercise). Register it with `fullScreenGestureEnabled: false`, or on iOS a swipe between pages goes back instead.
- Lead with the summary. Put a list of single entries on its own screen behind an outline button (Weigh-ins, an exercise's History).

**Charts**
- Use the shared `LineChart` (`src/components/line-chart.tsx`), and give it a `summary` for screen readers.
- Use muted grid lines and labels, and a clear value summary.
- A chart can use lime for the data line and goal marker. Touch and drag to inspect a point; release to clear it.

**Empty states**
- Use a short muted sentence explaining what is missing and the next available action.

## Background: topographic lines
- **Built in:** `<Screen>` draws it (`src/components/topo/topo-backdrop.tsx`), so every screen gets it without extra work.
- **Tabs** (Today, Training, Water, Progress, Profile) show the lines from top to bottom, so the background stays the same when switching tabs.
- **Dense pushed screens** (logging sets, Weigh-ins) pass `backdrop="faded"`, so the lines fade out from the top third down and numbers sit on a plain background. `backdrop="none"` turns it off; only use that for a real reason.
- **One background for the whole app:** screens share the wave phase, so switching tabs preserves the motion.
- **Motion:** staggered waves bend the contours and change their spacing over a 60-second loop. The lines update up to 24 times a second, and up to 8 on Android, where each update is a slow redraw. Motion pauses with Reduce Motion or Battery Saver on, while unfocused, or when the backdrop is covered.
- **Colours:** the lines use `topo-minor` and `topo-major`, never lime.
- **The artwork** is generated by `node scripts/generate-backdrops.mts` into `src/components/topo/topo-paths.ts` and `topo-wave-data.ts`. Change the generator or `wave-geometry.ts` and run it again; don't edit the generated paths by hand.
- **Cards are clear glass**, so the lines show through them, softly blurred.
- **Don't** add your own background images, gradients or patterns to a screen.

## Glass

- Use `<Glass>` for floating chrome such as the tab bar and back buttons.
- Use `<GlassCard>` for distinct interactive surfaces such as expandable workout cards. Clear glass keeps the topo visible.
- Use `variant="none"` for open sections, following Progress. Keep headings aligned with the screen title.
- Controls on glass use translucent fills and subtle edges. Use `bg-foreground/5` for small stat tiles.
- On Android, glass must blur the screen's separate `GlassTarget`. Keep the existing screen provider and shared components.
- Preserve light-mode contrast and the existing dark-mode glass treatment. iPhone's Liquid Glass is the reference: Android's tints (`--color-glass-tint`, `--color-glass-clear-tint`) are matched to it, so compare both platforms after changing either.

## Motion

- Preserve shared rubber-band scrolling and restrained surface delay. Apply `useRubberCardMotion` once per surface: glass inside two tilting views turns solid dark on iOS, so a moving section stops its cards from moving on their own (see `TodaySection`).
- Use the compact centered title transition on scroll and retain topographic wave motion.
- Animate expansion and page changes briefly. Respect Reduce Motion and avoid repeated attention-grabbing effects.
- Retain pressed feedback and native success haptics where applicable.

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
