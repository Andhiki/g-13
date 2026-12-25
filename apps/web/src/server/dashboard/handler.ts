import { createServerFn } from "@tanstack/react-start";
import { authorize } from "../auth/middleware";
import { runAdminPage } from "../runtime";
import { inspectDashboardHome } from "./service";

export const loadDashboardHome = createServerFn({ method: "GET" })
  .middleware([authorize("moderate")])
  .handler(({ context: { session } }) =>
    runAdminPage(inspectDashboardHome(session.user), session.user),
  );
