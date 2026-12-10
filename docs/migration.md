# Migration guide

How to upgrade an app between major versions of `@independo/capacitor-emoji-picker`. Plugin majors follow Capacitor
majors; see the [compatibility table](../README.md#compatibility).

## Migrating from 1.x to 9.x

Version 9 moves to Capacitor 9, unifies the error contract across platforms and cleans up how the web picker loads
its locales.

- Upgrade your app to Capacitor 9 first ([Capacitor 9 update guide](https://capacitorjs.com/docs/updating/9-0)).
- Raise your app to the new minimums: iOS 16, Android minSdk 26 and compileSdk 37 (see
  [Requirements](../README.md#requirements)).
- `NOT_IMPLEMENTED` is removed. A failed load of the web picker code or its dataset now rejects with
  `WEB_UNAVAILABLE`.
- Web errors now carry `error.code`, like native ones. `error.message` still equals the code on every platform.
- On iOS and Android, `presentation: 'auto'` now falls back to the web picker when the native picker is
  unavailable, as documented. Before, `present()` rejected with `NATIVE_UNAVAILABLE`.
- On iOS and Android, the web picker inside the app now uses the `locale` and `skinTone` options. In 1.x it
  always showed English and the default skin tone there. Register the locales you pass, as on the web.
- Web locales: import locale modules from `@independo/capacitor-emoji-picker/locales/<code>`. Deep imports from
  `dist/` no longer resolve, because the package now has an `exports` map. `registerEmojiLocale(ptLocale)`
  replaces `registerEmojiLocale(ptLocale.locale, await ptLocale())`; the two-argument form still works.
- A locale that is not registered now shows `en`. The web picker no longer fetches datasets from
  `cdn.jsdelivr.net`, so register every locale you pass to `present()`.
  Apps that load the standalone `dist/plugin.js` bundle with a script tag cannot import locale modules; they
  get non-`en` locales only by passing a dataset of their own: `capacitorEmojiPicker.registerEmojiLocale('pt', data)`.
- Pages with a Content-Security-Policy must allow `data:` in `connect-src` (or `default-src`). The `blob:`
  fallback and its `data:` probe are removed.
- Apps that must stay on Capacitor 8 can stay on the 1.x release line. It is deprecated and gets no further
  releases.
