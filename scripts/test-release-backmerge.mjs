import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

// Exercise the real plugin against a local remote, including work landing on dev
// after promotion and a tracked mutation made by prepublishOnly.
const root = mkdtempSync(join(tmpdir(), 'emoji-backmerge-'));
const remote = join(root, 'remote.git');
const cwd = join(root, 'work');
const git = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
const write = (file, contents) => writeFileSync(join(cwd, file), contents);

execFileSync('git', ['init', '--bare', '--initial-branch=main', remote]);
execFileSync('git', ['clone', remote, cwd]);
git('config', 'user.email', 'fixture@example.test');
git('config', 'user.name', 'Release fixture');
git('config', 'commit.gpgsign', 'false');
git('config', 'core.hooksPath', '/dev/null');
git('checkout', '-b', 'main');
mkdirSync(join(cwd, 'docs'));
write('docs/api.md', 'base\n');
git('add', '.');
git('commit', '-m', 'initial');
git('branch', 'dev');
git('push', 'origin', 'main', 'dev');

write('docs/api.md', 'generated release documentation\n');
git('add', '.');
git('commit', '-m', 'chore(release): fixture [skip ci]');
const release = git('rev-parse', 'HEAD');
git('push', remote, 'main');
git('checkout', 'dev');
write('new-work.txt', 'concurrent dev work\n');
git('add', '.');
git('commit', '-m', 'feat: concurrent work');
const devWork = git('rev-parse', 'HEAD');
git('push', 'origin', 'dev');
git('checkout', 'main');
write('docs/api.md', 'publish-time mutation\n');

const config = JSON.parse(readFileSync('.releaserc', 'utf8')).plugins.find(
    entry => Array.isArray(entry) && entry[0] === '@saithodev/semantic-release-backmerge',
)[1];
const plugin = await import(pathToFileURL(join(
    process.cwd(), 'node_modules/@saithodev/semantic-release-backmerge/dist/index.js',
)));
await plugin.success(config, {
    cwd,
    env: process.env,
    branch: {name: 'main'},
    options: {repositoryUrl: remote},
    logger: console,
    lastRelease: {version: '1.0.0'},
    nextRelease: {version: '1.0.1'},
});

assert.equal(git('branch', '--show-current'), 'dev');
assert.equal(git('status', '--porcelain'), '');
git('merge-base', '--is-ancestor', release, 'dev');
git('merge-base', '--is-ancestor', devWork, 'dev');
assert.equal(git('ls-remote', remote, 'refs/heads/dev').split(/\s/)[0], git('rev-parse', 'HEAD'));
assert.equal(readFileSync(join(cwd, 'new-work.txt'), 'utf8'), 'concurrent dev work\n');
assert.equal(readFileSync(join(cwd, 'docs/api.md'), 'utf8'), 'generated release documentation\n');
rmSync(root, {recursive: true, force: true});
console.log('PASS: release API docs and concurrent dev work survive backmerge; publish mutation stays stashed.');
