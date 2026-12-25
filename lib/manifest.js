import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { VERSION, isValidVersion } from './package-info.js';
import { assertSafeDirectory, isRegularFile, writeFileAtomic } from './safe-fs.js';
import { ALL_TARGETS } from './targets.js';

export const MANIFEST_PATH = '.agents/agents-md.json';
const HASH = /^[a-f0-9]{64}$/;
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isValidManifest(value) {
  return value !== null && typeof value === 'object'
    && value.schemaVersion === 2
    && isValidVersion(value.version)
    && Array.isArray(value.targets) && value.targets.every((target) => ALL_TARGETS.includes(target))
    && value.skills !== null && typeof value.skills === 'object' && !Array.isArray(value.skills)
    && Object.entries(value.skills).every(([name, hash]) => SKILL_NAME.test(name) && HASH.test(hash))
    && (value.instructions === null || HASH.test(value.instructions));
}

export async function readManifest(root) {
  const file = path.join(root, MANIFEST_PATH);
  if (!(await assertSafeDirectory(root, '.agents')) || !(await isRegularFile(file))) return null;
  let value;
  try {
    value = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`${MANIFEST_PATH} is not valid JSON. Restore it from Git, or delete it and run init again.`, { cause: error });
  }
  if (!isValidManifest(value)) {
    throw new Error(`${MANIFEST_PATH} has an unexpected format. Restore it from Git, or delete it and run init again.`);
  }
  return value;
}

export async function writeManifest(root, { targets, skills, instructions }) {
  const file = path.join(root, MANIFEST_PATH);
  await mkdir(path.dirname(file), { recursive: true });
  const sorted = Object.fromEntries(Object.entries(skills).sort(([a], [b]) => (a < b ? -1 : 1)));
  await writeFileAtomic(file, `${JSON.stringify({ schemaVersion: 2, version: VERSION, targets, skills: sorted, instructions }, null, 2)}\n`);
}
