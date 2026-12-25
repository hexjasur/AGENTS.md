---
name: systematic-debugging
description: Find the root cause of a bug, crash, failing or flaky test, regression, or wrong output by reproducing it, narrowing it with evidence, and proving the fix. Use when something is broken or behaves unexpectedly, when an error message is unclear, when a previous fix did not work, or when a problem appears only sometimes or only in CI or production.
license: MIT
metadata:
  author: hexjasur
  version: "1.0.0"
  last_reviewed: "2026-12-25"
---

# Systematic Debugging

Do not change code until you can say why it fails. A fix without a cause hides the bug, and usually adds another one.

## Procedure

```text
- [ ] 1. Reproduce it, and write down the exact command and output
- [ ] 2. Read the whole error, starting at the first failure
- [ ] 3. Narrow: where is the last good value and the first bad one?
- [ ] 4. State one hypothesis and the observation that would disprove it
- [ ] 5. Test that hypothesis with the smallest possible experiment
- [ ] 6. Fix the cause, not the symptom
- [ ] 7. Prove it: the reproduction passes, and fails again without the fix
```

1. Get a reproduction you can run repeatedly, ideally a failing test. If you cannot reproduce it, collect evidence (logs, versions, inputs, timing) before editing anything.
2. The first error matters most; later ones are often fallout. Read the full stack trace and open the code at the top frame that belongs to this project.
3. Halve the search space each time. Log values at the boundaries between components, compare a working input with a failing one, or use `git bisect` when it used to work.
4. Write it as a sentence: "X is null because Y runs before Z". Then name what you would see if you were wrong, and check for that first.
5. Change one thing at a time. Undo each experiment that did not confirm the hypothesis, so failed attempts do not pile up in the diff.
6. Follow the bad value back to where it was created. Fix it there, then search for the same pattern elsewhere.
7. Keep the reproduction as a regression test. Revert the fix once to see the test fail, restore it, and run the wider suite.

## Narrowing techniques

| Situation | Do this |
| --- | --- |
| It worked before | `git bisect start <bad> <good>`, then `git bisect run <test command>` |
| Works locally, fails in CI | Compare runtime version, OS, time zone, locale, environment variables, file name case, and test order |
| Fails sometimes | Loop it (20 or more runs), then suspect shared state, time, ordering, and unawaited work |
| Several components involved | Log input and output at each boundary in one run, and find the first wrong one |
| Wrong value, no error | Trace backward from the output; do not read forward from `main` |
| Behavior makes no sense | Confirm that the code you edit is the code that runs: stale build, cache, wrong branch, duplicate package |

## Guardrails

- Never hide the symptom: no blanket `try/catch`, extra `sleep`, retry loop, null check, or skipped test in place of a cause.
- Never say "fixed" without running the original reproduction.
- After two failed fixes, stop. The hypothesis is wrong, so go back to step 3 and list what you know and what you only assumed.
- After three, question the design and tell the developer what you found before trying again.
- Do not bundle refactoring or upgrades into a fix. They make the cause unprovable.
- Remove temporary logging before finishing, and never log secrets or personal data.

## Gotchas

- An error message describes where the program noticed the problem, not where it started.
- "It works after a restart" or "after clearing the cache" is a clue about state, not a fix.
- A test that passes on rerun is still broken. Find the race.
- Library bugs are rarer than misuse. Check the installed version's documentation and changelog before blaming the library.
- Removing the last change can make a bug disappear by shifting timing. Without an explanation, it is not solved.

## Report format

```text
Symptom:    <what was observed, and how to reproduce it>
Cause:      <the mechanism, with file and line>
Evidence:   <what proved it, and what was ruled out>
Fix:        <what changed, and why there>
Proof:      <the test that fails without the fix, and the wider checks run>
Open:       <anything unexplained>
```

If the cause is not proven, say so and give the leading hypothesis with the next experiment. Do not present a guess as a conclusion.
