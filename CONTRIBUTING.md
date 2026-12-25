# Contributing

Thanks for helping make coding agents better. This repository ships a set of focused Agent Skills and a CLI that installs the ones that match a project. Good contributions are small, accurate, and based on official sources.

## Ways to contribute

- **Fix or sharpen a skill:** wrong facts, stale advice, unclear instructions, or a description that triggers at the wrong time.
- **Propose a new skill:** open a [skill request](https://github.com/hexjasur/AGENTS.md/issues/new?template=skill_request.yml) first. Describe what agents get wrong today and link the official documentation.
- **Improve the installer:** the Node.js CLI in `bin/` and `lib/`, with tests in `test/`.
- **Improve docs:** README, examples, and references.

## Development setup

Requires Node.js 18 or later. The package has no dependencies.

```sh
git clone https://github.com/hexjasur/AGENTS.md.git
cd AGENTS.md
npm run verify                                     # everything CI runs
node bin/cli.js init --dry-run ../some-project     # try the CLI from source
```

`AGENTS.md` in the root is for agents that work on this repository, and describes its layout and rules. The text that users receive is in `templates/`.

## Adding or changing a skill

Read `skills/skill-authoring/SKILL.md` first; it is the standard every skill here follows.

1. Create `skills/<name>/SKILL.md` with valid frontmatter. `name` must match the directory and use lowercase letters, numbers, and single hyphens.
2. Write a `description` of at most 1024 characters that says **what** the skill does and **when** to use it, and includes `Use when` or `Use for` plus the words people actually say.
3. Keep `SKILL.md` under 500 lines: procedure, guardrails, gotchas, and report format. Move long checklists, templates, and sources to `references/` and link each file from `SKILL.md` with a clear load condition.
4. Base facts on official documentation, link the sources, and avoid claims you did not verify. Do not hard-code fast-moving version numbers unless needed.
   After checking a skill's content against its sources, update `metadata.last_reviewed` to the review date (`YYYY-MM-DD`). Do not change this date for link checks alone.
5. Add an eval file at `evals/<name>.json` with at least three prompts, including a casual phrasing, an edge case, and one that should **not** trigger the skill.
6. Add the skill with a one-line summary to `catalog.json`, then run `npm run sync` to update the README. If a manifest or file name can show that a project needs it, add a rule and a test to `lib/detect.js`.
7. Run `npm run verify`. Everything must pass.

The weekly `Skill freshness` workflow checks source links and flags missing or older-than-180-day review dates. To protect `main`, repository administrators should enable a ruleset requiring the CI checks and CODEOWNERS approval; these settings cannot be enforced by files in the repository.

### Quality bar

- Only include what an agent would get wrong or not know without the skill.
- Prefer observable rules ("pin actions to a full SHA") over vague advice ("write secure workflows").
- No secrets, personal data, or machine-specific absolute paths.
- Code samples must be valid and safe by default.
- Do not claim that a skill improves results without eval output to show for it.

## Run the evals

The runner compares a model's answers with and without a skill, then asks the model to grade each assertion. It needs an API key for any OpenAI-compatible Chat Completions API and costs money.

```sh
export EVAL_API_KEY="your-api-key"
export EVAL_MODEL="your-model"
export EVAL_BASE_URL="https://api.openai.com/v1"   # optional; this is the default
npm run eval -- --skill web-seo
npm run eval -- --skill web-seo --case casual --output eval-results.json
```

In PowerShell, use `$env:EVAL_API_KEY="your-api-key"`. Without filters, every skill runs. Results vary by model, so compare only runs with the same model and settings. The runner does not measure whether a client triggers the skill by itself.

## Pull requests

- One logical change per pull request and per commit.
- Use Conventional Commits: `type(scope): imperative summary` under 72 characters, with the reason in the body.
- State the problem, the approach, and how you verified it. The pull request template covers this.
- **Do not bump `package.json` version or edit `CHANGELOG.md` release headings unless you are the maintainer.** A version bump on `main` publishes a release automatically. Add your change under `## [Unreleased]` in `CHANGELOG.md`.

## Releases (maintainer)

1. Move the `[Unreleased]` notes in `CHANGELOG.md` under the new version.
2. Change the version in `package.json` and `.claude-plugin/plugin.json`, and merge to `main`.
3. `release.yml` verifies the repository, creates the GitHub Release with checksums and attestations, and publishes to npm with trusted publishing and to GitHub Packages.

The trusted publisher on npmjs.com must name the user `hexjasur`, the repository `AGENTS.md`, and the workflow `release.yml`, with no environment.

## Reporting security issues

Do not open a public issue. See [SECURITY.md](./SECURITY.md).

## Code of conduct

Participation is governed by the [Code of Conduct](./CODE_OF_CONDUCT.md).
