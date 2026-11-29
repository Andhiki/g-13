import { Cause, Effect, Exit } from "effect";
import type { createDatabase } from "@g13/db/client";
import { Database } from "./database";
import { failureResponse, type HttpFailure } from "./http-failure";

type TestDatabase = ReturnType<typeof createDatabase>;

/** Runs a program that only needs the database. Failures and defects reject, so tests fail loudly. */
export function runDatabase<A, E>(
  db: TestDatabase,
  program: Effect.Effect<A, E, Database>,
): Promise<A> {
  return Effect.runPromise(program.pipe(Effect.provide(Database.layer(db))));
}

/** `runDatabase` and `runDatabaseResult` bound to one test database. */
export function databaseRunners(db: TestDatabase) {
  return {
    run: <A, E>(program: Effect.Effect<A, E, Database>) => runDatabase(db, program),
    result: <A, E extends HttpFailure>(program: Effect.Effect<A, E, Database>) =>
      runDatabaseResult(db, program),
  };
}

/** A program's data, or the failure code the client would receive. Defects reject. */
export async function runDatabaseResult<A, E extends HttpFailure>(
  db: TestDatabase,
  program: Effect.Effect<A, E, Database>,
): Promise<{ data: A; error: null } | { data: null; error: string }> {
  const exit = await Effect.runPromiseExit(program.pipe(Effect.provide(Database.layer(db))));
  if (Exit.isSuccess(exit)) return { data: exit.value, error: null };
  const { status, body } = failureResponse(exit.cause);
  if (status === 500) throw new Error(Cause.pretty(exit.cause));
  return { data: null, error: body.code };
}
