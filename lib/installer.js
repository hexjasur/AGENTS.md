import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { bundledHash, loadCatalog, resolveSkillNames } from './catalog.js';
import { detectProject } from './detect.js';
import { appendBlock, findBlock, hashBlock, removeBlock, renderManagedBlock, renderNewFile, replaceBlock } from './instructions.js';
import { findLegacyInstall, isUntouchedLegacyFile, LEGACY_SKILLS } from './legacy.js';
import { MANIFEST_PATH, readManifest, writeManifest } from './manifest.js';
import { VERSION, compareVersions } from './package-info.js';
import { hashDirectory, isRegularFile, removeIfEmpty, replaceDirectory, statOrNull, writeFileAtomic } from './safe-fs.js';
import { ALL_TARGETS, resolveTargets, usableTargets } from './targets.js';

export const INSTRUCTIONS_FILE = 'AGENTS.md';

/** Hash of an installed skill, or a state name when there is nothing this package could have written. */
export async function installedState(directory) {
  const info = await statOrNull(directory);
  if (!info) return 'missing';
  if (!info.isDirectory()) return 'foreign';
  return hashDirectory(directory).catch(() => 'foreign');
}

export async function readInstructions(root) {
  const file = path.join(root, INSTRUCTIONS_FILE);
  return (await isRegularFile(file)) ? readFile(file, 'utf8') : null;
}

async function planSkills({ root, names, targets, catalog, manifest, force }) {
  const byName = new Map(catalog.map((skill) => [skill.name, skill]));
  const steps = [];
  const recorded = { ...manifest?.skills };
  for (const name of names) {
    const skill = byName.get(name);
    const latest = await bundledHash(skill);
    let owned = false;
    for (const target of targets) {
      const state = await installedState(path.join(root, target, name));
      let action = 'keep';
      if (state === 'missing') action = 'install';
      else if (state === latest) action = 'current';
      else if (state !== 'foreign' && (state === manifest?.skills[name] || force)) action = 'update';
      owned ||= action !== 'keep';
      steps.push({ name, target, action, source: skill.path });
    }
    if (owned) recorded[name] = latest;
  }
  return { steps, recorded };
}

async function planInstructions({ root, project, targets, manifest, legacy, command, force, append }) {
  const content = await readInstructions(root);
  const block = await renderManagedBlock(project, targets);
  const write = (action, next) => ({ action, content: next, hash: hashBlock(block) });
  const leave = (action) => ({ action, hash: manifest?.instructions ?? null });

  if (content === null) return command === 'init' ? write('create', renderNewFile(project, block)) : leave('missing');
  const current = findBlock(content);
  if (current) {
    if (hashBlock(current) === hashBlock(block)) return { action: 'current', hash: hashBlock(block) };
    if (force || hashBlock(current) === manifest?.instructions) return write('update', replaceBlock(content, block));
    return leave('edited');
  }
  if (isUntouchedLegacyFile(content, legacy)) return write('replace', renderNewFile(project, block));
  if (legacy?.instructionsHash) return force ? write('replace', renderNewFile(project, block)) : leave('edited-v1');
  if (append) return write('append', appendBlock(content, block));
  return leave('yours');
}

/**
 * Works out every change without writing anything.
 * command: init (skills + AGENTS.md), add (skills only), or update (refresh what is installed).
 */
export async function planInstall(directory, { command = 'init', skills, agents, force = false, append = false } = {}) {
  const root = path.resolve(directory);
  const [catalog, manifest, project] = [await loadCatalog(), await readManifest(root), await detectProject(root)];
  const legacy = command === 'add' ? null : await findLegacyInstall(root);
  if (manifest && !force && compareVersions(manifest.version, VERSION) > 0) {
    throw new Error(`This project was set up by v${manifest.version}, but you are running v${VERSION}. Use npx -y @hexjasur/agents-md@latest, or pass --force to downgrade.`);
  }
  if (command === 'update' && !manifest && !legacy) throw new Error('Nothing to update here. Run "agents-md init" first.');

  const bundled = new Set(catalog.map(({ name }) => name));
  const installed = manifest ? Object.keys(manifest.skills) : [...legacy?.untouched ?? [], ...legacy?.modified ?? []];
  let names;
  if (skills) names = [...(command === 'add' ? [] : Object.keys(manifest?.skills ?? {})), ...resolveSkillNames(skills, catalog)];
  else if (command === 'update' && (manifest || !legacy.installedEverything)) names = installed;
  else names = [...Object.keys(manifest?.skills ?? {}), ...project.skills.map(({ name }) => name)];
  names = catalog.map(({ name }) => name).filter((name) => names.includes(name));

  const requested = agents ? resolveTargets(agents) : manifest?.targets ?? ALL_TARGETS;
  const targets = await usableTargets(root, ALL_TARGETS.filter((target) => requested.includes(target) || manifest?.targets.includes(target)));
  const { steps, recorded } = await planSkills({ root, names, targets, catalog, manifest, force });
  const instructions = command === 'add'
    ? { action: 'skip', hash: manifest?.instructions ?? null }
    : await planInstructions({ root, project, targets, manifest, legacy, command, force, append });

  const removals = [];
  if (legacy) {
    removals.push(...legacy.untouched.map((name) => `${LEGACY_SKILLS}/${name}`));
    // Keep the v1 manifest while an edited v1 AGENTS.md is still waiting for a decision.
    if (instructions.action !== 'edited-v1') removals.push(...legacy.manifests);
  }
  return {
    root,
    command,
    project,
    targets,
    names,
    catalog,
    steps,
    instructions,
    removals,
    trimmed: !manifest && !skills && legacy?.installedEverything ? installed.filter((name) => !names.includes(name)) : [],
    legacyModified: legacy?.modified ?? [],
    retired: installed.filter((name) => !bundled.has(name)),
    suggestions: project.skills.filter(({ name }) => !names.includes(name) && !Object.hasOwn(recorded, name)),
    manifest: { targets, skills: recorded, instructions: instructions.hash }
  };
}

