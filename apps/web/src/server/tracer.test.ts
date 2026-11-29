import { expect, test } from "bun:test";
import { Effect, Exit, Schema } from "effect";
import { workersTracer } from "./tracer";

class Boom extends Schema.TaggedError<Boom>()("Boom", {}) {}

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

test("Effect spans nest, carry request attributes, and record failures in Workers tracing", async () => {
  const child = Effect.fn("child")(function* () {
    yield* Effect.annotateCurrentSpan("review.id", "review-1");
    // Stands in for a binding call Cloudflare instruments, such as a D1 query.
    yield* Effect.sync(() => tracing.startSpan("d1_all").end());
  });
  const parent = Effect.fn("parent")(function* () {
    yield* child();
    return yield* new Boom();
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
  expect(parentSpan?.status).toBe("error");
  expect(parentSpan?.exceptions).toHaveLength(1);
  expect(childSpan?.status).toBeUndefined();
  expect(spans.every((span) => span.ended)).toBe(true);
  expect(querySpan?.ended).toBe(true);
});
