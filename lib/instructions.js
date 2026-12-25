import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PACKAGE_ROOT, VERSION } from './package-info.js';
import { hashText } from './safe-fs.js';

const START = '<!-- agents-md:start';
const END = '<!-- agents-md:end -->';
const BLOCK = /<!-- agents-md:start[^\n]*-->\r?\n[\s\S]*?<!-- agents-md:end -->/;

const template = (name) => readFile(path.join(PACKAGE_ROOT, 'templates', `${name}.md`), 'utf8').then((text) => text.trim());

/** The part of AGENTS.md this package owns. Sections that do not apply to the project are left out. */
export async function renderManagedBlock(project, targets) {
  const sections = [(await template('core')).replace('{{SKILL_PATHS}}', targets.map((target) => `\`${target}/\``).join(' or '))];
  if (project.web) sections.push(await template('web'));
  if (project.typescript) sections.push(await template('typescript'));
  return [
    `${START} v${VERSION} | Managed by @hexjasur/agents-md. Put your own rules outside this block. -->`,
    sections.join('\n\n'),
    END
  ].join('\n');
}

/** A new AGENTS.md: a short project section with detected facts, then the managed block. */
export function renderNewFile(project, block) {
  const lines = ['# AGENTS.md', '', '## Project', ''];
  if (project.stack.length > 0) lines.push(`- Stack: ${project.stack.join(', ')}`);
  if (project.packageManager) lines.push(`- Package manager: ${project.packageManager}`);
  if (project.commands.length > 0) {
    lines.push('', '| Task | Command |', '| --- | --- |');
    for (const [task, command] of project.commands) lines.push(`| ${task} | \`${command}\` |`);
  }
  if (lines.at(-1) !== '') lines.push('');
  lines.push('<!-- Ask your agent: "Use the project-context skill to complete this section", then delete this line. -->');
  return `${lines.join('\n')}\n\n${block}\n`;
}

export function findBlock(content) {
  const count = content.split(START).length - 1;
  if (count === 0) return null;
  const match = BLOCK.exec(content);
  if (count > 1 || !match) {
    throw new Error('AGENTS.md has a damaged or repeated agents-md block. Keep exactly one start marker and one end marker.');
  }
  return match[0];
}

export const hashBlock = (block) => hashText(block);

const matchLineEndings = (text, content) => (/\r\n/.test(content) ? text.replace(/\r?\n/g, '\r\n') : text);

export function replaceBlock(content, block) {
  return content.replace(BLOCK, () => matchLineEndings(block, content));
}

export function appendBlock(content, block) {
  const separator = content.endsWith('\n') ? '\n' : '\n\n';
  return content + matchLineEndings(`${separator}${block}\n`, content);
}

export function removeBlock(content) {
  return content.replace(new RegExp(`(?:\\r?\\n)?${BLOCK.source}(?:\\r?\\n)?`), '');
}
