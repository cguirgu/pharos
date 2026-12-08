# Home-screen and lock-screen widgets (iOS)

Three WidgetKit widgets, written in SwiftUI, live in `targets/widgets/`:

| Widget | Kind | Sizes | Taps open |
|---|---|---|---|
| **Today's Fast** | `PharosFast` | small, medium, lock-screen rectangular, lock-screen inline | `pharos://ordo` |
| **Streak** | `PharosStreak` | small, lock-screen circular, lock-screen inline | `pharos://you/streak` |
| **Today** | `PharosToday` | medium, large | `pharos://today` |

They are iOS 16+. Lock-screen sizes need iOS 16.

## How data gets to the widget

Widgets can't run our JavaScript, so the app writes one JSON **snapshot** to a
shared App Group and the widgets only read it.

```
useAuth / useRule / useClock change, app comes to the foreground, or local midnight
  → src/state/widgets.ts       syncWidgets() (debounced 500 ms; sign-out is immediate)
  → src/domain/widgets.ts      buildWidgetSnapshot()   ← pure, tested
  → src/platform/widgets.ts    writeWidgetSnapshot()   ← skips if unchanged
  → UserDefaults(suite: group.com.pharosapp.app)["widgetSnapshot.v1"]
  → WidgetCenter.reloadAllTimelines()
  → targets/widgets/Provider.swift reads it and builds the timeline
```

- **App Group:** `group.com.pharosapp.app`, set in `app.config.ts`
  (`ios.entitlements`) and mirrored into the widget target by
  `expo-target.config.js`.
- **Native bridge:** `@bacons/apple-targets` (its `ExtensionStorage` module).
  We use it instead of `expo-widgets`, which needs Expo SDK 55+.
- **No-op elsewhere:** on Android, web, Expo Go, jest, or any build without
  the native module, `writeWidgetSnapshot` does nothing. So JS shipped over the
  air to an older binary is safe.
- **Sign-out / account deletion:** written **immediately** (no debounce) with
  `signedIn: false`, so no personal numbers stay on the widget even if the app
  is killed right after. The fast timeline still shows.
- **Signed-out launch:** once the session is restored and there is no
  account, the public snapshot is written even though the rule store never
  loads. This also repairs any personal snapshot a crash left behind.
- **New day:** the clock is re-read on every foreground and at each local
  midnight while the app stays open (`msUntilNextLocalMidnight` in
  `src/platform/today.ts`).
- **Calendars:** day keys are always Gregorian (`DayKey.calendar` in Swift),
  so they match the app even on a phone set to the Buddhist or Islamic calendar.
- **Privacy:** the widget extension has its own `PrivacyInfo.xcprivacy`
  (UserDefaults, reason `1C8F.1`); the app's manifest lists `1C8F.1` too.

## The snapshot

`WidgetSnapshot` in `src/domain/widgets.ts`, mirrored by `Snapshot.swift`:

- `day`: the date the personal numbers were computed for.
- `streak`, `todayComplete`, `todayKept`, `todayDue`, `todayRest`: the same
  numbers as the Today tab (`globalFlame`, `isDueOn`, `effectiveStatus`, active
  practices only).
- `week`: the 7 days ending on `day`. Each is `kept`, `rest`, `missed`,
  `pending` (today, not yet done) or `free` (nothing due).
- `days`: 14 days starting on `day`. Each has the fast level, short and full
  rulings, fish allowed, feast and the Today folio label. **The fast only
  depends on the date**, so the widget stays correct for two weeks without the
  app being opened. The timeline has an entry at each local midnight.

Change both files together. For a breaking change, bump `v` and the storage
key (`widgetSnapshot.v2`) in both, so an old widget never misreads new data.

## Staleness rule (streak)

The streak depends on logs, so the widget only trusts it as far as it can:

| Entry date vs `day` | Shows |
|---|---|
| same day | the exact streak, "3 of 5 kept today", the week dots |
| the next day, and `day` was complete | the streak still stands; "Not yet kept today" |
| anything else | the last streak, dimmed, with "Open to update" (lock screen: a refresh arrow, or "Streak · open to update" inline) |

## Building and testing

- `npm test` covers the snapshot (`__tests__/widgets/snapshot.test.ts`) and the
  bridge/sync (`__tests__/platform/widgets.test.ts`).
- The Swift only builds on macOS: run `eas build --profile development --platform ios`,
  or `npx expo prebuild -p ios` then Xcode. Widgets don't work in Expo Go.
- The extension's bundle ID is `com.pharosapp.app.widgets`. EAS reads it from
  `extra.eas.build.experimental.ios.appExtensions`, which the plugin fills in,
  and sets up its provisioning profile and the App Group.
- Prebuild writes `Info.plist`, `generated.entitlements` and `Assets.xcassets`
  into `targets/widgets/`. They are generated and git-ignored.
  `PrivacyInfo.xcprivacy` is hand-written and committed.
- **Ship the widgets in a new app version.** `runtimeVersion` follows the app
  version, so a version bump keeps over-the-air bundles from before the widgets
  (which can't update or clear the snapshot) off widget-capable binaries.

## Adding a widget

1. Add any new data to `buildWidgetSnapshot` and to `Snapshot.swift`, plus a test.
2. Add a `Widget` struct in `targets/widgets/` and list it in `PharosWidgets.swift`.
3. Use `codexBackground()` for home-screen sizes and `accessoryBackground()`
   for lock-screen sizes (they handle iOS 16 and 17+).
