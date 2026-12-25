import { infiniteQueryOptions } from "@tanstack/react-query";
import { loadNotifications } from "@/server/notifications/handler";
import type { NotificationCursor, NotificationFilter } from "@/server/notifications/schemas";
import {
  ADMIN_STALE_TIME,
  adminQueryOptions,
  adminRefetchOnFocus,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

const firstPage: NotificationCursor | null = null;

export const notificationReadMutationKey = ["notifications", "mark-read"];
export const notificationArchiveMutationKey = ["notifications", "archive"];

export function notificationsQuery(filter: NotificationFilter = "all") {
  return infiniteQueryOptions({
    queryKey: ["notifications", "list", filter],
    queryFn: ({ pageParam }: { pageParam: NotificationCursor | null }) =>
      loadNotifications({ data: { cursor: pageParam, filter } }),
    initialPageParam: firstPage,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: ADMIN_STALE_TIME,
    refetchOnWindowFocus: adminRefetchOnFocus,
  });
}

export function notificationPopoverQuery() {
  return adminQueryOptions(
    ["notifications", "popover"] as const,
    () => loadNotifications({ data: { filter: "unread" } }),
    { refetchOnWindowFocus: adminRefetchOnFocus },
  );
}