export function hasChanges(plan) {
  return plan.removals.length > 0 || plan.instructions.content !== undefined
    || plan.steps.some(({ action }) => action === 'install' || action === 'update');
}

export async function applyPlan(plan) {
  const { root } = plan;
  await mkdir(root, { recursive: true });
  for (const { action, name, target, source } of plan.steps) {
    if (action !== 'install' && action !== 'update') continue;
    await mkdir(path.join(root, target), { recursive: true });
    await replaceDirectory(source, path.join(root, target, name));
  }
  if (plan.instructions.content !== undefined) {
    await writeFileAtomic(path.join(root, INSTRUCTIONS_FILE), plan.instructions.content);
  }
  // Written before the v1 files go away, so an interrupted run can be repeated.
  await writeManifest(root, plan.manifest);
  for (const file of plan.removals) await rm(path.join(root, file), { recursive: true, force: true });
  if (plan.removals.length > 0) {
    for (const directory of [LEGACY_SKILLS, '.agent', '.agents-md']) await removeIfEmpty(path.join(root, directory));
  }
}

/** Checks a removal request before anyone is asked to confirm it. Without names it covers every installed skill. */
export async function checkRemoval(directory, requested) {
  const manifest = await readManifest(path.resolve(directory));
  if (!manifest) throw new Error('No agents-md installation found here.');
  if (!requested) return { manifest, names: Object.keys(manifest.skills) };
  const names = [...new Set(requested.flatMap((value) => value.split(',')).map((name) => name.trim()).filter(Boolean))];
  if (names.length === 0) throw new Error('Name at least one skill to remove.');
  const unknown = names.filter((name) => !Object.hasOwn(manifest.skills, name));
  if (unknown.length > 0) throw new Error(`Not installed by agents-md: ${unknown.join(', ')}.`);
  return { manifest, names };
}

/** Removes installed skills. Copies that were edited after installation stay unless force is set. */
export async function removeSkills(directory, requested, { force = false } = {}) {
  const root = path.resolve(directory);
  const { manifest, names } = await checkRemoval(root, requested);
  const targets = await usableTargets(root, manifest.targets);
  const result = { removed: [], kept: [] };
  for (const name of names) {
    let kept = false;
    for (const target of targets) {
      const location = path.join(root, target, name);
      const state = await installedState(location);
      if (state === 'missing') continue;
      if (state === manifest.skills[name] || (force && state !== 'foreign')) {
        await rm(location, { recursive: true });
        result.removed.push(`${target}/${name}`);
      } else {
        kept = true;
        result.kept.push(`${target}/${name}`);
      }
    }
    if (!kept) delete manifest.skills[name];
  }
  await writeManifest(root, manifest);
  return result;
}

/** Removes everything this package wrote and nothing else. The project section of AGENTS.md stays. */
export async function uninstall(directory, { force = false } = {}) {
  const root = path.resolve(directory);
  const { manifest, names } = await checkRemoval(root);
  const result = names.length > 0 ? await removeSkills(root, names, { force }) : { removed: [], kept: [] };
  const content = await readInstructions(root);
  const block = content === null ? null : findBlock(content);
  if (block && (force || hashBlock(block) === manifest.instructions)) {
    const rest = removeBlock(content);
    if (rest.trim() === '') await rm(path.join(root, INSTRUCTIONS_FILE));
    else await writeFileAtomic(path.join(root, INSTRUCTIONS_FILE), rest);
    result.removed.push(`${INSTRUCTIONS_FILE} (managed block)`);
  } else if (block) {
    result.kept.push(`${INSTRUCTIONS_FILE} (managed block)`);
  }
  if (result.kept.length === 0) {
    await rm(path.join(root, MANIFEST_PATH), { force: true });
    result.removed.push(MANIFEST_PATH);
  }
  for (const target of manifest.targets) {
    if (await removeIfEmpty(path.join(root, target))) await removeIfEmpty(path.join(root, path.posix.dirname(target)));
  }
  await removeIfEmpty(path.join(root, '.agents'));
  return result;
}
