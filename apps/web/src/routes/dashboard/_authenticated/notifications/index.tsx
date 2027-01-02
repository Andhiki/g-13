import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { animate, motion as m, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  RiArchiveLine,
  RiCheckDoubleLine,
  RiCheckLine,
  RiExternalLinkLine,
  RiNotification3Line,
} from "@remixicon/react";
import { formatAbsoluteTime, formatRelativeTime } from "@/date-format";
import type { NotificationItem } from "@/server/notifications/repository";
import { getNotificationPresentation, notificationFilters } from "@/server/notifications/schemas";
import type { NotificationFilter } from "@/server/notifications/schemas";
import { Button } from "@/ui/button";
import { useMediaQuery } from "@/ui/media-query";
import { SmallLoading } from "@/ui/small-loading";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { loadAdminRoute } from "../-client/admin-query";
import { AdminFilterBar } from "../-components/AdminFilterBar";
import { AdminPageHeader } from "../-components/AdminPageHeader";
import { DashboardEmptyState } from "../-components/DashboardEmptyState";
import { DashboardPending, DashboardRoutePending } from "../-components/DashboardPending";
import { notificationsQuery } from "./-client/queries";
import { useNotificationActions } from "./-client/useNotificationActions";

export const Route = createFileRoute("/dashboard/_authenticated/notifications/")({
  loader: ({ context }) =>
    loadAdminRoute(async () => {
      const result = await context.queryClient.fetchInfiniteQuery(notificationsQuery());
      return result.pages[0];
    }),
  pendingComponent: DashboardRoutePending,
  component: NotificationsPage,
});

const EMPTY_NOTIFICATION_ICONS = {
  archived: <RiArchiveLine className="size-5" />,
  unread: <RiCheckDoubleLine className="size-5" />,
  all: <RiNotification3Line className="size-5" />,
} as const;

