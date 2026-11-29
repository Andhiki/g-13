import { tracing } from "cloudflare:workers";
import { Cause, Context, Exit, Layer, Option, Tracer } from "effect";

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
    readonly workers: Span,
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
   * Called once when the traced Effect finishes. A failure, including an
   * expected tagged error such as `ReviewNotFound`, records the exception and
   * marks the Cloudflare span as an error before ending it.
   */
  override end(endTime: bigint, exit: Exit.Exit<unknown, unknown>) {
    super.end(endTime, exit);
    if (Exit.isFailure(exit)) {
      const error = Cause.squash(exit.cause);
      this.workers.recordException(error instanceof Error ? error : String(error));
      this.workers.setStatus({ code: "error" });
    }
    this.workers.end();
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
 * Effect knows nothing about. Both hooks below set that active span from
 * the Effect span tree, so a service span nests under the request and
 * Cloudflare's automatic spans (D1, fetch, bindings) nest under the service
 * that made the call.
 *
 * Provided once in `AppLayer` (`runtime.ts`); services need no changes.
 */
export const WorkersTracer = Layer.succeed(
  Tracer.Tracer,
  Tracer.make({
    /**
     * Called by Effect whenever a span starts. When the parent is one of
     * ours, the Cloudflare span is started with the parent active so
     * Cloudflare nests it; otherwise it attaches to whatever span Cloudflare
     * has active, normally the request.
     */
    span(options) {
      const parent = Option.getOrUndefined(options.parent);
      const workers =
        parent instanceof WorkersSpan
          ? tracing.withActiveSpan(parent.workers, () => tracing.startSpan(options.name))
          : tracing.startSpan(options.name);
      return new WorkersSpan(options, workers);
    },
    /**
     * Called by the fiber run loop around every Effect step. Running the step
     * inside `withActiveSpan` makes any Cloudflare-instrumented I/O it starts,
     * and any `console.log`, belong to the fiber's current Effect span.
     */
    context(primitive, fiber) {
      const span = activeWorkersSpan(fiber.context);
      return span instanceof WorkersSpan
        ? tracing.withActiveSpan(span.workers, () => primitive["~effect/Effect/evaluate"](fiber))
        : primitive["~effect/Effect/evaluate"](fiber);
    },
  }),
);
