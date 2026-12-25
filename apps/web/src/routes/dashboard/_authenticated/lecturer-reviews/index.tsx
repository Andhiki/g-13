import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RiChatCheckLine } from "@remixicon/react";
import { changeReviewVisibility } from "@/server/reviews/handler";
import type { loadModerationReviews } from "@/server/reviews/handler";
import { reviewState, reviewTransitions } from "@/server/reviews/moderation";
import type { ModerateReviewInput, ReviewState } from "@/server/reviews/moderation";
import { reviewStatuses } from "@/server/reviews/schemas";
import type { ReviewStatus } from "@/server/reviews/schemas";
import { Button } from "@/ui/button";
import { loadAdminRoute } from "../-client/admin-query";
import { validateReviewListSearch } from "../-client/search-params";
import { useAdminList } from "../-client/useAdminList";
import { useAdminSelection } from "../-client/useAdminSelection";
import { AdminFilterBar } from "../-components/AdminFilterBar";
import { AdminListView } from "../-components/AdminListView";
import { AdminPageHeader } from "../-components/AdminPageHeader";
import { ConfirmActionModal } from "../-components/ConfirmActionModal";
import { ConfirmationChange } from "../-components/ConfirmationChange";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { EnumBadge } from "../-components/EnumBadge";
import { moderationReviewQuery, moderationReviewsQuery } from "./-client/queries";
import { AdminReviewRow, reviewTableColumns } from "./-components/AdminReviewRow";
import { ReviewInspector } from "./-components/ReviewInspector";
import { reviewStatusAppearance } from "./-components/review-actions";

export const Route = createFileRoute("/dashboard/_authenticated/lecturer-reviews/")({
  validateSearch: validateReviewListSearch,
  loader: ({ context }) =>
    loadAdminRoute(() => context.queryClient.fetchQuery(moderationReviewsQuery())),
  pendingComponent: DashboardRoutePending,
  component: LecturerReviewsPage,
});

type ModerationReview = Awaited<ReturnType<typeof loadModerationReviews>>["rows"][number];
type ReviewConfirmation = {
  input: ModerateReviewInput;
  label: string;
  state: ReviewState;
};

const REVIEW_ACTION_LABELS: Record<ModerateReviewInput["action"], string> = {
  approve: "Approve review",
  delete: "Delete review",
  hide: "Hide review",
  restore: "Restore review",
};

const REVIEW_ACTION_SUMMARIES: Record<ModerateReviewInput["action"], string> = {
  approve: "Publish this review and include it in public scores.",
  delete:
    "This removes the review from public listings and scores. The record stays stored and cannot be restored here.",
  hide: "Remove this review from public listings and scores.",
  restore: "Publish this review again and include it in public scores.",
};

function reviewEmptyTitle(needle: string, status: ReviewStatus): string {
  if (needle) return "No matching reviews";
  if (status === "all") return "No reviews yet";
  return `No ${status} reviews`;
}

function reviewEmptyDescription(needle: string, status: ReviewStatus): string {
  if (needle) return "Try another search term or clear the search to see submitted reviews.";
  if (status === "all") {
    return "Reviews flagged by screening wait in Pending; all others publish immediately.";
  }
  if (status === "pending") {
    return "Reviews flagged by screening wait here until an admin approves or hides them.";
  }
  if (status === "published") {
    return "Reviews with every rating at 3 or higher and clear screening publish immediately and appear here.";
  }
  return `Reviews appear here after an admin moves them to ${status}.`;
}

function useReviewSelection(
  linkedReviewId: string | undefined,
  visibleRows: ModerationReview[],
  listSettled: boolean,
  listState: { isPending: boolean; isError: boolean },
) {
  const [selectedId, setSelectedId] = useState<string | null>(linkedReviewId ?? null);
  const [syncedLinkId, setSyncedLinkId] = useState(linkedReviewId);
  // A notification can link to a review outside the loaded page; load it directly rather
  // than falling back to an unrelated row the moderator might act on by mistake.
  const linkedOffPage =
    selectedId !== null &&
    selectedId === linkedReviewId &&
    listSettled &&
    !visibleRows.some((review) => review.id === selectedId);
  const linkedReview = useQuery({
    ...moderationReviewQuery(selectedId ?? ""),
    enabled: linkedOffPage,
  });
  const selection = useAdminSelection(visibleRows, {
    selectedId,
    onSelectId: setSelectedId,
    initialMobileOpen: !!linkedReviewId,
    resolve: (id, rows) =>
      linkedOffPage
        ? (linkedReview.data ?? undefined)
        : (rows.find((review) => review.id === id) ?? rows[0]),
    ...listState,
  });

  if (syncedLinkId !== linkedReviewId) {
    setSyncedLinkId(linkedReviewId);
    selection.setMobileDetailsOpen(!!linkedReviewId);
    setSelectedId(linkedReviewId ?? null);
  }

  return { ...selection, clearSelection: () => setSelectedId(null) };
}

