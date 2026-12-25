#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { stdin, stdout } from 'node:process';
import { parseArgs } from 'node:util';
import { estimateListingTokens, loadCatalog } from '../lib/catalog.js';
import { diagnose, findShadowingClaudeFile } from '../lib/doctor.js';
import { applyPlan, checkRemoval, hasChanges, planInstall, removeSkills, uninstall } from '../lib/installer.js';
import { lintSkills } from '../lib/lint.js';
import { readManifest } from '../lib/manifest.js';
import { VERSION } from '../lib/package-info.js';
import { statOrNull } from '../lib/safe-fs.js';

const HELP = `agents-md v${VERSION}
Agent Skills and AGENTS.md, matched to your project.

USAGE
  npx -y @hexjasur/agents-md [command] [options]

COMMANDS
  init [dir]            Detect the stack, then install matching skills and AGENTS.md (default)
  add <skill...>        Install more skills
  remove <skill...>     Remove installed skills
  update [dir]          Refresh skills and the managed part of AGENTS.md; your edits are kept
  list                  Show every bundled skill
  doctor [dir]          Check that your agents can find everything (read-only)
  lint [dir]            Validate Agent Skills (default: ./skills)
  uninstall [dir]       Remove everything agents-md installed

OPTIONS
  -y, --yes             Do not ask; never overwrites your files
  -s, --skills <list>   Skills for init or update: a comma-separated list, or "all"
  -a, --agent <list>    claude, codex, cursor, copilot, gemini, antigravity, other, or all (default)
  -d, --dir <path>      Project directory (default: current)
      --append          Add the managed block to an AGENTS.md you wrote yourself
      --dry-run         Show the plan and write nothing
      --force           Replace edited skills and an edited managed block
      --max-review-age-days <n>   lint: fail when last_reviewed is older than n days
  -v, --version         Show the version
  -h, --help            Show this help`;

const OPTIONS = {
  yes: { type: 'boolean', short: 'y' },
  skills: { type: 'string', short: 's', multiple: true },
  agent: { type: 'string', short: 'a', multiple: true },
  dir: { type: 'string', short: 'd' },
  append: { type: 'boolean' },
  'dry-run': { type: 'boolean' },
  force: { type: 'boolean' },
  'max-review-age-days': { type: 'string' },
  'list-skills': { type: 'boolean' },
  version: { type: 'boolean', short: 'v' },
  help: { type: 'boolean', short: 'h' }
};
const COMMON = ['help', 'version'];
const WRITES = [...COMMON, 'dir', 'dry-run', 'force', 'yes'];
const ALLOWED = {
  init: [...WRITES, 'skills', 'agent', 'append', 'list-skills'],
  add: [...WRITES, 'agent'],
  update: [...WRITES, 'skills', 'agent', 'append'],
  remove: [...COMMON, 'dir', 'force', 'yes'],
  uninstall: [...COMMON, 'dir', 'force', 'yes'],
  list: COMMON,
  doctor: [...COMMON, 'dir'],
  lint: [...COMMON, 'dir', 'max-review-age-days']
};

const useColor = stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (text) => (useColor ? `\u001b[${code}m${text}\u001b[0m` : text);
const [bold, dim, green, yellow, red, cyan] = [1, 2, 32, 33, 31, 36].map(paint);

function createQuestioner() {
  const readline = createInterface({ input: stdin, output: stdout, terminal: stdin.isTTY && stdout.isTTY });
  const lines = readline[Symbol.asyncIterator]();
  return {
    /** The trimmed answer, or null when input ended without one. */
    async ask(prompt) {
      stdout.write(prompt);
      const { done, value } = await lines.next();
      if (done) stdout.write('\n');
      return done ? null : value.trim().toLowerCase();
    },
    close: () => readline.close()
  };
}

const isYes = (answer) => answer === 'y' || answer === 'yes';

