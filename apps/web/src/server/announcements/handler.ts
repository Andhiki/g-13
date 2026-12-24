import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { announcementsCacheTag } from "@/cache-policy";
import { projectAdminIdentity } from "../admin/identity";
import { authorize } from "../auth/middleware";
import { runAndPurge } from "../edge-cache";
import { runHandler, validateRequest } from "../runtime";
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
    runHandler(
      inspectAnnouncements(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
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
