import { createFileRoute, redirect } from "@tanstack/react-router";
import { DashboardRoutePending } from "./-components/DashboardPending";
import { dashboardHomeQuery } from "./-home/client/queries";
import { DashboardHome } from "./-home/components/DashboardHome";
import { failureCode } from "@/server/failure-code";

export const Route = createFileRoute("/dashboard/_authenticated/")({
  loader: async ({ context }) => {
    try {
      return await context.queryClient.fetchQuery(dashboardHomeQuery());
    } catch (error) {
      if (failureCode(error) === "UNAUTHENTICATED" || failureCode(error) === "FORBIDDEN") {
        throw redirect({ to: "/dashboard/login" });
      }
      throw error;
    }
  },
  pendingComponent: DashboardRoutePending,
  component: DashboardHomeRoute,
});

function DashboardHomeRoute() {
  return <DashboardHome initialData={Route.useLoaderData()} />;
}
