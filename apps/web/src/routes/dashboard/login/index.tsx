import { createFileRoute, redirect } from "@tanstack/react-router";
// Keep `@g13/auth` (which pulls `effect/Schema` via `@g13/domain/users`) out of the root entry bundle.
const canModerate = (role: string | null | undefined) => role === "admin" || role === "maintainer";
import { Loading } from "@/ui/loading";
import { Typography } from "@/ui/typography";
import { loadAdminIdentity } from "@/server/auth/handler";
import { hasDashboardSessionCookie } from "../-shared/session-cookie-presence";
import { clearDashboardIdentity } from "../_authenticated/-client/identity";
import { LoginPage } from "./-components/LoginPage";
import { formatMessage, noIndexPageHead } from "@/seo/head";

export const Route = createFileRoute("/dashboard/login/")({
  loader: async ({ context }) => {
    if (hasDashboardSessionCookie() === false) {
      clearDashboardIdentity(context.queryClient);
      return { identity: null };
    }
    const identity = await loadAdminIdentity();
    if (canModerate(identity?.role)) throw redirect({ to: "/dashboard" });
    clearDashboardIdentity(context.queryClient);
    return { identity };
  },
  head: ({ match }) =>
    noIndexPageHead(formatMessage(match.context.common, "Sign in"), match.context.common),
  pendingComponent: () => (
    <main className="flex min-h-dvh w-full items-center justify-center bg-bg-white-0 px-4 py-12">
      <Loading tone="neutral" />
    </main>
  ),
  errorComponent: () => (
    <main className="mx-auto max-w-xl px-5 py-12">
      <Typography role="alert">Sign-in is unavailable. Contact an admin.</Typography>
    </main>
  ),
  component: LoginRoute,
});

function LoginRoute() {
  return <LoginPage identity={Route.useLoaderData().identity} />;
}
