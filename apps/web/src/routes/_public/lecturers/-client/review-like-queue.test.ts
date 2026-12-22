import { expect, test } from "bun:test";
import { createReviewLikeQueue } from "./review-like-queue";
import type { ReviewLikeIntent } from "./review-like-queue";

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flush() {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

const intent = (reviewId: string, liked: boolean): ReviewLikeIntent => ({
  reviewId,
  browserId: "browser-1",
  lecturerId: "lecturer-1",
  liked,
});

test("syncs different reviews concurrently without blocking each other", async () => {
  const requests = new Map<string, Deferred<{ reviewId: string; liked: boolean }>>();
  const committed: { reviewId: string; liked: boolean }[] = [];
  let pending: Readonly<Record<string, boolean>> = {};

  const queue = createReviewLikeQueue({
    sync: (next) => {
      const request = deferred<{ reviewId: string; liked: boolean }>();
      requests.set(next.reviewId, request);
      return request.promise;
    },
    onResult: (result) => {
      committed.push(result);
    },
    onChange: (next) => {
      pending = next;
    },
    onError: () => {
      throw new Error("unexpected error");
    },
  });

  queue.toggle(intent("r1", true));
  queue.toggle(intent("r2", true));

  expect(requests.has("r1")).toBe(true);
  expect(requests.has("r2")).toBe(true);
  expect(pending).toEqual({ r1: true, r2: true });

  requests.get("r2")!.resolve({ reviewId: "r2", liked: true });
  await flush();

  expect(committed).toEqual([{ reviewId: "r2", liked: true }]);
  expect(pending).toEqual({ r1: true });

  requests.get("r1")!.resolve({ reviewId: "r1", liked: true });
  await flush();

  expect(committed).toEqual([
    { reviewId: "r2", liked: true },
    { reviewId: "r1", liked: true },
  ]);
  expect(pending).toEqual({});
});

test("coalesces rapid toggles on the same review and preserves final intent", async () => {
  const sent: { reviewId: string; liked: boolean; request: Deferred<boolean> }[] = [];
  const committed: boolean[] = [];
  let pending: Readonly<Record<string, boolean>> = {};

  const queue = createReviewLikeQueue({
    sync: (next) => {
      const request = deferred<boolean>();
      sent.push({ reviewId: next.reviewId, liked: next.liked, request });
      return request.promise;
    },
    onResult: (result) => {
      committed.push(result);
    },
    onChange: (next) => {
      pending = next;
    },
    onError: () => {
      throw new Error("unexpected error");
    },
  });

  // Like -> Unlike while first request is still in flight
  queue.toggle(intent("r1", true));
  queue.toggle(intent("r1", false));

  expect(sent).toHaveLength(1);
  expect(sent[0].liked).toBe(true);
  expect(pending).toEqual({ r1: false });

  sent[0].request.resolve(true);
  await flush();

  // Second request fires sequentially for the latest desired state
  expect(sent).toHaveLength(2);
  expect(sent[1].liked).toBe(false);
  expect(pending).toEqual({ r1: false });

  sent[1].request.resolve(false);
  await flush();

  expect(committed).toEqual([true, false]);
  expect(pending).toEqual({});
});

test("skips redundant network write when rapid toggles return to the in-flight state", async () => {
  const sent: { liked: boolean; request: Deferred<boolean> }[] = [];
  let pending: Readonly<Record<string, boolean>> = {};

  const queue = createReviewLikeQueue({
    sync: (next) => {
      const request = deferred<boolean>();
      sent.push({ liked: next.liked, request });
      return request.promise;
    },
    onResult: () => {},
    onChange: (next) => {
      pending = next;
    },
    onError: () => {
      throw new Error("unexpected error");
    },
  });

  // Like -> Unlike -> Like while first request is in flight
  queue.toggle(intent("r1", true));
  queue.toggle(intent("r1", false));
  queue.toggle(intent("r1", true));

  expect(sent).toHaveLength(1);
  expect(pending).toEqual({ r1: true });

  sent[0].request.resolve(true);
  await flush();

  expect(sent).toHaveLength(1);
  expect(pending).toEqual({});
});

test("rolls back only the failed review while other in-flight likes succeed", async () => {
  const requests = new Map<string, Deferred<string>>();
  const committed: string[] = [];
  const errors: { reviewId: string; error: unknown }[] = [];
  let pending: Readonly<Record<string, boolean>> = {};

  const queue = createReviewLikeQueue({
    sync: (next) => {
      const request = deferred<string>();
      requests.set(next.reviewId, request);
      return request.promise;
    },
    onResult: (result) => {
      committed.push(result);
    },
    onChange: (next) => {
      pending = next;
    },
    onError: (failed, error) => {
      errors.push({ reviewId: failed.reviewId, error });
    },
  });

  queue.toggle(intent("r1", true));
  queue.toggle(intent("r2", true));

  const failure = { code: "RATE_LIMITED", resetAt: 1234 };
  requests.get("r1")!.reject(failure);
  await flush();

  expect(pending).toEqual({ r2: true });
  expect(errors).toEqual([{ reviewId: "r1", error: failure }]);

  requests.get("r2")!.resolve("r2");
  await flush();

  expect(committed).toEqual(["r2"]);
  expect(pending).toEqual({});
});
