import { createFileRoute } from "@tanstack/react-router";
import { loadAdminRoute } from "./-client/admin-query";
import { DashboardRoutePending } from "./-components/DashboardPending";
import { dashboardHomeQuery } from "./-home/client/queries";
import { DashboardHome } from "./-home/components/DashboardHome";

export const Route = createFileRoute("/dashboard/_authenticated/")({
  loader: ({ context }) =>
    loadAdminRoute(() => context.queryClient.fetchQuery(dashboardHomeQuery())),
  pendingComponent: DashboardRoutePending,
  component: DashboardHomeRoute,
});

function DashboardHomeRoute() {
  return <DashboardHome initialData={Route.useLoaderData()} />;
}
