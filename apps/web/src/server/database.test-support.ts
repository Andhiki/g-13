import { Effect } from "effect";
import type { createDatabase } from "@g13/db/client";
import { Database } from "./database";

/** Runs a program that only needs the database. Defects reject, so tests fail loudly. */
export function runDatabase<A>(
  db: ReturnType<typeof createDatabase>,
  program: Effect.Effect<A, never, Database>,
): Promise<A> {
  return Effect.runPromise(program.pipe(Effect.provide(Database.layer(db))));
}
