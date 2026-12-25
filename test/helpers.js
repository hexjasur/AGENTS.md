import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function withTempDir(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'agents-md-test-'));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** Writes { 'relative/path': 'content' | object } below root. Objects become JSON. */
export async function writeFiles(root, files) {
  for (const [name, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), typeof content === 'string' ? content : JSON.stringify(content));
  }
}

export const read = (root, file) => readFile(path.join(root, file), 'utf8');

/** Relative path to content for every file below root, for comparing a project before and after. */
export async function snapshot(root) {
  const result = {};
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const location = path.join(root, entry.name);
    if (entry.isDirectory()) {
      for (const [name, content] of Object.entries(await snapshot(location))) result[`${entry.name}/${name}`] = content;
    } else {
      result[entry.name] = await readFile(location, 'utf8');
    }
  }
  return result;
}

/** Runs the CLI. Input defaults to empty, so an unexpected prompt fails instead of hanging. */
export function runCli(cwd, args, input = '') {
  const env = { ...process.env, NO_COLOR: '1' };
  return spawnSync(process.execPath, [path.join(ROOT, 'bin', 'cli.js'), ...args], { cwd, input, env, encoding: 'utf8', timeout: 30_000 });
}
