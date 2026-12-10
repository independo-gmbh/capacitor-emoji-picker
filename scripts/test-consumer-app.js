/**
 * Smoke-tests the packed npm artifact in a fresh Capacitor app, outside the repository.
 *
 * Usage: node scripts/test-consumer-app.js <android|ios> [--keep]
 *
 * Packs the plugin (run `pnpm run build` first), creates an app in a temporary directory from the
 * example's web sources, installs the tarball with npm, adds the platform, runs `cap sync`, and
 * type-checks the package entry points under TypeScript's `node10` and `bundler` resolution, and
 * builds it the way a consumer would:
 *   - android: a minified release build; R8 must keep the JS bridge method `onWebResult`.
 *   - ios: a simulator build through Swift Package Manager, without the Cordova product.
 * Working outside the repository keeps `cap sync` from rewriting the root `Package.swift`; the
 * script fails if that file changed anyway.
 */
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const EXAMPLE = path.join(ROOT, 'example');
const BRIDGE_SEED =
    'app.independo.capacitoremojipicker.EmojiPickerWebBridgeInterface: void onWebResult(java.lang.String,java.lang.String,java.lang.String)';

function run(command, args, options = {}) {
    // eslint-disable-next-line no-console
    console.log(`\n$ ${command} ${args.join(' ')}${options.cwd ? `  (in ${options.cwd})` : ''}`);
    const result = spawnSync(command, args, {stdio: 'inherit', ...options});
    if (result.status !== 0) {
        throw new Error(`\`${command} ${args.join(' ')}\` failed with exit code ${result.status ?? result.error}`);
    }
}

function capture(command, args, options = {}) {
    const result = spawnSync(command, args, {encoding: 'utf8', ...options});
    if (result.status !== 0) {
        throw new Error(`\`${command} ${args.join(' ')}\` failed: ${result.stderr || result.error}`);
    }
    return result.stdout.trim();
}

function installedVersion(name, from) {
    return require(require.resolve(`${name}/package.json`, {paths: [from]})).version;
}

/** Exact versions of the Capacitor packages and Vite the repository itself develops against. */
function resolveVersions() {
    return {
        '@capacitor/android': installedVersion('@capacitor/android', ROOT),
        '@capacitor/core': installedVersion('@capacitor/core', ROOT),
        '@capacitor/ios': installedVersion('@capacitor/ios', ROOT),
        '@capacitor/cli': installedVersion('@capacitor/cli', EXAMPLE),
        typescript: installedVersion('typescript', ROOT),
        vite: installedVersion('vite', EXAMPLE),
    };
}

function buildAppPackageJson(versions, tarball) {
    return {
        name: 'emoji-picker-consumer-smoke-test',
        private: true,
        version: '0.0.0',
        dependencies: {
            '@capacitor/android': versions['@capacitor/android'],
            '@capacitor/core': versions['@capacitor/core'],
            '@capacitor/ios': versions['@capacitor/ios'],
            '@independo/capacitor-emoji-picker': `file:${tarball}`,
        },
        devDependencies: {
            '@capacitor/cli': versions['@capacitor/cli'],
            typescript: versions.typescript,
            vite: versions.vite,
        },
    };
}

/** Throws unless R8's seeds list keeps the bridge method under its original name. */
function assertBridgeKept(seeds) {
    if (!seeds.split('\n').some((line) => line.trim() === BRIDGE_SEED)) {
        throw new Error(`R8 did not keep the JS bridge method. Expected this line in seeds.txt:\n  ${BRIDGE_SEED}`);
    }
}

/** Throws if the generated CapApp-SPM manifest is missing the plugin or pulls in Cordova. */
function assertSpmManifest(manifest) {
    if (!manifest.includes('.product(name: "IndependoCapacitorEmojiPicker"')) {
        throw new Error('CapApp-SPM/Package.swift does not depend on IndependoCapacitorEmojiPicker.');
    }
    if (manifest.includes('Cordova')) {
        throw new Error('CapApp-SPM/Package.swift pulls in the Cordova product.');
    }
}

/** Type-checks the root and a locale subpath the way consumer TypeScript projects resolve them. */
const TYPES_CHECK_SOURCE = `import { EmojiPicker, ErrorCodes, registerEmojiLocale } from '@independo/capacitor-emoji-picker';
import ptLocale from '@independo/capacitor-emoji-picker/locales/pt';

registerEmojiLocale(ptLocale);
const code: 'pt' = ptLocale.locale;
void EmojiPicker.present({ locale: code });
void ErrorCodes.WEB_UNAVAILABLE;
`;

