/** Database connection and migrations. @see docs/pipeline.md */

import { readdirSync, readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import pg from "pg";

/** The parts of a Postgres connection the pipeline uses. */
export type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query<T = any>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  /** Run one or more statements without parameters. */
  exec(sql: string): Promise<unknown>;
};

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), "migrations");

/** Any constant works, as long as every publish uses the same one. */
const LOCK_ID = 72_616_111;

/** Connect using DATABASE_URL, run `fn`, and always disconnect. */
export async function withDatabase<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is required.");
  }
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return await fn({
      query: <T>(sql: string, params?: unknown[]) =>
        client.query(sql, params) as unknown as Promise<{ rows: T[] }>,
      exec: (sql) => client.query(sql),
    });
  } finally {
    await client.end();
  }
}

/** Run `fn` in a transaction that only one pipeline run can hold at a time. */
export async function inTransaction<T>(db: Db, fn: () => Promise<T>): Promise<T> {
  await db.exec("begin");
  try {
    await db.query("select pg_advisory_xact_lock($1)", [LOCK_ID]);
    const result = await fn();
    await db.exec("commit");
    return result;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

/** Apply migrations that have not run yet. Returns their file names. */
export async function migrate(db: Db): Promise<string[]> {
  return inTransaction(db, async () => {
    await db.exec(
      `create table if not exists public.schema_migrations (
         name text primary key,
         applied_at timestamptz not null default now()
       )`
    );
    const { rows } = await db.query<{ name: string }>("select name from public.schema_migrations");
    const applied = new Set(rows.map((r) => r.name));
    const pending = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql") && !applied.has(f))
      .sort();
    for (const name of pending) {
      await db.exec(readFileSync(join(MIGRATIONS_DIR, name), "utf-8"));
      await db.query("insert into public.schema_migrations (name) values ($1)", [name]);
    }
    return pending;
  });
}
