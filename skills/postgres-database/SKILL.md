---
name: postgres-database
description: Design PostgreSQL schemas, write safe zero-downtime migrations, tune queries and indexes, and manage transactions, connection pools, and row-level security, directly or through Prisma, Drizzle, or another ORM. Use when adding or changing tables, columns, or indexes, writing a migration for a live database, fixing slow queries, deadlocks, lock timeouts, or too many connections, or reviewing SQL and ORM code.
license: MIT
metadata:
  author: hexjasur
  version: "1.0.0"
  last_reviewed: "2026-12-25"
---

# PostgreSQL

Let the database enforce what must always be true. Assume every migration runs against a large table while the old version of the app is still serving traffic.

## Procedure

```text
- [ ] 1. Check the server version, table sizes, ORM, and migration tool
- [ ] 2. Model the data with types and constraints
- [ ] 3. Add indexes for real queries, including foreign keys
- [ ] 4. Split risky schema changes into expand, backfill, and contract
- [ ] 5. Keep transactions short and pool connections
- [ ] 6. Measure with EXPLAIN (ANALYZE, BUFFERS) on realistic data
- [ ] 7. Review the generated SQL, the locks it takes, and the way back
```

1. Run `SELECT version()` and look at row counts first. A migration that is harmless on 1,000 rows can block production on 50 million.
2. Use `bigint` identity or UUID keys, `timestamptz` for moments in time, `text` with a `CHECK` instead of arbitrary `varchar(n)`, and `numeric` or integer minor units for money. Make columns `NOT NULL` unless absence means something. Add `UNIQUE`, `CHECK`, and `FOREIGN KEY` constraints; application checks alone lose races.
3. PostgreSQL does not index the referencing side of a foreign key. Add that index when you join on it or delete parents. In a composite index, put equality columns before range or sort columns.
4. Expand (add the new shape), deploy code that writes both, backfill in batches, switch reads, then contract (remove the old shape) in a later release.
5. Do not hold a transaction open across a network call or user input. Size the pool for the database, not for the number of app instances.
6. Compare estimated and actual rows, and find the step where the time goes. Run `ANALYZE` when the estimates are far off.
7. Read the SQL that an ORM generates before applying it. Know the rollback, and whether it loses data.

## Safe changes on a live table

| Change | Risk | Safer way |
| --- | --- | --- |
| Create an index | Blocks writes | `CREATE INDEX CONCURRENTLY`, outside a transaction |
| Add a `NOT NULL` column | Fails, or rewrites the table for a volatile default | Add it with a constant default, or nullable and backfill |
| `SET NOT NULL` on an existing column | Full scan under an exclusive lock | Add `CHECK (col IS NOT NULL) NOT VALID`, `VALIDATE` it, then `SET NOT NULL` |
| Add a foreign key or check | Scans while holding a lock | Add it `NOT VALID`, then `VALIDATE CONSTRAINT` separately |
| Change a column type | Often rewrites the table | New column, dual write, backfill, switch |
| Rename or drop a column | Breaks the running app version | Stop using it, deploy, then drop it in a later release |

## Guardrails

- Never build SQL by concatenating values. Bind parameters, and allowlist identifiers.
- Never run a migration without `lock_timeout`. A waiting `ALTER TABLE` makes every later query queue behind it.
- Never backfill a large table in one statement. Commit in batches by key range.
- Never edit a migration that has already run anywhere shared. Add a new one.
- Never run `DROP`, `TRUNCATE`, an unfiltered `UPDATE` or `DELETE`, or a production migration without explicit approval and a tested backup.
- Never let the application connect as a superuser or as the table owner.
- Do not add an index for every column. Each one slows writes and takes space.

## Gotchas

- A failed `CREATE INDEX CONCURRENTLY` leaves an `INVALID` index behind. Drop it before retrying.
- `NOT IN (subquery)` returns no rows when the subquery contains a `NULL`. Use `NOT EXISTS`.
- `OFFSET` pagination reads every skipped row. Use keyset pagination for deep pages.
- Read-then-write in application code loses updates. Use one atomic statement, `SELECT ... FOR UPDATE`, a version column, or `INSERT ... ON CONFLICT`.
- Under `REPEATABLE READ` and `SERIALIZABLE`, the application must retry on SQLSTATE `40001`. Retry deadlocks (`40P01`) too, and lock rows in a consistent order.
- Row-level security does not apply to the table owner unless you set `FORCE ROW LEVEL SECURITY`, and views bypass it unless they use `security_invoker` (15+).
- A pooler in transaction mode breaks session state: `SET`, session advisory locks, and `LISTEN`. Use `SET LOCAL` inside a transaction.
- An index is ignored when the query wraps the column in a function or cast. Index the expression or rewrite the predicate.
- ORMs cause N+1 queries silently. Log the SQL for one request and count the statements.

## Report format

State the server version, the change with the locks it takes, how it stays compatible with the running app, and the rollback. For tuning, show the plan and timing before and after on the same data. List what was not tested at production size.

Read `references/postgres-reference.md` for a schema template, migration recipes, batch backfill, diagnostic queries, row-level security, and sources.
