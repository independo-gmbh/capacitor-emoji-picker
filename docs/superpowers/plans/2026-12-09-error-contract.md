# Unified Error Contract Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A PR into `dev` that closes #110. `present()` rejects with a documented `error.code` on web, Android and iOS. `presentation: 'auto'` falls back to the web picker when native is unavailable. `backdrop.blur` parses the same way everywhere. CI is green.

**Architecture:** One shared code set, `ALREADY_PRESENTING`, `NATIVE_UNAVAILABLE` and `WEB_UNAVAILABLE`, mirrored in TS, Java and Swift. `NOT_IMPLEMENTED` is removed. Web throws Capacitor's `CapacitorException` with `code` set and `message === code`, which is the same shape native rejections take in JS. The native `DispatchingEmojiPickerPresenter` is the one place that decides routing and fallback.

**Tech Stack:** TypeScript + Jest (ts-jest type-checks tests), Java 21 + JUnit 4 (plain JVM, no Robolectric), Swift + XCTest, `@capacitor/docgen`, semantic-release.

**Spec:** GitHub issue #110 (body). User decision on 2026-12-09: implement the documented `'auto'` web fallback in this PR as its own `fix:` commit.

## Global Constraints

- Branch `feat/110-error-contract` from up-to-date `origin/dev` (at `15e0ece`, `9.0.0-dev.1`). PR base `dev`, label `enhancement`.
- Code set, exact strings: `ALREADY_PRESENTING`, `NATIVE_UNAVAILABLE`, `WEB_UNAVAILABLE`. No other code may reach a caller. `NOT_IMPLEMENTED` must not appear in `src/`, `android/src/`, `ios/` or `README.md` after the change (`git grep -n NOT_IMPLEMENTED -- src android/src ios README.md` and `git grep -n notImplemented -- ios` both empty).
- Error shape on every platform: `error.code` = code, `error.message` = code. Native already does `call.reject(code, code)`; keep it.
- Invalid `presentation` values get the same treatment as other invalid enum options (theme, size): they are treated as the default `'auto'`. Only `'web'` routes to the web presenter.
- `backdrop.blur`: a number, fractional allowed. A negative, non-finite or non-number value becomes `0`. No upper clamp.
- Fallback: only `NATIVE_UNAVAILABLE` from the native presenter under `'auto'` triggers the web presenter. Cancellation (`{ emoji: null }`) never does. Under `'web'` there is no retry. If the fallback fails too, the caller gets the web presenter's error.
- Breaking commits use `!` and a `BREAKING CHANGE:` footer. Merges are merge commits, so every commit message counts. The release after merge is expected as `9.0.0-dev.2`.
- Android stays plain-JVM testable: no `org.json` or `android.*` calls in new unit-tested code.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The PR body ends with the Claude Code attribution line.

## Review Focus

1. **Fallback after a stale native callback:** the native presenter settles `NATIVE_UNAVAILABLE` asynchronously (iOS emoji input mode check, Android UI-thread hop). The web presenter must start once, and the service's `isPresenting` must stay `true` until the web result arrives. Tasks 3 and 4 add `autoFallbackKeepsTheServiceBusyUntilTheWebResult` tests on the service + dispatcher pair.
2. **Web chunk failure:** if `import('./web')` fails (offline first open), `present()` must reject with `WEB_UNAVAILABLE`, not a raw import error. Task 1 covers it with a test on the exported loader function.
3. **Skin-tone seeding failure:** a failed `emoji-picker-element/database` import while `skinTone` is set must reject with `WEB_UNAVAILABLE`. Task 1 test `rejects with WEB_UNAVAILABLE when seeding the skin tone fails`.
4. **Bridge JSON with fractional blur:** native writes the options JSON by hand. `8.5` must give `"blur":8.5`, and `0` must still give valid JSON (`0.0` on both platforms). Tasks 3 and 4 assert the exact substring.
5. **Unknown codes from the JS sheet:** the native bridge forwards whatever error string JS sends. JS `toErrorCode` must map everything to `WEB_UNAVAILABLE`, so no raw JS message leaks. Task 1 test.

