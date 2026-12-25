import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import type { createDatabase } from "@g13/db/client";

export type DrizzleDatabase = ReturnType<typeof createDatabase>;

/** The app's D1 database. A failed query is a defect: callers never recover from it. */
export class Database extends Context.Service<
  Database,
  { query<A>(run: (db: DrizzleDatabase) => Promise<A>): Effect.Effect<A> }
>()("g13/server/Database") {
  static readonly layer = (db: DrizzleDatabase) =>
    Layer.succeed(Database, Database.of({ query: (run) => Effect.promise(() => run(db)) }));

  static readonly query = <A>(run: (db: DrizzleDatabase) => Promise<A>) =>
    Database.use((database) => database.query(run));
}

/**
 * A list as a one-parameter table with `key` (its index) and `value` columns. D1 allows 100 bound
 * parameters per statement, which one parameter per item runs into.
 */
export function listTable(values: readonly (string | number)[]): SQL {
  return sql`json_each(${JSON.stringify(values)})`;
}

/** A list for `inArray` and `notInArray`, bound as one parameter. */
export function listValues(values: readonly (string | number)[]): SQL {
  return sql`(select value from ${listTable(values)})`;
}

/** Slices a `limit(pageSize + 1)` keyset query into one page and its next cursor. */
export function sliceKeysetPage<Row, Cursor>(
  rows: Row[],
  pageSize: number,
  cursor: (last: Row) => Cursor,
): { rows: Row[]; nextCursor: Cursor | null } {
  const page = rows.slice(0, pageSize);
  const last = page.at(-1);
  return { rows: page, nextCursor: last && rows.length > page.length ? cursor(last) : null };
}
