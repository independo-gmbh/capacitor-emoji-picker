import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { EMOJI_PICKER_LOCALES } from '../src/core/emoji-locale';

const root = join(__dirname, '..');
const read = (file: string): string => readFileSync(join(root, file), 'utf8');

describe('published package manifests', () => {
    // `cap sync` in example/ rewrites this file to a local `capacitor-ios` symlink, because the
    // example consumes the plugin from the workspace. That rewritten form must never be published.
    it('Package.swift depends on the source-based Capacitor package by URL', () => {
        const manifest = read('Package.swift');
        expect(manifest).toContain('.package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")');
        expect(manifest).toContain('.product(name: "Capacitor", package: "capacitor")');
        expect(manifest).not.toContain('symlinks');
        expect(manifest).not.toContain('Cordova');
    });

    it('ships the Android consumer R8 rules', () => {
        const files: string[] = JSON.parse(read('package.json')).files;
        expect(files).toContain('android/proguard-rules.pro');
        expect(read('android/build.gradle')).toContain('consumerProguardFiles "proguard-rules.pro"');
    });

    it('package.json exports the root, the locale modules and package.json', () => {
        const manifest = JSON.parse(read('package.json'));
        expect(manifest.exports).toEqual({
            '.': {
                types: './dist/esm/index.d.ts',
                import: './dist/esm/index.js',
                require: './dist/plugin.cjs.js',
            },
            // `default` lets CommonJS resolvers such as Jest find the module (their own transform
            // config then handles its ESM syntax).
            './locales/*': {
                types: './dist/esm/platform/web/locales/*.d.ts',
                import: './dist/esm/platform/web/locales/*.js',
                default: './dist/esm/platform/web/locales/*.js',
            },
            // The Capacitor CLI resolves `<plugin>/package.json` to find the native projects.
            './package.json': './package.json',
        });
        // TypeScript `moduleResolution: node10` ignores `exports`.
        expect(manifest.typesVersions).toEqual({ '*': { 'locales/*': ['dist/esm/platform/web/locales/*.d.ts'] } });
    });

    it('has a locale module for every locale code', () => {
        for (const locale of EMOJI_PICKER_LOCALES) {
            expect(existsSync(join(root, 'src/platform/web/locales', `${locale}.ts`))).toBe(true);
        }
    });
});
