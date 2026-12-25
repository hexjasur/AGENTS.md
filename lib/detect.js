import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const MAX_DEPTH = 3;
const MAX_ENTRIES = 5000;
const SKIPPED_DIRECTORIES = new Set([
  'node_modules', 'bower_components', 'vendor', 'target', 'dist', 'build', 'out', 'coverage', 'venv', '__pycache__',
  'examples', 'fixtures', '__fixtures__', 'templates'
]);
const LOCKFILES = [
  ['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lock', 'bun'], ['bun.lockb', 'bun'], ['package-lock.json', 'npm']
];
const SCRIPT_TASKS = [
  ['Develop', ['dev', 'start']],
  ['Build', ['build']],
  ['Test', ['test', 'test:unit']],
  ['End-to-end test', ['test:e2e', 'e2e']],
  ['Lint', ['lint', 'check']],
  ['Typecheck', ['typecheck', 'type-check', 'check-types', 'tsc']],
  ['Format', ['format', 'fmt']],
  ['Verify everything', ['verify', 'ci']]
];

/** Repository-relative POSIX paths, a few levels deep. Dependencies and build output are skipped. */
async function listProjectFiles(root) {
  const files = [];
  const queue = [['', 0]];
  let seen = 0;
  while (queue.length > 0 && seen < MAX_ENTRIES) {
    const [relative, depth] = queue.shift();
    let entries;
    try {
      entries = await readdir(path.join(root, relative), { withFileTypes: true });
    } catch (error) {
      if (['ENOENT', 'EACCES', 'EPERM', 'ENOTDIR'].includes(error.code)) continue;
      throw error;
    }
    for (const entry of entries) {
      seen += 1;
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isFile()) files.push(child);
      else if (entry.isDirectory() && depth < MAX_DEPTH && !SKIPPED_DIRECTORIES.has(entry.name)
        && (!entry.name.startsWith('.') || entry.name === '.github')) queue.push([child, depth + 1]);
    }
  }
  return files;
}

async function readText(root, file) {
  try {
    return await readFile(path.join(root, file), 'utf8');
  } catch {
    return '';
  }
}

