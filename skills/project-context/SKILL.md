---
name: project-context
description: Fill in or refresh the Project section of AGENTS.md with facts verified in the repository, such as exact commands, architecture, conventions, and traps an agent cannot guess. Use when AGENTS.md is missing, generic, still a generated draft, or out of date, when onboarding an agent to a codebase, or when agents keep repeating the same mistake in a project.
license: MIT
metadata:
  author: hexjasur
  version: "1.0.0"
  last_reviewed: "2026-12-25"
---

# Project Context

An agent reads `AGENTS.md` in every session, so each line must earn its place. Write down what is true of this repository and hard to infer from it. Leave out everything else.

## Procedure

```text
- [ ] 1. Read the existing instructions and the evidence in the repository
- [ ] 2. Run the commands before writing them down
- [ ] 3. Find the traps: what would a capable newcomer get wrong here?
- [ ] 4. Ask the developer only what the repository cannot answer
- [ ] 5. Write the Project section, short and specific
- [ ] 6. Cut every line that fails the test below
```

1. Read `AGENTS.md`, `CLAUDE.md`, `README`, `CONTRIBUTING`, package manifests, CI workflows, and the top two directory levels. CI shows which checks really gate a merge.
2. Run install, lint, typecheck, test, and build. Record the exact command that worked, how to run one test file, and any service or variable it needs. Mark a command you could not run as unverified, or leave it out.
3. Look for traps in `git log` (reverts, "fix again"), in comments that say "do not" or "hack", in generated files, and in directories with rules of their own.
4. Ask at most three questions, all at once, about intent the code cannot show: what is deprecated, what must never change, what is planned.
5. Write in the Project section, outside the `agents-md:start` and `agents-md:end` markers. Text inside the markers is managed by a tool and gets replaced.
6. For each line, ask: "Would an agent make a mistake without this?" If not, delete it.

## What belongs

| Keep | Leave out |
| --- | --- |
| `pnpm test -- path/to/file` runs one file | "We use Jest" when `package.json` says so |
| `src/api/generated/` comes from `pnpm codegen`; never edit it | A tour of every directory |
| Money is stored as integer cents | "Write clean, readable code" |
| Integration tests need `docker compose up db` first | Formatting rules the linter enforces |
| `legacy/` is frozen; new work goes in `packages/core` | Copied README paragraphs |

## Shape

```markdown
## Project

Two sentences: what this is and who uses it.

- Commands: install, dev, one test file, everything CI runs
- Layout: only the directories whose purpose is not obvious
- Conventions: rules no tool enforces
- Traps: what breaks, and what to do instead
```

Aim for under 60 lines. When a rule matters only in one directory, put an `AGENTS.md` there. When it is a multi-step procedure, make it a skill.

## Guardrails

- Never invent a command, path, or convention. Every statement needs evidence in the repository or an answer from the developer.
- Never copy secrets, tokens, internal hostnames, or personal data into the file.
- Never delete rules the developer wrote. Propose the removal and say why.
- Do not paste long file listings. They go stale with the next commit.

## Gotchas

- Claude Code reads `AGENTS.md` by itself only when the project has no `CLAUDE.md`. If both exist, `CLAUDE.md` needs a line with `@AGENTS.md`.
- A stale instruction is worse than none, because agents trust it over the code. Fix or remove outdated lines first.
- "Always" and "never" lose force when every line uses them. Reserve them for expensive mistakes.

## Report format

List what you added, changed, and removed, with the evidence for each non-obvious line. Name the commands you ran with their results, and the commands you could not verify.
