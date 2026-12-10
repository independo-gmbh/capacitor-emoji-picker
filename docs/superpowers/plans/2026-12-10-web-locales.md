# Web Locale Loading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A PR that closes #111 with green CI. The web picker makes no third-party request, serves its dataset only as a `data:` URL, registers locales through `registerEmojiLocale(loader)`, and publishes locale modules as `@independo/capacitor-emoji-picker/locales/<code>`.

**Architecture:**
- `src/platform/web/emoji-data-source.ts` loses its CDN fetch, `data:` probe and `blob:` fallback.
- The registry stores either a dataset or a lazy loader.
- `package.json` gains an `exports` map and `typesVersions`.
- The consumer smoke test type-checks the new subpath under `node10` and `bundler` resolution.
- The example app imports locales through the subpath, which exercises Vite resolution in CI.

**Tech Stack:** TypeScript, Jest (ts-jest, jsdom), Rollup, Vite 8 (example), npm-packed consumer app (`scripts/test-consumer-app.js`).

**Spec:** GitHub issue #111. User decisions from 2026-12-10:
- Remove the CDN path completely, with no opt-in.
- Stack on #114 (`feat/110-error-contract`), because both touch the web presenter and the README.

## Global Constraints

- Branch `feat/111-web-locales` from `origin/feat/110-error-contract`. Open the PR with base `feat/110-error-contract` while #114 is open, and retarget it to `dev` after #114 merges. Label `enhancement`.
- Default configuration: no `fetch` by the plugin at all. `git grep -n -E 'jsdelivr|createObjectURL|blob:' -- src` and `git grep -n "fetch(" -- src` must both be empty.
- An unregistered non-`en` locale, or a registered loader that rejects, falls back to `en`, and the result's `locale` is `'en'`. Only a failure of `en` itself throws, which the presenter turns into `WEB_UNAVAILABLE` (#110).
- Public subpath: `@independo/capacitor-emoji-picker/locales/<code>` for every code in `EMOJI_PICKER_LOCALES`. The deep path `dist/esm/platform/web/locales/*` is no longer importable, because the exports map blocks it.
- `exports` must keep `./package.json` (the Capacitor CLI resolves `<plugin>/package.json`).
- Breaking commits use `!` plus a `BREAKING CHANGE:` footer. Merge commits are used, so every message counts.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The PR body ends with the Claude Code attribution line.

## Review Focus

1. **`cap sync` with an exports map:** the Capacitor CLI must still find the plugin. The consumer smoke test (Task 4) runs `cap sync` on the packed tarball in CI on both platforms.
2. **TS `moduleResolution: node10` consumers:** `typesVersions` must map `locales/*`, and the root types must still resolve. Task 4 adds a `tsc --noEmit` step under `node10` and under `bundler` in the consumer smoke test.
3. **Lazy loader failure offline:** if a registered loader's chunk fails to load, the picker must show `en`, not reject. Task 3 test `falls back to en when a registered loader rejects`.
4. **Concurrent first opens of a registered loader:** two resolves before the loader settles must call the loader at most once per resolution and must not cache a rejected load. Task 3 test `does not cache a failed loader, so the next present retries it`.
5. **`dist/plugin.js` (IIFE) and `dist/plugin.cjs.js`** still build, and `registerEmojiLocale` stays reachable from them. Task 4 checks `pnpm build` and greps the IIFE for `registerEmojiLocale`.

---

### Task 0: Branch and baseline

- [ ] `git fetch origin && git switch -c feat/111-web-locales origin/feat/110-error-contract`
- [ ] `pnpm test:web`: record the count (75).

### Task 1: Remove the runtime CDN fetch

**Files:** `src/platform/web/emoji-data-source.ts`, `test/platform/web/emoji-data-source.test.ts`

- [ ] **Step 1: Tests (RED).** In `emoji-data-source.test.ts`:
  - delete the CDN tests (`fetches a non-default, unregistered locale from the CDN…`, `fetches an unregistered, non-bundled locale from the CDN`, `falls back to the default locale when the CDN fetch fails`, `reports the default locale when … CDN fails`);
  - add `falls back to en for an unregistered locale without any network request`: `getEmojiDataSourceUrl('de')` resolves `{ locale: 'en' }`, the decoded data equals the bundled `en` dataset, and `fetch` (a `jest.fn()`) is not called with any URL other than the `data:` probe. Task 2 tightens this to "not called at all".
  - rename `prefers a registered locale over the CDN fallback` to `prefers a registered locale over the en fallback`.
- [ ] **Step 2:** `pnpm exec jest test/platform/web/emoji-data-source.test.ts`. Expected: the new test FAILS, because `de` hits the mocked CDN.
- [ ] **Step 3: Implement.**
  - Delete `fetchLocaleFromCdn` and `EMOJI_PICKER_ELEMENT_DATA_VERSION`.
  - `resolveLocaleData`: a registered locale wins, then `en` is loaded. Any other locale throws, which reaches the existing `en` fallback.
  - Update the doc comments: no "CDN".
