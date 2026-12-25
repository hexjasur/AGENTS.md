<div align="center">
  <img src="https://raw.githubusercontent.com/hexjasur/AGENTS.md/main/assets/agents-skills-mark.png" alt="" width="96" />
  <h1>agents-md</h1>
  <p><strong>Agent Skills matched to your project, in the folders your agent actually reads.</strong></p>
  <p>
    <a href="https://www.npmjs.com/package/@hexjasur/agents-md"><img src="https://img.shields.io/npm/v/%40hexjasur%2Fagents-md?logo=npm&logoColor=white&label=npm" alt="npm version" /></a>
    <a href="https://github.com/hexjasur/AGENTS.md/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/hexjasur/AGENTS.md/ci.yml?branch=main&label=ci" alt="CI status" /></a>
    <a href="https://scorecard.dev/viewer/?uri=github.com/hexjasur/AGENTS.md"><img src="https://api.scorecard.dev/projects/github.com/hexjasur/AGENTS.md/badge" alt="OpenSSF Scorecard" /></a>
    <a href="https://github.com/hexjasur/AGENTS.md/blob/main/LICENSE"><img src="https://img.shields.io/github/license/hexjasur/AGENTS.md?color=8b5cf6" alt="MIT license" /></a>
  </p>
</div>

Run this inside a project:

```sh
npx -y @hexjasur/agents-md
```

It reads your manifests, picks the skills that fit, shows the plan, and waits for your answer. For a Next.js app with PostgreSQL:

```text
Detected  Next.js, React, TypeScript, Tailwind CSS

Install 15 skills into .agents/skills and .claude/skills
  + project-context                      every project
  + systematic-debugging                 every project
  + repo-quality                         every project
  + git-workflow                         every project
  + nextjs-app-router                    Next.js
  + react-typescript                     React
  + ui-ux-design                         web UI
  + web-accessibility                    web UI
  + web-performance                      web UI
  + web-seo                              public pages
  + modern-web-guidance                  web UI
  + testing-web                          vitest
  + postgres-database                    pg
  + web-security                         server code
  + error-handling-observability         server code

AGENTS.md create, with your detected commands and a short managed block

Proceed? [Y/n]
```

Then ask your agent: **"Use the project-context skill to complete AGENTS.md."** It checks your real commands, finds the traps in your code base, and writes them down. That step helps more than any generic rule.

## What you get

- **Skills**: short expert guides that an agent opens only when a task matches. Each has a procedure, hard limits, known traps, and links to official documentation.
- **`AGENTS.md`**: your detected commands, plus a managed block of working rules: what to ask first, what never to do, and what to verify before saying "done".
- **Safe updates**: `update` refreshes what you have not touched and leaves your edits alone.

The CLI has no dependencies, runs no install scripts, and sends nothing anywhere.

## Skills

<!-- skills:start -->

### Every project

| Skill | What it covers |
| --- | --- |
| [`project-context`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/project-context/SKILL.md) | Turn AGENTS.md into verified commands, conventions, and traps for this repository |
| [`systematic-debugging`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/systematic-debugging/SKILL.md) | Reproduce, narrow, and prove a root cause before changing code |
| [`repo-quality`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/repo-quality/SKILL.md) | Architecture, readability, tests, CI, and open-source readiness |
| [`git-workflow`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/git-workflow/SKILL.md) | Safe branches, rebases, conflict resolution, and history repair |

### Web apps

