# Next.js App Router reference

Load this after `SKILL.md` when writing pages, caching, mutations, or an upgrade. The examples target Next.js 16 with Cache Components enabled.

## Configuration

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true, // set it explicitly; leaving it out logs a warning
};

export default nextConfig;
```

Apps without `cacheComponents` use the previous caching model. Do not mix advice from the two.

## Data access layer

```ts
// lib/posts.ts
import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { db } from './db';

export async function getPosts() {
  'use cache';
  cacheLife('hours');
  cacheTag('posts');
  return db.post.findMany({ select: { id: true, title: true, slug: true } });
}
```

## Static, cached, and per-request on one page

```tsx
// app/blog/page.tsx
import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { getPosts } from '@/lib/posts';

export default function BlogPage() {
  return (
    <main>
      <h1>Blog</h1>
      <PostList />
      <Suspense fallback={<p>Loading your preferences…</p>}>
        <Preferences />
      </Suspense>
    </main>
  );
}

// Cached data, so this is part of the static shell.
async function PostList() {
  const posts = await getPosts();
  return <ul>{posts.map((post) => <li key={post.id}>{post.title}</li>)}</ul>;
}

// Reads the request, so this streams in.
async function Preferences() {
  const theme = (await cookies()).get('theme')?.value ?? 'light';
  return <p>Theme: {theme}</p>;
}
```

## Typed dynamic route

```tsx
// app/blog/[slug]/page.tsx
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getPost } from '@/lib/posts';

export default function Page({ params }: PageProps<'/blog/[slug]'>) {
  return (
    <Suspense fallback={<p>Loading post…</p>}>
      <Post params={params} />
    </Suspense>
  );
}

// `params` is only known at request time, so read it inside the Suspense boundary.
async function Post({ params }: Pick<PageProps<'/blog/[slug]'>, 'params'>) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  return <article><h1>{post.title}</h1></article>;
}
```

`PageProps`, `LayoutProps`, and `RouteContext` are global types created by `next dev`, `next build`, or `npx next typegen`.

## Server Action

```ts
// app/posts/actions.ts
'use server';

import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import * as z from 'zod';
import { getSession } from '@/lib/session';
import { db } from '@/lib/db';

const Input = z.object({ id: z.string().min(1), title: z.string().trim().min(1).max(200) });

export async function renamePost(_previous: { error?: string }, formData: FormData) {
  const session = await getSession();
  if (!session) redirect('/login');

  const input = Input.safeParse(Object.fromEntries(formData));
  if (!input.success) return { error: 'Enter a title of 1 to 200 characters.' };

  // Ownership is part of the query, so another user's id changes nothing.
  const { count } = await db.post.updateMany({
    where: { id: input.data.id, authorId: session.userId },
    data: { title: input.data.title },
  });
  if (count === 0) return { error: 'Post not found.' };

  updateTag('posts');
  return {};
}
```

Connect it with `useActionState` in a Client Component. Rate-limit expensive or unauthenticated actions.

## `proxy.ts`

```ts
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  // An optimistic redirect for a better experience. The page and actions still check the session.
  if (!request.cookies.has('session')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

export const config = { matcher: ['/dashboard/:path*'] };
```

## Cache profiles

| Profile | `stale` | `revalidate` | `expire` |
| --- | --- | --- | --- |
| `default` | 5 min | 15 min | never |
| `seconds` | 30 s | 1 s | 60 s |
| `minutes` | 5 min | 1 min | 1 h |
| `hours` | 5 min | 1 h | 1 day |
| `days` | 5 min | 1 day | 1 week |
| `weeks` | 5 min | 1 week | 30 days |
| `max` | 5 min | 30 days | 1 year |

Entries with the `seconds` profile, `revalidate: 0`, or an `expire` under five minutes are left out of the prerendered shell.

## Upgrade to 16

1. Use Node.js 20.9 or later (prefer a supported LTS) and TypeScript 5.1 or later.
2. Run `npx @next/codemod@canary upgrade latest` on a clean branch and review the diff.
3. Await every `params`, `searchParams`, `cookies()`, `headers()`, and `draftMode()`, including in metadata image files.
4. Rename `middleware` to `proxy`. Keep `middleware` only if you need the Edge runtime.
5. Add the second argument to `revalidateTag`, and drop the `unstable_` prefix from `cacheLife` and `cacheTag`.
6. Add `default.tsx` to parallel route slots. Move lint to its own script.
7. Check the changed `next/image` defaults and any custom `webpack` config.
8. Build, start, and test. Adopt `cacheComponents` afterward as a separate change.

## Sources

- [Upgrading to version 16](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Caching](https://nextjs.org/docs/app/getting-started/caching)
- [Revalidating](https://nextjs.org/docs/app/getting-started/revalidating)
- [Data security](https://nextjs.org/docs/app/guides/data-security)
- [Proxy](https://nextjs.org/docs/app/getting-started/proxy)
- [Migrating to Cache Components](https://nextjs.org/docs/app/guides/migrating-to-cache-components)
