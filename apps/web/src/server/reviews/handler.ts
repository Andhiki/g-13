import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { createDatabase } from "@g13/db/client";
import { parseSubmissionEnvironment } from "@g13/env";
import { serverAdapters } from "../adapters";
import { runServerOperation } from "../server-function-error";
import {
  browserLikesInputSchema,
  coursePickerInputSchema,
  lecturerReviewsInputSchema,
  ownPendingReviewsInputSchema,
  publishReviewInputSchema,
  reviewLikeInputSchema,
  moderationPageSchema,
  moderationReviewSchema,
} from "./schemas";
import { getLecturerReviewsPage } from "./read.service";
import { getBrowserReviewLikes, getCoursePickerPage, getOwnPendingReviews } from "./repository";
import { respondToReviewOperation } from "./failures";
import { setReviewLike } from "./likes.service";
import { submitReview } from "./submission.service";
import { authorize } from "../auth/middleware";
import { loadAdminPage, runAdminOperation } from "../admin/operation";
import { MODERATION_ERRORS, type ModerationOperationError } from "./errors";
import { moderateReviewSchema } from "./moderation";
import { inspectReview, inspectReviews, moderateLecturerReview } from "./moderation.service";

export const loadLecturerReviewsPage = createServerFn({ method: "GET" })
  .validator(lecturerReviewsInputSchema)
  .handler(async ({ data }) =>
    runServerOperation(() => getLecturerReviewsPage(createDatabase(env.DB), data)),
  );

export const loadCoursePickerPage = createServerFn({ method: "GET" })
  .validator(coursePickerInputSchema)
  .handler(async ({ data }) =>
    runServerOperation(() => getCoursePickerPage(createDatabase(env.DB), data)),
  );

export const loadTurnstileSiteKey = createServerFn({ method: "GET" }).handler(async () =>
  runServerOperation(async () => {
    const { TURNSTILE_SITE_KEY: siteKey } = parseSubmissionEnvironment(env);
    return { siteKey };
  }),
);

export const publishLecturerReview = createServerFn({ method: "POST" })
  .validator(publishReviewInputSchema)
  .handler(async ({ data }) => {
    const result = await runServerOperation(async () => {
      const {
        REVIEW_RATE_LIMIT_SECRET: secret,
        TURNSTILE_SECRET_KEY: turnstileSecret,
        OPENAI_API_KEY: openAiApiKey,
      } = parseSubmissionEnvironment(env);
      const ip = serverAdapters.clientIp(getRequest());
      const { turnstileToken, browserId, ...review } = data;
      return submitReview(createDatabase(env.DB), review, {
        ip,
        browserId,
        secret,
        verifyCaptcha: () =>
          serverAdapters.verifyCaptcha({
            secret: turnstileSecret,
            token: turnstileToken,
            remoteip: ip,
          }),
        provider: serverAdapters.reviewModeration(openAiApiKey),
      });
    });
    return respondToReviewOperation("submission", result);
  });

export const loadOwnPendingReviews = createServerFn({ method: "POST" })
  .validator(ownPendingReviewsInputSchema)
  .handler(async ({ data }) =>
    runServerOperation(() =>
      getOwnPendingReviews(createDatabase(env.DB), data.lecturerId, data.reviewIds),
    ),
  );

export const loadBrowserLikes = createServerFn({ method: "POST" })
  .validator(browserLikesInputSchema)
  .handler(async ({ data }) =>
    runServerOperation(() => getBrowserReviewLikes(createDatabase(env.DB), data.browserId)),
  );

export const updateReviewLike = createServerFn({ method: "POST" })
  .validator(reviewLikeInputSchema)
  .handler(async ({ data }) => {
    const result = await runServerOperation(async () => {
      const { REVIEW_RATE_LIMIT_SECRET: secret } = parseSubmissionEnvironment(env);
      const ip = serverAdapters.clientIp(getRequest());
      return setReviewLike(createDatabase(env.DB), data, { ip, secret });
    });
    return respondToReviewOperation("like", result);
  });

const moderationErrorStatuses = {
  [MODERATION_ERRORS.FORBIDDEN]: 403,
  [MODERATION_ERRORS.REVIEW_ACTION_UNAVAILABLE]: 409,
} satisfies Record<ModerationOperationError, number>;

export const loadModerationReviews = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(moderationPageSchema)
  .handler(({ data, context: { session } }) =>
    loadAdminPage(session.user, moderationErrorStatuses, (db) =>
      inspectReviews(db, session.user, data.offset, data.status, data.query),
    ),
  );

export const loadModerationReview = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .validator(moderationReviewSchema)
  .handler(({ data, context: { session } }) =>
    runAdminOperation(moderationErrorStatuses, (db) =>
      inspectReview(db, session.user, data.reviewId),
    ),
  );

export const changeReviewVisibility = createServerFn({ method: "POST" })
  .middleware([authorize("moderate")])
  .validator(moderateReviewSchema)
  .handler(({ data, context: { session } }) =>
    runAdminOperation(moderationErrorStatuses, (db) =>
      moderateLecturerReview(db, session.user, data),
    ),
  );
