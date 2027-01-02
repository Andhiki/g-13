import { queryOptions } from "@tanstack/react-query";
import { loadActiveAnnouncements } from "@/server/announcements/handler";

const bannerStaleTime = 5 * 60 * 1000;

export const activeAnnouncementsQueryOptions = () =>
  queryOptions({
    queryKey: ["announcements", "active"],
    queryFn: () => loadActiveAnnouncements(),
    staleTime: bannerStaleTime,
    refetchOnWindowFocus: false,
  });
