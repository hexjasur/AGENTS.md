import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { PACKAGE_ROOT } from './package-info.js';
import { assertSafeDirectory, hashDirectory, isRegularFile, sha256 } from './safe-fs.js';

const MANIFESTS = ['.agent/hexjasurs.agent.scheme.json', '.agents-md/installation.json'];
const SKILLS = '.agent/skills';

/**
 * Finds what v1 left behind. v1 wrote skills to .agent/skills, a folder most clients never read.
 * `untouched` skills match a published v1 version byte for byte, so they are safe to remove.
 */
export async function findLegacyInstall(root) {
  const known = JSON.parse(await readFile(path.join(PACKAGE_ROOT, 'lib', 'legacy-hashes.json'), 'utf8'));
  const legacy = { manifests: [], untouched: [], modified: [], instructionsHash: null };
  for (const file of MANIFESTS) {
    if (!(await assertSafeDirectory(root, path.posix.dirname(file))) || !(await isRegularFile(path.join(root, file)))) continue;
    legacy.manifests.push(file);
    try {
      legacy.instructionsHash ??= JSON.parse(await readFile(path.join(root, file), 'utf8')).contentHash ?? null;
    } catch {
      // An unreadable v1 manifest only means AGENTS.md cannot be proven untouched, so it will be kept.
    }
  }
  if (await assertSafeDirectory(root, SKILLS)) {
    for (const entry of await readdir(path.join(root, SKILLS), { withFileTypes: true })) {
      if (!entry.isDirectory() || !Object.hasOwn(known, entry.name)) continue;
      const hash = await hashDirectory(path.join(root, SKILLS, entry.name));
      legacy[known[entry.name].includes(hash) ? 'untouched' : 'modified'].push(entry.name);
    }
  }
  const count = legacy.untouched.length + legacy.modified.length;
  // v1 installed every skill unless told otherwise, so a large set says nothing about what the project needs.
  legacy.installedEverything = count >= Object.keys(known).length / 2;
  const found = legacy.manifests.length + count > 0;
  return found ? legacy : null;
}

/** v1 hashed raw bytes, so also accept the file after Git converted its line endings. */
export function isUntouchedLegacyFile(content, legacy) {
  return legacy?.instructionsHash != null
    && [content, content.replace(/\r\n/g, '\n')].some((text) => sha256(text) === legacy.instructionsHash);
}

export const LEGACY_SKILLS = SKILLS;
