import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { parseSubmissionEnvironment } from "@g13/env";
import { projectAdminIdentity } from "../admin/identity";
import { authorize } from "../auth/middleware";
import { ClientIp, RequestIdentity } from "../request-identity";
import { runHandler, validateRequest } from "../runtime";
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
  Effect.gen(function* () {
    return (yield* RequestIdentity).clientIp(getRequest());
  }),
);

export const loadLecturerReviewsPage = createServerFn({ method: "GET" })
  .validator(validateRequest(LecturerReviewsInput))
  .handler(({ data }) => runHandler(getLecturerReviewsPage(data)));

export const loadCoursePickerPage = createServerFn({ method: "GET" })
  .validator(validateRequest(CoursePickerInput))
  .handler(({ data }) => runHandler(getCoursePickerPage(data)));

export const loadTurnstileSiteKey = createServerFn({ method: "GET" }).handler(() =>
  runHandler(Effect.sync(() => ({ siteKey: parseSubmissionEnvironment(env).TURNSTILE_SITE_KEY }))),
);

export const publishLecturerReview = createServerFn({ method: "POST" })
  .validator(validateRequest(PublishReviewInput))
  .handler(({ data: { turnstileToken, browserId, ...review } }) =>
    runHandler(submitReview(review, { turnstileToken, browserId }).pipe(withClientIp)),
  );

export const loadOwnPendingReviews = createServerFn({ method: "POST" })
  .validator(validateRequest(OwnPendingReviewsInput))
  .handler(({ data }) => runHandler(getOwnPendingReviews(data.lecturerId, [...data.reviewIds])));

export const loadBrowserLikes = createServerFn({ method: "POST" })
  .validator(validateRequest(BrowserLikesInput))
  .handler(({ data }) => runHandler(getBrowserReviewLikes(data.browserId)));

export const updateReviewLike = createServerFn({ method: "POST" })
  .validator(validateRequest(ReviewLikeInput))
  .handler(({ data }) => runHandler(setReviewLike(data).pipe(withClientIp)));

export const loadModerationReviews = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(ModerationPageInput))
  .handler(({ data, context: { session } }) =>
    runHandler(
      inspectReviews(session.user, data.offset, data.status, data.query).pipe(
        Effect.map((page) => ({ ...page, identity: projectAdminIdentity(session.user) })),
      ),
      session.user,
    ),
  );

export const loadModerationReview = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(ModerationReviewInput))
  .handler(({ data, context: { session } }) =>
    runHandler(inspectReview(session.user, data.reviewId), session.user),
  );

export const changeReviewVisibility = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(validateRequest(ModerateReviewInput))
  .handler(({ data, context: { session } }) =>
    runHandler(moderateLecturerReview(session.user, data), session.user),
  );
