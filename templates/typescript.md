### TypeScript and JavaScript

- Avoid `any`. Use `unknown` with narrowing or precise generics, and type exported APIs explicitly.
- Do not silence errors with `@ts-ignore` or blanket lint disables. Use `@ts-expect-error` with a reason only when unavoidable.
- Handle every promise, and validate external data at the boundary where it enters.
