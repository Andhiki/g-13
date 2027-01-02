export type ReviewLikeIntent = {
  reviewId: string;
  browserId: string;
  lecturerId: string;
  liked: boolean;
};

export type ReviewLikeQueueOptions<TResult> = {
  sync: (intent: ReviewLikeIntent) => Promise<TResult>;
  onResult: (result: TResult, intent: ReviewLikeIntent) => Promise<void> | void;
  onChange: (pending: Readonly<Record<string, boolean>>) => void;
  onError: (intent: ReviewLikeIntent, error: unknown) => void;
};

/**
 * Tracks optimistic review likes independently per review. Different reviews sync
 * in parallel without blocking each other; rapid toggles on the same review coalesce
 * into sequential writes ending at the user's latest intent.
 */
export function createReviewLikeQueue<TResult>({
  sync,
  onResult,
  onChange,
  onError,
}: ReviewLikeQueueOptions<TResult>) {
  const desired = new Map<string, ReviewLikeIntent>();
  const inFlight = new Set<string>();

  const emit = () => {
    const next: Record<string, boolean> = {};
    for (const [reviewId, intent] of desired) {
      next[reviewId] = intent.liked;
    }
    onChange(next);
  };

  const settle = (reviewId: string) => {
    desired.delete(reviewId);
    inFlight.delete(reviewId);
    emit();
  };

  // Writes for one review stay sequential: each write starts the next only after it lands.
  async function drain(reviewId: string): Promise<void> {
    const target = desired.get(reviewId);
    if (!target) return;
    inFlight.add(reviewId);
    try {
      await onResult(await sync(target), target);
    } catch (error) {
      onError(target, error);
      if (desired.get(reviewId)?.liked === target.liked) {
        settle(reviewId);
        return;
      }
      return drain(reviewId);
    }
    if (desired.get(reviewId)?.liked === target.liked) {
      settle(reviewId);
      return;
    }
    return drain(reviewId);
  }

  return {
    toggle(intent: ReviewLikeIntent) {
      desired.set(intent.reviewId, intent);
      emit();
      if (!inFlight.has(intent.reviewId)) {
        void drain(intent.reviewId);
      }
    },
  };
}
