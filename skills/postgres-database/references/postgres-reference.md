# PostgreSQL reference

Load this after `SKILL.md` when writing a migration, tuning a query, or diagnosing locks.

## Schema template

```sql
CREATE TABLE customers (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text NOT NULL CHECK (length(email) <= 320),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX customers_email_key ON customers (lower(email));

CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled')),
  total_cents bigint NOT NULL CHECK (total_cents >= 0),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_customer_created_idx ON orders (customer_id, created_at DESC);
CREATE INDEX orders_pending_idx ON orders (created_at) WHERE status = 'pending';
```

For UUID keys, prefer time-ordered UUIDv7 to random UUIDv4, which scatters index writes. PostgreSQL 18 and later provide `uuidv7()`; generate them in the application on older versions.

## Migration preamble

```sql
SET lock_timeout = '5s';
SET statement_timeout = '15min';
```

If the lock is not acquired in time, the migration fails without harm. Retry when traffic is lower instead of raising the limit.

## Index without blocking writes

```sql
-- Outside a transaction block. Most migration tools need a per-file setting for this.
CREATE INDEX CONCURRENTLY IF NOT EXISTS orders_status_idx ON orders (status);

-- Find leftovers from a failed attempt. IF NOT EXISTS skips an invalid index, so drop it first.
SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
```

## Make an existing column required

```sql
-- Migration 1: brief lock, new rows are checked from now on
ALTER TABLE orders ADD CONSTRAINT orders_region_not_null CHECK (region IS NOT NULL) NOT VALID;
-- Backfill in batches, then migration 2: scans the table but allows writes
ALTER TABLE orders VALIDATE CONSTRAINT orders_region_not_null;
-- Migration 3: uses the validated constraint, so no second scan
ALTER TABLE orders ALTER COLUMN region SET NOT NULL;
ALTER TABLE orders DROP CONSTRAINT orders_region_not_null;
```

## Batch backfill

```sql
-- Repeat from a script, moving :last_id forward, until no row is updated. Commit each batch.
WITH batch AS (
  SELECT id FROM orders
  WHERE id > :last_id AND region IS NULL
  ORDER BY id
  LIMIT 5000
  FOR UPDATE SKIP LOCKED
)
UPDATE orders SET region = 'unknown' FROM batch WHERE orders.id = batch.id
RETURNING orders.id;
```

Pause between batches and watch replication lag. `SKIP LOCKED` can leave rows behind, so finish with a pass over `region IS NULL`.

## Keyset pagination

```sql
SELECT id, created_at, total_cents
FROM orders
WHERE customer_id = $1 AND (created_at, id) < ($2, $3)
ORDER BY created_at DESC, id DESC
LIMIT 50;
```

## Diagnose

```sql
-- Slowest statements (needs the pg_stat_statements extension)
SELECT calls, round(mean_exec_time) AS mean_ms, round(total_exec_time) AS total_ms, left(query, 120) AS query
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 20;

-- Who blocks whom
SELECT pid, pg_blocking_pids(pid) AS blocked_by, state, now() - xact_start AS open_for, left(query, 100) AS query
FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0;

-- Indexes that have not been used since statistics were reset
SELECT relname, indexrelname, pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes WHERE idx_scan = 0 ORDER BY pg_relation_size(indexrelid) DESC;
```

`EXPLAIN ANALYZE` executes the statement. Wrap a write in `BEGIN; ... ROLLBACK;`. Check replicas and unique constraints before dropping an "unused" index.

## Reading a plan

| Sign | Likely meaning |
| --- | --- |
| Estimated 1 row, actual 100,000 | Stale statistics or correlated columns: `ANALYZE`, `CREATE STATISTICS` |
| Seq Scan with a high "Rows Removed by Filter" | Missing or unusable index |
| Nested Loop with a very high loop count | Bad estimate, or an N+1 written as a join |
| Sort with "external merge Disk" | An index in sort order, or more `work_mem` for that query |
| Index Only Scan with many Heap Fetches | The table needs vacuuming |

## Row-level security

```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;

CREATE POLICY orders_tenant ON orders
  USING (customer_id = (SELECT current_setting('app.customer_id')::bigint))
  WITH CHECK (customer_id = (SELECT current_setting('app.customer_id')::bigint));
```

Set the value with `SET LOCAL app.customer_id = '42'` or `set_config('app.customer_id', $1, true)` in the same transaction. Index every column a policy filters on, and test as a second tenant and as an anonymous role.

## ORM notes

- **Prisma:** create the migration with `prisma migrate dev --create-only`, edit the SQL, then apply it. Use `migrate deploy` in production, never `db push`.
- **Drizzle:** review the output of `drizzle-kit generate`. Keep `push` for local prototypes.
- **Any ORM:** put bulk work in SQL, select only the columns you need, and log queries in development.

## Sources

- [ALTER TABLE and its locks](https://www.postgresql.org/docs/current/sql-altertable.html)
- [Explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- [CREATE INDEX](https://www.postgresql.org/docs/current/sql-createindex.html)
- [Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html)
- [Row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [Don't Do This, PostgreSQL wiki](https://wiki.postgresql.org/wiki/Don%27t_Do_This)
- [PgBouncer features by pooling mode](https://www.pgbouncer.org/features.html)
