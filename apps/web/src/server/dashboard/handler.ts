import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { projectAdminIdentity } from "../admin/identity";
import { authorize } from "../auth/middleware";
import { runHandler } from "../runtime";
import { inspectDashboardHome } from "./service";

export const loadDashboardHome = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .handler(({ context: { session } }) =>
    runHandler(
      inspectDashboardHome(session.user).pipe(
        Effect.map((home) => ({ ...home, identity: projectAdminIdentity(session.user) })),
      ),
      session.user,
    ),
  );
