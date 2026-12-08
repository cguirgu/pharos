/**
 * iOS widget extension: Today's Fast, Streak, and Today (docs/WIDGETS.md).
 * Built by @bacons/apple-targets at prebuild; edit here, not in ios/.
 *
 * Colours mirror the dark "oxford ink" palette in src/ui/theme.ts. Widgets
 * always use the dark codex look, like the app (userInterfaceStyle: 'dark').
 */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'PharosWidgets',
  displayName: 'Coptic Daily',
  bundleIdentifier: '.widgets',
  icon: '../../assets/icon.png',
  // Lock-screen (accessory) widgets need iOS 16.
  deploymentTarget: '16.0',
  frameworks: ['SwiftUI', 'WidgetKit'],
  colors: {
    $widgetBackground: '#0C1020',
    $accent: '#C9A84A',
    bg: '#0C1020',
    bg2: '#0E1426',
    gold: '#C9A84A',
    goldHi: '#E7CE84',
    rubric: '#B8453A',
    rubricHi: '#C56A56',
    feast: '#7FBF9A',
    parch: '#ECE4D2',
    ink2: '#B7AE96',
    ink3: '#7C745F',
    rule: 'rgba(201,168,74,0.22)', // gold hairline
  },
  entitlements: {
    // Same App Group as the app (app.config.ts), so the widget can read the
    // snapshot the app writes.
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
  },
});
