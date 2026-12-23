# Today implementation evidence

## Return to implementation

- Added a disabled, explained “Start empty workout” play action to the prominent card when the selected day has neither dated workouts nor weekday plans. It has no handler and does not create or associate a workout. The separate empty and plan entries remain in place.
- Preserved the approved original calendar colors and accessible date/state descriptions; no visual markers were added. The plan verification wording was corrected by the orchestrator to match the approved graph.
- `node scripts/test-today.mts` and `$env:TZ='America/New_York'; node scripts/test-today.mts` passed (exit 0, existing module-type warning). `npx tsc --noEmit`, `node node_modules/eslint/bin/eslint.js src/features/today/today-dashboard.tsx`, and `git diff --check` passed (exit 0).
- `npx expo lint` failed (exit 1): its npm launcher could not find `node_modules/npm/bin/npm-prefix.js` and `npx-cli.js`. The targeted ESLint pass does not replace the required Expo lint check.
- The preview request to localhost:8084 timed out. A subsequent attempt to start the app and frame reported ports 8081 and 8084 already in use; an in-app browser inspection could not be opened because visible IAB is unavailable in this subagent thread. The new empty-card action and remaining web verification gaps therefore require independent interactive verification. Native checks remain deferred. No task checkbox was changed.

- Subsequent orchestrator review of the live Galaxy preview verified the prominent empty-card action. The user confirmed that the disabled play action is intentional until Plans/workout execution is implemented.
- The orchestrator ran `npx expo lint` successfully (exit 0) outside the sandbox using a temporary npm PATH shim, which was removed.
- In a temporary localhost:8083 fixture, the actual dashboard consumed injected synthetic hook state: a failed plan read appeared alongside healthy history and two future cards. The orchestrator observed Retry clearing the error and restoring the fixture plan. Keyboard Enter expanded and collapsed the first disclosure, with `aria-expanded` changing true/false, focus remaining on the header, and collapsed detail absent. This is injected-state UI evidence, not a simultaneous failure and recovery of real PowerSync queries. The fixture source and conditional injection were removed and the 8083 server stopped.

## Automated checks

- Recheck: `node scripts/test-today.mts` and `$env:TZ='America/New_York'; node scripts/test-today.mts` both exited 0; Node emitted the existing module-type warning.
- Recheck: `npx tsc --noEmit` and `git diff --check` both exited 0.
- Recheck: `npx expo lint` exited 1 because npm's launcher looked for missing `node_modules/npm/bin/npm-prefix.js` and `npx-cli.js`. Retrying with the temporary PATH launcher exited -1073741502 because Git Bash could not create an MSYS directory object (0xC0000022); the launcher was removed. The earlier successful lint run remains recorded below, but this recheck did not pass.
- Recheck: `node node_modules/expo/bin/cli lint` also exited 1 with the same missing npm launcher modules because Expo invokes npx internally.
- Direct `node node_modules/eslint/bin/eslint.js src scripts/test-today.mts` exited 0; ESLint warned that its configuration does not match the `.mts` test file. The model test is separately executed with Node above.

- `node scripts/test-today.mts` passed, including calendar, model and injected clock checks. The same checks passed with `TZ=America/New_York`.
- `node node_modules/typescript/bin/tsc --noEmit` passed.
- Expo lint passed using a temporary Windows PATH launcher for npm. The plain `npx expo lint` launcher failed to resolve npm on this machine. The temporary launcher was removed.
- `git diff --check` passed.

## Web review

- The orchestrator measured a temporary same-origin app frame at exactly 360 × 780 CSS px. In light and dark themes the Today layout had no horizontal body overflow, and the day controls measured 40 × 40. Page Down moved the content and Page Up returned it to the top. Appearance was restored to System and the temporary frame was removed. This checks keyboard scrolling, with gesture boundary resistance still unverified.
- The updated contribution graph uses the original preview's Monday-first rectangular grid and lime, dim lime and red states. Model tests and TypeScript passed after the change. The ordinary preview showed neutral cells with no recorded activity.
- An isolated localhost:8083 local-preview fixture was inspected by the orchestrator with synthetic PowerSync rows: all seven day buttons exposed pressed state on selection; two future cards expanded independently with `aria-expanded` and visible disabled actions; owner plans, exercise and missing join appeared, while another owner's plan and workout did not. Graph summaries included done, missed and future. Fixture cleanup reported `Cleaned`; the temporary route was removed and Metro stopped. Browser networking and OS motion controls were unavailable, so prior Metro-outage and simulated-motion observations remain partial evidence.

- The Galaxy S24 FE preview showed the Today page with empty local data. All seven day controls measured 40 × 40 CSS px at an exact 360 × 780 viewport. Selection and disclosure expose `aria-pressed` and `aria-expanded` in the browser.
- Isolated synthetic local records appeared as plans and a future session. The session expanded and collapsed, and unavailable workout actions did not navigate. The records and temporary routes were removed.
- Synthetic component fixtures showed missing and supplied details, mixed activity, independent disclosures and a long workout name wrapping within the phone viewport.
- Injected read states retained data through failure and retry and cleared data on owner change. A null-database fixture confirmed that retry remounted only the requested reader and preserved selection. The status component showed a retry after failure while a separate fixture section remained visible.
- A temporary Node hook harness transpiled the actual `use-today.ts`, with simulated React hooks and injected watched-query results. `node .expo/today-read-harness.cjs` exited 0 for initial delayed loading, retained same-owner rows during loading and failure, independent healthy history, retry remount isolation, refresh callback, recovery, owner change and foreground listener cleanup. The harness was removed. This is simulated hook-level evidence, not a composed React renderer or a real disconnected database.
- Light and dark layouts were reviewed. Keyboard focus traversed the seven day controls to the tab bar. A Page Down reached the graph and upcoming section. The isolated theme was restored to System.
- A simulated reduced-motion signal changed motion permission, and the disclosure remained operable. With the isolated Metro server stopped after a seeded page loaded, day selection and disclosure still worked. The server was restarted for fixture cleanup and stopped afterward.

## Limits

- Browser-wide offline mode, a cold offline launch and real OS reduced-motion changes were not tested. The Metro outage and simulated preference events provide partial evidence only.
- Section failure isolation was exercised with an injected status component, not simultaneous failing and successful production queries in the composed dashboard.
- Native Battery Saver and native glass checks remain deferred. Enlarged system text and full scroll-boundary behavior remain unverified.
- The task checkboxes retain their recorded status. Independent validation is pending.
