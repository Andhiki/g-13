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
