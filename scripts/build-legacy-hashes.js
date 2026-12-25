#!/usr/bin/env node
// Records the hash of every skill version shipped by v1, read from git history.
// The v2 installer uses the list to tell an untouched v1 skill from one the user edited.
// v1 is closed, so this only needs to run again if the hash format changes.
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PACKAGE_ROOT } from '../lib/package-info.js';
import { hashDirectory } from '../lib/safe-fs.js';

const LAST_V1_COMMIT = 'ae6a41b';
const git = (...args) => execFileSync('git', args, { cwd: PACKAGE_ROOT, maxBuffer: 1 << 26 });

const trees = new Map();
for (const commit of git('log', '--format=%H', LAST_V1_COMMIT, '--', 'skills').toString().trim().split('\n')) {
  for (const line of git('ls-tree', commit, 'skills/').toString().trim().split('\n').filter(Boolean)) {
    const [, type, tree, file] = /^\d+ (\w+) (\w+)\t(.+)$/.exec(line);
    if (type === 'tree') trees.set(tree, path.basename(file));
  }
}

const workspace = await mkdtemp(path.join(os.tmpdir(), 'agents-md-legacy-'));
const hashes = {};
try {
  for (const [tree, name] of trees) {
    const directory = path.join(workspace, tree);
    for (const line of git('ls-tree', '-r', tree).toString().trim().split('\n')) {
      const [, blob, file] = /^\d+ blob (\w+)\t(.+)$/.exec(line);
      await mkdir(path.dirname(path.join(directory, file)), { recursive: true });
      await writeFile(path.join(directory, file), git('cat-file', 'blob', blob));
    }
    (hashes[name] ??= new Set()).add(await hashDirectory(directory));
  }
} finally {
  await rm(workspace, { recursive: true, force: true });
}

const sorted = Object.fromEntries(Object.keys(hashes).sort().map((name) => [name, [...hashes[name]].sort()]));
await writeFile(path.join(PACKAGE_ROOT, 'lib', 'legacy-hashes.json'), `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`Recorded ${trees.size} version(s) of ${Object.keys(sorted).length} skill(s).`);