function useModerateReview(onModerated: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ModerateReviewInput) => changeReviewVisibility({ data: input }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin"] }),
        queryClient.invalidateQueries({ queryKey: ["lecturer-reviews"] }),
      ]);
      onModerated();
    },
    // A rejected move usually means another moderator changed the review first.
    onError: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}

function LecturerReviewsPage() {
  const initialData = Route.useLoaderData();
  const { review: linkedReviewId } = Route.useSearch();
  const {
    query,
    setQuery,
    needle,
    searchPending,
    offset,
    status,
    setStatus,
    result: reviews,
    hasRows,
    listState,
    rows: visibleRows,
    page,
  } = useAdminList("all", moderationReviewsQuery, initialData.hasRows);
  const selection = useReviewSelection(
    linkedReviewId,
    visibleRows,
    !searchPending && reviews.isSuccess,
    listState,
  );
  const [confirmation, setConfirmation] = useState<ReviewConfirmation | null>(null);
  const mutation = useModerateReview(() => setConfirmation(null));

  function confirmReview(input: ModerateReviewInput, label: string) {
    const review =
      selection.selected?.id === input.reviewId
        ? selection.selected
        : visibleRows.find(({ id }) => id === input.reviewId);
    if (!review) return;
    mutation.reset();
    setConfirmation({ input, label, state: reviewState(review) });
  }

  const action = confirmation?.input.action ?? "restore";
  const showReset = Boolean(needle) || (status !== "all" && hasRows.all);

  return (
    <>
      <AdminPageHeader title="Lecturer reviews" />
      <AdminFilterBar
        ariaLabel="Review status filters"
        tabs={reviewStatuses.map((value) => ({
          value,
          label: value === "all" ? "All reviews" : value,
          has: hasRows[value],
        }))}
        activeTab={status}
        tabLabelClassName="capitalize"
        onTabChange={(value) => {
          setStatus(value);
          selection.clearSelection();
        }}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: "Filter lecturer, course, text…",
          ariaLabel: "Filter reviews",
        }}
        detailsToggle={{
          available: listState.isPending || !!selection.selected,
          visible: selection.detailsVisible,
          onToggle: selection.toggleDetails,
        }}
      />
      <AdminListView
        inspectorTitle="Review details"
        detailsVisible={selection.detailsVisible}
        mobileDetailsOpen={selection.mobileDetailsOpen}
        onMobileDetailsOpenChange={selection.setMobileDetailsOpen}
        details={
          selection.selected && (
            <ReviewInspector
              key={selection.selected.id}
              review={selection.selected}
              onAction={confirmReview}
            />
          )
        }
        isPending={listState.isPending}
        isError={listState.isError}
        errorMessage="Could not load reviews. Refresh or sign in again."
        pagination={{
          count: visibleRows.length,
          offset,
          label: "reviews",
          hasNext: page.hasNext,
          onPrevious: page.previous,
          onNext: page.next,
        }}
        columns={reviewTableColumns}
        header={
          <>
            <span>Lecturer / course</span>
            <span>Review</span>
            <span>Rating</span>
            <span className="text-right">Actions</span>
          </>
        }
        isEmpty={visibleRows.length === 0}
        emptyState={{
          icon: <RiChatCheckLine />,
          title: reviewEmptyTitle(needle, status),
          description: reviewEmptyDescription(needle, status),
          action: showReset ? (
            <Button.Root
              size="small"
              variant="neutral"
              mode="stroke"
              onClick={
                needle
                  ? () => setQuery("")
                  : () => {
                      setStatus("all");
                      selection.clearSelection();
                    }
              }
            >
              {needle ? "Clear search" : "View all reviews"}
            </Button.Root>
          ) : undefined,
        }}
        needle={needle}
      >
        {visibleRows.map((review) => (
          <AdminReviewRow
            key={review.id}
            review={review}
            selected={selection.selected?.id === review.id}
            onSelect={() => selection.select(review.id)}
            onAction={confirmReview}
          />
        ))}
      </AdminListView>
      <ConfirmActionModal
        open={confirmation !== null}
        destructive={action === "delete"}
        title={`Confirm ${confirmation?.input.action ?? ""}`}
        description={
          <span>
            <strong className="text-text-strong-950">{confirmation?.label}</strong>.{" "}
            {REVIEW_ACTION_SUMMARIES[action]}
          </span>
        }
        confirmLabel={REVIEW_ACTION_LABELS[action]}
        error={mutation.isError ? "Update failed. Refresh and try again." : undefined}
        pending={mutation.isPending}
        onClose={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation) mutation.mutate(confirmation.input);
        }}
      >
        {confirmation && (
          <ConfirmationChange
            from={<EnumBadge appearance={reviewStatusAppearance[confirmation.state]} />}
            to={
              <EnumBadge
                appearance={reviewStatusAppearance[reviewTransitions[confirmation.input.action].to]}
              />
            }
          />
        )}
      </ConfirmActionModal>
    </>
  );
}