| Skill | What it covers |
| --- | --- |
| [`nextjs-app-router`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/nextjs-app-router/SKILL.md) | Next.js 16+: Cache Components, Server Actions, streaming, and upgrades |
| [`react-typescript`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/react-typescript/SKILL.md) | React 19+ and strict TypeScript: state, effects, forms, and types |
| [`ui-ux-design`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/ui-ux-design/SKILL.md) | Layout, typography, color, and motion that do not look generic |
| [`web-accessibility`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/web-accessibility/SKILL.md) | WCAG 2.2 AA: keyboard, focus, screen readers, and contrast |
| [`web-performance`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/web-performance/SKILL.md) | LCP, INP, and CLS: measure first, then fix the real bottleneck |
| [`web-seo`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/web-seo/SKILL.md) | Metadata, structured data, indexing, and AI search visibility |
| [`modern-web-guidance`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/modern-web-guidance/SKILL.md) | Native HTML, CSS, and browser APIs before another dependency |
| [`testing-web`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/testing-web/SKILL.md) | Vitest, Testing Library, Playwright, MSW, and flaky-test repair |
| [`i18n-localization`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/i18n-localization/SKILL.md) | Translation keys, ICU plurals, Intl, RTL, and Uzbek scripts |
| [`figma-to-code`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/figma-to-code/SKILL.md) | Turn Figma frames into tokens and accessible components |

### Backend and data

| Skill | What it covers |
| --- | --- |
| [`postgres-database`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/postgres-database/SKILL.md) | Schemas, zero-downtime migrations, query tuning, and row-level security |
| [`local-data-sqlite`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/local-data-sqlite/SKILL.md) | Local SQLite for desktop and mobile apps, with migrations and backups |
| [`web-security`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/web-security/SKILL.md) | CSP, XSS, CSRF, SSRF, sessions, secrets, and supply chain |
| [`error-handling-observability`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/error-handling-observability/SKILL.md) | Error policy, structured logs, metrics, retries, and alerts |

### AI features

| Skill | What it covers |
| --- | --- |
| [`mcp-server`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/mcp-server/SKILL.md) | Build, secure, and test MCP servers with the TypeScript SDK v2 |
| [`llm-agent-integration`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/llm-agent-integration/SKILL.md) | Streaming chat, tool calling, agent loops, budgets, and injection defense |

### Desktop, mobile, and languages

| Skill | What it covers |
| --- | --- |
| [`tauri-best-practices`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/tauri-best-practices/SKILL.md) | Tauri 2: Rust commands, capabilities, IPC, and packaging |
| [`tauri-auto-update`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/tauri-auto-update/SKILL.md) | Signed auto-updates, release workflow, and update screens |
| [`tauri-android-insets-and-test-apk`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/tauri-android-insets-and-test-apk/SKILL.md) | Fix Android system-bar overlap and build test APKs in CI |
| [`rust-best-practices`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/rust-best-practices/SKILL.md) | Ownership, error types, async with Tokio, clippy, and testing |
| [`python-best-practices`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/python-best-practices/SKILL.md) | uv, Ruff, typing, asyncio, and pytest |
| [`numerical-methods`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/numerical-methods/SKILL.md) | Root finding, integration, ODEs, tolerances, and convergence tests |

### Shipping

| Skill | What it covers |
| --- | --- |
| [`github-actions`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/github-actions/SKILL.md) | Secure, fast workflows: pinning, permissions, caching, and OIDC |
| [`npm-package-publishing`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/npm-package-publishing/SKILL.md) | Exports, types, tarball checks, and publishing without tokens |
| [`skill-authoring`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/skill-authoring/SKILL.md) | Write, test, and tune Agent Skills and AGENTS.md files |

### Ren'Py visual novels

