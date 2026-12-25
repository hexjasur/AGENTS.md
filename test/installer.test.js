import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { diagnose, findShadowingClaudeFile } from '../lib/doctor.js';
import { applyPlan, hasChanges, planInstall, removeSkills, uninstall } from '../lib/installer.js';
import { MANIFEST_PATH, readManifest } from '../lib/manifest.js';
import { VERSION, compareVersions, isValidVersion } from '../lib/package-info.js';
import { hashText, sha256 } from '../lib/safe-fs.js';
import { ROOT, read, snapshot, withTempDir, writeFiles } from './helpers.js';

async function install(root, options) {
  const plan = await planInstall(root, options);
  await applyPlan(plan);
  return plan;
}
const actions = (plan) => [...new Set(plan.steps.map(({ action }) => action))];
const levels = (findings, level) => findings.filter((finding) => finding.level === level).map(({ message }) => message);

test('versions are validated and compared numerically', () => {
  assert.equal(isValidVersion('1.10.0'), true);
  assert.equal(isValidVersion('1.0'), false);
  assert.equal(isValidVersion('1.0.0; rm -rf /'), false);
  assert.ok(compareVersions('1.10.0', '1.9.0') > 0);
  assert.equal(compareVersions('2.0.0', '2.0.0'), 0);
});

test('init writes both skill folders, AGENTS.md, and a manifest, and planning writes nothing', () => withTempDir(async (root) => {
  const plan = await planInstall(root);
  assert.deepEqual(await snapshot(root), {});
  await applyPlan(plan);
  for (const target of ['.agents/skills', '.claude/skills']) {
    assert.match(await read(root, `${target}/project-context/SKILL.md`), /^---\nname: project-context/);
  }
  assert.match(await read(root, 'AGENTS.md'), /agents-md:start[\s\S]*agents-md:end/);
  const manifest = await readManifest(root);
  assert.equal(manifest.version, VERSION);
  assert.ok(Object.hasOwn(manifest.skills, 'project-context'));
}));

test('a second run changes nothing', () => withTempDir(async (root) => {
  await install(root);
  const before = await snapshot(root);
  const plan = await planInstall(root);
  assert.equal(hasChanges(plan), false);
  await applyPlan(plan);
  assert.deepEqual(await snapshot(root), before);
}));

test('--agent limits the targets, and unknown agents are refused', () => withTempDir(async (root) => {
  await install(root, { agents: ['claude'] });
  await assert.rejects(stat(path.join(root, '.agents', 'skills')), { code: 'ENOENT' });
  await stat(path.join(root, '.claude', 'skills', 'project-context'));
  await assert.rejects(planInstall(root, { agents: ['clippy'] }), /Unknown agent: clippy/);
}));

test('AGENTS.md written by the user is kept, and --append only adds to the end', () => withTempDir(async (root) => {
  const mine = '# Mine\r\n\r\nRule one.\r\n';
  await writeFiles(root, { 'AGENTS.md': mine });
  assert.equal((await install(root)).instructions.action, 'yours');
  assert.equal(await read(root, 'AGENTS.md'), mine);

  await install(root, { append: true });
  const appended = await read(root, 'AGENTS.md');
  assert.ok(appended.startsWith(mine));
  assert.doesNotMatch(appended, /[^\r]\n/, 'keeps CRLF line endings');
  assert.equal(hasChanges(await planInstall(root)), false);

  await uninstall(root);
  assert.deepEqual(await snapshot(root), { 'AGENTS.md': mine });
}));

