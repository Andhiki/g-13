import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { lazy, useState } from "react";
import { loadPageAnnouncements } from "@/server/announcements/handler";
import { DeferredContent } from "@/ui/deferred-content";
import { FocusLoadedPage } from "@/ui/page-focus";
import { ShortcutScope } from "@/ui/shortcuts";
import { activeAnnouncementsQuery } from "./-announcements/queries";
import { PublicFrame } from "./-PublicFrame";

const loadCurriculumPage = () =>
  import("./-curriculum/components/CurriculumPage").then((module) => ({
    default: module.CurriculumPage,
  }));

// The home page needs the map, so opening it fetches the map now, not after the page has hydrated.
const firstLoad =
  typeof window !== "undefined" && window.location.pathname === "/"
    ? loadCurriculumPage()
    : undefined;
// The lazy import below reports a failure. It must reuse this attempt: a second one would skip a
// stylesheet that failed here and show the map unstyled.
firstLoad?.catch(() => {});

/**
 * After a deploy, a tab opened on another page asks for a map file that no longer exists, and a
 * reload gets the current one. The reloaded tab opens on "/", so it uses `firstLoad` and never
 * reloads again. A visitor who has already left for another page keeps it, with any open form.
 */
function reloadForNewVersion(error: unknown): Promise<never> {
  if (typeof window === "undefined" || window.location.pathname !== "/" || !navigator.onLine) {
    throw error;
  }
  window.location.reload();
  return new Promise(() => {});
}

const CurriculumPage = lazy(() => firstLoad ?? loadCurriculumPage().catch(reloadForNewVersion));

export const Route = createFileRoute("/_public")({
  // In the first HTML, so the banner takes its space before anything is painted. Later
  // navigations keep the mounted banner, whose own query stays fresh.
  loader: async ({ context }) => {
    if (typeof window === "undefined") {
      const announcements = await loadPageAnnouncements();
      if (announcements) {
        context.queryClient.setQueryData(activeAnnouncementsQuery().queryKey, announcements);
      }
    }
  },
  component: PublicLayout,
});

/**
 * The curriculum map is the home page and the costliest page to build. Once visited it stays
 * mounted and is only hidden while another page shows, so returning home does not rebuild it.
 * Its effects keep running (React Flow skips measuring while hidden); its keyboard shortcuts
 * are turned off. The index route renders nothing; this layout renders the page.
 * Loaded lazily so other public pages do not download or parse React Flow.
 */
function PublicLayout() {
  const home = useLocation({ select: (location) => location.pathname === "/" });
  const [keepHome, setKeepHome] = useState(home);
  if (home && !keepHome) setKeepHome(true);
  return (
    <PublicFrame>
      {keepHome && <KeptHome visible={home} />}
      <Outlet />
    </PublicFrame>
  );
}

function HomeHeroFallback() {
  return <main className="h-[calc(100dvh-var(--app-header-height))] w-full bg-bg-weak-25" />;
}

// This layout re-renders on every navigation; React Compiler keeps this element while
// `visible` holds, so navigating between other pages does not re-render the hidden map.
function KeptHome({ visible }: { visible: boolean }) {
  return (
    <div
      className={visible ? "contents" : "pointer-events-none invisible fixed inset-0 -z-10"}
      // Hidden content keeps its layout but is not styled, laid out, or painted.
      style={visible ? undefined : { contentVisibility: "hidden" }}
      aria-hidden={!visible}
      inert={!visible}
    >
      <ShortcutScope value={visible}>
        <DeferredContent fallback={<HomeHeroFallback />}>
          <CurriculumPage />
          <FocusLoadedPage />
        </DeferredContent>
      </ShortcutScope>
    </div>
  );
}