| Skill | What it covers |
| --- | --- |
| [`renpy-visual-novel`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/renpy-visual-novel/SKILL.md) | Scripts, variables, saves, translation, and builds |
| [`renpy-ui-screens`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/renpy-ui-screens/SKILL.md) | Dialogue box, menus, quick menu, and settings screens |
| [`renpy-main-menu-design`](https://github.com/hexjasur/AGENTS.md/blob/main/skills/renpy-main-menu-design/SKILL.md) | Animated main menu, logo placement, and audio |

<!-- skills:end -->

## Where skills are installed

| Agent | Folder it reads |
| --- | --- |
| Claude Code | `.claude/skills/` |
| Codex, Cursor, GitHub Copilot, Gemini CLI, Antigravity | `.agents/skills/` |

Both folders are written by default, so the project works for everyone on the team. Use `--agent claude` or `--agent codex` to write only one. Commit the files, because cloud agents and teammates get them from Git.

Claude Code reads `AGENTS.md` by itself only when the project has no `CLAUDE.md`. If you have one, add a line with `@AGENTS.md` to it. `doctor` tells you when this is missing.

## Commands

```sh
npx -y @hexjasur/agents-md                      # detect, show the plan, install
npx -y @hexjasur/agents-md --dry-run            # only show the plan
npx -y @hexjasur/agents-md add mcp-server       # install more skills
npx -y @hexjasur/agents-md remove web-seo       # remove one
npx -y @hexjasur/agents-md update               # refresh skills and the managed block
npx -y @hexjasur/agents-md doctor               # can my agents find everything?
npx -y @hexjasur/agents-md list                 # every skill with a summary
npx -y @hexjasur/agents-md uninstall            # remove everything it installed
```

Useful options are `--skills a,b` to choose the skills yourself, `--append` to add the managed block to an `AGENTS.md` you already have, and `--yes` for scripts. Run `--help` for the rest. Node.js 18 or later is required.

### Other ways to install

```text
/plugin marketplace add hexjasur/AGENTS.md      Claude Code plugin: all skills, for every project
/plugin install agents-md@hexjasur
```

```sh
npx skills add hexjasur/AGENTS.md               # the skills CLI: choose skills by hand
```

Each [GitHub Release](https://github.com/hexjasur/AGENTS.md/releases) also has zip archives with checksums. These routes skip project detection and `AGENTS.md`.

## Is it worth it in every project?

Not always. An agent reads the name and description of each installed skill in every session. All of them together cost roughly 3,300 tokens, and the 15 in the example above about 1,400. The full text loads only when a skill is used.

- **Worth it** for a project you will work on for weeks, with a team, or with several agents.
- **Skip it** for a throwaway script, or install one skill with `--skills systematic-debugging`.
- **Trim it** when a skill never helps you: `remove <skill>`.

We do not publish an effectiveness score, because results depend on the model. You can [measure it yourself](https://github.com/hexjasur/AGENTS.md/blob/main/CONTRIBUTING.md#run-the-evals): every skill has test prompts that compare answers with and without it.

## What it will not do to your files

- It writes only to `AGENTS.md`, `.agents/`, and `.claude/skills/`, and shows the plan first.
- An `AGENTS.md` you wrote is never changed unless you agree. Then only a marked block is added at the end.
- A skill you edited, or one with the same name from somewhere else, is kept. Only `--force` replaces it.
- `uninstall` removes unmodified files only, and keeps your Project section.
- It refuses to write through symbolic links.

`.agents/agents-md.json` records a SHA-256 hash of each installed skill. The hashes detect edits; they are not signatures. Skills are instructions your agent will follow, so read them before you install them in a sensitive repository.

## Upgrading from v1

Version 1 wrote skills to `.agent/skills/`, a folder most agents never read. Run this in each project:

```sh
npx -y @hexjasur/agents-md@latest update
```

It moves the skills to the right folders, removes the unmodified v1 files, and keeps everything you edited. If v1 had installed every skill, you now get only those that match the project.

## Check your own skills

The linter also works for skills you write. It finds invalid metadata, YAML that strict clients reject, broken links, stale review dates, leaked credentials, and commands that pipe downloads into a shell.

```sh
npx -y @hexjasur/agents-md lint ./skills
```

```yaml
# GitHub Actions
- uses: actions/checkout@<full-commit-sha>
- uses: hexjasur/AGENTS.md@<full-commit-sha>
  with:
    path: skills
    max-review-age-days: 180
```

## Contributing

Corrections matter most: if a skill gave you wrong or outdated advice, [open an issue](https://github.com/hexjasur/AGENTS.md/issues/new/choose). To change or add a skill, read [CONTRIBUTING.md](https://github.com/hexjasur/AGENTS.md/blob/main/CONTRIBUTING.md). Report vulnerabilities [privately](https://github.com/hexjasur/AGENTS.md/blob/main/SECURITY.md).

[MIT](https://github.com/hexjasur/AGENTS.md/blob/main/LICENSE)
