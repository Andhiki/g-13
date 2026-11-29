import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { projectAdminIdentity } from "../admin/operation";
import { authorize } from "../auth/middleware";
import { runHandler } from "../runtime";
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
  .validator(AnnouncementPageInput)
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectAnnouncements(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
    ),
  );

export const createAdminAnnouncement = createServerFn({ method: "POST" })
  .middleware([authorize("manage-users")])
  .validator(CreateAnnouncementInput)
  .handler(({ data, context: { session } }) => runHandler(createAnnouncement(session.user, data)));

export const updateAdminAnnouncement = createServerFn({ method: "POST" })
  .middleware([authorize("manage-users")])
  .validator(UpdateAnnouncementInput)
  .handler(({ data, context: { session } }) => runHandler(updateAnnouncement(session.user, data)));

export const changeAdminAnnouncementLifecycle = createServerFn({ method: "POST" })
  .middleware([authorize("manage-users")])
  .validator(AnnouncementLifecycleInput)
  .handler(({ data, context: { session } }) =>
    runHandler(changeAnnouncementLifecycle(session.user, data)),
  );

export const loadActiveAnnouncements = createServerFn({ method: "GET" }).handler(() =>
  runHandler(getActiveAnnouncements),
);