- [ ] **Step 4:** `pnpm test:web` passes.
- [ ] **Step 5: Commit** `feat!: stop fetching unregistered locales from a CDN`.
  - Body: the GDPR/offline/CSP/version-drift reasons from #111.
  - Footer: `BREAKING CHANGE: the web picker no longer fetches datasets from cdn.jsdelivr.net. A locale that is not registered with registerEmojiLocale falls back to 'en'.`

### Task 2: Remove the `blob:` fallback and the `data:` probe

**Files:** `src/platform/web/emoji-data-source.ts`, `test/platform/web/emoji-data-source.test.ts`

- [ ] **Step 1: Tests (RED).**
  - Delete the `describe('data: URL capability probe')` block.
  - Change the beforeEach mock to `global.fetch = jest.fn()`.
  - The `en` fallback test from Task 1 now asserts `expect(fetch).not.toHaveBeenCalled()`.
  - Add `serves a data: URL even when fetching data: URLs would fail`: `fetch` rejects for everything, and `getEmojiDataSourceUrl('en')` still resolves to a `data:application/json;base64,` URL.
  - Drop the `nonProbeCalls` and `mockCdn` helpers.
- [ ] **Step 2:** run that file. Expected: FAIL, because the probe calls `fetch`.
- [ ] **Step 3: Implement.**
  - Delete `canFetchDataUrls`, `dataUrlsFetchable` and `toBlobUrl`.
  - Always use `toDataUrl`.
  - Update the `getEmojiDataSourceUrl` doc.
- [ ] **Step 4:** `pnpm test:web` passes. The constraint greps for `jsdelivr`, `createObjectURL`, `blob:` and `fetch(` in `src` are empty.
- [ ] **Step 5: Commit** `feat!: serve the web dataset only as a data: URL`, with the footer `BREAKING CHANGE: pages must allow data: in connect-src (or default-src). The blob: fallback and the data: capability probe are removed.`

### Task 3: Register locale loaders directly

**Files:**
- Move `src/platform/web/locales/create-locale-loader.ts` to `src/platform/web/locale-loader.ts`. This keeps `locales/` limited to locale modules plus `index.ts`, so the `./locales/*` export does not publish a helper.
- Update the imports in every `src/platform/web/locales/*.ts`.
- Modify `src/platform/web/emoji-data-source.ts` and `src/index.ts`.
- Tests: `test/platform/web/emoji-data-source.test.ts`, `test/definitions.test.ts` (or a new `test/platform/web/register-emoji-locale.types.test.ts`).

**Interfaces:**
- Produces:
  - `export interface EmojiLocaleLoader<L extends EmojiPickerLocaleCode = EmojiPickerLocaleCode> { (): Promise<unknown>; readonly locale: L }` (unchanged shape, new file).
  - `export function registerEmojiLocale(loader: EmojiLocaleLoader): void;`
  - `export function registerEmojiLocale(locale: EmojiPickerLocale, data: unknown): void;`
  - The root exports `export type { EmojiLocaleLoader }`.
  - The loader is called on the first `getEmojiDataSourceUrl(loader.locale)`, not on register. Its result is cached like registered data, and a rejected load is not cached.

- [ ] **Step 1: Tests (RED)**:
  - `registers a locale loader and loads it only on first use`: register `Object.assign(jest.fn().mockResolvedValue([{ emoji: '😀' }]), { locale: 'pt' as const })`. The loader is not called after register. `getEmojiDataSourceUrl('pt')` gives `{ locale: 'pt' }` with the decoded data. A second resolve does not call the loader again.
  - `falls back to en when a registered loader rejects`: the result's locale is `'en'`.
  - `does not cache a failed loader, so the next present retries it`: the first call rejects and the second resolves. The second `getEmojiDataSourceUrl('pt')` gives `locale: 'pt'`.
  - `re-registering replaces a loaded locale`: register a loader, resolve, then register data for the same code. The URL decodes to the new data.
  - Type test: `registerEmojiLocale(ptLocale)` compiles (real `locales/pt` module). `// @ts-expect-error` on `registerEmojiLocale('pt')`.
- [ ] **Step 2:** `pnpm test:web`. Expected: FAIL (overload missing, loader called eagerly or treated as data).
- [ ] **Step 3: Implement.** The registry value is `{ data: unknown } | { load: () => Promise<unknown> }`. Distinguish the overloads with `typeof first === 'function'`.
  - Successful loads are cached through the existing `cachedDataSources`.
  - A failed load must not populate the cache. The existing catch falls back to `en` and caches only under `en`, so check that `pt` stays uncached.
  - Update the `registerEmojiLocale` doc to show `registerEmojiLocale(ptLocale)` and the subpath import.
- [ ] **Step 4:** `pnpm test:web`, `pnpm lint` and `pnpm build` pass.
- [ ] **Step 5: Commit** `feat: register locale loaders directly with registerEmojiLocale`. This is not breaking, because the two-argument form stays.

### Task 4: `exports` map, `typesVersions`, consumer type check, example

**Files:** `package.json`, `test/packaging.test.ts`, `scripts/test-consumer-app.js`, `example/src/index.html`, `example/src/js/script.js`

