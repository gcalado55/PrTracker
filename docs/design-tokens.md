# Design tokens

All tokens live in [`src/global.css`](../src/global.css). Components use them through Tailwind classes, for example `bg-primary`, `text-muted-foreground` and `rounded-xl`.

## Colors
- **Source:** tweakcn. Theme link: _TBD: paste the saved tweakcn theme URL here_.
- **Current state:** placeholder shadcn "neutral" palette in hex.

**To update from tweakcn:**
1. In tweakcn, export the theme for **Tailwind v4** with colors in **HEX** (or HSL). React Native can't read `oklch`.
2. Copy each value into the `@variant light` and `@variant dark` blocks in `src/global.css`.
3. Keep the names, but add the `--color-` prefix. For example, tweakcn's `--primary` becomes `--color-primary`.
4. Check the result in the Design Lab → Theme tokens, in both themes.

| Token | Used for |
|---|---|
| `background` / `foreground` | Screen background and main text |
| `card` / `card-foreground` | Cards |
| `primary` / `primary-foreground` | Main actions (Start workout), completed sets |
| `secondary`, `muted`, `accent` | Secondary buttons, completed-row background, subtle fills |
| `muted-foreground` | Helper text, idle tab icons |
| `border`, `input`, `ring` | Borders, input outlines, focus ring |
| `destructive` | Delete actions |
| `pr` / `pr-foreground` | Personal-record badge and trophy (app-specific) |
| `glass-tint` / `glass-edge` | Glass fallback tint and hairline edge (app-specific) |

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
`--radius-sm` 6 · `md` 10 · `lg` 14 · `xl` 20 · `2xl` 28 (px). Glass surfaces pass their own radius: the tab bar is a full pill.

## Icons (Phosphor, via `<Icon>`)
| Name | Phosphor icon | Meaning |
|---|---|---|
| `today` | Barbell | Today tab, start workout |
| `plans` | ClipboardText | Plans tab |
| `history` | ClockCounterClockwise | History tab |
| `progress` | ChartLineUp | Progress tab |
| `profile` | UserCircle | Profile tab |
| `timer` | Timer | Rest timer |
| `weight` | Scales | Body weight |
| `pr` | Trophy | Personal record |
| `add` | Plus | Add exercise, set, plan |
| `done` | Check | Complete a set |
| `back` / `next` | CaretLeft / CaretRight | Navigation |
| `close` | X | Close, dismiss |
| `send` | PaperPlaneTilt | Trainer sends a plan |
| `clients` | Users | Trainer's clients |

Add new icons in `src/components/icon.tsx` and in this table.
