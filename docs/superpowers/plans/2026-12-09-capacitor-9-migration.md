# Capacitor 9 Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A PR into `dev` that migrates the plugin and its example app to Capacitor 9, ships as 9.0.0, and has green CI.

**Architecture:** Run the official migration tools (`@capacitor/plugin-migration-v8-to-v9` for the plugin, `cap migrate` for the example), then review and correct their output against the Capacitor 9 guides and this repo's decisions. Then raise the TS target, update CI and docs, and check that the packed npm artifact works in a fresh Capacitor 9 app.

**Tech Stack:** Capacitor 9.1.1, AGP 9.4.1, compileSdk 37, minSdk 26, iOS 16, Xcode 27.2, Swift Package Manager, pnpm 11, Jest, semantic-release.

**Spec:** GitHub issue #105 (body + comments: platform-minimum table, items moved from #109, release runbook). Guides: https://capacitorjs.com/docs/updating/plugins/9-0, https://capacitorjs.com/docs/updating/9-0.

## Global Constraints

- Branch `feat/105-capacitor-9` from up-to-date `origin/dev`; PR base `dev`; never merge; never push tags (the `v8.0.0` tag is the user's merge-time step).
- PRs land as merge commits, so each commit message counts for semantic-release. At least one commit carries a `BREAKING CHANGE:` footer. Before the tag exists, that is harmless because nothing merges.
- Versions: `@capacitor/{core,android,ios,cli}` `^9.1.1` in the pnpm catalog; peer `@capacitor/core: ^9.0.0` (not the guide's `>=9.0.0`: we support one major); iOS `16.0`; `minSdk` 26; `compileSdk` 37; no `targetSdk` in the library; AGP `9.4.1`; Gradle wrapper stays `9.9.3` (newer than the guide's 9.8.2; do not downgrade); JDK 21.
- `Package.swift`: `.package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")`, product `Capacitor` from package `capacitor`; no `Cordova` product.
- Keep CocoaPods (podspec deployment target `16.0`).
- Lockfile changes are intentional; no `package-lock.json`; no `dist/` commits.
- Behaviour of picker selection, cancellation, fallback, localisation and accessibility must not change; no picker logic edits unless an API removal forces one.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; PR body ends with the Claude Code attribution line.

## Review Focus

1. **R8 release build strips the JS bridge:** `EmojiPickerWebBridgeInterface.onWebResult` must survive minification, otherwise `presentation: 'web'` hangs in release apps. Task 2 inspects the minified example's mapping and dex.
2. **SPM identity clash:** the plugin depends on `capacitor.git` by URL, while the Capacitor 9 app resolves `capacitor` by local path. Both must resolve to one package. Task 2 (example) and Task 4 (fresh app) build iOS via SPM.
3. **npm `files` completeness:** `android/proguard-rules.pro`, `PrivacyInfo.xcprivacy`, `Package.swift` and the podspec must be in the tarball. Task 4 checks `npm pack --dry-run` and installs the tarball into a fresh app.
4. **ES2022 define semantics:** class fields in `EmojiPickerWeb extends WebPlugin` must still initialise. Task 3 runs the Jest suite and the example web build.
5. **CI image drift:** the `xcode-27` image's default Xcode is 27.1, and Android 37 package ids must match the ones `sdkmanager` knows. Task 5 pins `Xcode_27.2.app` and checks the CI run.

---

### Task 0: Branch and baseline

- [ ] `git switch dev && git pull --ff-only && git switch -c feat/105-capacitor-9`
- [ ] Baseline on Capacitor 8: `pnpm test:web`, `pnpm test:android`, `pnpm test:ios` all pass. Record the counts in the ledger.

### Task 1: Plugin migration (dependencies, Android, iOS packaging)

**Files:** `pnpm-workspace.yaml` (catalog), `package.json`, `pnpm-lock.yaml`, `android/build.gradle`, `android/proguard-rules.pro`, `Package.swift`, `IndependoCapacitorEmojiPicker.podspec`, plus any native source that uses a removed API.

- [ ] Run `npx @capacitor/plugin-migration-v8-to-v9@latest` from the repo root. Save its output to the ledger workspace and inspect `git status`. Delete any `package-lock.json` it creates.
- [ ] Bring the tool output in line with Global Constraints:
  - catalog `^9.1.1` (cli/core/android/ios); peer `^9.0.0`;
  - `android/build.gradle`: `rootProject.hasProperty(...)` everywhere, `compileSdk` 37, `minSdk` 26, `targetSdk` removed, AGP 9.4.1, `consumerProguardFiles 'proguard-rules.pro'`, `androidxAppCompatVersion` default `1.8.0` (guide minimum); keep namespace `app.independo.capacitoremojipicker`;
  - `Package.swift` and podspec as in Global Constraints.
- [ ] `android/proguard-rules.pro`: replace the template with one narrow rule, plus a comment saying why:
  `-keepclassmembers class app.independo.capacitoremojipicker.EmojiPickerWebBridgeInterface { @android.webkit.JavascriptInterface <methods>; }`
  Add `"android/proguard-rules.pro"` to `package.json` `files`.
- [ ] Removed-API audit: `git grep -nE 'NativePlugin|saveCall|getConfigValue|hasOption|isReleased|MessageHandler\(|getWebView\(\)|isSimulator|isDevMode|getLocalUrl|presentVC|dismissVC|PluginResultData|PluginCallErrorData|JSResultBody|CAPNotifications|getPortablePath|HTTPS_INTERCEPTOR' -- android/src ios/Sources`. Android `Bridge.getWebView()` is not on the removed list. Replace every hit that is on the list.
- [ ] `pnpm install`, then run `pnpm test:web`, `pnpm test:android`, `pnpm verify:android`, `pnpm test:ios`, `pnpm verify:ios`, `pnpm build`. All pass with the Task 0 counts.
- [ ] Commit `feat!: migrate plugin to Capacitor 9` with this footer:
  `BREAKING CHANGE: requires Capacitor 9 (@capacitor/core ^9.0.0), iOS 16.0+, Android minSdk 26 and compileSdk 37. Capacitor 8 is no longer supported; stay on 1.x for Capacitor 8.`

### Task 2: Example app migration + R8 check

**Files:** `example/**` (native projects, `capacitor.config.json`, `.gitignore`s).

- [ ] `pnpm -C example exec cap migrate`, then `pnpm -C example run build && pnpm -C example exec cap sync`. Inspect the diff against the guide:
  - SwiftUI entry point (`App.swift`, `CapacitorView.swift`, an empty `SceneDelegate`, the reduced `AppDelegate`);
  - `Info.plist` scene manifest; `Main.storyboard` and `debug.xcconfig` removed;
  - `CapApp-SPM/Package.swift` regenerated with no `Cordova`, and `+/Package.resolved` gitignored;
  - `variables.gradle` app values (minSdk 26, compile/target 37, …); `MainActivity` `EdgeToEdge.enable(this)`; release `minifyEnabled true`;
  - example Gradle wrapper: keep 9.9.3 if `cap migrate` would downgrade it.
  Remove `bundledWebRuntime` from `capacitor.config.json` if Capacitor 9 rejects or ignores it.
- [ ] Android: `cd example/android && ./gradlew assembleDebug assembleRelease` (JDK 21) succeeds.
- [ ] R8: in `example/android/app/build/outputs/mapping/release/` (`mapping.txt`/`seeds.txt`), `EmojiPickerWebBridgeInterface.onWebResult` is kept with its original name, and the `EmojiPicker` plugin class and `present` method are kept. Confirm `onWebResult` exists in the release dex with `apkanalyzer dex packages` or `dexdump`.
- [ ] iOS: `xcodebuild -project example/ios/App/App.xcodeproj -scheme App -destination 'generic/platform=iOS Simulator' build` succeeds.
- [ ] Commit `chore(example): migrate example app to Capacitor 9`.

### Task 3: TypeScript target ES2022

**Files:** `tsconfig.json`

- [ ] Set `"target": "es2022"` and `"lib": ["dom", "es2022"]`.
- [ ] `pnpm test:web` (full suite, same count), `pnpm build`, `pnpm -C example run build` pass. `grep -c 'class EmojiPickerWeb' dist/esm/web.js` shows a native class field for `service`.
- [ ] Commit `build!: raise TypeScript target to ES2022` with footer
  `BREAKING CHANGE: the web build now emits ES2022 syntax. Browsers and WebViews without ES2022 support are no longer supported.`

### Task 4: Packed-artifact check in a fresh Capacitor 9 app

Run it in the scratchpad, outside the repo.

- [ ] `pnpm pack`, then `tar -tzf` lists `android/proguard-rules.pro`, `android/build.gradle`, `ios/Sources/EmojiPicker/PrivacyInfo.xcprivacy`, `Package.swift`, the podspec and `dist/`.
- [ ] Create a fresh app: copy `example/src`, `example/index.html`, `vite.config.ts` and `capacitor.config.json` into a new folder. Write a `package.json` that depends on `@capacitor/core|cli|android|ios@9.1.1`, the tarball and `vite`. Run `npm install`, `npx vite build`, `npx cap add android`, `npx cap add ios` (SPM default), and `npx cap sync`.
- [ ] Android `./gradlew assembleRelease` (minified) passes. iOS simulator `xcodebuild` passes, and `CapApp-SPM` has no `Cordova` product.
- [ ] Ledger only; no commit. CocoaPods cannot be checked locally (`pod` is not installed): record it as unverified.

### Task 5: CI workflows

**Files:** `.github/workflows/ci.yml`, `.github/workflows/coverage.yml`

- [ ] iOS jobs (`iOS Unit Tests`, `iOS Verification`, `iOS Coverage`): `runs-on: xcode-27`, `sudo xcode-select --switch /Applications/Xcode_27.2.app`. Leave the lint job (SwiftLint) on `macos-15`.
- [ ] Android jobs: `sdkmanager "platforms;android-37.0" "build-tools;37.0.0" "platform-tools"`; step name "Install Android SDK 37 packages".
- [ ] Commit `ci: build against Xcode 27 and Android SDK 37`.

### Task 6: Docs

**Files:** `README.md`, `package.json` (description), `AGENTS.md`, `CONTRIBUTING.md` if it names versions.

- [ ] In the README subtitle and overview, and in the `package.json` description, replace "Capacitor 8" with "Capacitor 9".
- [ ] Requirements: Capacitor 9+, iOS 16+, Xcode 27+, Android minSdk 26+ (compileSdk 37), Java 21, Node 24+ for the Capacitor CLI.
- [ ] Compatibility table: `9.*` | 9 | Active; `1.*` | 8 | Deprecated.
- [ ] Commit `docs: update requirements and compatibility for Capacitor 9`.

### Task 7: Review, PR, CI

- [ ] Final whole-branch review by a fresh reviewer (Review Focus above). Fix Critical/Important findings with a test first where testable.
- [ ] Push. Open the PR `feat!: migrate to Capacitor 9` with base `dev` and label `enhancement`. The body has a summary per platform, test evidence (Task 0–4 commands and counts), the CocoaPods caveat, and the merge-time runbook:
  1. `git tag v8.0.0 dcf3a69 && git push origin v8.0.0`;
  2. merge this PR as the first merge to `dev` after the tag, giving `9.0.0-dev.1`.
  End the body with `Closes #105`.
- [ ] `gh pr checks --watch` until every check is green. Fix failures with superpowers:systematic-debugging, in new commits.

## Verification (end-to-end)

- Local: web, Android and iOS unit suites and verify scripts pass on Capacitor 9.
- The example app builds on Android (debug and minified release) and iOS (SPM).
- The fresh app built from the packed tarball builds on Android release and iOS.
- The R8 mapping shows the JS bridge method kept.
- All PR checks are green.
