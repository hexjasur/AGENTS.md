---
name: python-best-practices
description: Write, structure, and review modern Python with uv, Ruff, type checking, and pytest, covering project layout, dependencies, typing, error handling, async code, and packaging. Use when creating or changing Python code, scripts, or services, setting up pyproject.toml, fixing type, import, or asyncio errors, migrating from pip, Poetry, or requirements.txt, or reviewing a Python pull request.
license: MIT
metadata:
  author: hexjasur
  version: "1.0.0"
  last_reviewed: "2026-12-25"
---

# Python Best Practices

Follow the toolchain the project already has. For a new project, use uv, Ruff, a type checker, and pytest, all configured in `pyproject.toml`.

## Procedure

```text
- [ ] 1. Identify the Python version, dependency tool, and configured checks
- [ ] 2. Type the boundaries: function signatures, parsed input, public API
- [ ] 3. Implement with the standard library first
- [ ] 4. Handle errors where they can be handled, and keep the cause
- [ ] 5. Test behavior with pytest, including the failure path
- [ ] 6. Run format, lint, type check, and tests through the project's tool
```

1. Read `pyproject.toml`, the lockfile, `.python-version`, and CI. `uv.lock` means uv, `poetry.lock` means Poetry. Do not mix tools, and do not use syntax newer than `requires-python` allows.
2. Annotate parameters and return types. Use `X | None`, built-in generics (`list[str]`), `Protocol` for duck typing, and `TypedDict` or dataclasses instead of loose dictionaries. Validate external data once at the edge (for example with Pydantic), then pass typed objects inward.
3. Prefer `pathlib`, `dataclasses`, `enum`, `itertools`, and `contextlib` to new dependencies. Keep imports free of side effects, and put script entry points behind `if __name__ == "__main__":`.
4. Catch the narrowest exception. Use `raise NewError(...) from exc` to keep the cause. Use context managers for files, locks, connections, and temporary directories.
5. Use fixtures for setup, `tmp_path` for files, `monkeypatch` for environment variables, and `parametrize` for cases. Assert on results rather than on calls to internals.
6. With uv: `uv run ruff format`, `uv run ruff check`, the configured type checker, then `uv run pytest`. In CI, install with `uv sync --locked` so a stale lockfile fails.

## Guardrails

- Never use a mutable default argument (`def f(items=[])`). Default to `None` and create the value inside.
- Never write a bare `except:` or `except Exception: pass`. Bare `except` also swallows `KeyboardInterrupt` and `asyncio.CancelledError`.
- Never call `eval`, `exec`, `pickle.loads`, or `yaml.load` without a safe loader on untrusted data.
- Never pass user input to `subprocess` with `shell=True`. Pass a list of arguments.
- Never build SQL with f-strings. Use bound parameters.
- Never install into the system Python. Use the project environment.
- Do not silence the type checker with a bare `# type: ignore`. Name the error code and the reason.

## Gotchas

- A blocking call (`requests`, `time.sleep`, heavy CPU work) inside `async def` stalls every task. Use an async client or `asyncio.to_thread`.
- `asyncio.create_task` keeps only a weak reference, so an unreferenced task can vanish and its exception is lost. Use `asyncio.TaskGroup` (3.11+).
- `assert` disappears under `python -O`. Do not use it to validate input.
- `datetime.utcnow()` returns a naive value and is deprecated. Use `datetime.now(timezone.utc)`.
- Text files use the platform encoding unless you pass `encoding="utf-8"`. This breaks on Windows first.
- Late-binding closures in loops capture the variable, not its value. Bind it with a default argument or `functools.partial`.
- A local file named like a library (`json.py`, `types.py`) shadows the real module.
- `==` on floats is fragile. Use `math.isclose`, or `Decimal` for money.
- Threads run Python bytecode in parallel only on free-threaded builds. Use processes for CPU-bound work elsewhere.

## Report format

State the Python version and tools used, what changed, and the checks run with their results. In a review, order findings by severity (wrong result or security, resource leak or async misuse, typing, style), each with location and fix.

Read `references/python-reference.md` for a `pyproject.toml` template, uv commands, async and typing patterns, a CI job, and migration steps.
