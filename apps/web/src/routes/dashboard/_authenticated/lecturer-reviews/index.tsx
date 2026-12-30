import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RiChatCheckLine } from "@remixicon/react";
import { reviewActions, reviewState } from "@/server/reviews/moderation";
import type { ReviewAction } from "@/server/reviews/moderation";
import { reviewStatuses } from "@/server/reviews/schemas";
import type { ReviewStatus } from "@/server/reviews/schemas";
import { Button } from "@/ui/button";
import { useKeyboardShortcuts } from "@/ui/shortcuts";
import { loadAdminRoute } from "../-client/admin-query";
import { validateReviewListSearch } from "../-client/search-params";
import { useAdminList } from "../-client/useAdminList";
import { useLinkedSelection } from "../-client/useLinkedSelection";
import { AdminFilterBar } from "../-components/AdminFilterBar";
import { AdminListView } from "../-components/AdminListView";
import { AdminPageHeader } from "../-components/AdminPageHeader";
import { DashboardRoutePending } from "../-components/DashboardPending";
import { moderationReviewQuery, moderationReviewsQuery } from "./-client/queries";
import { useReviewDecisions } from "./-client/useReviewDecisions";
import { AdminReviewRow, reviewTableColumns } from "./-components/AdminReviewRow";
import type { AdminReview } from "./-components/AdminReviewRow";
import { DecisionFailureModal } from "./-components/DecisionFailureModal";
import { ReviewConfirmationModal } from "./-components/ReviewConfirmationModal";
import type { ReviewConfirmation } from "./-components/ReviewConfirmationModal";
import { ReviewInspector } from "./-components/ReviewInspector";
import { ReviewShortcuts } from "./-components/ReviewShortcuts";
import { ReviewUndo } from "./-components/ReviewUndo";
import { reviewRowId, reviewStatusAppearance } from "./-components/review-actions";

export const Route = createFileRoute("/dashboard/_authenticated/lecturer-reviews/")({
  validateSearch: validateReviewListSearch,
  loader: ({ context }) =>
    loadAdminRoute(() => context.queryClient.fetchQuery(moderationReviewsQuery())),
  pendingComponent: DashboardRoutePending,
  component: LecturerReviewsPage,
});

const reviewTabs = (hasPending: boolean) =>
  reviewStatuses.map((value) => ({
    value,
    label: value === "all" ? "All Reviews" : reviewStatusAppearance[value].label,
    has: value === "pending" && hasPending,
  }));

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
    return "Reviews flagged by screening wait here until a moderator approves or hides them.";
  }
  if (status === "published") {
    return "Reviews that pass screening publish immediately, whatever their ratings, and appear here.";
  }
  return `Reviews appear here after a moderator moves them to ${status}.`;
}

/** Moves keyboard focus to a row that is on screen, scrolling the list just enough to show it. */
function focusReviewRow(review: AdminReview | undefined) {
  if (!review) return;
  const row = document.getElementById(reviewRowId(review.id));
  row?.querySelector("button")?.focus({ preventScroll: true });
  row?.scrollIntoView({ block: "nearest" });
}

/** Modals pause page shortcuts by themselves; popovers, such as the bell, do not. */
const noDialog = () => !document.querySelector('[role="dialog"]');