async function readJson(root, file) {
  try {
    const value = JSON.parse((await readText(root, file)).replace(/^\uFEFF/, ''));
    return value !== null && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

const baseName = (file) => file.slice(file.lastIndexOf('/') + 1);

function detectPackageManager(files, manifest) {
  const declared = /^(npm|pnpm|yarn|bun)@/.exec(manifest.packageManager ?? '')?.[1];
  return declared ?? LOCKFILES.find(([lockfile]) => files.includes(lockfile))?.[1] ?? 'npm';
}

function detectCommands(files, manifest, packageManager, python) {
  const commands = [];
  const scripts = manifest.scripts ?? {};
  if (files.includes('package.json')) {
    commands.push(['Install', `${packageManager} install`]);
    for (const [task, names] of SCRIPT_TASKS) {
      const name = names.find((candidate) => typeof scripts[candidate] === 'string');
      if (name) commands.push([task, `${packageManager} run ${name}`]);
    }
  }
  const cargo = files.filter((file) => baseName(file) === 'Cargo.toml').sort((a, b) => a.length - b.length)[0];
  if (cargo) {
    const flag = cargo === 'Cargo.toml' ? '' : ` --manifest-path ${cargo}`;
    if (/^[\w./-]+$/.test(cargo)) {
      commands.push(['Rust tests', `cargo test${flag}`], ['Rust lint', `cargo clippy${flag} --all-targets -- -D warnings`]);
    }
  }
  if (files.includes('uv.lock')) {
    commands.push(['Python setup', 'uv sync']);
    if (/\bpytest\b/.test(python)) commands.push(['Python tests', 'uv run pytest']);
  }
  return commands;
}

/**
 * Reads manifests and file names, never source code, and returns what the project uses:
 * stack labels, verified commands, and the bundled skills that match with the reason for each.
 */
export async function detectProject(root) {
  const files = await listProjectFiles(root);
  const named = (name) => files.filter((file) => baseName(file) === name);
  const has = (pattern) => files.some((file) => pattern.test(file));

  const manifest = files.includes('package.json') ? await readJson(root, 'package.json') : {};
  const dependencies = new Set();
  for (const file of named('package.json')) {
    const pkg = file === 'package.json' ? manifest : await readJson(root, file);
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
      for (const name of Object.keys(pkg[field] ?? {})) dependencies.add(name);
    }
  }
  const joined = async (matches) => (await Promise.all(matches.map((file) => readText(root, file)))).join('\n');
  const cargo = await joined(named('Cargo.toml'));
  const python = await joined(files.filter((file) => /(?:^|\/)(?:pyproject\.toml|requirements[\w.-]*\.txt|setup\.cfg)$/.test(file)));

  const dep = (...names) => names.find((name) => dependencies.has(name));
  const depLike = (pattern) => [...dependencies].find((name) => pattern.test(name));
  const crate = (...names) => names.find((name) => new RegExp(`^\\s*(?:${name}\\s*=|\\[(?:.*\\.)?dependencies\\.${name}\\])`, 'm').test(cargo));
  const pypi = (...names) => names.find((name) => new RegExp(`(?:^|["'\\s])${name}(?=$|["'\\s\\[<>=~!;,])`, 'mi').test(python));

  const stack = [];
  const skills = new Map();
  const label = (name, found) => { if (found) stack.push(name); return Boolean(found); };
  const recommend = (reason, ...names) => { for (const name of names) if (!skills.has(name)) skills.set(name, reason); };

  recommend('every project', 'project-context', 'repo-quality', 'systematic-debugging', 'git-workflow');

  const next = label('Next.js', dep('next'));
  const react = label('React', dep('react', 'preact')) || next;
  const otherUi = ['vue', 'svelte', 'solid-js', '@angular/core', 'astro', 'nuxt', 'lit'].filter((name) => dep(name));
  stack.push(...otherUi);
  const typescript = label('TypeScript', dep('typescript') || has(/(?:^|\/)tsconfig[\w.-]*\.json$/));
  const tailwind = label('Tailwind CSS', dep('tailwindcss'));
  const tauri = label('Tauri', crate('tauri', 'tauri-build') || dep('@tauri-apps/api') || has(/(?:^|\/)tauri\.conf\.json5?$/));
  const rust = label('Rust', cargo.length > 0);
  const isPython = label('Python', python.length > 0 || has(/(?:^|\/)(?:setup|manage)\.py$/));
  const renpy = label("Ren'Py", has(/\.rpy$/));
  const html = has(/(?:^|\/)index\.html$/);
  const server = dep('express', 'fastify', 'hono', 'koa', '@nestjs/core', 'elysia') || pypi('fastapi', 'django', 'flask');
  const web = react || otherUi.length > 0 || html || tailwind;

  if (next) recommend('Next.js', 'nextjs-app-router');
  if (react) recommend('React', 'react-typescript');
  if (web) recommend('web UI', 'ui-ux-design', 'web-accessibility', 'web-performance', 'modern-web-guidance');
  const testTool = dep('vitest', '@playwright/test', 'jest', '@testing-library/react', '@testing-library/dom', 'msw', 'cypress');
  if (testTool) recommend(testTool, 'testing-web');
  if (next || otherUi.some((name) => ['astro', 'nuxt'].includes(name)) || (html && !tauri)) recommend('public pages', 'web-seo');
  if (next || server) recommend(server ? `${server} server` : 'server code', 'web-security', 'error-handling-observability');
  const i18n = depLike(/^(?:next-intl|react-intl|i18next|vue-i18n|@lingui\/|@formatjs\/|svelte-i18n)/);
  if (i18n) recommend(i18n, 'i18n-localization');
  if (depLike(/^@figma\//)) recommend('Figma Code Connect', 'figma-to-code');

  const postgres = dep('pg', 'postgres', '@neondatabase/serverless', '@supabase/supabase-js', '@vercel/postgres')
    ?? pypi('psycopg', 'psycopg2', 'psycopg2-binary', 'asyncpg')
    ?? crate('tokio-postgres')
    ?? (/provider\s*=\s*"postgresql"/.test(await joined(named('schema.prisma'))) ? 'Prisma with PostgreSQL' : undefined);
  if (postgres) recommend(postgres, 'postgres-database');
  const sqlite = dep('better-sqlite3', '@tauri-apps/plugin-sql', 'expo-sqlite', 'sqlite3', 'sql.js') ?? crate('rusqlite', 'tauri-plugin-sql');
  if (sqlite) recommend(sqlite, 'local-data-sqlite');

  const mcp = depLike(/^@modelcontextprotocol\//) ?? pypi('mcp', 'fastmcp') ?? crate('rmcp');
  if (mcp) recommend(mcp, 'mcp-server');
  const llm = dep('ai', 'openai', '@anthropic-ai/sdk', '@google/genai', '@openrouter/sdk', 'langchain', 'ollama')
    ?? pypi('openai', 'anthropic', 'langchain', 'litellm', 'google-genai');
  if (llm) recommend(llm, 'llm-agent-integration');

  if (rust) recommend('Cargo.toml', 'rust-best-practices');
  if (tauri) recommend('Tauri', 'tauri-best-practices');
  const updater = crate('tauri-plugin-updater') ?? dep('@tauri-apps/plugin-updater');
  if (updater) recommend(updater, 'tauri-auto-update');
  if (tauri && [...Object.values(manifest.scripts ?? {})].some((script) => /tauri\s+android/.test(script))) {
    recommend('Tauri Android scripts', 'tauri-android-insets-and-test-apk');
  }
  if (isPython) recommend('Python', 'python-best-practices');
  const numeric = pypi('numpy', 'scipy');
  if (numeric) recommend(numeric, 'numerical-methods');
  if (renpy) recommend("Ren'Py scripts", 'renpy-visual-novel', 'renpy-ui-screens', 'renpy-main-menu-design');

  if (has(/^\.github\/workflows\/[^/]+\.ya?ml$/)) recommend('GitHub workflows', 'github-actions');
  if (manifest.name && manifest.private !== true && (manifest.bin || manifest.exports || manifest.main)) {
    recommend('publishable package', 'npm-package-publishing');
  }
  if (has(/^skills\/[^/]+\/SKILL\.md$/)) recommend('SKILL.md files', 'skill-authoring');

  const packageManager = files.includes('package.json') ? detectPackageManager(files, manifest) : undefined;
  return {
    stack,
    packageManager,
    commands: detectCommands(files, manifest, packageManager, python),
    web,
    typescript: typescript || files.includes('package.json'),
    skills: [...skills].map(([name, reason]) => ({ name, reason }))
  };
}
