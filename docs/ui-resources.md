# UI resources

Every UI resource PrTracker uses: what it's for, how it's wired in, its license, and how it was tested.
All of them can be seen in one place in the **Design Lab** (`src/app/lab.tsx`, open it from Profile → *Open Design Lab*; dev builds only).

**Rule:** one design system on both platforms. We draw all chrome ourselves (tab bar, headers, cards).
The only platform difference is the glass material inside `<Glass>`.

Status key: ✅ verified on iOS (iPhone 18 Pro simulator, iOS 27.2) and web · ⏳ Android not tested yet

---

## Switzer (Fontshare): all text
- **Used for:** every piece of text (titles, body, numbers). One family, 4 weights: 400 Regular, 500 Medium, 600 Semibold, 700 Bold.
- **License:** ITF Free Font License (FFL) 2.0.
  - ✅ Free for personal and commercial use, and may be embedded in mobile apps.
  - ❌ May **not** be redistributed, e.g. through a repository, and may not be modified, subset or converted to another format.
  - ❌ May not be handed to external designers or contractors. They must download their own copy from fontshare.com.
- **How it's integrated:**
  - The font files are **not committed**. `scripts/fetch-fonts.sh` downloads them from Fontshare into `assets/fonts/`, which git ignores. The script runs automatically on `npm install` (postinstall) or by hand with `npm run fonts`.
  - On iOS and Android the fonts are embedded at build time by the `expo-font` plugin in `app.json`. Android registers one family, "Switzer", with a definition for each weight.
  - On web they're loaded at runtime with `useFonts` in `src/app/_layout.tsx`.
  - In CSS, `--font-sans: 'Switzer'` is set in `src/global.css`. The `Text`, `Input` and `Label` components include `font-sans`, and `font-medium`, `font-semibold` and `font-bold` pick the right file.
- **Numbers:** Switzer's digits are tabular by default: every digit is 58 units wide, so weights and reps never shift sideways. The Design Lab has an animated number to check this.
- **Status:** ✅ All 4 weights render on iOS (embedded, no fallback flash) and web; the tabular number doesn't shift. ⏳ Android.

## Phosphor Icons: all icons
- **Package:** `phosphor-react-native` (uses `react-native-svg`).
- **License:** MIT, so free for commercial use.
- **Used for:** all icons, identical on iOS and Android. Regular weight = idle, Fill = active (tab bar).
- **How it's integrated:**
  - `src/components/icon.tsx` maps each *meaning* (today, plans, pr, done…) to a Phosphor icon.
  - Always use `<Icon name="…" />`, never Phosphor directly.
  - Icons are imported one by one (`phosphor-react-native/src/icons/X`) so the whole set isn't bundled.
  - Colors come from theme tokens (`color="pr"`, `"muted-foreground"`…).
- **Status:** ✅ Every mapped icon renders in Regular and Fill on iOS and web. ⏳ Android.

## React Native Reusables: components
- **What it is:** the shadcn/ui component set ported to React Native. Copy-paste: the code lives in `src/components/ui/` and we own it.
- **License:** MIT.
- **Added so far:** button, text, card, input, badge, separator, switch, label, progress.
- **How it's integrated:**
  - `components.json` + the CLI. Add more with:
    ```bash
    npx @react-native-reusables/cli@latest add <name> --styling-library uniwind
    ```
  - Local edits: `font-sans` was added to `Text`, `Input` and `Label`, and `Input` passes the theme's `muted-foreground` as `placeholderTextColor`, which works the same on iOS, Android and web. Tailwind's `placeholder:` class lost to react-native-web's own rule.
- **Note:** React Native Reusables has **no Table** component. Logging uses our own compact **set grid** (prototype in the Design Lab). The PR history will use the same row pattern.
- **Status:** ✅ All added components render in light and dark mode on iOS and web. ⏳ Android.
- **iOS fixes:**
  - `Progress` used `bg-foreground` on native but `bg-primary` on web. Both now use `bg-primary`.
  - Its animation passed a dependency array that Reanimated warns about on native. Removed.

## Uniwind: Tailwind for React Native (styling)
- **What it is:** Tailwind CSS v4 for React Native. It replaces NativeWind from the original plan: Uniwind supports Tailwind v4 and is built for React Native 0.81+, and React Native Reusables supports it directly.
- **License:** MIT (free version; we don't need Pro).
- **How it's integrated:**
  - `metro.config.js` (`withUniwindConfig`, which must stay the outermost wrapper).
  - `src/global.css` holds the tokens.
  - Metro generates `src/uniwind-types.d.ts`, which is git-ignored. Run the app once before `tsc` so className types exist.
- **Status:** ✅ Light and dark switching works on iOS and web. On iOS it also follows the phone's appearance setting. ⏳ Android.

## tweakcn: color palette
- **Used for:** designing the palette, radius and shadows. Export into `src/global.css` (see [design-tokens.md](design-tokens.md)).
- **Status:** ✅ Theme applied (oklch converted to hex). Checked in light and dark mode on iOS and web.

## Glass: `expo-glass-effect` + `expo-blur`
- **Used for:** the floating tab bar and any floating surface. One component: `src/components/glass/glass.tsx`.
  - **iOS 26+:** Apple's real Liquid Glass (`GlassView`).
  - **Android, iOS < 26, web:** `expo-blur` blur + theme tint (`--color-glass-tint`) + a bright hairline edge (`--color-glass-edge`).
- **Android detail:** Android can only blur content inside a `BlurTargetView`. Each screen wraps its content in `<GlassScreen>` (part of `<Screen>`), which registers itself as the backdrop, so the tab bar blurs the visible screen.
- **Change from the plan:** the plan said "Skia blur" for the fallback. Skia can only blur what it draws itself, not React Native views behind it, so `expo-blur` is used instead. Skia will come back in Phase 3 for charts.
- **License:** MIT (Expo).
- **Status:**
  - ✅ Native Liquid Glass renders on iOS 27.2: the Design Lab says "native", and the glass visibly bends the colors behind it.
  - ✅ The fallback renders on iOS and web, and looks close to the native glass.
  - ✅ The tab bar glass works in light and dark mode on iOS.
  - ⏳ The Android blur (`BlurTargetView`) still needs an Android build.

---

## Testing on devices
**iOS:** ✅ done on 2026-12-01 (iPhone 18 Pro simulator, iOS 27.2).

**To build iOS:**
1. Install the simulator runtime: `xcodebuild -downloadPlatform iOS`.
2. Install CocoaPods: `brew install cocoapods`. Run it with `LANG=en_US.UTF-8` set.
3. Start the build: `npx expo run:ios`.

The generated `ios/` folder is git-ignored. Expo recreates it with `npx expo prebuild`.

**Still open:**
1. **Android:** install Android Studio (SDK and emulator), then run `npx expo run:android`. Open the Design Lab and compare it with iOS:
   - the fallback glass and the blur behind the tab bar
   - fonts, icons, and light and dark mode
2. Add a Maestro flow that screenshots each `lab-*` section. The `testID`s are already in place.
3. Replace the placeholder bundle ID `com.anonymous.PrTracker` in `app.json` with a real one before the first TestFlight build.
