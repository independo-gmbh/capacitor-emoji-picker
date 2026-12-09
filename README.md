<p align="center">
  <img src="https://user-images.githubusercontent.com/236501/85893648-1c92e880-b7a8-11ea-926d-95355b8175c7.png" width="128" height="128" alt="CapacitorJS Logo" />
</p>
<h3 align="center">Capacitor Emoji Picker for iOS, Android & Web</h3>
<p align="center"><strong><code>@independo/capacitor-emoji-picker</code></strong></p>
<p align="center">Emoji picker plugin for Capacitor 9 with native Android support, iOS system emoji keyboard integration, and a web fallback.</p>

<p align="center">
  <img src="https://img.shields.io/maintenance/yes/2026" alt="Maintenance Badge: until 2026" />
  <a href="https://www.npmjs.com/package/@independo/capacitor-emoji-picker"><img src="https://img.shields.io/npm/l/@independo/capacitor-emoji-picker" alt="License Badge: MIT" /></a>
<br>
  <a href="https://www.npmjs.com/package/@independo/capacitor-emoji-picker"><img src="https://img.shields.io/npm/dw/@independo/capacitor-emoji-picker" alt="" role="presentation" /></a>
  <a href="https://www.npmjs.com/package/@independo/capacitor-emoji-picker"><img src="https://img.shields.io/npm/v/@independo/capacitor-emoji-picker" alt="" role="presentation" /></a>
  <a href="https://codecov.io/gh/independo-gmbh/capacitor-emoji-picker/branch/main"><img src="https://codecov.io/gh/independo-gmbh/capacitor-emoji-picker/branch/main/graph/badge.svg" alt="Coverage Badge: main" /></a>
</p>

<p align="center">Built and maintained by <a href="https://www.independo.app/">Independo</a>.</p>

## Overview

`@independo/capacitor-emoji-picker` is a Capacitor emoji picker plugin that brings a native emoji
picker to Android, a Capacitor emoji keyboard experience via the iOS system emoji keyboard, and a
web emoji picker fallback everywhere else — one API for Capacitor 9, Ionic, and any framework built
on top of it (Angular, React, Vue, or vanilla JS/TS).

Call `present()` and it resolves with the emoji the user selected: native/system UI first, with an
automatic fallback to the web picker when native presentation isn't available.

<table>
  <tr>
    <th align="center">iOS</th>
    <th align="center">Android</th>
    <th align="center">Web</th>
  </tr>
  <tr>
    <td align="center"><img src="./docs/media/demo-ios.gif" alt="iOS system emoji keyboard demo" width="220" /></td>
    <td align="center"><img src="./docs/media/demo-android.gif" alt="Android native emoji picker demo" width="220" /></td>
    <td align="center"><img src="./docs/media/demo-web.gif" alt="Web emoji picker demo" width="220" /></td>
  </tr>
</table>

## Installation

```
pnpm add @independo/capacitor-emoji-picker
pnpm exec cap sync
```

### Requirements

- Capacitor 9 (the Capacitor 9 CLI requires Node.js 24+)
- iOS 16+; builds require Xcode 27+
- Android minSdk 26+ (compileSdk 37); builds require Java 21 (recommended). `pnpm verify:android` requires a Java
  version supported by the bundled Gradle wrapper (currently Java 21–24, with Java 21 recommended).
- Web: a browser or WebView with ES2022 support. The distributed bundles (`dist/esm`, `dist/plugin.js`,
  `dist/plugin.cjs.js`) contain ES2022 syntax and are not transpiled further; an app that targets older browsers
  must transpile this package in its own build.

For Capacitor 8, use plugin version 1.x. It is deprecated and gets no further releases.

### iOS privacy manifest

To bring up the system emoji keyboard, the plugin reads `UITextInputMode.activeInputModes`. Apple lists this as a
[required-reason API](https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api)
in the category `NSPrivacyAccessedAPICategoryActiveKeyboards`. The plugin collects no data and does no tracking, and
the keyboard information never leaves the device.

