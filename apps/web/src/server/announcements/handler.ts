import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { Cause, Effect } from "effect";
import { announcementsCacheTag } from "@/cache-policy";
import { authorize } from "../auth/middleware";
import { runAndPurge } from "../edge-cache";
import { runAdminPage, runHandler, validateRequest } from "../runtime";
import {
  AnnouncementLifecycleInput,
  AnnouncementPageInput,
  CreateAnnouncementInput,
  UpdateAnnouncementInput,
} from "./schemas";
import {
  changeAnnouncementLifecycle,
  createAnnouncement,
  getActiveAnnouncements,
  inspectAnnouncements,
  updateAnnouncement,
} from "./service";

export const loadAdminAnnouncements = createServerFn({ method: "GET" })
  .middleware([authorize("manage-users")])
  .validator(validateRequest(AnnouncementPageInput))
  .handler(({ data, context: { session } }) =>
    runAdminPage(
      inspectAnnouncements(session.user, data.offset, data.status, data.query),
      session.user,
    ),
  );

export const createAdminAnnouncement = createServerFn({ method: "POST" })
  .middleware([authorize("manage-users")])
  .validator(validateRequest(CreateAnnouncementInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(announcementsCacheTag, createAnnouncement(session.user, data), session.user),
  );

export const updateAdminAnnouncement = createServerFn({ method: "POST" })
  .middleware([authorize("manage-users")])
  .validator(validateRequest(UpdateAnnouncementInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(announcementsCacheTag, updateAnnouncement(session.user, data), session.user),
  );

export const changeAdminAnnouncementLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("manage-users")])
  .validator(validateRequest(AnnouncementLifecycleInput))
  .handler(({ data, context: { session } }) =>
    runAndPurge(
      announcementsCacheTag,
      changeAnnouncementLifecycle(session.user, data),
      session.user,
    ),
  );

export const loadActiveAnnouncements = createServerFn({ method: "GET" }).handler(() =>
  runHandler(getActiveAnnouncements),
);

/**
 * The active announcements for a page being rendered, or null when they cannot be read.
 * The banner is optional, so its failure leaves the page's status alone and only keeps the page
 * out of the cache. The browser then calls `loadActiveAnnouncements`, which reports the failure.
 */
export const loadPageAnnouncements = createServerFn({ method: "GET" }).handler(() =>
  runHandler(
    getActiveAnnouncements.pipe(
      Effect.catchCause((cause) =>
        Effect.sync(() => {
          console.error({ event: "page_announcements_failed", error: Cause.pretty(cause) });
          setResponseHeader("Cache-Control", "no-store");
          return null;
        }),
      ),
    ),
  ),
);