function checkConsumerTypes(app) {
    fs.writeFileSync(path.join(app, 'types-check.ts'), TYPES_CHECK_SOURCE);
    const common = ['tsc', '--noEmit', '--strict', '--target', 'es2022', '--lib', 'es2022,dom', 'types-check.ts'];
    // `node10` ignores the exports map and relies on `types` and `typesVersions`. TypeScript 6
    // deprecates it, but projects on TypeScript 5 still use it.
    run('npx', [...common, '--moduleResolution', 'node10', '--module', 'commonjs', '--ignoreDeprecations', '6.0'], {cwd: app});
    run('npx', [...common, '--moduleResolution', 'bundler', '--module', 'esnext'], {cwd: app});
}

function java21Env() {
    if (process.platform !== 'darwin') {
        return process.env;
    }
    const result = spawnSync('/usr/libexec/java_home', ['-v', '21'], {encoding: 'utf8'});
    const javaHome = `${result.stdout || ''}`.trim();
    if (result.status !== 0 || !javaHome) {
        return process.env;
    }
    return {...process.env, JAVA_HOME: javaHome, PATH: `${path.join(javaHome, 'bin')}${path.delimiter}${process.env.PATH}`};
}

function createApp(work) {
    if (!fs.existsSync(path.join(ROOT, 'dist', 'esm', 'index.js'))) {
        throw new Error('dist/ is missing. Run `pnpm run build` first.');
    }
    const packDir = path.join(work, 'pack');
    fs.mkdirSync(packDir);
    run('pnpm', ['pack', '--pack-destination', packDir], {cwd: ROOT});
    const tarball = path.join(packDir, fs.readdirSync(packDir).find((file) => file.endsWith('.tgz')));

    const app = path.join(work, 'app');
    fs.mkdirSync(app);
    fs.cpSync(path.join(EXAMPLE, 'src'), path.join(app, 'src'), {recursive: true});
    fs.copyFileSync(path.join(EXAMPLE, 'vite.config.ts'), path.join(app, 'vite.config.ts'));
    fs.writeFileSync(
        path.join(app, 'capacitor.config.json'),
        `${JSON.stringify({appId: 'app.independo.emojipicker.consumer', appName: 'Emoji Picker Consumer', webDir: 'dist'}, null, 2)}\n`,
    );
    fs.writeFileSync(path.join(app, 'package.json'), `${JSON.stringify(buildAppPackageJson(resolveVersions(), tarball), null, 2)}\n`);

    run('npm', ['install', '--no-audit', '--no-fund'], {cwd: app});
    checkConsumerTypes(app);
    run('npx', ['vite', 'build'], {cwd: app});
    return app;
}

function testAndroid(app) {
    run('npx', ['cap', 'add', 'android'], {cwd: app});
    run('npx', ['cap', 'sync', 'android'], {cwd: app});
    run('./gradlew', ['assembleRelease'], {cwd: path.join(app, 'android'), env: java21Env()});
    const seeds = fs.readFileSync(path.join(app, 'android/app/build/outputs/mapping/release/seeds.txt'), 'utf8');
    assertBridgeKept(seeds);
}

function testIos(app, work) {
    run('npx', ['cap', 'add', 'ios'], {cwd: app});
    run('npx', ['cap', 'sync', 'ios'], {cwd: app});
    assertSpmManifest(fs.readFileSync(path.join(app, 'ios/App/CapApp-SPM/Package.swift'), 'utf8'));
    run('xcodebuild', [
        '-project', path.join(app, 'ios/App/App.xcodeproj'),
        '-scheme', 'App',
        '-destination', 'generic/platform=iOS Simulator',
        '-derivedDataPath', path.join(work, 'DerivedData'),
        'CODE_SIGNING_ALLOWED=NO',
        'build',
    ]);
}

function main() {
    const platform = process.argv[2];
    const keep = process.argv.includes('--keep');
    if (platform !== 'android' && platform !== 'ios') {
        // eslint-disable-next-line no-console
        console.error('Usage: node scripts/test-consumer-app.js <android|ios> [--keep]');
        process.exit(2);
    }

    const manifestBefore = capture('git', ['hash-object', 'Package.swift'], {cwd: ROOT});
    const work = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'emoji-picker-consumer-'));
    try {
        const app = createApp(work);
        if (platform === 'android') {
            testAndroid(app);
        } else {
            testIos(app, work);
        }
        if (capture('git', ['hash-object', 'Package.swift'], {cwd: ROOT}) !== manifestBefore) {
            throw new Error('The repository Package.swift changed during the consumer test.');
        }
        // eslint-disable-next-line no-console
        console.log(`\nConsumer app smoke test passed (${platform}).`);
    } finally {
        if (keep) {
            // eslint-disable-next-line no-console
            console.log(`Kept working directory: ${work}`);
        } else {
            fs.rmSync(work, {recursive: true, force: true});
        }
    }
}

if (require.main === module) {
    try {
        main();
    } catch (error) {
        // eslint-disable-next-line no-console
        console.error(`\n${error.message}`);
        process.exit(1);
    }
}

module.exports = {assertBridgeKept, assertSpmManifest, buildAppPackageJson};
