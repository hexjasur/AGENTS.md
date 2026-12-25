---
name: nextjs-app-router
description: Build, migrate, and review Next.js 16+ App Router applications, including Server and Client Components, Cache Components and "use cache", revalidation, Suspense streaming, Server Actions, proxy.ts, and async request APIs. Use when working in a Next.js app directory, fixing caching, stale data, hydration, or blocking-route errors, securing Server Actions, or upgrading from Next.js 14 or 15.
license: MIT
compatibility: Written for Next.js 16 and later. Check the installed version before applying it to older apps.
metadata:
  author: hexjasur
  version: "1.0.0"
  last_reviewed: "2026-12-25"
---

# Next.js App Router

Next.js 16 changed caching, request APIs, and middleware, so patterns from memory are often wrong. Read the installed version first, then its own documentation.

## Procedure

```text
- [ ] 1. Read the installed version, next.config, and the bundled docs
- [ ] 2. Decide per component: server or client, static, cached, or per request
- [ ] 3. Fetch on the server through a data access layer
- [ ] 4. Cache on purpose with "use cache", cacheLife, and cacheTag
- [ ] 5. Stream request-time work behind Suspense
- [ ] 6. Mutate through Server Actions that authorize and validate
- [ ] 7. Run a production build and test it
```

1. Check `next` in `package.json` and whether `cacheComponents` is enabled in `next.config`. The answer decides which caching model applies. Recent versions ship their documentation in `node_modules/next/dist/docs/`; prefer it to memory.
2. Components are Server Components by default. Add `'use client'` only at the leaf that needs state, effects, or browser APIs. Pass server-rendered content through `children` instead of turning a whole tree into client code.
3. Query data in Server Components or in a module that starts with `import 'server-only'`. Return only the fields the UI needs, because every prop given to a Client Component reaches the browser.
4. With Cache Components, nothing is cached until you say so. Put `'use cache'` first in the function, and pair it with `cacheLife` and `cacheTag`.
5. Wrap components that read `params`, `searchParams`, `cookies()`, `headers()`, or uncached data in `<Suspense>` with a fallback of the same size. Start independent requests together to avoid waterfalls.
6. Treat every Server Action as a public POST endpoint. Authenticate, authorize the specific record, validate the input, mutate, then invalidate the cache.
7. Run `next build` and `next start`. Development mode hides caching and prerendering behavior. Run ESLint or Biome separately, because `next build` no longer lints.

## Which invalidation

| Need | Use |
| --- | --- |
| The user must see their own change at once | `updateTag(tag)`, in Server Actions only |
| Everyone can see slightly stale data while it refreshes | `revalidateTag(tag, 'max')` |
| No tag exists for the data on a route | `revalidatePath(path)` |
| Only uncached data on the current page changed | `refresh()` in a Server Action |

## Guardrails

- Never read `params`, `searchParams`, `cookies()`, `headers()`, or `draftMode()` synchronously. They are promises, and version 16 removed the synchronous fallback.
- Never rely on `proxy.ts` or a layout as the only authorization check. Verify again where data is read or changed.
- Never read cookies or headers inside a shared `'use cache'` function. Read them outside and pass the value as an argument, which makes it part of the cache key.
- Never return raw database rows from a Server Action or pass them to a Client Component.
- Never put a secret in a `NEXT_PUBLIC_` variable. Those values are inlined into the browser bundle.
- Do not fetch your own Route Handler from a Server Component. Call the function directly.
- Do not turn on `cacheComponents` as a quick rename in an existing app. It changes how every route renders and needs the migration guide.

## Gotchas

- `middleware.ts` is now `proxy.ts` with an exported `proxy` function on the Node.js runtime. Cache options on `fetch` have no effect inside it.
- `revalidateTag(tag)` with one argument is deprecated and fails type checking. Pass a profile such as `'max'`.
- `redirect()` and `notFound()` work by throwing. Call them outside `try/catch`, or the catch block swallows them.
- With Cache Components, `await params` at the top of a dynamic page fails the build unless `generateStaticParams` returns at least one value. Pass the promise to a child inside `<Suspense>` instead.
- `new Date()`, `Math.random()`, and `crypto.randomUUID()` need a decision under Cache Components: cache the value, or defer it with `await io()` inside Suspense.
- An in-memory cache entry may not survive between serverless requests. Use `'use cache: remote'` when it must be shared.
- Every parallel route slot needs a `default.tsx`, or the build fails.
- `images.domains` is deprecated; use `remotePatterns`. `images.qualities` allows only 75 by default.
- Turbopack is the default for `next build`. A custom `webpack` config fails the build unless you migrate it or pass `--webpack`.
- Hydration errors come from output that differs between server and client: dates, locale, random values, `window` checks, and invalid HTML nesting.
- `next lint`, `serverRuntimeConfig`, and `publicRuntimeConfig` were removed.

## Report format

State the Next.js version and caching model, which parts of each route are static, cached, or per request, how data is invalidated after each mutation, and where authorization happens. List the results of the production build and the paths you tested.

Read `references/nextjs-reference.md` for a cached page with streaming, a safe Server Action, a data access layer, `proxy.ts`, cache profiles, and the version 16 upgrade checklist.