---

### Task 0: Branch and baseline

- [ ] `git switch dev && git pull --ff-only && git switch -c feat/110-error-contract`
- [ ] Baseline: `pnpm test:web`, `pnpm test:android` and `pnpm test:ios` all pass. Record the counts in the ledger.

### Task 1: Web error contract

**Files:**
- Modify: `src/definitions.ts`, `src/core/error-codes.ts`, `src/index.ts`, `src/service/EmojiPickerService.ts`, `src/platform/web/WebEmojiPickerPresenter.ts`, `src/platform/web/nativeWebBridge.ts`
- Test: `test/core/error-codes.test.ts` (new), `test/service/EmojiPickerService.test.ts`, `test/platform/web/WebEmojiPickerPresenter.test.ts`, `test/platform/web/nativeWebBridge.test.ts`, `test/index.test.ts` (new)

**Interfaces:**
- Produces:
  - `definitions.ts`: `export type EmojiPickerErrorCode = 'ALREADY_PRESENTING' | 'NATIVE_UNAVAILABLE' | 'WEB_UNAVAILABLE';` with JSDoc for each member in the docgen comment.
  - `error-codes.ts`: `export const ErrorCodes: { readonly [K in EmojiPickerErrorCode]: K }` with the three keys. Also `export function createEmojiPickerError(code: EmojiPickerErrorCode): CapacitorException` that returns `new CapacitorException(code, code as unknown as ExceptionCode)`. The cast is needed because Capacitor types `code` as its own enum; add a comment saying so.
  - `src/platform/web/load-web-plugin.ts` (new): `export function loadWebPlugin(): Promise<EmojiPickerWeb>`. It runs `import('../../web')` and, if the import fails, throws `createEmojiPickerError('WEB_UNAVAILABLE')`. `index.ts` uses it as the `web:` loader; the package root does not export it.
  - `index.ts` adds `export { ErrorCodes } from './core/error-codes';`. `EmojiPickerErrorCode` reaches the root through `export * from './definitions'`.

- [ ] **Step 1: Write failing tests**
  - `test/core/error-codes.test.ts`:
    - `ErrorCodes` deep-equals `{ ALREADY_PRESENTING: 'ALREADY_PRESENTING', NATIVE_UNAVAILABLE: 'NATIVE_UNAVAILABLE', WEB_UNAVAILABLE: 'WEB_UNAVAILABLE' }`;
    - `createEmojiPickerError('WEB_UNAVAILABLE')` is `instanceof CapacitorException`, with `code` and `message` both `'WEB_UNAVAILABLE'`;
    - `// @ts-expect-error` on `const c: EmojiPickerErrorCode = 'NOT_IMPLEMENTED'`.
  - `test/index.test.ts`: `import { ErrorCodes } from '../src'` gives `ErrorCodes.WEB_UNAVAILABLE === 'WEB_UNAVAILABLE'`. Mock `@capacitor/core` `registerPlugin` if the import needs it; check how existing tests import `src/index`.
  - `EmojiPickerService.test.ts`: the second concurrent `present()` rejects with `expect.objectContaining({ code: 'ALREADY_PRESENTING', message: 'ALREADY_PRESENTING' })`.
  - `WebEmojiPickerPresenter.test.ts`:
    - rename `rejects with NOT_IMPLEMENTED when createPickerElement fails` to `rejects with WEB_UNAVAILABLE when createPickerElement fails`, asserting `objectContaining({ code: 'WEB_UNAVAILABLE' })`;
    - add `rejects with WEB_UNAVAILABLE when the data source fails to load` (inject a failing `getDataSourceUrl` the way the dataSource tests do);
    - add `rejects with WEB_UNAVAILABLE when seeding the skin tone fails` (`skinTone: 2`, failing seed).
  - `nativeWebBridge.test.ts`:
    - the two `NOT_IMPLEMENTED` tests become `WEB_UNAVAILABLE`;
    - add `maps an unknown error message to WEB_UNAVAILABLE` (the presenter rejects with `new Error('boom')`; `onWebResult` gets `(id, null, 'WEB_UNAVAILABLE')`).
  - Loader test, in `test/platform/web/load-web-plugin.test.ts`: when `jest.mock('../../../src/web', () => { throw new Error('chunk') })` is in place, `loadWebPlugin()` rejects with `objectContaining({ code: 'WEB_UNAVAILABLE' })`.
