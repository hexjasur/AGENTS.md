import { realpath } from 'node:fs/promises';
import path from 'node:path';
import { assertSafeDirectory, statOrNull } from './safe-fs.js';

export const SHARED_TARGET = '.agents/skills';
export const CLAUDE_TARGET = '.claude/skills';
export const ALL_TARGETS = [SHARED_TARGET, CLAUDE_TARGET];

/** Where each client looks for project skills, according to its own documentation. */
export const AGENTS = {
  claude: CLAUDE_TARGET,
  codex: SHARED_TARGET,
  cursor: SHARED_TARGET,
  copilot: SHARED_TARGET,
  gemini: SHARED_TARGET,
  antigravity: SHARED_TARGET,
  other: SHARED_TARGET
};

export function resolveTargets(agents) {
  const names = [...new Set(agents.flatMap((value) => value.split(',')).map((name) => name.trim().toLowerCase()).filter(Boolean))];
  if (names.length === 0) throw new Error(`--agent needs a value: all, ${Object.keys(AGENTS).join(', ')}.`);
  if (names.includes('all')) return ALL_TARGETS;
  const unknown = names.filter((name) => !Object.hasOwn(AGENTS, name));
  if (unknown.length > 0) {
    throw new Error(`Unknown agent: ${unknown.join(', ')}. Choose from all, ${Object.keys(AGENTS).join(', ')}. Use "other" for any client that reads ${SHARED_TARGET}.`);
  }
  return ALL_TARGETS.filter((target) => names.some((name) => AGENTS[name] === target));
}

/**
 * Drops .claude/skills when it is a link to .agents/skills, a common hand-made setup where one copy serves both.
 * Every other symbolic link in a target path is refused.
 */
export async function usableTargets(root, targets) {
  const usable = [];
  for (const target of targets) {
    const info = await statOrNull(path.join(root, target));
    if (target === CLAUDE_TARGET && targets.includes(SHARED_TARGET) && info?.isSymbolicLink()) {
      const [link, shared] = await Promise.all([target, SHARED_TARGET].map((item) => realpath(path.join(root, item)).catch(() => null)));
      if (link !== null && link === shared) continue;
    }
    await assertSafeDirectory(root, target);
    usable.push(target);
  }
  return usable;
}
