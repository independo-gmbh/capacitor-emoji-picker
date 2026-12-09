import { readFileSync } from 'node:fs';
import { join } from 'node:path';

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
});