function NotificationRow({
  item,
  busy,
  optimisticallyRead,
  archiving,
  onMarkRead,
  onArchive,
}: {
  item: NotificationItem;
  busy: boolean;
  optimisticallyRead: boolean;
  archiving: boolean;
  onMarkRead: (id: string) => void;
  onArchive: (id: string) => void;
}) {
  const { text, language } = useLocale("notifications");
  const { titleKey, bodyKey, interpolation, linkTarget } = getNotificationPresentation(item);
  const unread = !optimisticallyRead && item.readAt === null && item.archivedAt === null;
  const archived = item.archivedAt !== null;
  const reducedMotion = useReducedMotion();
  const coarsePointer = useMediaQuery("(pointer: coarse)");
  const canSwipe = !archived && !busy && !reducedMotion && coarsePointer;
  const swipeX = useMotionValue(0);
  const revealOpacity = useTransform(swipeX, [-96, -24, 0], [1, 0.65, 0]);

  useEffect(() => {
    if (!archiving) {
      animate(swipeX, 0, { type: "spring", stiffness: 500, damping: 35 });
    }
  }, [archiving, swipeX]);

  return (
    <li className="relative overflow-hidden border-b border-stroke-soft-200">
      {!archived && (
        <m.div
          aria-hidden="true"
          style={{ opacity: revealOpacity }}
          className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-1.5 bg-bg-strong-950 px-4 text-label-xs text-text-white-0"
        >
          <RiArchiveLine className="size-4" />
          {text("action.archive")}
        </m.div>
      )}
      <m.div
        style={canSwipe ? { x: swipeX } : undefined}
        drag={canSwipe ? "x" : false}
        dragDirectionLock
        dragConstraints={{ left: -120, right: 0 }}
        dragElastic={{ left: 0.2, right: 0.05 }}
        dragSnapToOrigin
        onDragEnd={(_, info) => {
          if (!busy && (info.offset.x <= -72 || info.velocity.x <= -450)) {
            onArchive(item.id);
          }
        }}
        className={`relative z-10 flex touch-pan-y flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-3 ${
          unread ? "bg-bg-weak-50/70" : "bg-bg-white-0"
        }`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {unread && (
              <span
                className="inline-block size-2 shrink-0 rounded-full bg-primary-base"
                aria-label={text("status.unread")}
              />
            )}
            <Typography as="p" variant="label" color="strong">
              {text(titleKey, interpolation)}
            </Typography>
            <Typography
              variant="caption"
              color="muted"
              title={formatAbsoluteTime(item.createdAt, language)}
            >
              · {formatRelativeTime(item.createdAt, language)}
            </Typography>
          </div>
          <Typography variant="paragraph" color="muted">
            {text(bodyKey, interpolation)}
          </Typography>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {linkTarget && (
            <Button.Root
              asChild
              size="xxsmall"
              variant="neutral"
              mode="stroke"
              compact
              onClick={() => {
                if (unread) onMarkRead(item.id);
              }}
            >
              <Link to={linkTarget.to} search={linkTarget.search}>
                <RiExternalLinkLine className="size-3.5" />
                {text("action.open")}
              </Link>
            </Button.Root>
          )}
          {unread && (
            <Button.Root
              size="xxsmall"
              variant="neutral"
              mode="ghost"
              compact
              icon={<RiCheckLine className="size-3.5" />}
              disabled={busy}
              onClick={() => onMarkRead(item.id)}
            >
              {text("action.markRead")}
            </Button.Root>
          )}
          {!archived && (
            <Button.Root
              size="xxsmall"
              variant="neutral"
              mode="ghost"
              compact
              isLoading={archiving}
              icon={<RiArchiveLine className="size-3.5" />}
              disabled={busy}
              onClick={() => onArchive(item.id)}
            >
              {text("action.archive")}
            </Button.Root>
          )}
        </div>
      </m.div>
    </li>
  );
}

function NotificationsListBody({
  filter,
  rows,
  isPending,
  canViewAll,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  nextPageRef,
  actions,
  onViewAll,
  onRetryNextPage,
}: {
  filter: NotificationFilter;
  rows: NotificationItem[];
  isPending: boolean;
  canViewAll: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  nextPageRef: RefObject<HTMLDivElement | null>;
  actions: ReturnType<typeof useNotificationActions>;
  onViewAll: () => void;
  onRetryNextPage: () => void;
}) {
  const { text } = useLocale("notifications");
  if (isPending) return <DashboardPending />;
  if (rows.length === 0) {
    return (
      <DashboardEmptyState
        icon={EMPTY_NOTIFICATION_ICONS[filter]}
        title={text(`empty.${filter}.title`)}
        description={text(`empty.${filter}.contextDescription`)}
        action={
          canViewAll ? (
            <Button.Root size="small" variant="neutral" mode="stroke" onClick={onViewAll}>
              {text("action.viewAll")}
            </Button.Root>
          ) : undefined
        }
      />
    );
  }
  return (
    <>
      <ul>
        {rows.map((item) => (
          <NotificationRow
            key={item.id}
            item={item}
            busy={actions.isBusy(item.id)}
            optimisticallyRead={actions.pendingReadIds.has(item.id)}
            archiving={actions.isArchiving(item.id)}
            onMarkRead={(id) => actions.readMutation.mutate(id)}
            onArchive={(id) => actions.archiveMutation.mutate(id)}
          />
        ))}
      </ul>
      {hasNextPage && (
        <div ref={nextPageRef} className="flex justify-center px-4 py-4">
          {isFetchingNextPage ? (
            <SmallLoading label={text("status.loading")} />
          ) : isFetchNextPageError ? (
            <Button.Root variant="neutral" mode="stroke" size="small" onClick={onRetryNextPage}>
              {text("action.retry")}
            </Button.Root>
          ) : null}
        </div>
      )}
    </>
  );
}

function NotificationsPage() {
  const initialData = Route.useLoaderData();
  const { text } = useLocale("notifications");
  const scrollArea = useRef<HTMLDivElement>(null);
  const nextPage = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const list = useInfiniteQuery(notificationsQuery(filter));
  const actions = useNotificationActions();

  const visibleRows = list.data?.pages.flatMap((page) => page.rows) ?? [];
  const displayedRows =
    filter === "unread"
      ? visibleRows.filter((item) => !actions.pendingReadIds.has(item.id))
      : visibleRows;
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError } = list;

  useEffect(() => {
    const sentinel = nextPage.current;
    if (!sentinel || !hasNextPage || isFetching || isFetchNextPageError) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void fetchNextPage({ cancelRefetch: false });
      },
      { root: scrollArea.current, rootMargin: "0px 0px 160px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filter, fetchNextPage, hasNextPage, isFetching, isFetchNextPageError]);

  const loadFailed = list.isError && !isFetchNextPageError;
  const mutationError =
    actions.readMutation.isError ||
    actions.readAllMutation.isError ||
    actions.archiveMutation.isError;
  const selectFilter = (next: NotificationFilter) => {
    setFilter(next);
    scrollArea.current?.scrollTo({ top: 0 });
  };

  return (
    <>
      <AdminPageHeader title={text("title")} />
      <AdminFilterBar
        ariaLabel="Notification filters"
        tabs={notificationFilters.map((value) => ({
          value,
          label: text(`filter.${value}`),
        }))}
        activeTab={filter}
        onTabChange={selectFilter}
      >
        <Button.Root
          size="xxsmall"
          variant="neutral"
          mode="ghost"
          compact
          isLoading={actions.readAllMutation.isPending}
          icon={<RiCheckDoubleLine className="size-3.5" />}
          disabled={actions.readAllMutation.isPending}
          onClick={() => actions.readAllMutation.mutate()}
        >
          {text("action.markAllRead")}
        </Button.Root>
      </AdminFilterBar>
      <div
        ref={scrollArea}
        className={`min-h-0 flex-1 overflow-y-auto ${displayedRows.length === 0 ? "flex flex-col" : ""}`}
      >
        {(loadFailed || mutationError) && (
          <div className="border-b border-stroke-soft-200 bg-error-lighter px-4 py-2.5">
            <Typography role="alert" variant="caption" color="danger">
              {loadFailed ? text("error.load") : text("error.update")}
            </Typography>
          </div>
        )}
        <NotificationsListBody
          filter={filter}
          rows={displayedRows}
          isPending={list.isPending}
          canViewAll={filter !== "all" && initialData.rows.length > 0}
          hasNextPage={hasNextPage}
          isFetchingNextPage={list.isFetchingNextPage}
          isFetchNextPageError={isFetchNextPageError}
          nextPageRef={nextPage}
          actions={actions}
          onViewAll={() => selectFilter("all")}
          onRetryNextPage={() => void fetchNextPage({ cancelRefetch: false })}
        />
      </div>
    </>
  );
}