- [ ] **Step 2:** `pnpm test:web`. Expected: the new and changed tests FAIL (missing exports, `WEB_UNAVAILABLE` undefined); the rest pass.
- [ ] **Step 3: Implement.**
  - Replace every `throw new Error(ErrorCodes.X)` in `src/` with `throw createEmojiPickerError(ErrorCodes.X)`.
  - In the presenter, wrap the `seedSkinTone` call in the same try/catch pattern as the data source.
  - `toErrorCode(_message: string): EmojiPickerErrorCode` returns `WEB_UNAVAILABLE`. Keep the doc comment, updated.
  - The malformed-JSON catch reports `WEB_UNAVAILABLE`.
  - Update the `@throws` JSDoc on `present` in `definitions.ts` to list all three codes.
- [ ] **Step 4:** `pnpm test:web` passes (baseline count + new tests). `pnpm lint` passes. `pnpm build` passes.
- [ ] **Step 5: Commit** `feat!: reject with coded errors on web`. Body: web rejects with `CapacitorException` (`code` = `message` = code); `NOT_IMPLEMENTED` is replaced by `WEB_UNAVAILABLE`; `ErrorCodes` and `EmojiPickerErrorCode` are exported; refs #110. Footer: `BREAKING CHANGE: NOT_IMPLEMENTED is removed. A failed load of the web picker code or its dataset now rejects with WEB_UNAVAILABLE on every platform, and web errors carry error.code like native ones.`

### Task 2: Android presenter options object (refactor, no behavior change)

**Files:**
- Create: `android/src/main/java/app/independo/capacitoremojipicker/core/EmojiPickerPresentOptions.java`
- Modify: `EmojiPicker.java`, `service/EmojiPickerService.java`, `presenter/EmojiPickerPresenter.java`, `presenter/DispatchingEmojiPickerPresenter.java`, `presenter/NativeEmojiPickerPresenter.java`, `presenter/WebFallbackEmojiPickerPresenter.java`, and every test under `android/src/test` that calls `present(...)`.

**Interfaces:**
- Produces: `public final class EmojiPickerPresentOptions { public final String presentation; public final EmojiCloseButtonOptions closeButton; public final EmojiBackdropOptions backdrop; public final boolean dismissOnBackdropTap; public final String theme; }`, with a constructor in that field order (the same order as the iOS struct). `EmojiPickerPresenter.present(EmojiPickerPresentOptions options, EmojiPickerCallback callback)`; `EmojiPickerService.present(EmojiPickerPresentOptions options, EmojiPickerCallback callback)`. `EmojiPickerDialogFactory` keeps its signature.

