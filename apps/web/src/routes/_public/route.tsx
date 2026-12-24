import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { lazy, useState } from "react";
import { scripts, styles } from "virtual:home-map-files";
import { DeferredContent } from "@/ui/deferred-content";
import { ShortcutScope } from "@/ui/shortcuts";
import { activeAnnouncementsQuery } from "./-announcements/queries";
import { PublicFrame } from "./-PublicFrame";

const CurriculumPage = lazy(() =>
  import("./-curriculum/components/CurriculumPage").then((module) => ({
    default: module.CurriculumPage,
  })),
);

export const Route = createFileRoute("/_public")({
  // In the first HTML, so the banner takes its space before anything is painted. Later
  // navigations keep the mounted banner, whose own query stays fresh.
  loader: async ({ context }) => {
    if (typeof window === "undefined") {
      await context.queryClient.prefetchQuery(activeAnnouncementsQuery());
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
      {import.meta.env.SSR && home && <HomeMapHints />}
      {keepHome && <KeptHome visible={home} />}
      <Outlet />
    </PublicFrame>
  );
}

/**
 * Asks for the map's files while the entry script still downloads; the browser would otherwise find
 * them only after that script has run. React moves these to the head and skips them when hydrating.
 * A hint that fails to download changes nothing: the lazy import still handles that.
 */
function HomeMapHints() {
  return (
    <>
      {styles.map((href) => (
        <link
          key={href}
          rel="preload"
          as="style"
          href={href}
          crossOrigin="anonymous"
          fetchPriority="low"
        />
      ))}
      {scripts.map((href) => (
        <link key={href} rel="modulepreload" href={href} fetchPriority="low" />
      ))}
    </>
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
        </DeferredContent>
      </ShortcutScope>
    </div>
  );
}
