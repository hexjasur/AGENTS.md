import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { read, ROOT, runCli, snapshot, withTempDir, writeFiles } from './helpers.js';

const bundledSkills = () => readdir(path.join(ROOT, 'skills'));

test('init --yes installs without prompts and reports the next step', () => withTempDir(async (dir) => {
  const result = runCli(dir, ['init', '--yes']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Install 4 skills into \.agents\/skills and \.claude\/skills/);
  assert.match(result.stdout, /use the project-context skill/);
  assert.match(await read(dir, 'AGENTS.md'), /agents-md:start/);
  assert.match(runCli(dir, ['-y']).stdout, /Up to date/);
}));

test('the prompt accepts Enter and refuses n', () => withTempDir(async (dir) => {
  const declined = runCli(dir, [], 'n\n');
  assert.equal(declined.status, 0, declined.stderr);
  assert.match(declined.stdout, /Nothing was written/);
  assert.deepEqual(await snapshot(dir), {});
  assert.match(runCli(dir, [], '\n').stdout, /Done\./);
}));

test('without a terminal answer, init writes nothing and exits with an error', () => withTempDir(async (dir) => {
  const result = runCli(dir, ['init']);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Pass --yes/);
  assert.deepEqual(await snapshot(dir), {});
}));

test('--dry-run writes nothing', () => withTempDir(async (dir) => {
  const result = runCli(dir, ['init', '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(await snapshot(dir), {});
}));

test('--yes never changes an AGENTS.md that is already there', () => withTempDir(async (dir) => {
  await writeFiles(dir, { 'AGENTS.md': 'mine\n', 'CLAUDE.md': 'also mine\n' });
  const result = runCli(dir, ['--yes']);
  assert.equal(await read(dir, 'AGENTS.md'), 'mine\n');
  assert.match(result.stdout, /Claude Code reads CLAUDE\.md instead of AGENTS\.md/);
}));

test('an existing AGENTS.md gets the managed block only after a yes', () => withTempDir(async (dir) => {
  await writeFiles(dir, { 'AGENTS.md': 'mine\n' });
  runCli(dir, ['init'], 'y\ny\n');
  assert.match(await read(dir, 'AGENTS.md'), /^mine\n\n<!-- agents-md:start/);
}));

test('a directory argument, --skills, and --agent select what is installed', () => withTempDir(async (dir) => {
  await writeFiles(dir, { 'app/package.json': {} });
  const result = runCli(dir, ['./app', '-y', '-s', 'web-seo,web-security', '-a', 'claude']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual((await readdir(path.join(dir, 'app', '.claude', 'skills'))).sort(), ['web-security', 'web-seo']);
  assert.deepEqual((await readdir(path.join(dir, 'app'))).sort(), ['.agents', '.claude', 'AGENTS.md', 'package.json']);
  assert.deepEqual(await readdir(path.join(dir, 'app', '.agents')), ['agents-md.json']);
}));

test('--skills all installs every skill, and uninstall removes them', () => withTempDir(async (dir) => {
  assert.equal(runCli(dir, ['-y', '--skills=all']).status, 0);
  assert.deepEqual(await readdir(path.join(dir, '.agents', 'skills')), await bundledSkills());
  assert.equal(runCli(dir, ['doctor']).status, 0);
  assert.equal(runCli(dir, ['uninstall', '-y']).status, 0);
  assert.deepEqual(Object.keys(await snapshot(dir)), ['AGENTS.md']);
}));

test('add, remove, and doctor work together', () => withTempDir(async (dir) => {
  assert.equal(runCli(dir, ['doctor']).status, 1);
  runCli(dir, ['-y']);
  assert.equal(runCli(dir, ['add', 'mcp-server', '-y']).status, 0);
  assert.match(runCli(dir, ['doctor']).stdout, /5 skills in \.claude\/skills/);
  assert.match(runCli(dir, ['remove', 'mcp-server'], '\n').stdout, /Nothing was removed/);
  assert.equal(runCli(dir, ['remove', 'mcp-server', '-y']).status, 0);
  assert.match(runCli(dir, ['doctor']).stdout, /4 skills in \.claude\/skills/);
}));

test('mistakes are reported before anything is asked or written', () => withTempDir(async (dir) => {
  const cases = [
    [['bogus'], /Unknown command or missing directory: bogus/],
    [['add'], /needs at least one skill name/],
    [['add', 'nope'], /Unknown skill: nope/],
    [['add', '../../etc'], /Unknown skill/],
    [['init', 'a', 'b'], /Too many arguments/],
    [['--wat'], /Unknown option/],
    [['list', '--force'], /--force does not apply to list/],
    [['init', '-a', 'clippy'], /Unknown agent: clippy/],
    [['update'], /Nothing to update/],
    [['remove', 'web-seo'], /No agents-md installation/],
    [['uninstall'], /No agents-md installation/]
  ];
  for (const [args, message] of cases) {
    const result = runCli(dir, args);
    assert.equal(result.status, 1, args.join(' '));
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stderr, /\n\s+at /, 'no stack trace');
  }
  assert.deepEqual(await snapshot(dir), {});
}));

test('the home directory is refused', () => withTempDir(async (dir) => {
  const { spawnSync } = await import('node:child_process');
  const env = { ...process.env, HOME: dir, USERPROFILE: dir };
  const result = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'cli.js'), '-y'], { cwd: dir, env, input: '', encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /home directory/);
}));

test('help, version, and list describe the package', async () => {
  const { version } = JSON.parse(await read(ROOT, 'package.json'));
  assert.equal(runCli(ROOT, ['--version']).stdout.trim(), version);
  const help = runCli(ROOT, ['--help']).stdout;
  for (const command of ['init', 'add', 'remove', 'update', 'list', 'doctor', 'lint', 'uninstall']) assert.match(help, new RegExp(`^  ${command} `, 'm'));
  const list = runCli(ROOT, ['list']).stdout;
  for (const skill of await bundledSkills()) assert.ok(list.includes(`  ${skill} `), skill);
  assert.equal(runCli(ROOT, ['--list-skills']).stdout, list, 'the v1 flag still works');
});

test('lint passes on the bundled skills and fails on a broken one', () => withTempDir(async (dir) => {
  assert.equal(runCli(ROOT, ['lint']).status, 0);
  await writeFiles(dir, { 'skills/broken/SKILL.md': 'no frontmatter' });
  const result = runCli(dir, ['lint']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /must start with YAML frontmatter/);
}));
