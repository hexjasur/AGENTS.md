# Changelog

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
