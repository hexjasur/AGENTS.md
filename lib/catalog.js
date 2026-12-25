import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getFrontmatter } from './lint.js';
import { PACKAGE_ROOT } from './package-info.js';
import { hashDirectory } from './safe-fs.js';

export const SKILLS_ROOT = path.join(PACKAGE_ROOT, 'skills');

/** Categories and one-line summaries, in display order. `description` is what agents see. */
export async function loadCatalog() {
  const { categories } = JSON.parse(await readFile(path.join(PACKAGE_ROOT, 'catalog.json'), 'utf8'));
  const skills = [];
  for (const [category, entries] of Object.entries(categories)) {
    for (const [name, summary] of Object.entries(entries)) {
      const file = path.join(SKILLS_ROOT, name, 'SKILL.md');
      const { fields } = getFrontmatter(await readFile(file, 'utf8'), file);
      skills.push({ name, category, summary, description: fields.get('description') ?? '', path: path.join(SKILLS_ROOT, name) });
    }
  }
  return skills;
}

export function bundledHash(skill) {
  return hashDirectory(skill.path);
}

/** Rough size of the text every session pays for: skill names and descriptions at ~4 characters per token. */
export function estimateListingTokens(skills) {
  return Math.round(skills.reduce((total, { name, description }) => total + name.length + description.length, 0) / 4);
}

export function resolveSkillNames(requested, catalog) {
  const names = [...new Set(requested.flatMap((value) => value.split(',')).map((name) => name.trim()).filter(Boolean))];
  if (names.length === 0) throw new Error('Name at least one skill, or use "all". Run "agents-md list" to see them.');
  if (names.includes('all')) return catalog.map(({ name }) => name);
  const known = new Set(catalog.map(({ name }) => name));
  const unknown = names.filter((name) => !known.has(name));
  if (unknown.length > 0) {
    throw new Error(`Unknown skill${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}. Run "agents-md list" to see them.`);
  }
  return names;
}
