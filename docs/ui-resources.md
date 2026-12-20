# UI resources

Every UI resource PrTracker uses: what it's for, how it's wired in, its license, and how it was tested.
All of them can be seen in one place in the **Design Lab** (`src/app/lab.tsx`, open it from Profile → *Open Design Lab*; dev builds only). For how to use them in a new screen, see the [style guide](style-guide.md).

**Rule:** one design system on both platforms. We draw all chrome ourselves (tab bar, headers, cards).
The only platform difference is the glass material inside `<Glass>`.

Status key: ✅ verified on iOS (iPhone 18 Pro simulator, iOS 27.2), Android (Pixel-size emulator, Android 17) and web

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
- **Status:** ✅ All 4 weights render on iOS, Android (both embedded at build time, no fallback flash) and web. The tabular number doesn't shift.

## Phosphor Icons: all icons
- **Package:** `phosphor-react-native` (uses `react-native-svg`).
- **License:** MIT, so free for commercial use.
- **Used for:** all icons, identical on iOS and Android. Regular weight = idle, Fill = active (tab bar).
- **How it's integrated:**
  - `src/components/icon.tsx` maps each *meaning* (today, plans, pr, done…) to a Phosphor icon.
  - Always use `<Icon name="…" />`, never Phosphor directly.
  - Icons are imported one by one (`phosphor-react-native/src/icons/X`) so the whole set isn't bundled.
  - Colors come from theme tokens (`color="pr"`, `"muted-foreground"`…).
- **Status:** ✅ Every mapped icon renders in Regular and Fill on iOS, Android and web. The glyphs are identical.

## React Native Reusables: components
- **What it is:** the shadcn/ui component set ported to React Native. Copy-paste: the code lives in `src/components/ui/` and we own it.
- **License:** MIT.
- **Added so far:** button, text, card, input, badge, separator, switch, label, progress, alert-dialog.
- Dialogs render into the `<PortalHost />` at the end of the root layout (`src/app/_layout.tsx`).
- **Careful when adding components:** the CLI wants to overwrite shared files we've edited (e.g. `text.tsx`), and it has no "keep existing" option. Commit first, add the component, then restore the edited files with `git checkout -- src/components/ui`.
- **How it's integrated:**
  - `components.json` + the CLI. Add more with:
    ```bash
    npx @react-native-reusables/cli@latest add <name> --styling-library uniwind
    ```
  - Local edits: `font-sans` was added to `Text`, `Input` and `Label`, and `Input` passes the theme's `muted-foreground` as `placeholderTextColor`, which works the same on iOS, Android and web. Tailwind's `placeholder:` class lost to react-native-web's own rule.
- **Note:** React Native Reusables has **no Table** component. Logging uses our own compact **set grid** (prototype in the Design Lab). The PR history will use the same row pattern.
- **Status:** ✅ All added components render in light and dark mode on iOS, Android and web.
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
- **Status:** ✅ Light and dark switching works on iOS, Android and web, and follows the phone's appearance setting. The status bar follows the app theme (`expo-status-bar` in the root layout).

## tweakcn: color palette
- **Used for:** the token names and the radius scale. The colours themselves are now the Midnight and lime palette (see [brand.md](brand.md) and [design-tokens.md](design-tokens.md)), not a tweakcn export.
- **Status:** the first violet tweakcn theme was replaced by Midnight and lime in December 2026.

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
  - ✅ The Android blur works: the Design Lab's fallback glass blurs the stripes behind it, and the tab bar renders in light and dark mode.
- **Android rules learned while testing:**
  - **A `<Glass>` must never be inside the view it blurs.** That made Android's renderer draw the blur into itself and crash (stack overflow). Floating glass, like the tab bar, blurs the focused `<GlassScreen>`. Glass inside a screen needs its own `<GlassTarget>` beside it, passed in with `blurTarget`. The Design Lab's glass samples show the pattern.
  - `BlurTargetView` ignores `className`, so `GlassTarget` converts the Tailwind classes to a style itself. Without that, `bg-background` was lost and screens showed the system color.
  - On the first render there's no blur target yet, so `Glass` uses its plain tint until one exists. Otherwise Android silently turns the real blur off and warns.

## BKLit UI: chart look (reference only)
- **Used for:** the look of the body weight chart (smooth line, edge fades, dashed fading grid, draw-in, touch highlight). See the "Chart" pattern in [style-guide.md](style-guide.md).
- **Why reference only:** BKLit UI's components need a web page (`react-dom`, `motion/react`, `@base-ui/react`, HTML elements), so they can't run in React Native. The chart redraws the look with `react-native-svg`.
- **`d3-shape`** (npm, from JFrog) supplies the curve maths, as in BKLit. Plain JavaScript, no native code.
- **License:** BKLit UI's chart components are MIT; `d3-shape` is ISC. No BKLit code is copied.
- **Status:** ✅ Checked on iOS (simulator) and Android (emulator).

---

## Testing on devices
**iOS:** ✅ done on 2026-12-01 (iPhone 18 Pro simulator, iOS 27.2).

**To build iOS:**
1. Install the simulator runtime: `xcodebuild -downloadPlatform iOS`.
2. Install CocoaPods: `brew install cocoapods`. Run it with `LANG=en_US.UTF-8` set.
3. Start the build: `npx expo run:ios`.

The generated `ios/` folder is git-ignored. Expo recreates it with `npx expo prebuild`.

**Android:** ✅ done on 2026-12-02 (Medium Phone emulator, Android 17).

**To build Android:**
1. Install Android Studio (`brew install --cask android-studio`) and run its Standard setup. That gives you the SDK and an emulator.
2. Build with:
   ```bash
   ANDROID_HOME=~/Library/Android/sdk JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" npx expo run:android
   ```
3. On networks that block the public Maven repositories, point Gradle at a mirror in a user-level init script (`~/.gradle/init.d/`). Keep it outside this repo.
4. **Debug builds on Android 17+** need the *local network* permission (shown as "nearby devices") to reach the dev server. Allow it on the device, or run:
   ```bash
   adb shell pm grant com.anonymous.PrTracker android.permission.ACCESS_LOCAL_NETWORK
   ```
   Release builds only use the internet and don't need it.

The generated `android/` folder is git-ignored, like `ios/`.

**Still open:**
1. Add a Maestro flow that screenshots each `lab-*` section on both platforms. The `testID`s are already in place.
2. Replace the placeholder app ID `com.anonymous.PrTracker` (iOS `bundleIdentifier` and Android `package` in `app.json`) with a real one before the first store build.
3. The splash screen still uses the Expo template's blue (`#208AEF`). Change it to the theme background when the app icon is designed.