- [ ] **Step 1: Tests (RED).** `test/packaging.test.ts`:
  - `package.json exports the root, the locale modules and package.json` asserts:
    - `exports['.']` equals `{ types: './dist/esm/index.d.ts', import: './dist/esm/index.js', require: './dist/plugin.cjs.js' }`;
    - `exports['./locales/*']` equals `{ types: './dist/esm/platform/web/locales/*.d.ts', import: './dist/esm/platform/web/locales/*.js' }`;
    - `exports['./package.json']` equals `'./package.json'`;
    - `typesVersions` equals `{ '*': { 'locales/*': ['dist/esm/platform/web/locales/*.d.ts'] } }`.
  - `every locale code has a module under src/platform/web/locales`: for each code in `EMOJI_PICKER_LOCALES`, `src/platform/web/locales/<code>.ts` exists.
- [ ] **Step 2:** `pnpm exec jest test/packaging.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the `package.json` fields exactly as asserted.
- [ ] **Step 4: Consumer type check.** In `scripts/test-consumer-app.js`, `createApp` gets a step after `npm install`:
  - Add `typescript` (the repo's installed version, through `installedVersion('typescript', ROOT)`) to the app's devDependencies in `buildAppPackageJson`, and update its unit test if one asserts the devDependencies.
  - Write `types-check.ts`: `import { EmojiPicker, ErrorCodes, registerEmojiLocale } from '@independo/capacitor-emoji-picker'; import ptLocale from '@independo/capacitor-emoji-picker/locales/pt'; registerEmojiLocale(ptLocale); const code: 'pt' = ptLocale.locale; void EmojiPicker; void ErrorCodes; void code;`
  - Run `npx tsc --noEmit --strict --skipLibCheck false --moduleResolution node10 --module commonjs --target es2022 --lib es2022,dom types-check.ts`, then the same with `--moduleResolution bundler --module esnext`.
  - Expected: both exit 0.
  - Run it locally: `pnpm run test:consumer:android` (or `:ios`). It passes.
- [ ] **Step 5: Example.**
  - `index.html` gets a "Locale (web picker)" `<select id="locale">` with `en`, `de` and `pt`.
  - `script.js` imports `deLocale` and `ptLocale` from `@independo/capacitor-emoji-picker/locales/de` and `/pt`, calls `registerEmojiLocale` for both, and passes `locale` to `present`.
  - `pnpm -C example run build` passes. This is Vite resolving the exports map through the workspace link.
- [ ] **Step 6:** `pnpm build`. Then `grep -c registerEmojiLocale dist/plugin.js` gives ≥ 1, and `npm pack --dry-run` lists `dist/esm/platform/web/locales/pt.d.ts`.
- [ ] **Step 7: Commit** `feat!: publish locale modules as @independo/capacitor-emoji-picker/locales/*`, with the footer `BREAKING CHANGE: package.json now has an exports map. Import locales from '@independo/capacitor-emoji-picker/locales/<code>'; deep imports from 'dist/' no longer resolve.`

### Task 5: Docs

**Files:** `src/definitions.ts` (`EmojiPickerOptions.locale` and `EmojiPickerLocale` JSDoc), `src/platform/web/locales/index.ts` (comment), `README.md`

- [ ] `EmojiPickerOptions.locale` JSDoc:
  - `'en'` is bundled;
  - every other locale must be registered (`import ptLocale from '@independo/capacitor-emoji-picker/locales/pt'; registerEmojiLocale(ptLocale); EmojiPicker.present({ locale: ptLocale.locale })`);
  - an unregistered locale shows `en`;
  - no network request.
  - Keep the per-module-vs-index advice. Drop the CDN wording.
- [ ] README:
  - add a "Locales (web)" subsection under Usage with that example;
  - CSP paragraphs: `data:` in `connect-src` (or `default-src`) is required, and the probe/`blob:` paragraphs are deleted;
  - "Migrating from 1.x" gains three bullets: no CDN (register locales), `data:` required, and the new import path (`registerEmojiLocale(ptLocale)` replaces `registerEmojiLocale(ptLocale.locale, await ptLocale())`, which still works).
- [ ] `pnpm run docgen`. Then `git grep -n -E 'dist/esm/platform|jsdelivr|CDN' -- README.md src` must give no hits except the sentence saying the web picker never uses `emoji-picker-element`'s CDN default.
- [ ] Commit `docs: document locale registration and the data: CSP requirement`.

### Task 6: Review, PR, CI

- [ ] Local gate: `pnpm lint`, `pnpm test:web`, `pnpm build`, `pnpm -C example run build`, `pnpm test:consumer:android`.
- [ ] Final whole-branch review by a fresh opus reviewer with this Review Focus. Fix Critical/Important findings test-first, folded into the commit they belong to.
- [ ] Push. Open the PR `feat!: clean up web locale and dataset loading` with base `feat/110-error-contract`. The body has:
  - a summary;
  - test evidence;
  - a note: "Stacked on #114: retarget to `dev` after #114 merges";
  - `Closes #111`.
- [ ] `gh pr checks --watch` until all checks are green.
