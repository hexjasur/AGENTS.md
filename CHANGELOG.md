# Changelog

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.0.0] - 2026-12-25

### Breaking

- Skills are installed in `.agents/skills/` and `.claude/skills/`. Version 1 used `.agent/skills/`, which most agents never read. `update` migrates existing projects and keeps edited files.
- `init` installs the skills that match the project instead of all of them. Use `--skills all` for the old behavior.
- `AGENTS.md` is a short managed block inside your file instead of a whole file. The interactive "replace" and "delete" choices are gone; use `--append` or `--force`.
- The manifest is `.agents/agents-md.json`. The npm package no longer contains `AGENTS.md`, `assets/`, `evals/`, or `install-agents.sh`.

### Added

- Project detection for JavaScript, Tauri, Rust, Python, Ren'Py, databases, MCP, and CI, with the reason for every suggested skill.
- Commands: `add`, `remove`, `doctor`, `list`, and `uninstall`. Options: `--dry-run`, `--agent`, `--append`, `--dir`, and short flags.
- Skills: `project-context`, `systematic-debugging`, `nextjs-app-router`, `postgres-database`, `mcp-server`, `npm-package-publishing`, `python-best-practices`, `git-workflow`, and `error-handling-observability`.
- Claude Code plugin marketplace: `/plugin marketplace add hexjasur/AGENTS.md`.
- The linter reports unquoted frontmatter values that strict YAML parsers reject.
- CI runs on Node.js 24 and 26, and on Windows.

### Changed

- `testing-web` covers Vitest 5 and MSW 3. `react-typescript` covers React 19.2 and TypeScript 7. `github-actions` uses current action versions and npm trusted publishing.
- `tauri-android-insets-and-test-apk` works with any package manager and no longer contains details of one project.

### Fixed

- `update` now refreshes installed skills. Version 1 only added missing ones, so skills never received corrections.
- Five skills had descriptions that are invalid YAML, so strict clients could skip them: `i18n-localization`, `llm-agent-integration`, `local-data-sqlite`, `numerical-methods`, and `rust-best-practices`.
- An unknown command no longer creates a directory with that name.
- Converted line endings on Windows no longer count as edits.

## [1.8.0] - 2026-12-10

### Added

- Skill: `tauri-android-insets-and-test-apk` for Tauri 2 Android apps. It fixes content drawn under the status and navigation bars with a native insets plugin instead of CSS `env()` fallbacks, and adds a manual branch test APK workflow with a sanitized artifact name. Includes plugin and workflow references and evals.

## [1.7.1] - 2026-11-18

### Fixed

- README images and file links use absolute URLs so the logo and banner render on GitHub Packages and npm.
- Skill tests escape every regex character in the package version, not only dots.

## [1.7.0] - 2026-11-18

### Added

- Skill: `figma-to-code` for implementing Figma designs with the Figma MCP server: component mapping through Code Connect, variables to tokens (light and dark modes), auto layout to flex and grid, and design-vs-build checks. Includes an MCP tool reference and a Variables REST API reference.

## [1.6.0] - 2026-11-05

### Added

- `tauri-auto-update` 1.1.0: `references/update-resilience.md` covering reload, window close, double click, unknown download size, scrolling update dialog, and a manual test matrix; new eval case.
- `ROADMAP.md` with the docs-site idea.
- Skill: `llm-agent-integration` for LLM chat and coding-agent features: key handling, streaming, tool schemas, agent loop limits, prompt injection defense, and confirmation for risky actions.
- Skill: `local-data-sqlite` for local SQLite storage: schemas, forward-only migrations, WAL and locking, parameterized queries, backups, and data export.
- Skill: `i18n-localization` for translation keys, ICU plurals, `Intl` formatting, locale detection, hreflang, and Uzbek Latin and Cyrillic support.
- Skill: `numerical-methods` for numerical algorithms: method selection, tolerances and stopping rules, floating-point pitfalls, and convergence-order tests.
- Skill: `rust-best-practices` for ownership, typed errors, async safety, `unsafe` discipline, clippy, dependency audits, and release profiles.

## [1.5.0]

### Added

- Agent Skill linter CLI and reusable GitHub Action for metadata, links, review dates, and unsafe-content checks.
- Weekly source-link and freshness checks, OpenSSF Scorecard reporting, pinned GitHub Actions, and provenance attestations for release archives.
- OIDC trusted npm publishing when `package.json` version changes on `main`.

## [1.4.0]

### Added

- Skills: `renpy-visual-novel`, `renpy-ui-screens`, and `renpy-main-menu-design` (modern card-grid main menus) for Ren'Py visual novels and AVNs.
- Skills: `tauri-best-practices` and `tauri-auto-update` for Tauri v2 apps and signed, user-confirmed auto-updates through GitHub Releases.
- Skills: `react-typescript`, `ui-ux-design`, `testing-web`, and `github-actions`.
- Installer: `--skills <list>` and `--list-skills` to install only the skills you need.
- Eval prompts for every skill in `evals/`, validated by the test suite.
- Community files: `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, issue and pull request templates, Dependabot for GitHub Actions, and a `ci.yml` workflow.
- Tests for skill trigger wording, size limits, reference linking, and secret and path hygiene.

### Changed

- README rewritten around who the project is for, with quick starts for web, Tauri, and Ren'Py developers.

## [1.2.1]

### Changed

- Optimized the README banner image and added a repository `.gitignore`.

## [1.2.0]

### Added

- The installer copies bundled skills into `.agent/skills` and asks for confirmation.
- Deeper `web-security`, `web-seo`, `repo-quality`, and `skill-authoring` skills, plus modernized `AGENTS.md`, `web-accessibility`, `web-performance`, and `modern-web-guidance`.

## [1.1.0]

### Added

- Downloadable skill and bundle archives published on GitHub Releases with checksums.