The plugin ships its own `PrivacyInfo.xcprivacy` for Swift Package Manager and CocoaPods. It declares the reason
`54BD.1` (reading the active keyboards to present the correct UI to the user), so apps need to declare nothing.

### Compatibility

Versioning follows Capacitor versioning. From 9.0.0 on, each plugin major version matches the Capacitor major it
supports. Only the latest Capacitor major is supported.

| Plugin Version | Capacitor Version | Status     |
|-----------------|--------------------|------------|
| 9.*             | 9                  | Active     |
| 1.*             | 8                  | Deprecated |

### Migrating from 1.x

- Capacitor 9 is required (see [Requirements](#requirements)).
- `NOT_IMPLEMENTED` is removed. A failed load of the web picker code or its dataset now rejects with
  `WEB_UNAVAILABLE`.
- Web errors now carry `error.code`, like native ones. `error.message` still equals the code on every platform.
- On iOS and Android, `presentation: 'auto'` now falls back to the web picker when the native picker is
  unavailable, as documented. Before, `present()` rejected with `NATIVE_UNAVAILABLE`.

## Usage

```typescript
import { EmojiPicker } from '@independo/capacitor-emoji-picker';

const { emoji } = await EmojiPicker.present();
if (emoji !== null) {
    // user selected an emoji, e.g. insert it into a text field
    console.log(emoji);
} else {
    // user dismissed the picker without selecting one
}
```

Force the web picker instead of native/system UI:

```typescript
const { emoji } = await EmojiPicker.present({ presentation: 'web' });
```

Customize the close button (iOS/web only) and backdrop-tap dismissal:

```typescript
const { emoji } = await EmojiPicker.present({
    closeButton: { size: 'large', position: 'left' },
    dismissOnBackdropTap: false,
});
```

Customize the backdrop shown behind the picker:

```typescript
const { emoji } = await EmojiPicker.present({
    backdrop: { color: '#000000cc', blur: 8 },
});
```

`color` is a CSS hex string; the alpha channel controls darkness and applies consistently across
web, Android, and iOS. `blur` (px) mirrors CSS `backdrop-filter: blur()` on web and is approximated
on iOS by mapping to the nearest system blur material (there's no continuous-radius blur API); it
has no visual effect on Android, which has no API to blur what's behind a dialog window - the value
is still accepted there for cross-platform option compatibility.

## Platform behavior

With the default `presentation: 'auto'`:

- **Android**: presents the AndroidX native picker (via
  [`androidx.emoji2:emoji2-emojipicker`](https://developer.android.com/jetpack/androidx/releases/emoji2)) first.
  If the native picker is unavailable or fails to present, falls back to the web picker rendered as a bottom sheet
  inside the app's own WebView.
- **iOS**: attempts a best-effort system emoji keyboard/input mode first. This relies in part on behavior Apple
  does not document or guarantee, so it may fall back to the web picker on some OS versions/configurations. The
  web picker is rendered as a bottom sheet inside the app's own WebView.
- **Web**: uses the web picker (via [`emoji-picker-element`](https://github.com/nolanlawson/emoji-picker-element))
  directly.

Passing `presentation: 'web'` bypasses native presentation entirely and always uses the web picker, on every
platform including Android and iOS.

Native-presentation failures fall back to the web picker automatically. User cancellation (dismissing the picker
without selecting an emoji) always resolves with `{ emoji: null }` and never triggers a fallback.

The web picker hands its emoji dataset to `emoji-picker-element` as a `data:` URL (rather than
fetching it from `emoji-picker-element`'s default CDN), so the bundled and registered locales work offline.
Apps with a restrictive Content-Security-Policy should allow `data:` in `connect-src` (or `default-src`) for
this dataset to load. A `data:` URL rather than a `blob:` one because `emoji-picker-element` checks its cached
copy of the dataset with a `HEAD` request, which `blob:` URLs reject.

A CSP that allows `blob:` but not `data:` in `connect-src` still works: the plugin probes once per page load
whether the page may fetch a `data:` URL and falls back to a `blob:` URL if not. In that legacy mode the
`HEAD` request on a cached dataset fails, so a warm open (IndexedDB already populated) may log an unhandled
`TypeError: Failed to fetch` rejection, and the cached dataset is never refreshed. Allow `data:` to avoid it.

The probe is a `fetch('data:application/json,{}', { method: 'HEAD' })`. When the CSP blocks `data:`, the browser
fires a `securitypolicyviolation` event for it and, with `report-uri` or `report-to`, sends a CSP violation
report, on the first picker open of each page load. Catching the rejection does not suppress the report. Hosts
with CSP reporting should allow `data:` in `connect-src` (or `default-src`): that removes both the report and
the unhandled rejection. A `blob:`-only CSP keeps working but produces one violation report per page load.

On web, `emoji-picker-element` logs the warning `emoji-picker-element is more efficient if the dataSource
server exposes an ETag header.` (`console.warn`, about twice per open) because `data:` responses carry no
ETag. It is harmless; hosts that forward `console.warn` to telemetry can filter that exact message.

The web picker loads its code lazily. The first `present()` on web fetches these chunks: the web
implementation, `emoji-picker-element`, its `emoji-picker-element/database` module (only when `skinTone`
is set), the `en` dataset, and the loader of any other locale you registered. The first three were already
lazy; `en` is now one more chunk in the same set.

A web host that must open the picker offline for the first time has to precache these chunks (service worker)
or prefetch them. Without them, a failed load of any of these chunks makes `present()` reject with
`WEB_UNAVAILABLE`. Common setups (Angular service worker, Workbox, `vite-plugin-pwa`) already precache
`*.js`. Native apps (Capacitor iOS and Android) serve
every chunk from the app bundle and are not affected.

Behavior that can't be reliably simulated in automated tests (especially the iOS system emoji keyboard) has a
manual QA checklist: see [`docs/MANUAL_QA.md`](./docs/MANUAL_QA.md).

## Troubleshooting

### Common error codes

`present()` rejects with an error whose `code` (and `message`) is one of the codes below, on every platform.
Compare against the exported `ErrorCodes`:

```ts
import { EmojiPicker, ErrorCodes } from '@independo/capacitor-emoji-picker';

try {
    const { emoji } = await EmojiPicker.present();
} catch (error) {
    if ((error as { code?: string }).code === ErrorCodes.ALREADY_PRESENTING) {
        // A picker is already open.
    }
}
```

| Code                 | Platform(s)       | Typical cause                                                                                   |
|----------------------|-------------------|-------------------------------------------------------------------------------------------------|
| `ALREADY_PRESENTING` | iOS, Android, Web | `present()` called while a picker is already active.                                            |
| `WEB_UNAVAILABLE`    | iOS, Android, Web | The web picker code or its emoji dataset failed to load, or the native app's web bridge did not respond. Under `presentation: 'auto'` on iOS and Android, also when the web fallback after an unavailable native picker fails. |
| `NATIVE_UNAVAILABLE` | iOS               | The plugin had not finished loading. Under `presentation: 'auto'`, an unavailable native picker falls back to the web picker instead of rejecting. |

---

## API

<docgen-index>

* [`present(...)`](#present)
* [Interfaces](#interfaces)
* [Type Aliases](#type-aliases)

</docgen-index>

<docgen-api>
<!--Update the source file JSDoc comments and rerun docgen to update the docs below-->

Interface for the EmojiPicker plugin, which presents a native or web emoji picker and
resolves with the emoji the user selected.

### present(...)

```typescript
present(options?: EmojiPickerOptions | undefined) => Promise<EmojiPickerResult>
```

Presents the emoji picker.

Resolves with `{ emoji: null }` rather than leaving the promise pending when the user
dismisses the picker without selecting an emoji.

Calling this method again while a picker is already active rejects immediately with the
`ALREADY_PRESENTING` error code rather than presenting a second, overlapping picker.

| Param         | Type                                                              | Description                       |
| ------------- | ----------------------------------------------------------------- | --------------------------------- |
| **`options`** | <code><a href="#emojipickeroptions">EmojiPickerOptions</a></code> | The options for the presentation. |

**Returns:** <code>Promise&lt;<a href="#emojipickerresult">EmojiPickerResult</a>&gt;</code>

--------------------


### Interfaces


#### EmojiPickerResult

Result of presenting the emoji picker.

| Prop        | Type                        | Description                                                                                                                        |
| ----------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **`emoji`** | <code>string \| null</code> | The selected emoji as a complete Unicode string/grapheme (unchanged), or `null` when the picker was dismissed without a selection. |


#### EmojiPickerOptions

Options for presenting the emoji picker.

| Prop                       | Type                                                                                    | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Default               |
| -------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| **`presentation`**         | <code><a href="#emojipickerpresentation">EmojiPickerPresentation</a></code>             | `auto`: prefer native/system UI and fall back to the web picker when native presentation is not available or fails. `web`: always use the web picker, including inside Capacitor native apps.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | <code>'auto'</code>   |
| **`closeButton`**          | <code><a href="#emojipickerclosebuttonoptions">EmojiPickerCloseButtonOptions</a></code> | Configures the close button rendered above the iOS keyboard/the web picker sheet (iOS has no system-provided one). Ignored on Android.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |                       |
| **`backdrop`**             | <code><a href="#emojipickerbackdropoptions">EmojiPickerBackdropOptions</a></code>       | Configures the dimming/blur shown behind the picker.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |                       |
| **`dismissOnBackdropTap`** | <code>boolean</code>                                                                    | Dismiss the picker when the user taps the transparent area outside the keyboard/button (iOS) or the scrim outside the picker sheet (Android and web). On iOS and web, if `closeButton.hidden` is `true`, this is treated as `true` regardless of the value passed here, so the user always has a way to dismiss the picker.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | <code>true</code>     |
| **`theme`**                | <code><a href="#emojipickertheme">EmojiPickerTheme</a></code>                           | `system`: follows the OS/app appearance setting. `light` / `dark`: forces the picker's appearance regardless of the system setting. On iOS native presentation, this also sets `keyboardAppearance` on the underlying text input, which is the mechanism the system emoji keyboard itself honors (separate from the app's own `overrideUserInterfaceStyle`, which only themes the plugin's own overlay/close button).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | <code>'system'</code> |
| **`locale`**               | <code><a href="#emojipickerlocale">EmojiPickerLocale</a></code>                         | BCP-47-ish locale code for the emoji dataset/UI strings (e.g. `'en'`, `'de'`, `'fr'`). Web only — ignored on iOS/Android, which follow the device locale automatically via the system emoji keyboard/`androidx.emoji2.emojipicker`. `'en'` is the only locale bundled and available offline by default; any other locale is fetched from a CDN at present-time unless registered ahead of time via `registerEmojiLocale`. Every locale `emoji-picker-element-data` ships is available as an individual loader module (e.g. `en-gb`, `pt`, `zh-hant`, ...) under `@independo/capacitor-emoji-picker/dist/esm/platform/web/locales/` (for example `.../locales/pt`); its default export carries its own code as a typed `.locale` property. An app can register — and pass to this option — any of them offline without a CDN dependency by importing only the ones it needs: ```ts import { registerEmojiLocale } from '@independo/capacitor-emoji-picker'; import ptLocale from '@independo/capacitor-emoji-picker/dist/esm/platform/web/locales/pt'; registerEmojiLocale(ptLocale.locale, await ptLocale()); EmojiPicker.present({ locale: ptLocale.locale }); ``` Import the per-locale module, not the `.../locales` index: a bundler tree-shakes the unused loaders of the index from the module graph, but bundlers such as esbuild still write every locale's dataset file (~14 MB in total) into the build output. This is a deep import rather than a root-level export deliberately: the package root is also the standalone `dist/plugin.js` bundle's entry point, which inlines every dynamic import it can reach (there's no code-splitting in that single-file build). | <code>'en'</code>     |
| **`skinTone`**             | <code><a href="#emojipickerskintone">EmojiPickerSkinTone</a></code>                     | Seeds the picker's starting skin tone (`0` = none/default, `1`-`5` = light through dark). Web only — iOS/Android use the OS's own last-selected skin tone. On web, the underlying picker persists the user's own choice after this via IndexedDB (keyed by `locale`), so this only affects the very first render for a given locale/origin.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | <code>0</code>        |


#### EmojiPickerCloseButtonOptions

Configures the close button rendered above the iOS native emoji keyboard/the web picker sheet.

| Prop           | Type                                                    | Description                                                                                                                                        | Default               |
| -------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| **`size`**     | <code>'xSmall' \| 'small' \| 'medium' \| 'large'</code> | `xSmall`: 24pt, `small`: 32pt, `medium`: 48pt, `large`: 64pt.                                                                                      | <code>'medium'</code> |
| **`position`** | <code>'left' \| 'center' \| 'right'</code>              | Which side of the keyboard the button docks to.                                                                                                    | <code>'right'</code>  |
| **`hidden`**   | <code>boolean</code>                                    | Hides the built-in close button. See <a href="#emojipickeroptions">`EmojiPickerOptions.dismissOnBackdropTap`</a> for the safety net this triggers. | <code>false</code>    |


#### EmojiPickerBackdropOptions

Configures the dimming/blur shown behind the picker.

| Prop        | Type                | Description                                                                                                                                                                                                                                                                                                                                     | Default                  |
| ----------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| **`color`** | <code>string</code> | CSS hex color for the backdrop; the alpha channel controls darkness (e.g. `'#000000cc'` is 80% black, `'#00000000'` is no darkening). Supports `#RGB`, `#RRGGBB`, and `#RRGGBBAA`. Falls back to the default on an invalid value.                                                                                                               | <code>'#00000066'</code> |
| **`blur`**  | <code>number</code> | Backdrop blur radius in px, analogous to CSS `backdrop-filter: blur()`. Web applies this directly. iOS approximates it by mapping the value to the nearest system blur material (there is no continuous-radius blur API). Android has no API to blur content behind a dialog window, so this option is accepted but has no visual effect there. | <code>0</code>           |


### Type Aliases


#### EmojiPickerPresentation

How the picker should be presented.

<code>'auto' | 'web'</code>


#### EmojiPickerTheme

The picker's appearance.

<code>'system' | 'light' | 'dark'</code>


#### EmojiPickerLocale

A locale code `emoji-picker-element-data` ships a dataset for, usable with
`EmojiPickerOptions.locale`/`registerEmojiLocale`. Widened to accept any other string too, so a
locale registered under a code outside this list still type-checks.

<code><a href="#emojipickerlocalecode">EmojiPickerLocaleCode</a> | (string & {})</code>


#### EmojiPickerLocaleCode

One of the locale codes `emoji-picker-element-data` ships a dataset for.

<code>(typeof EMOJI_PICKER_LOCALES)[number]</code>


#### EmojiPickerSkinTone

Skin tone: `0` = none/default, `1`-`5` = light through dark.

<code>0 | 1 | 2 | 3 | 4 | 5</code>

</docgen-api>

---

## License

`@independo/capacitor-emoji-picker` is MIT licensed (see [`LICENSE`](./LICENSE)) and maintained by [Independo GmbH](https://www.independo.app/).

Its web picker implementation depends on [`emoji-picker-element`](https://github.com/nolanlawson/emoji-picker-element) and [`emoji-picker-element-data`](https://github.com/nolanlawson/emoji-picker-element-data), both MIT licensed.