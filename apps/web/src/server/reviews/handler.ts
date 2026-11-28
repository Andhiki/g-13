import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { parseSubmissionEnvironment } from "@g13/env";
import { serverAdapters } from "../adapters";
import { projectAdminIdentity } from "../admin/operation";
import { authorize } from "../auth/middleware";
import { Database } from "../database";
import { ClientIp } from "../request-identity";
import { runHandler } from "../runtime";
import { setReviewLike } from "./likes.service";
import { ModerateReviewInput } from "./moderation";
import { inspectReview, inspectReviews, moderateLecturerReview } from "./moderation.service";
import { getLecturerReviewsPage } from "./read.service";
import { getBrowserReviewLikes, getCoursePickerPage, getOwnPendingReviews } from "./repository";
import {
  BrowserLikesInput,
  CoursePickerInput,
  LecturerReviewsInput,
  ModerationPageInput,
  ModerationReviewInput,
  OwnPendingReviewsInput,
  PublishReviewInput,
  ReviewLikeInput,
} from "./schemas";
import { submitReview } from "./submission.service";

const withClientIp = Effect.provideServiceEffect(
  ClientIp,
  Effect.sync(() => serverAdapters.clientIp(getRequest())),
);

export const loadLecturerReviewsPage = createServerFn({ method: "GET" })
  .validator(LecturerReviewsInput)
  .handler(({ data }) => runHandler(getLecturerReviewsPage(data)));

export const loadCoursePickerPage = createServerFn({ method: "GET" })
  .validator(CoursePickerInput)
  .handler(({ data }) => runHandler(Database.query((db) => getCoursePickerPage(db, data))));

export const loadTurnstileSiteKey = createServerFn({ method: "GET" }).handler(() =>
  runHandler(Effect.sync(() => ({ siteKey: parseSubmissionEnvironment(env).TURNSTILE_SITE_KEY }))),
);

export const publishLecturerReview = createServerFn({ method: "POST" })
  .validator(PublishReviewInput)
  .handler(({ data: { turnstileToken, browserId, ...review } }) =>
    runHandler(submitReview(review, { turnstileToken, browserId }).pipe(withClientIp)),
  );

export const loadOwnPendingReviews = createServerFn({ method: "POST" })
  .validator(OwnPendingReviewsInput)
  .handler(({ data }) =>
    runHandler(
      Database.query((db) => getOwnPendingReviews(db, data.lecturerId, [...data.reviewIds])),
    ),
  );

export const loadBrowserLikes = createServerFn({ method: "POST" })
  .validator(BrowserLikesInput)
  .handler(({ data }) =>
    runHandler(Database.query((db) => getBrowserReviewLikes(db, data.browserId))),
  );

export const updateReviewLike = createServerFn({ method: "POST" })
  .validator(ReviewLikeInput)
  .handler(({ data }) => runHandler(setReviewLike(data).pipe(withClientIp)));

export const loadModerationReviews = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(ModerationPageInput)
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectReviews(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
    ),
  );

export const loadModerationReview = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(ModerationReviewInput)
  .handler(({ data, context: { session } }) =>
    runHandler(inspectReview(session.user, data.reviewId)),
  );

export const changeReviewVisibility = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(ModerateReviewInput)
  .handler(({ data, context: { session } }) =>
    runHandler(moderateLecturerReview(session.user, data)),
  );
