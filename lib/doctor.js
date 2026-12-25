import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { bundledHash, estimateListingTokens, loadCatalog } from './catalog.js';
import { detectProject } from './detect.js';
import { INSTRUCTIONS_FILE, installedState, readInstructions } from './installer.js';
import { findBlock, hashBlock } from './instructions.js';
import { findLegacyInstall, LEGACY_SKILLS } from './legacy.js';
import { readManifest } from './manifest.js';
import { statOrNull } from './safe-fs.js';
import { CLAUDE_TARGET, usableTargets } from './targets.js';

const CLAUDE_FILES = ['CLAUDE.md', '.claude/CLAUDE.md', 'CLAUDE.local.md'];

/** Claude Code reads AGENTS.md on its own only when the project has no CLAUDE.md. */
export async function findShadowingClaudeFile(root) {
  const instructions = await readInstructions(root).catch(() => null);
  if (instructions === null) return null;
  const present = [];
  for (const file of CLAUDE_FILES) {
    if (!(await statOrNull(path.join(root, file)))) continue;
    const content = await readFile(path.join(root, file), 'utf8').catch(() => '');
    if (content === instructions || /(?:^|\s)@(?:\.{1,2}\/)?AGENTS\.md\b/m.test(content)) return null;
    present.push(file);
  }
  return present[0] ?? null;
}

function isIgnoredByGit(root, file) {
  return new Promise((resolve) => {
    execFile('git', ['check-ignore', '-q', file], { cwd: root, windowsHide: true }, (error) => resolve(error === null));
  });
}

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Read-only health check. Each finding is { level: 'ok' | 'warn' | 'fail', message, fix? }. */
export async function diagnose(directory) {
  const root = path.resolve(directory);
  const findings = [];
  const report = (level, message, fix) => findings.push({ level, message, ...(fix && { fix }) });
  const [manifest, legacy, catalog] = [await readManifest(root), await findLegacyInstall(root), await loadCatalog()];

  if (legacy) {
    const count = legacy.untouched.length;
    if (count > 0 || legacy.manifests.length > 0) {
      report('fail', `v1 files found: ${count > 0 ? `${plural(count, 'skill')} in ${LEGACY_SKILLS}, a folder most agents never read` : legacy.manifests.join(', ')}.`, 'agents-md update');
    }
    if (legacy.modified.length > 0) {
      report('warn', `You edited these v1 skills in ${LEGACY_SKILLS}, where most agents never look: ${legacy.modified.join(', ')}.`, 'move your changes into the new copies, then delete the old folder');
    }
  }
  if (!manifest) {
    if (!legacy) report('fail', 'agents-md is not installed here.', 'agents-md init');
    return findings;
  }

  const bundled = new Map(catalog.map((skill) => [skill.name, skill]));
  const names = Object.keys(manifest.skills);
  for (const target of await usableTargets(root, manifest.targets)) {
    const groups = { missing: [], edited: [], outdated: [] };
    for (const name of names) {
      const state = await installedState(path.join(root, target, name));
      if (state === 'missing') groups.missing.push(name);
      else if (state !== manifest.skills[name]) groups.edited.push(name);
      else if (bundled.has(name) && state !== await bundledHash(bundled.get(name))) groups.outdated.push(name);
    }
    if (groups.missing.length > 0) report('fail', `Missing from ${target}: ${groups.missing.join(', ')}.`, 'agents-md update');
    if (groups.outdated.length > 0) report('warn', `Newer versions available for ${target}: ${groups.outdated.join(', ')}.`, 'agents-md update');
    if (groups.edited.length > 0) report('ok', `Edited by you in ${target}, so updates skip them: ${groups.edited.join(', ')}.`);
    if (groups.missing.length === 0) report('ok', `${plural(names.length, 'skill')} in ${target}.`);
    if (await isIgnoredByGit(root, `${target}/x`)) report('warn', `${target} is ignored by Git, so teammates and cloud agents will not get these skills.`);
  }

  const instructions = await readInstructions(root);
  if (instructions === null) report('fail', `${INSTRUCTIONS_FILE} is missing.`, 'agents-md init');
  else {
    const block = findBlock(instructions);
    if (!block) report('ok', `${INSTRUCTIONS_FILE} is your own file; agents-md does not manage it.`);
    else if (hashBlock(block) !== manifest.instructions) report('ok', `The managed block in ${INSTRUCTIONS_FILE} was edited by you, so updates skip it.`);
    else report('ok', `${INSTRUCTIONS_FILE} is managed and unmodified.`);
    if (instructions.includes('Use the project-context skill to complete this section')) {
      report('warn', `The Project section in ${INSTRUCTIONS_FILE} is still the generated draft.`, 'ask your agent: "Use the project-context skill"');
    }
  }
  const shadow = manifest.targets.includes(CLAUDE_TARGET) ? await findShadowingClaudeFile(root) : null;
  if (shadow) report('warn', `Claude Code reads ${shadow} instead of ${INSTRUCTIONS_FILE}.`, `add a line with ${shadow.includes('/') ? '@../AGENTS.md' : '@AGENTS.md'} to ${shadow}`);

  const missing = (await detectProject(root)).skills.map(({ name }) => name).filter((name) => !names.includes(name));
  if (missing.length > 0) report('ok', `Also matches this project: ${missing.join(', ')}.`, `agents-md add ${missing.join(' ')}`);
  const tokens = estimateListingTokens(names.filter((name) => bundled.has(name)).map((name) => bundled.get(name)));
  report('ok', `Skill names and descriptions add roughly ${tokens} tokens to each session.`);
  return findings;
}
