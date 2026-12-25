#!/usr/bin/env node
// Writes the skill table in README.md from catalog.json. With --check it only reports whether the table is current.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadCatalog } from '../lib/catalog.js';
import { PACKAGE_ROOT } from '../lib/package-info.js';

const README = path.join(PACKAGE_ROOT, 'README.md');
const SECTION = /(<!-- skills:start -->\n)[\s\S]*?(<!-- skills:end -->)/;

const groups = new Map();
for (const skill of await loadCatalog()) groups.set(skill.category, [...groups.get(skill.category) ?? [], skill]);
const table = [...groups].map(([category, skills]) => [
  `### ${category}`,
  '',
  '| Skill | What it covers |',
  '| --- | --- |',
  ...skills.map(({ name, summary }) => `| [\`${name}\`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/${name}/SKILL.md) | ${summary} |`),
  ''
].join('\n')).join('\n');

const current = await readFile(README, 'utf8');
if (!SECTION.test(current)) throw new Error('README.md needs <!-- skills:start --> and <!-- skills:end --> markers.');
const next = current.replace(SECTION, (match, start, end) => `${start}\n${table}\n${end}`);

if (next === current) console.log('README.md is current.');
else if (process.argv.includes('--check')) {
  console.error('README.md is out of date. Run: npm run sync');
  process.exitCode = 1;
} else {
  await writeFile(README, next);
  console.log('Updated README.md.');
}
