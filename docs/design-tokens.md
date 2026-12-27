# Design tokens

All tokens live in [`src/global.css`](../src/global.css). Components use them through Tailwind classes, for example `bg-primary`, `text-muted-foreground` and `rounded-xl`.

Building a screen? Start with the [style guide](style-guide.md): which token to use for which job, and the patterns to copy.

## Colors
- **Palette:** Midnight and lime. Three brand colours: midnight `#0B0B0C`, white `#FFFFFF` and lime `#C6F432`. Every other value is derived from those three. The reasons are in [brand.md](brand.md).
- **Themes:** the app follows the phone's light or dark setting, and the user can override it in Profile.
- **Names:** the tokens keep the tweakcn / shadcn names, because React Native Reusables components use them. The violet tweakcn theme they replace is no longer used.
- **Contrast:**
  - Lime is a fill colour. Ink text on lime is 15.4:1.
  - Lime on white is 1.3:1, so it never appears as text or as an icon in light mode. Use `primary-text` instead: dark lime `#4E7A12`, 5.1:1 on white. In dark mode `primary-text` is lime itself (15.4:1 on midnight).
  - The weak spot: in light mode a lime button sits on white with little edge contrast. The ink label carries it, and the button sits inside a card.

| Token | Light | Dark |
|---|---|---|
| `background` | `#FFFFFF` | `#0B0B0C` |
| `foreground` | `#0B0B0C` | `#FFFFFF` |
| `card` | `#F4F5F0` | `#18191B` |
| `primary` / `primary-foreground` | `#C6F432` / `#0B0B0C` | `#C6F432` / `#0B0B0C` |
| `primary-text` | `#4E7A12` | `#C6F432` |
| `secondary` / `secondary-foreground` | `#E8EAE3` / `#0B0B0C` | `#26282B` / `#E6E7E3` |
| `muted` / `muted-foreground` | `#EEF0E9` / `#5C5F57` | `#1F2023` / `#A3A6A0` |
| `accent` / `accent-foreground` | `#F1FBD6` / `#3E6210` | `#1E2A0A` / `#C6F432` |
| `destructive` / `destructive-foreground` | `#D92D20` / `#FFFFFF` | `#F04438` / `#FFFFFF` (the button draws it at 60% strength, so white stays readable) |
| `border` / `input` | `#E2E4DC` | `#2A2C2F` |
| `ring` | `#4E7A12` | `#C6F432` |
| `pr` / `pr-foreground` | `#4E7A12` / `#FFFFFF` | `#C6F432` / `#0B0B0C` |
| `chart-1` … `chart-5` | `#4E7A12` `#2F5A1A` `#7FB82A` `#5C5F57` `#A3A6A0` | `#C6F432` `#9BCB2A` `#6E9A1F` `#A3A6A0` `#4A4D48` |
| `glass-tint` / `glass-edge` | `#FFFFFF8C` / `#FFFFFFB3` | `#18191B99` / `#FFFFFF2E` |
| `topo-minor` / `topo-major` | `#0B0B0C1C` / `#0B0B0C3D` | `#FFFFFF1C` / `#FFFFFF3D` |

| Token | Used for |
|---|---|
| `background` / `foreground` | Screen background and main text |
| `card` / `card-foreground` | Cards |
| `primary` / `primary-foreground` | Lime fill: main actions (Start workout), the done button on a completed set |
| `primary-text` | Lime as text or icon: links, the exercise counter, check icons, the big numbers on Progress (app-specific) |
| `secondary` | Secondary buttons |
| `muted` | Subtle fills, idle "done" buttons |
| `accent` / `accent-foreground` | Completed set rows (lime tint), highlights |
| `chart-1` … `chart-5` | Progress charts; `chart-1` is the body weight line |
| `muted-foreground` | Helper text, idle tab icons |
| `border`, `input`, `ring` | Borders, input outlines, focus ring |
| `destructive` | Delete actions. Always pair it with the Trash icon and a confirm step |
| `pr` / `pr-foreground` | Personal-record badge and trophy (app-specific) |
| `glass-tint` / `glass-edge` | Glass fallback tint and hairline edge (app-specific) |
| `topo-minor` / `topo-major` | Topographic backdrop lines: thin lines, and every 4th line heavier (app-specific) |

## Typography: Switzer
- **Family:** `font-sans` = Switzer.
- **Weights:** `font-medium` (500), `font-semibold` (600), `font-bold` (700). The default weight is Regular (400).

| Style | Classes |
|---|---|
| Screen title | `font-bold text-[34px] leading-[40px] tracking-tight` |
| Section title | `font-semibold text-xl` |
| Exercise name | `font-semibold text-2xl` |
| Body | `text-base` |
| Helper | `text-muted-foreground text-sm` |
| Big number (weight) | `font-bold text-[56px]`. Switzer's digits are tabular by default |

## Radius
From tweakcn's `--radius: 0.5rem` (8px): `--radius-sm` 4 · `md` 6 · `lg` 8 · `xl` 12 (px). Larger sizes (`2xl`, `3xl`) use Tailwind's defaults. Glass surfaces pass their own radius: the tab bar is a full pill.

## Icons (Phosphor, via `<Icon>`)
| Name | Phosphor icon | Meaning |
|---|---|---|
| `today` | Barbell | Today tab, start workout |
| `plans` | ClipboardText | Plans |
| `history` | ClockCounterClockwise | History tab |
| `progress` | ChartLineUp | Progress tab |
| `profile` | UserCircle | Profile tab |
| `appearance` | Sun | Appearance settings |
| `timer` | Timer | Rest timer |
| `weight` | Scales | Body weight |
| `water` | Drop | Water tab, the water card on Today |
| `reminder` | Bell | Water reminders |
| `pr` | Trophy | Personal record |
| `add` | Plus | Add exercise, set, plan |
| `search` | MagnifyingGlass | Search exercises |
| `edit` | PencilSimple | Edit your own exercise |
| `archive` | Archive | Archive an exercise, open archived ones |
| `exercises` | Barbell | Training tab, exercises |
| `done` | Check | Complete a set |
| `back` / `next` | CaretLeft / CaretRight | Navigation |
| `close` | X | Close, dismiss; in red, a missed day in This week |
| `send` | PaperPlaneTilt | Trainer sends a plan |
| `clients` | Users | Trainer's clients |
| `guest` | UserCircleDashed | Guest (anonymous) account |
| `delete` | Trash | Delete account or data |
| `list` | ListBullets | Open a full list (Weigh-ins, Drinks) |
| `calendar` | CalendarBlank | Pick the chart's dates; This week on Log |
| `goal` | Target | Goal weight, daily water goal |
| `streak` | Flame (fill, `primary-text`) | Days in a row with a weigh-in |
| `pending` | HourglassMedium (bold, `muted-foreground`) | Today in This week, before the day's weigh-in |
| `offline` | WifiSlash | No connection (startup screen) |
| `synced` / `syncing` / `sync-off` | CloudCheck / CloudArrowUp / CloudSlash | Sync status: up to date / changes waiting / sync not set up |

Add new icons in `src/components/icon.tsx` and in this table.
