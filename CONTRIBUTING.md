# Contributing

This guide provides instructions for contributing to this Capacitor plugin.

## Developing

### Local Setup

1. Fork and clone the repo.
2. Use Node.js 26.14.0 (see `.node-version`) and pnpm 11.8.0 (see `packageManager`), then install the dependencies.
   Contributor and release tooling requires Node.js >=26.13.0. This is a development requirement;
   the published plugin does not impose that Node version on consuming applications.

    ```shell
    pnpm install --frozen-lockfile
    ```

3. Install SwiftLint 0.65.1 if you're on macOS (check with `swiftlint version`). CI downloads
   the [official 0.65.1 release](https://github.com/realm/SwiftLint/releases/tag/0.65.1) and verifies its SHA-256 checksum.

    ```shell
    brew install swiftlint
    ```

### Prerequisites for platform testing

- Java 21 (recommended) for Android unit tests and verification.
- Android SDK with platform 37 for `pnpm test:android` or `pnpm verify:android`.
- Xcode 27+ for `pnpm test:ios` or `pnpm verify:ios` (Swift Package Manager; CocoaPods is not needed).

### Scripts

#### `pnpm build`

Build the plugin web assets.
It will compile the TypeScript code from `src/` into ESM JavaScript in `dist/esm/`. These files are used in apps with
bundlers when your plugin is imported.

Then, Rollup will bundle the code into a single file at `dist/plugin.js`. This file is used in apps without bundlers by
including it as a script in `index.html`.

#### `pnpm docgen`

Generate plugin API documentation using [`@capacitor/docgen`](https://github.com/ionic-team/capacitor-docgen).

The generated documentation updates `docs/api.md`.

#### `pnpm verify`

Build and validate the web and native projects.

This is useful to run in CI to verify that the plugin builds for all platforms.

#### `pnpm lint` / `pnpm fmt`

Check formatting and code quality, autoformat/autofix if possible.

CI requires ESLint and SwiftLint to pass before tests and builds run.

#### `pnpm swiftlint`

Run SwiftLint with `.swiftlint.yml` in strict mode: warnings and errors both fail the command.
The configuration covers `ios/Sources`, `ios/Tests`, and `Package.swift`, excluding generated
builds, package stores, dependencies, and the example app. The command requires the SwiftLint
binary in `PATH` and fails if it is missing. To apply supported formatting fixes, run
`swiftlint lint --config .swiftlint.yml --fix`, then rerun `pnpm swiftlint`.

#### `pnpm test`

Run all unit test suites (web, Android, iOS). This requires Android and iOS toolchains. If you only have one platform
available, run the platform-specific test command instead.

#### `pnpm test:web`

Run Jest unit tests for the web implementation.

#### `pnpm test:web:coverage`

Generate local coverage for the web tests (CI uploads coverage to Codecov).

#### `pnpm test:android`

Run Android JVM unit tests (`testDebugUnitTest`). Requires Java 21 and a local Android SDK.

#### `pnpm test:android:coverage`

Run Android unit tests plus JaCoCo coverage XML generation.

#### `pnpm test:ios`

Run iOS XCTest via `xcodebuild test`. The script auto-selects a simulator; override with `IOS_SIMULATOR_ID` or
`IOS_SIMULATOR_NAME` if needed.

#### `pnpm test:ios:coverage`

Run iOS XCTest with coverage enabled and generate a Cobertura XML report.

#### `pnpm test:consumer:android` / `pnpm test:consumer:ios`

Build the plugin, pack it, and install the tarball into a fresh Capacitor app in a temporary directory, then build it
the way a consumer would: a minified Android release (R8 must keep the JS bridge method `onWebResult`) or an iOS
simulator build through Swift Package Manager (no Cordova product). Because the app lives outside the repository,
`cap sync` cannot rewrite the root `Package.swift`. Pass `--keep` to `node scripts/test-consumer-app.js` to keep the
working directory. Requires network access for `npm install`, plus JDK 21 and Android SDK 37 (Android) or Xcode 27
(iOS).

#### Example App

The example app in `example/` is used for manual validation across platforms. See [./example/README.md](./example/README.md)
for setup and run instructions.

Capacitor 9's `cap sync` rewrites every plugin's `Package.swift` to the app's local `capacitor-ios` package. Because
the example uses this plugin straight from the workspace, a sync in `example/` rewrites the repository's own
`Package.swift`. Keep that change local: restore the file with `git checkout -- Package.swift` before committing, and
run `pnpm -C example exec cap sync` again before the next example iOS build.
`test/packaging.test.ts` fails if the rewritten manifest is committed.

## Publishing

Releases run through `.github/workflows/ci.yml` after all web, Android, iOS, and example checks pass.
Open focused PRs into `dev`; promote `dev` to `main` with a release PR after its checks pass.
Conventional Commits determine the version automatically: `dev` publishes prereleases and `main`
publishes stable releases. Do not manually bump the version or publish from a local checkout.

The publish job uses npm trusted publishing (OIDC). The npm package's trusted publisher must allow
this repository and `ci.yml`; keep `id-token: write` on the job and use a current npm CLI.
Do not set `registry-url` in setup-node or add a token that overrides OIDC authentication.
`publishConfig.provenance` requests provenance for the public npm package.

The build regenerates the API reference (`docs/api.md`) before semantic-release. Release commits include
`package.json`, `pnpm-lock.yaml`, and `docs/api.md`; generated `dist/` and native build outputs stay
untracked. The `prepublishOnly` hook builds again during npm publishing. Backmerge stashes any
resulting tracked changes and merges `main` into `dev` without rewriting development history or
restoring publish-time changes onto `dev`. A pnpm patch makes the backmerge plugin check out
`origin/dev` before merging, preserving work added to dev during a release.
Run `pnpm test:release` to exercise this with temporary Git repositories and a dirty `docs/api.md`.

After a release, verify the npm version, dist-tag and provenance, matching GitHub release/tag,
release commit contents, and successful backmerge into `dev` in the publish job logs.

The `files` array in `package.json` controls the published contents. Review `npm pack --dry-run`
when changing packaged paths.
