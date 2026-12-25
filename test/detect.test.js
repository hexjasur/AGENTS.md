import test from 'node:test';
import assert from 'node:assert/strict';
import { detectProject } from '../lib/detect.js';
import { loadCatalog } from '../lib/catalog.js';
import { withTempDir, writeFiles } from './helpers.js';

const ALWAYS = ['project-context', 'repo-quality', 'systematic-debugging', 'git-workflow'];

const detect = (files) => withTempDir(async (root) => {
  await writeFiles(root, files);
  const project = await detectProject(root);
  return { ...project, names: project.skills.map(({ name }) => name) };
});

test('an empty project gets only the general skills', async () => {
  const project = await detect({});
  assert.deepEqual(project.names, ALWAYS);
  assert.deepEqual(project.commands, []);
  assert.equal(project.packageManager, undefined);
});

test('a Next.js project gets web, server, and database skills with real commands', async () => {
  const project = await detect({
    'package.json': {
      private: true,
      scripts: { dev: 'next dev', build: 'next build', test: 'vitest run' },
      dependencies: { next: '16', react: '19', pg: '8' },
      devDependencies: { typescript: '7', vitest: '5' }
    },
    'pnpm-lock.yaml': ''
  });
  for (const name of ['nextjs-app-router', 'react-typescript', 'web-security', 'postgres-database', 'testing-web', 'web-seo']) {
    assert.ok(project.names.includes(name), name);
  }
  for (const name of ['tauri-best-practices', 'renpy-visual-novel', 'python-best-practices', 'npm-package-publishing']) {
    assert.ok(!project.names.includes(name), name);
  }
  assert.deepEqual(project.commands, [
    ['Install', 'pnpm install'], ['Develop', 'pnpm run dev'], ['Build', 'pnpm run build'], ['Test', 'pnpm run test']
  ]);
});

test('a Tauri app is found in src-tauri and is not treated as a public website', async () => {
  const project = await detect({
    'index.html': '<!doctype html>',
    'package.json': { private: true, dependencies: { react: '19', '@tauri-apps/api': '2' } },
    'src-tauri/tauri.conf.json': {},
    'src-tauri/Cargo.toml': '[dependencies]\ntauri = "2"\nrusqlite = "0.40"\ntauri-plugin-updater = "2"\n'
  });
  for (const name of ['tauri-best-practices', 'rust-best-practices', 'tauri-auto-update', 'local-data-sqlite', 'react-typescript']) {
    assert.ok(project.names.includes(name), name);
  }
  assert.ok(!project.names.includes('web-seo'));
  assert.ok(project.commands.some(([, command]) => command === 'cargo test --manifest-path src-tauri/Cargo.toml'));
});

test('Python projects are read from pyproject.toml and match whole package names', async () => {
  const project = await detect({
    'pyproject.toml': '[project]\ndependencies = ["fastapi>=0.1", "numpy", "openai-whisper"]\n[dependency-groups]\ndev = ["pytest"]\n',
    'uv.lock': ''
  });
  assert.ok(project.names.includes('python-best-practices'));
  assert.ok(project.names.includes('numerical-methods'));
  assert.ok(project.names.includes('web-security'));
  assert.ok(!project.names.includes('llm-agent-integration'), 'openai-whisper is not openai');
  assert.ok(!project.names.includes('mcp-server'));
  assert.ok(project.commands.some(([, command]) => command === 'uv run pytest'));
});

test("Ren'Py, workflows, published packages, and skill repositories are recognized", async () => {
  const project = await detect({
    'game/script.rpy': '',
    '.github/workflows/ci.yml': '',
    'package.json': { name: 'tool', bin: 'cli.js' },
    'skills/example/SKILL.md': ''
  });
  for (const name of ['renpy-visual-novel', 'github-actions', 'npm-package-publishing', 'skill-authoring']) {
    assert.ok(project.names.includes(name), name);
  }
});

test('dependencies, build output, and broken manifests are ignored', async () => {
  const project = await detect({
    'package.json': '{ not json',
    'node_modules/next/package.json': { dependencies: { next: '16' } },
    'target/debug/Cargo.toml': '[dependencies]\ntauri = "2"\n'
  });
  assert.deepEqual(project.names, ALWAYS);
});

test('every skill that detection can recommend exists in the catalog', async () => {
  const known = new Set((await loadCatalog()).map(({ name }) => name));
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../lib/detect.js', import.meta.url), 'utf8');
  const calls = [...source.matchAll(/recommend\(([^;]*)\);/g)].flatMap(([, list]) => [...list.matchAll(/'([a-z0-9]+(?:-[a-z0-9]+)+)'/g)].map(([, name]) => name));
  assert.ok(calls.length > 25);
  for (const name of calls) assert.ok(known.has(name), `${name} is recommended but not bundled`);
});