- [ ] **Step 1:** Change the tests to the new signatures first. `pnpm test:android`. Expected: compile FAIL.
- [ ] **Step 2:** Implement the class and thread it through. Do not change any logic.
- [ ] **Step 3:** `pnpm test:android` passes with the Task 0 Android count.
- [ ] **Step 4: Commit** `refactor(android): pass presenter options as one object` (refs #110).

### Task 3: Android error codes, blur parsing, auto fallback

**Files:**
- Modify: `core/ErrorCodes.java`, `core/EmojiBackdropOptions.java`, `EmojiPicker.java`, `presenter/DispatchingEmojiPickerPresenter.java`, `presenter/NativeEmojiPickerPresenter.java`, `presenter/WebFallbackEmojiPickerPresenter.java`, `presenter/DefaultEmojiPickerDialogFactory.java` (only if it reads `blur`)
- Test: `core/EmojiBackdropOptionsTest.java`, `presenter/DispatchingEmojiPickerPresenterTest.java`, `presenter/NativeEmojiPickerPresenterTest.java`, `presenter/WebFallbackEmojiPickerPresenterTest.java`, `service/EmojiPickerServiceTest.java`

**Interfaces:**
- Consumes: `EmojiPickerPresentOptions` (Task 2).
- Produces:
  - `ErrorCodes.WEB_UNAVAILABLE = "WEB_UNAVAILABLE"`; `NOT_IMPLEMENTED` is removed.
  - `EmojiBackdropOptions.blur` becomes `double`.
  - `public static double sanitizeBlur(Object value)` returns the value when it is a finite `Number` ≥ 0 (as a double), else `0`.
  - `EmojiPicker.present` reads the value with `backdropObject.opt("blur")` and passes it through `sanitizeBlur`.

- [ ] **Step 1: Write failing tests**
  - `EmojiBackdropOptionsTest`: `sanitizeBlur` maps `8.5` to `8.5`, `8` (Integer) to `8.0`, `-3` to `0`, `Double.NaN` to `0`, `Double.POSITIVE_INFINITY` to `0`, `"8"` to `0`, and `null` to `0`.
  - `WebFallbackEmojiPickerPresenterTest`:
    - blur `8.5` gives a JS string containing `"blur":8.5`;
    - the existing default-blur assertion becomes `"blur":0.0`;
    - the timeout test expects `ErrorCodes.WEB_UNAVAILABLE`;
    - the `onWebResult` error test uses `WEB_UNAVAILABLE`.
  - `DispatchingEmojiPickerPresenterTest`: extend `RecordingPresenter` with a configurable outcome (result or error code). Add:
    - `autoFallsBackToWebWhenNativeIsUnavailable`: native errors `NATIVE_UNAVAILABLE`, web resolves `"😀"`. The callback gets `"😀"`; each presenter is called once.
    - `autoDoesNotFallBackOnCancellation`: native resolves `null`. Web call count 0; the result is null.
    - `autoReportsTheWebErrorWhenTheFallbackFails`: native `NATIVE_UNAVAILABLE`, web `WEB_UNAVAILABLE`. `onError("WEB_UNAVAILABLE")` fires exactly once.
    - `webDoesNotFallBackToNative`: web errors `WEB_UNAVAILABLE`. Native call count 0.
    - `unknownPresentationIsTreatedAsAuto`: `"native"` goes to the native presenter.
  - `EmojiPickerServiceTest`: `autoFallbackKeepsTheServiceBusyUntilTheWebResult`. Use a service over a dispatcher whose web presenter holds its callback. After native's `NATIVE_UNAVAILABLE`, a second `present` gets `ALREADY_PRESENTING`. After the web callback fires, a third `present` is accepted.
  - `NativeEmojiPickerPresenterTest`: delete the test asserting `NOT_IMPLEMENTED` for a non-auto presentation (line ~232). The native presenter no longer inspects `presentation`.
- [ ] **Step 2:** `pnpm test:android`. Expected: compile FAIL on `WEB_UNAVAILABLE`/`sanitizeBlur`.
- [ ] **Step 3: Implement.**
  - In `NativeEmojiPickerPresenter`, remove the `presentation` guard.
  - In `WebFallbackEmojiPickerPresenter`, the timeout settles `WEB_UNAVAILABLE`.
  - The dispatcher: `"web"` goes to the web presenter. Anything else goes native, and the native callback's `onError(NATIVE_UNAVAILABLE)` calls `webFallbackPresenter.present(options, callback)`; any other outcome passes through.
  - Update the dispatcher class Javadoc to describe the fallback.
- [ ] **Step 4:** `pnpm test:android` and `pnpm verify:android` pass.
- [ ] **Step 5: Commit**, as two commits:
  1. `feat(android)!: use the shared error codes and accept fractional blur`, with this footer: `BREAKING CHANGE: Android no longer rejects with NOT_IMPLEMENTED; a web picker bridge timeout rejects with WEB_UNAVAILABLE.`
  2. `fix(android): fall back to the web picker when native is unavailable`. Its body explains that README promised this under `'auto'` but the dispatcher only routed. Stage the dispatcher, the dispatcher test and the service test for commit 2.

### Task 4: iOS error codes, blur parsing, auto fallback

**Files:**
- Modify: `ios/Sources/EmojiPicker/Core/ErrorCodes.swift`, `Bridge/EmojiPicker.swift`, `Presenter/EmojiPickerPresenter.swift`, `Presenter/DispatchingEmojiPickerPresenter.swift`, `Presenter/NativeEmojiPickerPresenter.swift`, `Presenter/WebFallbackEmojiPickerPresenter.swift`, `Presenter/EmojiKeyboardContainerViewController.swift`
- Test: `ios/Tests/EmojiPickerTests/*` (the files that construct `EmojiBackdropOptions` or assert `notImplemented`, plus `DispatchingEmojiPickerPresenterTests.swift`, `EmojiPickerServiceTests.swift`, and a new `EmojiBackdropOptionsTests.swift`)

**Interfaces:**
- Produces:
  - `ErrorCodes.webUnavailable = "WEB_UNAVAILABLE"`; `notImplemented` is removed.
  - `EmojiBackdropOptions.blur: Double`.
  - `static func sanitizedBlur(_ value: Any?) -> Double`, on `EmojiBackdropOptions` in `EmojiPickerPresenter.swift`. It returns the value when it is a finite non-negative number (`NSNumber`, not `Bool`), else `0`.
  - `blurStyleThresholds` uses `maxPx: Double`; `blurStyle(forPx:)` takes `Double`.
  - The bridge's nil-service branch rejects with `nativeUnavailable`.

- [ ] **Step 1: Write failing tests**, mirroring Task 3:
  - `EmojiBackdropOptionsTests`: `sanitizedBlur` maps `8.5` to `8.5`, `NSNumber(value: 8)` to `8`, `-3` to `0`, `Double.nan` to `0`, `Double.infinity` to `0`, `"8"` to `0`, `true` to `0`, and `nil` to `0`.
  - `WebFallbackEmojiPickerPresenterTests`:
    - blur `8.5` gives a script containing `"blur":8.5`;
    - the default assertion becomes `"blur":0.0`;
    - the timeout and bridge-error tests use `webUnavailable`.
  - `DispatchingEmojiPickerPresenterTests`: the same five cases as Task 3, named `testAutoFallsBackToWebWhenNativeIsUnavailable`, `testAutoDoesNotFallBackOnCancellation`, `testAutoReportsTheWebErrorWhenTheFallbackFails`, `testWebDoesNotFallBackToNative` and `testUnknownPresentationIsTreatedAsAuto`.
  - `EmojiPickerServiceTests`: `testAutoFallbackKeepsTheServiceBusyUntilTheWebResult`.
  - `NativeEmojiPickerPresenterTests`: delete the `notImplemented` test (line ~226). The `blur: 8` assertions become `8.0`.
  - Update the `blur:` literals in other test files only where the type change forces it (Int literals still compile as Double; change nothing else).
- [ ] **Step 2:** `pnpm test:ios`. Expected: compile FAIL on `webUnavailable`/`sanitizedBlur`.
- [ ] **Step 3: Implement.** Same logic as Task 3. `EmojiPicker.present` uses `EmojiBackdropOptions.sanitizedBlur(backdropObject?["blur"])`.
- [ ] **Step 4:** `pnpm test:ios`, `pnpm verify:ios` and `pnpm swiftlint` pass.
- [ ] **Step 5: Commit**, as two commits like Task 3:
  1. `feat(ios)!: use the shared error codes and accept fractional blur`, with the footer `BREAKING CHANGE: iOS no longer rejects with NOT_IMPLEMENTED; a web picker bridge timeout rejects with WEB_UNAVAILABLE.`
  2. `fix(ios): fall back to the web picker when native is unavailable`.

### Task 5: Docs

**Files:** `README.md`, `src/definitions.ts` (JSDoc only, if Task 1 left anything), `AGENTS.md` (`CLAUDE.md` is a symlink, so edit once).

- [ ] README "Common error codes":
  - intro: "`present()` rejects with an error whose `code` (and `message`) is one of the codes below, on every platform. Compare against the exported `ErrorCodes`.";
  - table rows: `ALREADY_PRESENTING` (iOS, Android, Web); `NATIVE_UNAVAILABLE` (iOS: the native plugin did not finish loading. Under `'auto'` a native presentation failure no longer reaches callers, because the web fallback runs instead); `WEB_UNAVAILABLE` (iOS, Android, Web: the web picker code or its emoji dataset failed to load, or the native app's web bridge did not respond; under `'auto'` also when the fallback after a native failure fails).
  - Before writing the rows, read the dispatchers and every `NATIVE_UNAVAILABLE` use after Tasks 3–4. The platforms column must match the code.
  - Include a short TS example: `catch (e) { if ((e as { code?: string }).code === ErrorCodes.ALREADY_PRESENTING) … }`.
- [ ] README offline paragraph (around line 170): replace the `NOT_IMPLEMENTED` sentences. Every failed chunk or dataset load now rejects with `WEB_UNAVAILABLE`.
- [ ] README: add a "Migrating from 1.x" section after Compatibility (if one exists, extend it) with:
  - Capacitor 9 is required;
  - `NOT_IMPLEMENTED` is now `WEB_UNAVAILABLE`;
  - web errors carry `error.code`, and `error.message` still equals the code;
  - `'auto'` now falls back to the web picker.
- [ ] `pnpm run docgen`. Then `git grep -n NOT_IMPLEMENTED -- README.md src` must be empty.
- [ ] AGENTS.md: check that the fallback sentence matches the code now. Change it only if it does not.
- [ ] Commit `docs: document the unified error codes and 1.x migration` (refs #110).

### Task 6: Review, PR, CI

- [ ] Full local gate: `pnpm lint`, `pnpm test:web`, `pnpm test:android`, `pnpm test:ios`, `pnpm verify:android`, `pnpm verify:ios`, `pnpm build`, `pnpm -C example run build`. Also run the Global Constraints greps.
- [ ] Final whole-branch review by a fresh opus reviewer with this Review Focus. Fix Critical and Important findings test-first, folding each fix into the commit it belongs to.
- [ ] Push, then open the PR `feat!: unify the error contract across platforms` with base `dev` and label `enhancement`. The body covers:
  - a summary per platform;
  - the fallback fix (user decision);
  - test evidence;
  - the release note (`9.0.0-dev.2` expected);
  - `Closes #110`.
- [ ] `gh pr checks --watch` until all checks are green.

## Verification (end-to-end)

- `error.code` is a documented code for every `present()` rejection on all three platforms, as asserted by the tests in Tasks 1, 3 and 4.
- `import { ErrorCodes } from '@independo/capacitor-emoji-picker'` works (`test/index.test.ts`).
- `blur: 8.5` reaches iOS and the web bridge as `8.5`.
- Under `'auto'`, `NATIVE_UNAVAILABLE` leads to the web picker on Android and iOS.
- All PR checks are green.
