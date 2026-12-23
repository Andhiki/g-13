import { createFileRoute, Outlet } from "@tanstack/react-router";
import { StatusPage } from "../-StatusPage";
import { formatMessage, noIndexPageHead } from "@/seo/head";

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  head: ({ match }) =>
    noIndexPageHead(formatMessage(match.context.common, "Moderation"), match.context.common),
  component: DashboardLayout,
  notFoundComponent: () => <StatusPage kind="notFound" />,
});

function DashboardLayout() {
  return (
    <div className="h-dvh overflow-hidden">
      <Outlet />
    </div>
  );
}
