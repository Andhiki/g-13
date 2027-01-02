# Server code

Server logic runs on Effect 4 behind TanStack Start server functions. `users/` is the reference feature: match its shape. Reasons in [ADR 0005](../../../../docs/adr/0005-server-feature-folders.md) and [ADR 0006](../../../../docs/adr/0006-effect-server-logic.md).

## Adding an operation

The work is done when `bun run check` exits 0.

1. **Model** (`packages/domain/src/<entity>.ts`): a `Schema.Struct` model and a branded ID. A new domain file also needs an `exports` entry in `packages/domain/package.json` and an entry in its `tsdown.config.ts`; `scripts/repo-policy.test.ts` rejects a file that has neither.
2. **Input** (`<feature>/schemas.ts`): `Schema.toStandardSchemaV1(Schema.Struct({ ... }))`, with ID fields typed by the domain ID schema. This file is client-safe; forms validate with it through `validateInput` (`server/validation.ts`).
3. **Failures** (`<feature>/errors.ts`): one `Schema.TaggedError` per expected failure, declaring `readonly code` from the `failureStatus` catalog in `http-failure.ts`, which also sets its HTTP status. Reuse a catalog code (`NOT_FOUND`, `CONFLICT`, `INVALID_INPUT`, ...); add one only when a screen must react to it differently. Clients own the message for each code, so a failure sends structured details (`resetAt`), never display copy. Shared failures such as `Forbidden` are in `http-failure.ts`. Code that fails before an Effect program runs (middleware, validators) answers with `rejectRequest(failure)` from `runtime.ts`, so the client sees one `{ code, ...details }` shape.
4. **Data access** (`<feature>/repository.ts`): a function returning `Database.query(async (db) => ...)`. Annotate the callback with the domain type (`async (db): Promise<User[]> =>`) when the select is a model or a `Pick` of one. A write that stamps a time takes `now: number` from the service, which reads `Clock.currentTimeMillis`.
5. **Policy** (`<feature>/service.ts`): `Effect.fn("name")(function* (actor: Actor, input) { ... })`. Check the permission first with `@g13/auth`, fail with `return yield* new SomeFailure()`, and call repositories with `yield*`.
6. **Transport** (`<feature>/handler.ts`): `createServerFn(...).middleware([authorize(permission)]).validator(validateRequest(Input)).handler(({ data, context: { session } }) => runHandler(service(session.user, data)))`. A bare `.validator(Input)` would return TanStack's raw issue list instead of `{ code: "INVALID_INPUT" }`.
7. **Test** (`<feature>/service.test.ts`): run the service against real D1 from `createTestPlatformProxy()`.

## Effect 4

Most Effect examples in training data are Effect 3 and will not compile. The installed declarations are the source of truth: `apps/web/node_modules/effect/dist/<Module>.d.ts`.

## Rules the compiler enforces

`typecheck` runs `effect-tsgo tsrs`: one pass reports type errors and fails on Effect mistakes that are valid TypeScript — an Effect that is never run (`floatingEffect`), `yield` without `*`, and a failure yielded without `return`. Rule severities live in the `@effect/language-service` plugin entry of each `tsconfig.json`.

- `runHandler` accepts a program only when every failure in its error type declares `status` and `code`. Anything undeclared is logged and returned as a 500 `INTERNAL_ERROR`. A failed query is a defect, so it lands there.
- A branded ID only accepts its own brand: a `LecturerId` passed where a `ReviewId` is expected fails to compile. New IDs are `XId.make(crypto.randomUUID())`.
- Route modules may load a feature's `handler.ts` and client-safe modules (schemas, errors, pure rules), never a service or repository. `src/architecture.test.ts` enforces this, and `scripts/repo-policy.test.ts` keeps the rest of the layout in shape.

## Traps the compiler misses

- Work outside a request (the notification cron, Better Auth hooks) runs through `runBackground`, on the same runtime as `runHandler`.
- A feature that needs services beyond `Database` wires them in its own `layer.ts`, merged into `AppLayer` in `runtime.ts` (today only `reviews/`). Its tests provide doubles for them.
- An external service is a `Context.Service` whose live `layer` needs `HttpClient` (`effect/http`) and decodes responses with `Schema`, failing closed: to its own result when the program can go on, as moderation does, or to a declared failure when it cannot, as `Captcha` does. Add its stand-in to `e2eIntegrationsLayer` in `src/test/adapters/`; `runtime.ts` is the only place that chooses between the two.

## Tests

- `databaseRunners(db)` (`database.test-support.ts`) returns `run` (resolves the value; failures reject) and `result` (`{ data, error }` exactly as the client would receive it). Pass `{ now }` to fix the clock.
- `testActor(id, role)` (`actor.test-support.ts`) builds the signed-in `Actor`; `runReviewProgram` (`reviews/review.test-support.ts`) adds captcha, moderation and rate-limit doubles.
- Test an HTTP integration with `runWithFetch(program, stub)` from `@/test/http`: the stub receives each outgoing `Request`.
- Build fixture IDs with `XId.make("fixture-id")`.
