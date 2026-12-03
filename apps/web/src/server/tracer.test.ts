import { beforeEach, expect, test } from "bun:test";
import { Effect, Exit, Schema } from "effect";
import { workersTracer } from "./tracer";

/** Stands in for a feature's tagged error: an expected outcome, not a defect. */
class Declared extends Schema.TaggedError<Declared>()("Declared", {}) {}

/** Records what the tracer asks of Workers tracing; a new span's parent is the active one. */
class FakeSpan {
  readonly attributes: Record<string, boolean | number | string> = {};
  readonly exceptions: unknown[] = [];
  status: string | undefined;
  ended = false;
  constructor(
    readonly name: string,
    readonly parent: FakeSpan | undefined,
  ) {}
  setAttribute(key: string, value: boolean | number | string) {
    this.attributes[key] = value;
    return this;
  }
  recordException(exception: unknown) {
    this.exceptions.push(exception);
  }
  setStatus(status: { code: string }) {
    this.status = status.code;
    return this;
  }
  end() {
    this.ended = true;
  }
}

const spans: FakeSpan[] = [];
let active: FakeSpan | undefined;
const tracing = {
  startSpan(name: string) {
    const span = new FakeSpan(name, active);
    spans.push(span);
    return span;
  },
  withActiveSpan<T>(span: FakeSpan, callback: () => T): T {
    const previous = active;
    active = span;
    try {
      return callback();
    } finally {
      active = previous;
    }
  },
};

beforeEach(() => {
  spans.length = 0;
  active = undefined;
});

test("Effect spans nest and carry request attributes", async () => {
  const child = Effect.fn("child")(function* () {
    yield* Effect.annotateCurrentSpan("review.id", "review-1");
    // Stands in for a binding call Cloudflare instruments, such as a D1 query.
    yield* Effect.sync(() => tracing.startSpan("d1_all").end());
  });
  const parent = Effect.fn("parent")(function* () {
    yield* child();
    return yield* new Declared();
  });

  const exit = await Effect.runPromiseExit(
    parent().pipe(
      Effect.annotateSpans({ "user.id": "user-1", "user.role": "admin" }),
      Effect.provide(workersTracer(tracing)),
    ),
  );

  expect(Exit.isFailure(exit)).toBe(true);
  const [parentSpan, childSpan, querySpan] = spans;
  expect(spans.map((span) => [span.name, span.parent?.name])).toEqual([
    ["parent", undefined],
    ["child", "parent"],
    ["d1_all", "child"],
  ]);
  expect(childSpan?.attributes).toEqual({
    "user.id": "user-1",
    "user.role": "admin",
    "review.id": "review-1",
  });
  expect(parentSpan?.attributes).toEqual({ "user.id": "user-1", "user.role": "admin" });
  expect(spans.every((span) => span.ended)).toBe(true);
  expect(querySpan?.ended).toBe(true);
});

test("a declared failure leaves the span clean", async () => {
  const failing = Effect.fn("failing")(function* () {
    return yield* new Declared();
  });

  const exit = await Effect.runPromiseExit(failing().pipe(Effect.provide(workersTracer(tracing))));

  expect(Exit.isFailure(exit)).toBe(true);
  expect(spans).toHaveLength(1);
  expect(spans[0]?.status).toBeUndefined();
  expect(spans[0]?.exceptions).toHaveLength(0);
});

test("a defect records the exception and marks the span as an error", async () => {
  const failing = Effect.fn("failing")(function* () {
    return yield* Effect.die(new TypeError("no such table: lecturer_reviews"));
  });

  const exit = await Effect.runPromiseExit(failing().pipe(Effect.provide(workersTracer(tracing))));

  expect(Exit.isFailure(exit)).toBe(true);
  expect(spans).toHaveLength(1);
  expect(spans[0]?.status).toBe("error");
  expect(spans[0]?.exceptions).toEqual([expect.any(TypeError)]);
});