function LecturerReviewsPage() {
  const initialData = Route.useLoaderData();
  const queryClient = useQueryClient();
  const { review: linkedReviewId } = Route.useSearch();
  const {
    query,
    setQuery,
    needle,
    status,
    setStatus,
    hasRows,
    listState: loadState,
    loadedAt,
    rows,
    pagination,
  } = useAdminList(reviewStatuses, "all", moderationReviewsQuery, initialData.hasRows);
  const decisions = useReviewDecisions();
  const visibleRows = decisions.applyTo(rows, loadedAt, status);
  // Decided every row faster than the list reloads: more may be waiting on the server.
  const awaitingRows =
    rows.length > 0 && visibleRows.length === 0 && (pagination.hasNext || pagination.offset > 0);
  const listState = { ...loadState, isPending: loadState.isPending || awaitingRows };
  const selection = useLinkedSelection({
    linkedId: linkedReviewId,
    rows: visibleRows,
    listState,
    recordQuery: moderationReviewQuery,
  });
  const { offPageLoadedAt } = selection;
  const selected =
    selection.selected && offPageLoadedAt !== undefined
      ? decisions.applyTo([selection.selected], offPageLoadedAt, "all")[0]
      : selection.selected;
  const selectedIdRef = useRef(selected?.id);
  useEffect(() => {
    selectedIdRef.current = selected?.id;
  }, [selected?.id]);
  const [confirmation, setConfirmation] = useState<ReviewConfirmation | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  function act(review: AdminReview, action: ReviewAction) {
    if (action === "restore" || action === "delete") {
      setConfirmation({ review, action });
      return;
    }
    const index = visibleRows.findIndex(({ id }) => id === review.id);
    const leavesTab = status !== "all" && index !== -1;
    const next = leavesTab ? (visibleRows[index + 1] ?? visibleRows[index - 1]) : review;
    if (!decisions.decide(review, action)) return;
    // Named rather than left to "the first row", which a reload can replace with an unread review.
    const nextSelected = review.id === selected?.id ? next : selected;
    if (nextSelected) selection.setSelectedId(nextSelected.id);
    focusReviewRow(next);
  }

  function undo() {
    const selectedBefore = selected?.id;
    decisions.undo((review) => {
      // Someone who moved on or started typing while the undo saved keeps their place.
      if (selectedIdRef.current !== selectedBefore && selectedIdRef.current !== review.id) return;
      if (document.activeElement === searchRef.current) return;
      const page = queryClient.getQueryData(
        moderationReviewsQuery(pagination.offset, status, needle).queryKey,
      );
      if (!page?.rows.some(({ id }) => id === review.id)) return;
      selection.setSelectedId(review.id);
      // The returned row renders first.
      requestAnimationFrame(() => focusReviewRow(review));
    });
  }

  const listReady = () => !listState.isPending && !listState.isError && noDialog();

  function move(step: 1 | -1) {
    const index = visibleRows.findIndex(({ id }) => id === selected?.id);
    const next = visibleRows[index + step];
    if (!next) return;
    selection.setSelectedId(next.id);
    focusReviewRow(next);
  }

  function actOnSelected(action: ReviewAction) {
    if (selected && reviewActions(reviewState(selected)).includes(action)) act(selected, action);
  }

  useKeyboardShortcuts({
    j: { run: () => move(1), repeat: true, when: listReady, description: "Next review" },
    k: { run: () => move(-1), repeat: true, when: listReady, description: "Previous review" },
    a: { run: () => actOnSelected("approve"), when: listReady, description: "Approve" },
    h: { run: () => actOnSelected("hide"), when: listReady, description: "Hide" },
    "/": { run: () => searchRef.current?.focus(), when: noDialog, description: "Search" },
  });

  const showReset = Boolean(needle) || (status !== "all" && hasRows.all);

  return (
    <>
      <AdminPageHeader
        title="Lecturer reviews"
        action={<ReviewUndo decisions={decisions} onUndo={undo} />}
      />
      <AdminFilterBar
        ariaLabel="Review status filters"
        tabs={reviewTabs(hasRows.pending)}
        activeTab={status}
        onTabChange={(value) => {
          setStatus(value);
          selection.clearSelection();
        }}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: "Filter lecturer, course, text…",
          ariaLabel: "Filter reviews",
          inputRef: searchRef,
        }}
        detailsToggle={selection.detailsToggle}
      >
        <ReviewShortcuts />
      </AdminFilterBar>
      <AdminListView
        inspectorTitle="Review details"
        {...selection.inspector}
        details={
          selected && (
            <ReviewInspector
              key={selected.id}
              review={selected}
              undo={
                decisions.latest && (
                  <div className="mb-3 xl:hidden">
                    <ReviewUndo decisions={decisions} onUndo={undo} />
                  </div>
                )
              }
              onAction={(next) => act(selected, next)}
            />
          )
        }
        {...listState}
        errorMessage="Could not load reviews. Try again or sign in again."
        pagination={{ ...pagination, label: "reviews" }}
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
            selected={selected?.id === review.id}
            onSelect={() => selection.select(review.id)}
            onAction={(next) => act(review, next)}
          />
        ))}
      </AdminListView>
      <ReviewConfirmationModal
        confirmation={confirmation}
        onClose={() => setConfirmation(null)}
        onConfirmed={(review) => {
          decisions.forget(review.id);
          setConfirmation(null);
        }}
      />
      <DecisionFailureModal decisions={decisions} />
    </>
  );
}
