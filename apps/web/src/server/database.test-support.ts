import { Cause, Clock, Effect, Exit } from "effect";
import type { createDatabase } from "@g13/db/client";
import { Database } from "./database";
import { failureResponse } from "./http-failure";
import type { HttpFailure } from "./http-failure";

type TestDatabase = ReturnType<typeof createDatabase>;

export type TestContext = {
  /** Fixes the clock; the system clock otherwise. */
  now?: number;
};

/** A program's data, or the `{ code, ...details }` failure the client would receive. */
export type TestResult<A> =
  { data: A; error: null } | ({ data: null; error: string } & Record<string, unknown>);

function fixedClock(now: number): Clock.Clock {
  const nanos = BigInt(now) * 1_000_000n;
  return {
    currentTimeMillisUnsafe: () => now,
    currentTimeMillis: Effect.succeed(now),
    currentTimeNanosUnsafe: () => nanos,
    currentTimeNanos: Effect.succeed(nanos),
    monotonicTimeNanosUnsafe: () => nanos,
    monotonicTimeNanos: Effect.succeed(nanos),
    sleep: () => Effect.void,
  };
}

function provide<A, E>(
  db: TestDatabase,
  program: Effect.Effect<A, E, Database>,
  { now }: TestContext,
): Effect.Effect<A, E> {
  const provided = program.pipe(Effect.provide(Database.layer(db)));
  return now === undefined
    ? provided
    : provided.pipe(Effect.provideService(Clock.Clock, fixedClock(now)));
}

/** Runs a program that only needs the database. Failures and defects reject, so tests fail loudly. */
export function runDatabase<A, E>(
  db: TestDatabase,
  program: Effect.Effect<A, E, Database>,
  context: TestContext = {},
): Promise<A> {
  return Effect.runPromise(provide(db, program, context));
}

/** A program's data, or the failure the client would receive. Defects reject. */
export async function runDatabaseResult<A, E extends HttpFailure>(
  db: TestDatabase,
  program: Effect.Effect<A, E, Database>,
  context: TestContext = {},
): Promise<TestResult<A>> {
  const exit = await Effect.runPromiseExit(provide(db, program, context));
  if (Exit.isSuccess(exit)) return { data: exit.value, error: null };
  const { status, body } = failureResponse(exit.cause);
  if (status === 500) throw new Error(Cause.pretty(exit.cause));
  const { code, ...details } = body;
  return { data: null, error: code, ...details };
}

/** `runDatabase` and `runDatabaseResult` bound to one test database. */
export function databaseRunners(db: TestDatabase) {
  return {
    run: <A, E>(program: Effect.Effect<A, E, Database>, context?: TestContext) =>
      runDatabase(db, program, context),
    result: <A, E extends HttpFailure>(
      program: Effect.Effect<A, E, Database>,
      context?: TestContext,
    ) => runDatabaseResult(db, program, context),
  };
}
