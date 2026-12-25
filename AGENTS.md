# AGENTS.md

Instructions for agents that work on this repository. The text that users get in their projects is in `templates/`.

## Project

`@hexjasur/agents-md` is a CLI that installs Agent Skills and a managed `AGENTS.md` block into other people's projects. It is plain ESM JavaScript for Node.js 18 and later, with no dependencies and no build step.

| Task | Command |
| --- | --- |
| Everything CI runs | `npm run verify` |
| One test file | `node --test test/installer.test.js` |
| Lint skills | `npm run lint` |
| Update the README skill tables | `npm run sync` |
| Try the CLI | `node bin/cli.js init --dry-run ../some-project` |

## Layout

- `skills/<name>/`: the product. `evals/<name>.json` holds the test prompts for each skill.
- `catalog.json`: category, order, and one-line summary of every skill. The README tables and `list` come from it.
- `templates/`: the managed block that goes into a user's `AGENTS.md`.
- `lib/detect.js` chooses skills, `lib/installer.js` plans and applies changes, `lib/legacy.js` handles v1 installs.
- `lib/legacy-hashes.json`: generated hashes of every v1 skill. It is frozen; do not edit it.

## Rules

- No runtime or development dependencies. Use the Node.js standard library, and only APIs that exist in Node.js 18.
- Never write or delete a user's file unless its hash proves that this package wrote it, or the user passed `--force`. Add a test for every new write.
- `planInstall` must not write anything. All writes belong in `applyPlan`.
- Hash text with line endings normalized, because Git may convert them on Windows.
- Follow `skills/skill-authoring/SKILL.md` when you change a skill. Verify facts against official documentation.
- Change `last_reviewed` only after checking the content, not for a wording or link fix.
- Quote a frontmatter value that contains `: ` or ` #`. Strict YAML parsers skip the skill otherwise.
- Adding a skill takes four files: `SKILL.md`, its eval, `catalog.json`, and `README.md` through `npm run sync`. Add a rule to `lib/detect.js` when a manifest can reveal the need.
- Do not claim that a skill improves results without eval output to show for it.

## Ask first

- Changing the version in `package.json`. On `main` this publishes to npm and creates a GitHub Release.
- Changing workflow permissions, the manifest format, or the installation folders.
- Publishing, merging, or pushing to `main`.
