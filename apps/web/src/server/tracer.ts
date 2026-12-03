import { Cause, Context, Exit, Layer, Option, Result, Tracer } from "effect";

/** The part of a Workers span the bridge writes to. */
type WorkersSpanHandle = {
  setAttribute(key: string, value: boolean | number | string): unknown;
  recordException(exception: Parameters<Span["recordException"]>[0]): void;
  setStatus(status: TracingSpanStatus): unknown;
  end(): void;
};

/** The part of `tracing` from `cloudflare:workers` the bridge uses. */
type WorkersTracing = {
  startSpan(name: string): WorkersSpanHandle;
  withActiveSpan<T>(span: WorkersSpanHandle, callback: () => T): T;
};

/**
 * An Effect span paired with the Cloudflare Workers span it mirrors.
 *
 * It extends `NativeSpan`, Effect's default in-memory span, so Effect still
 * sees a normal span (IDs, attributes, status, `Effect.currentSpan`), and
 * forwards each change to `workers`, the span Cloudflare records and exports.
 */
class WorkersSpan extends Tracer.NativeSpan {
  constructor(
    options: ConstructorParameters<typeof Tracer.NativeSpan>[0],
    readonly workers: WorkersSpanHandle,
  ) {
    super(options);
  }

  /**
   * Called by `Effect.annotateCurrentSpan` and span `attributes` options.
   * Cloudflare accepts only string, number and boolean values, so other
   * values stay on the Effect span and are not sent.
   */
  override attribute(key: string, value: unknown) {
    super.attribute(key, value);
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      this.workers.setAttribute(key, value);
    }
  }

  /**
   * Called once when the traced Effect finishes. Only a defect — a failure
   * nobody declared — records an exception and marks the Cloudflare span as an
   * error. A declared failure such as `ReviewNotFound` or `ReviewRateLimited`
   * is an expected outcome: the client is answered with its catalog status.
   */
  override end(endTime: bigint, exit: Exit.Exit<unknown, unknown>) {
    super.end(endTime, exit);
    if (Exit.isFailure(exit)) this.recordUnexpected(exit.cause);
    this.workers.end();
  }

  /** Forwards a defect to Workers tracing; a declared or interrupted failure is not an error. */
  private recordUnexpected(cause: Cause.Cause<unknown>) {
    const defect = Cause.findDefect(cause);
    if (!Result.isSuccess(defect)) return;
    const error = defect.success;
    this.workers.recordException(error instanceof Error ? error : String(error));
    this.workers.setStatus({ code: "error" });
  }
}

/** The Effect span a fiber is currently inside, if any. */
const activeWorkersSpan = (context: Context.Context<never>) =>
  Option.getOrUndefined(Context.getOption(context, Tracer.ParentSpan));

/**
 * Sends Effect spans (`Effect.fn`, `Effect.withSpan`) to Workers tracing,
 * where they appear in Cloudflare's trace view and any OTLP destination
 * configured in `observability.traces`.
 *
 * Cloudflare picks a new span's parent from its own "active span", which
 * Effect knows nothing about. The `context` hook below sets that active span
 * from the Effect span tree, so a service span nests under the request and
 * Cloudflare's automatic spans (D1, fetch, bindings) nest under the service
 * that made the call.
 *
 * Provided once in `AppLayer` (`runtime.ts`), which passes the real
 * `tracing`; services need no changes.
 */
export const workersTracer = (tracing: WorkersTracing) =>
  Layer.succeed(
    Tracer.Tracer,
    Tracer.make({
      /**
       * Called by Effect whenever a span starts. It always starts inside a
       * fiber step, where `context` has already made the parent's span active,
       * so Cloudflare nests the new span under it; outside any Effect span it
       * attaches to the request.
       */
      span(options) {
        return new WorkersSpan(options, tracing.startSpan(options.name));
      },
      /**
       * Called by the fiber run loop around every Effect step. Running the step
       * inside `withActiveSpan` makes the spans it starts (Effect's own, and the
       * I/O Cloudflare instruments) and any `console.log` belong to the fiber's
       * current Effect span.
       */
      context(primitive, fiber) {
        const span = activeWorkersSpan(fiber.context);
        return span instanceof WorkersSpan
          ? tracing.withActiveSpan(span.workers, () => primitive["~effect/Effect/evaluate"](fiber))
          : primitive["~effect/Effect/evaluate"](fiber);
      },
    }),
  );