function printPlan(plan) {
  const { project } = plan;
  console.log(`${bold('Project')}   ${plan.root}`);
  if (project.stack.length > 0) console.log(`${bold('Detected')}  ${project.stack.join(', ')}`);

  const actions = new Map();
  for (const { name, action } of plan.steps) actions.set(name, [...actions.get(name) ?? [], action]);
  const reasons = new Map(project.skills.map(({ name, reason }) => [name, reason]));
  const pick = (action) => [...actions].filter(([, list]) => list.includes(action)).map(([name]) => name);
  const [installs, updates, kept] = ['install', 'update', 'keep'].map(pick);
  if (installs.length > 0) {
    console.log(`\n${bold(`Install ${installs.length} skill${installs.length === 1 ? '' : 's'}`)} into ${plan.targets.join(' and ')}`);
    for (const name of installs) console.log(`  ${green('+')} ${name.padEnd(36)} ${dim(reasons.get(name) ?? '')}`.trimEnd());
  }
  if (updates.length > 0) console.log(`\n${bold('Update')}    ${updates.join(', ')}`);
  if (kept.length > 0) console.log(`\n${yellow('Keep')}      ${kept.join(', ')} ${dim('(edited or not installed by agents-md)')}`);

  const messages = {
    create: 'create, with your detected commands and a short managed block',
    update: 'refresh the managed block; the rest stays as it is',
    append: 'add the managed block at the end; your text stays as it is',
    replace: 'replace the v1 file',
    yours: 'yours, left alone (use --append to add the managed block)',
    edited: 'managed block was edited, left alone (use --force to replace it)',
    'edited-v1': 'v1 file was edited, left alone (use --force to replace it)',
    missing: 'missing (run init to create it)'
  };
  if (messages[plan.instructions.action]) console.log(`\n${bold('AGENTS.md')} ${messages[plan.instructions.action]}`);
  if (plan.removals.length > 0) console.log(`\n${bold('Clean up')}  ${plan.removals.length} unmodified v1 file(s) and folder(s) that most agents never read`);
  if (plan.trimmed.length > 0) {
    console.log(`\n${bold('Skipped')}   ${plan.trimmed.length} v1 skills that do not match this project. Run "add <skill>" for any you want: ${plan.trimmed.join(', ')}`);
  }
  if (plan.legacyModified.length > 0) {
    console.log(`\n${yellow('Review')}    You edited these v1 skills. They stay in .agent/skills; move your changes by hand: ${plan.legacyModified.join(', ')}`);
  }
  if (plan.retired.length > 0) console.log(`\n${yellow('Retired')}   No longer bundled, left alone: ${plan.retired.join(', ')}`);
}

async function runInstall(command, directory, options) {
  const request = { command, skills: options.skills, agents: options.agent, force: options.force, append: options.append };
  let plan = await planInstall(directory, request);
  printPlan(plan);
  if (options['dry-run']) {
    console.log(`\n${dim('Dry run: nothing was written.')}`);
    return;
  }
  // Skills the user skipped or edited can leave nothing to do, but the manifest may still need recording.
  const recorded = await readManifest(plan.root);
  const changed = hasChanges(plan);
  if (changed && !options.yes) {
    const questioner = createQuestioner();
    try {
      if (plan.instructions.action === 'yours' && command === 'init'
        && isYes(await questioner.ask('\nYou already have an AGENTS.md. Add the managed block at the end? [y/N] '))) {
        plan = await planInstall(directory, { ...request, append: true });
      }
      const answer = await questioner.ask('\nProceed? [Y/n] ');
      if (answer !== '' && !isYes(answer)) {
        console.log('Cancelled. Nothing was written.');
        if (answer === null) {
          console.log('No answer was given. Pass --yes to run without prompts.');
          process.exitCode = 1;
        }
        return;
      }
    } finally {
      questioner.close();
    }
  }
  if (changed || (!recorded && plan.names.length > 0)) await applyPlan(plan);
  console.log(changed ? `\n${green('Done.')} Commit the new files so teammates and cloud agents get them too.` : `\n${green('Up to date.')}`);
  if (changed && plan.instructions.action === 'create') console.log(`Next: ask your agent to ${cyan('"use the project-context skill to complete AGENTS.md"')}.`);
  if (command === 'update' && plan.suggestions.length > 0) {
    const names = plan.suggestions.map(({ name }) => name);
    console.log(`Also matches this project: ${names.join(', ')}\n  ${cyan(`npx -y @hexjasur/agents-md add ${names.join(' ')}`)}`);
  }
  const shadow = await findShadowingClaudeFile(plan.root);
  if (shadow) {
    console.log(`${yellow('Note:')} Claude Code reads ${shadow} instead of AGENTS.md. Add a line with ${shadow.includes('/') ? '@../AGENTS.md' : '@AGENTS.md'} to ${shadow} to load both.`);
  }
}

async function confirmRemoval(options, question) {
  if (options.yes) return true;
  const questioner = createQuestioner();
  try {
    if (isYes(await questioner.ask(question))) return true;
    console.log('Cancelled. Nothing was removed.');
    return false;
  } finally {
    questioner.close();
  }
}

function printRemoval({ removed, kept }) {
  for (const item of removed) console.log(`  ${red('-')} ${item}`);
  if (kept.length > 0) console.log(`${yellow('Kept, because you edited them')} (use --force to remove): ${kept.join(', ')}`);
}

