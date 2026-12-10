# API reference

Generated from the JSDoc comments in `src/definitions.ts`. Run `pnpm docgen` after changing them to refresh this file.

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

| Prop                       | Type                                                                                    | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Default               |
| -------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| **`presentation`**         | <code><a href="#emojipickerpresentation">EmojiPickerPresentation</a></code>             | `auto`: prefer native/system UI and fall back to the web picker when native presentation is not available or fails. `web`: always use the web picker, including inside Capacitor native apps.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | <code>'auto'</code>   |
| **`closeButton`**          | <code><a href="#emojipickerclosebuttonoptions">EmojiPickerCloseButtonOptions</a></code> | Configures the close button rendered above the iOS keyboard/the web picker sheet (iOS has no system-provided one). Ignored on Android.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |                       |
| **`backdrop`**             | <code><a href="#emojipickerbackdropoptions">EmojiPickerBackdropOptions</a></code>       | Configures the dimming/blur shown behind the picker.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |                       |
| **`dismissOnBackdropTap`** | <code>boolean</code>                                                                    | Dismiss the picker when the user taps the transparent area outside the keyboard/button (iOS) or the scrim outside the picker sheet (Android and web). On iOS and web, if `closeButton.hidden` is `true`, this is treated as `true` regardless of the value passed here, so the user always has a way to dismiss the picker.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | <code>true</code>     |
| **`theme`**                | <code><a href="#emojipickertheme">EmojiPickerTheme</a></code>                           | `system`: follows the OS/app appearance setting. `light` / `dark`: forces the picker's appearance regardless of the system setting. On iOS native presentation, this also sets `keyboardAppearance` on the underlying text input, which is the mechanism the system emoji keyboard itself honors (separate from the app's own `overrideUserInterfaceStyle`, which only themes the plugin's own overlay/close button).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | <code>'system'</code> |
| **`locale`**               | <code><a href="#emojipickerlocale">EmojiPickerLocale</a></code>                         | BCP-47-ish locale code for the emoji dataset/UI strings (e.g. `'en'`, `'de'`, `'fr'`). Used by the web picker, including the web picker shown inside iOS/Android apps (`presentation: 'web'`, or the `'auto'` fallback). The native iOS emoji keyboard and the Android `androidx.emoji2.emojipicker` ignore it and follow the device locale. Register the locale in the app's web code. `'en'` is bundled. Every other locale must be registered with `registerEmojiLocale` first; an unregistered locale shows `'en'`. The web picker never makes a network request for its dataset. Every locale `emoji-picker-element-data` ships is available as a loader module under `@independo/capacitor-emoji-picker/locales/&lt;code&gt;` (e.g. `en-gb`, `pt`, `zh-hant`). Its default export carries its own code as a typed `.locale` property and is loaded lazily the first time the picker shows that locale: ```ts import { EmojiPicker, registerEmojiLocale } from '@independo/capacitor-emoji-picker'; import ptLocale from '@independo/capacitor-emoji-picker/locales/pt'; registerEmojiLocale(ptLocale); EmojiPicker.present({ locale: ptLocale.locale }); ``` Import each locale module on its own, not the `locales/index` barrel: a bundler tree-shakes the unused loaders of the barrel from the module graph, but bundlers such as esbuild still write every locale's dataset file (~14 MB in total) into the build output. Locales are a subpath rather than a root-level export deliberately: the package root is also the standalone `dist/plugin.js` bundle's entry point, which inlines every dynamic import it can reach (there's no code-splitting in that single-file build). | <code>'en'</code>     |
| **`skinTone`**             | <code><a href="#emojipickerskintone">EmojiPickerSkinTone</a></code>                     | Seeds the picker's starting skin tone (`0` = none/default, `1`-`5` = light through dark). Used by the web picker, including the web picker shown inside iOS/Android apps; the native pickers use the OS's own last-selected skin tone. On web, the underlying picker persists the user's own choice after this via IndexedDB (keyed by `locale`), so this only affects the very first render for a given locale/origin.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | <code>0</code>        |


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
