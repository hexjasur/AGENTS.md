# Python reference

Load this after `SKILL.md` when setting up a project, migrating tools, or writing async code. Check versions against the current documentation.

## New project

```sh
uv init --package my-app
cd my-app
uv add httpx pydantic
uv add --dev ruff pytest mypy
uv run pytest
```

Commit `pyproject.toml`, `uv.lock`, and `.python-version`. Ignore `.venv/`.

## `pyproject.toml`

```toml
[project]
name = "my-app"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = ["httpx>=0.27", "pydantic>=2"]

[dependency-groups]
dev = ["mypy", "pytest", "ruff"]

[tool.ruff]
line-length = 100

[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP", "ASYNC", "S", "RUF"]

[tool.ruff.lint.per-file-ignores]
"tests/**" = ["S101"]   # assert is how pytest works

[tool.mypy]
strict = true

[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-ra --strict-markers"
xfail_strict = true
```

Pick a minimum Python version that still receives security fixes; see the [status of Python versions](https://devguide.python.org/versions/). Adopt `strict` typing module by module in an existing code base.

## Everyday uv commands

| Task | Command |
| --- | --- |
| Install exactly what is locked | `uv sync --locked` |
| Add or remove a dependency | `uv add <pkg>`, `uv remove <pkg>` |
| Upgrade one package | `uv lock --upgrade-package <pkg>` |
| Run a tool without installing it | `uvx <tool>` |
| Run a script with inline dependencies | `uv run script.py` with a `# /// script` header |

## Typed boundary

```python
from pydantic import BaseModel, ConfigDict


class Order(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str
    total_cents: int


def parse_order(raw: bytes) -> Order:
    return Order.model_validate_json(raw)  # raises ValidationError with field details
```

## Structured concurrency

```python
import asyncio

import httpx


async def fetch_all(urls: list[str], limit: int = 10) -> list[str]:
    semaphore = asyncio.Semaphore(limit)

    async with httpx.AsyncClient(timeout=10) as client:

        async def fetch(url: str) -> str:
            async with semaphore:
                response = await client.get(url)
                response.raise_for_status()
                return response.text

        async with asyncio.TaskGroup() as group:
            tasks = [group.create_task(fetch(url)) for url in urls]

    return [task.result() for task in tasks]
```

One failure cancels the other tasks and raises an `ExceptionGroup`; handle it with `except*`. When you catch `asyncio.CancelledError` to clean up, raise it again.

## CI job

```yaml
- uses: actions/checkout@<sha>
- uses: astral-sh/setup-uv@<sha>
- run: uv sync --locked
- run: uv run ruff format --check
- run: uv run ruff check
- run: uv run mypy .
- run: uv run pytest
```

Pin actions to full commit SHAs (see `github-actions`).

## Migrating to uv

1. From `requirements.txt`: run `uv init --bare`, then `uv add -r requirements.txt`. Move development tools to the `dev` group.
2. From Poetry: move `[tool.poetry]` metadata to the standard `[project]` table and development groups to `[dependency-groups]`, then run `uv lock`.
3. Compare resolved versions before and after, and run the full test suite.
4. Update CI, the Dockerfile, and docs in the same change. Then delete the old lockfile, so only one tool owns the dependencies.

## Sources

- [uv documentation](https://docs.astral.sh/uv/)
- [Ruff rules](https://docs.astral.sh/ruff/rules/)
- [Python typing documentation](https://typing.python.org/en/latest/)
- [asyncio tasks](https://docs.python.org/3/library/asyncio-task.html)
- [Python Packaging User Guide](https://packaging.python.org/en/latest/)
- [pytest good practices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)