async function runList() {
  const catalog = await loadCatalog();
  let category;
  for (const skill of catalog) {
    if (skill.category !== category) console.log(`\n${bold(category = skill.category)}`);
    console.log(`  ${skill.name.padEnd(36)} ${dim(skill.summary)}`);
  }
  console.log(`\n${catalog.length} skills. Installing all of them adds roughly ${estimateListingTokens(catalog)} tokens to each session, so init picks the ones that match.`);
}

async function runDoctor(directory) {
  const findings = await diagnose(directory);
  const marks = { ok: green('ok  '), warn: yellow('warn'), fail: red('fail') };
  for (const { level, message, fix } of findings) console.log(`${marks[level]}  ${message}${fix ? `\n      ${dim('fix:')} ${fix}` : ''}`);
  if (findings.some(({ level }) => level === 'fail')) process.exitCode = 1;
}

async function runLint(directory, options) {
  const days = options['max-review-age-days'];
  if (days !== undefined && !/^\d+$/.test(days)) throw new Error('--max-review-age-days needs a non-negative integer.');
  const results = await lintSkills(directory, { maxReviewAgeDays: days === undefined ? undefined : Number(days) });
  const failed = results.filter(({ issues }) => issues.length > 0);
  for (const { skill, issues } of results) {
    if (issues.length === 0) console.log(`PASS ${skill}`);
    else console.error([`FAIL ${skill}`, ...issues.map((issue) => `  - ${issue}`)].join('\n'));
  }
  console.log(`Checked ${results.length} skill(s); ${failed.length} failed.`);
  if (failed.length > 0) process.exitCode = 1;
}

function parseCommandLine(argv) {
  try {
    return parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
  } catch (error) {
    throw new Error(`${error.message.split('. ')[0]}. Run with --help for usage.`);
  }
}

/** The first word is a command, or a directory for the short form "agents-md ./my-app". */
async function resolveCommand(positionals) {
  const [first, ...rest] = positionals;
  if (first === undefined) return ['init', []];
  if (Object.hasOwn(ALLOWED, first)) return [first, rest];
  if (/[\\/]/.test(first) || first === '.' || first === '..' || (await statOrNull(first))?.isDirectory()) return ['init', positionals];
  throw new Error(`Unknown command or missing directory: ${first}. Run with --help for usage.`);
}

async function main() {
  const { values: options, positionals } = parseCommandLine(process.argv.slice(2));
  if (options.help) return console.log(HELP);
  if (options.version) return console.log(VERSION);
  if (options['list-skills']) return runList();

  const [command, args] = await resolveCommand(positionals);
  const unsupported = Object.keys(options).filter((name) => !ALLOWED[command].includes(name));
  if (unsupported.length > 0) throw new Error(`--${unsupported[0]} does not apply to ${command}. Run with --help for usage.`);

  const takesSkills = command === 'add' || command === 'remove';
  if (!takesSkills && args.length > (command === 'list' ? 0 : 1)) throw new Error('Too many arguments. Run with --help for usage.');
  if (!takesSkills && args.length === 1 && options.dir !== undefined) throw new Error('Pass the directory once, as an argument or with --dir.');
  if (takesSkills && args.length === 0) throw new Error(`${command} needs at least one skill name.`);
  const directory = options.dir ?? (takesSkills ? undefined : args[0]) ?? (command === 'lint' ? 'skills' : '.');

  if (command === 'list') return runList();
  if (command === 'doctor') return runDoctor(directory);
  if (command === 'lint') return runLint(directory, options);

  if (path.resolve(directory) === path.resolve(homedir()) && !options.force) {
    throw new Error('This is your home directory. Run the command inside a project, or pass --force if you mean it.');
  }
  if (command === 'remove') {
    await checkRemoval(directory, args);
    if (await confirmRemoval(options, `Remove ${args.join(', ')}? [y/N] `)) printRemoval(await removeSkills(directory, args, options));
    return undefined;
  }
  if (command === 'uninstall') {
    await checkRemoval(directory);
    if (await confirmRemoval(options, `Remove all agents-md skills and its AGENTS.md block from ${path.resolve(directory)}? [y/N] `)) {
      printRemoval(await uninstall(directory, options));
    }
    return undefined;
  }
  return runInstall(command, directory, command === 'add' ? { ...options, skills: args } : options);
}

main().catch((error) => {
  console.error(`${red('Error:')} ${error instanceof Error ? error.message : 'Unknown error'}`);
  process.exitCode = 1;
});