test('update refreshes old skills and the managed block but keeps user edits', () => withTempDir(async (root) => {
  await install(root, { skills: ['repo-quality', 'git-workflow'] });
  // Simulate content from an older release: installed files that match the recorded hashes, but not this version.
  const manifest = JSON.parse(await read(root, MANIFEST_PATH));
  const old = '---\nname: repo-quality\n---\nFrom an earlier release.\n';
  for (const target of manifest.targets) {
    await rm(path.join(root, target, 'repo-quality'), { recursive: true });
    await writeFiles(root, { [`${target}/repo-quality/SKILL.md`]: old });
  }
  const { hashDirectory } = await import('../lib/safe-fs.js');
  manifest.skills['repo-quality'] = await hashDirectory(path.join(root, manifest.targets[0], 'repo-quality'));
  const instructions = `My rules.\n\n${(await read(root, 'AGENTS.md')).replace('## How to work here', '## Old heading')}\nMore of my rules.\n`;
  manifest.instructions = hashText(/<!-- agents-md:start[\s\S]*agents-md:end -->/.exec(instructions)[0]);
  await writeFiles(root, { 'AGENTS.md': instructions, [MANIFEST_PATH]: manifest, '.claude/skills/git-workflow/SKILL.md': 'edited by me' });

  const plan = await install(root, { command: 'update' });
  assert.deepEqual(actions(plan).sort(), ['current', 'keep', 'update']);
  assert.doesNotMatch(await read(root, '.agents/skills/repo-quality/SKILL.md'), /From an earlier release/);
  assert.equal(await read(root, '.claude/skills/git-workflow/SKILL.md'), 'edited by me');
  const updated = await read(root, 'AGENTS.md');
  assert.match(updated, /^My rules\.[\s\S]*## How to work here[\s\S]*More of my rules\.\n$/);
}));

test('an edited managed block is kept unless force is set', () => withTempDir(async (root) => {
  await install(root);
  const edited = (await read(root, 'AGENTS.md')).replace('### Never', '### Never ever');
  await writeFiles(root, { 'AGENTS.md': edited });
  assert.equal((await install(root)).instructions.action, 'edited');
  assert.equal(await read(root, 'AGENTS.md'), edited);
  await install(root, { force: true });
  assert.doesNotMatch(await read(root, 'AGENTS.md'), /Never ever/);
}));

test('a skill with the same name that agents-md did not install is never overwritten', () => withTempDir(async (root) => {
  await writeFiles(root, { '.claude/skills/repo-quality/SKILL.md': 'team skill' });
  await install(root);
  assert.equal(await read(root, '.claude/skills/repo-quality/SKILL.md'), 'team skill');
  await uninstall(root);
  assert.equal(await read(root, '.claude/skills/repo-quality/SKILL.md'), 'team skill');
}));

test('Git line-ending conversion does not count as an edit', () => withTempDir(async (root) => {
  await install(root, { skills: ['git-workflow'] });
  for (const [file, content] of Object.entries(await snapshot(root))) {
    if (file.endsWith('.md')) await writeFile(path.join(root, file), content.replace(/\n/g, '\r\n'));
  }
  assert.equal(hasChanges(await planInstall(root, { command: 'update' })), false);
}));

test('add installs one skill without touching AGENTS.md, and remove takes it away again', () => withTempDir(async (root) => {
  await install(root);
  const before = await snapshot(root);
  await install(root, { command: 'add', skills: ['mcp-server'] });
  assert.equal(await read(root, 'AGENTS.md'), before['AGENTS.md']);
  await stat(path.join(root, '.agents/skills/mcp-server/references/mcp-reference.md'));
  await removeSkills(root, ['mcp-server']);
  assert.deepEqual(await snapshot(root), before);
}));

test('remove keeps an edited copy unless force is set', () => withTempDir(async (root) => {
  await install(root);
  await writeFiles(root, { '.agents/skills/git-workflow/SKILL.md': 'mine' });
  const first = await removeSkills(root, ['git-workflow']);
  assert.deepEqual(first, { removed: ['.claude/skills/git-workflow'], kept: ['.agents/skills/git-workflow'] });
  await removeSkills(root, ['git-workflow'], { force: true });
  await assert.rejects(stat(path.join(root, '.agents/skills/git-workflow')), { code: 'ENOENT' });
  await assert.rejects(removeSkills(root, ['nope']), /Not installed by agents-md: nope/);
}));

test('uninstall leaves an untouched project exactly as it was, and keeps the Project section', () => withTempDir(async (root) => {
  await writeFiles(root, { 'package.json': { private: true }, '.claude/settings.json': {} });
  const before = await snapshot(root);
  await install(root);
  await uninstall(root);
  const after = await snapshot(root);
  assert.match(after['AGENTS.md'], /## Project/);
  assert.doesNotMatch(after['AGENTS.md'], /agents-md:start/);
  delete after['AGENTS.md'];
  assert.deepEqual(after, before);
}));

test('path traversal, bad manifests, damaged markers, and downgrades are refused', () => withTempDir(async (root) => {
  await assert.rejects(planInstall(root, { skills: ['../outside'] }), /Unknown skill/);
  await writeFiles(root, { [MANIFEST_PATH]: { schemaVersion: 2, version: '2.0.0', targets: ['../../etc'], skills: {}, instructions: null } });
  await assert.rejects(planInstall(root), /unexpected format/);
  await writeFiles(root, { [MANIFEST_PATH]: { schemaVersion: 2, version: '2.0.0', targets: [], skills: { '../x': 'a'.repeat(64) }, instructions: null } });
  await assert.rejects(planInstall(root), /unexpected format/);
  await writeFiles(root, { [MANIFEST_PATH]: { schemaVersion: 2, version: '999.0.0', targets: [], skills: {}, instructions: null } });
  await assert.rejects(planInstall(root), /set up by v999\.0\.0/);
  await rm(path.join(root, '.agents'), { recursive: true });
  await writeFiles(root, { 'AGENTS.md': '<!-- agents-md:start v2 -->\nno end' });
  await assert.rejects(planInstall(root), /damaged or repeated/);
}));

test('symbolic links are refused, except a .claude/skills link to .agents/skills', () => withTempDir(async (root) => {
  const outside = path.join(root, 'outside');
  const project = path.join(root, 'project');
  await mkdir(outside);
  await mkdir(project);
  await symlink(outside, path.join(project, '.agents'), 'junction');
  await assert.rejects(planInstall(project), /symbolic link/i);
  assert.deepEqual(await snapshot(outside), {});

  await rm(path.join(project, '.agents'));
  await mkdir(path.join(project, '.agents', 'skills'), { recursive: true });
  await mkdir(path.join(project, '.claude'));
  await symlink(path.join(project, '.agents', 'skills'), path.join(project, '.claude', 'skills'), 'junction');
  const plan = await install(project);
  assert.deepEqual(plan.targets, ['.agents/skills']);
}));

test('a v1 installation moves to folders that agents read, and edited skills stay', () => withTempDir(async (root) => {
  const v1 = '# AGENTS.md\n\nVersion: 1.8.0\n';
  await writeFiles(root, {
    'AGENTS.md': v1,
    '.agent/hexjasurs.agent.scheme.json': { version: '1.8.0', contentHash: sha256(v1) },
    '.agent/skills/repo-quality/SKILL.md': 'edited by me',
    '.agent/skills/own-skill/SKILL.md': 'not from this package'
  });
  await cp(path.join(ROOT, 'test', 'fixtures', 'web-seo-v1.8.0'), path.join(root, '.agent/skills/web-seo'), { recursive: true });

  assert.match(levels(await diagnose(root), 'fail').join(), /v1 files found: 1 skill in \.agent\/skills/);
  const plan = await install(root, { command: 'update' });
  assert.equal(plan.instructions.action, 'replace');
  assert.deepEqual(plan.legacyModified, ['repo-quality']);
  const files = await snapshot(root);
  assert.ok(files['.agents/skills/web-seo/SKILL.md'] && files['.claude/skills/web-seo/SKILL.md']);
  assert.equal(files['.agent/skills/web-seo/SKILL.md'], undefined);
  assert.equal(files['.agent/skills/repo-quality/SKILL.md'], 'edited by me');
  assert.equal(files['.agent/skills/own-skill/SKILL.md'], 'not from this package');
  assert.equal(files['.agent/hexjasurs.agent.scheme.json'], undefined);
  assert.deepEqual(levels(await diagnose(root), 'fail'), []);
}));

test('a v1 installation with every skill is trimmed to what the project needs', () => withTempDir(async (root) => {
  const known = Object.keys(JSON.parse(await read(ROOT, 'lib/legacy-hashes.json')));
  await writeFiles(root, Object.fromEntries(known.map((name) => [`.agent/skills/${name}/SKILL.md`, 'v1'])));
  const plan = await planInstall(root, { command: 'update' });
  assert.deepEqual(plan.names, ['project-context', 'systematic-debugging', 'repo-quality', 'git-workflow']);
  assert.ok(plan.trimmed.includes('renpy-visual-novel'));
}));

test('an edited v1 AGENTS.md is left alone', () => withTempDir(async (root) => {
  await writeFiles(root, { 'AGENTS.md': 'changed', '.agent/hexjasurs.agent.scheme.json': { version: '1.8.0', contentHash: sha256('original') } });
  assert.equal((await install(root)).instructions.action, 'edited-v1');
  assert.equal(await read(root, 'AGENTS.md'), 'changed');
}));

test('doctor reports missing skills and a CLAUDE.md that hides AGENTS.md', () => withTempDir(async (root) => {
  assert.match(levels(await diagnose(root), 'fail').join(), /not installed/);
  await install(root);
  assert.deepEqual(levels(await diagnose(root), 'fail'), []);
  await rm(path.join(root, '.claude/skills/git-workflow'), { recursive: true });
  assert.match(levels(await diagnose(root), 'fail').join(), /Missing from \.claude\/skills: git-workflow/);

  await writeFiles(root, { 'CLAUDE.md': 'Be nice.' });
  assert.equal(await findShadowingClaudeFile(root), 'CLAUDE.md');
  await writeFiles(root, { 'CLAUDE.md': 'Be nice.\n@AGENTS.md\n' });
  assert.equal(await findShadowingClaudeFile(root), null);
}));
