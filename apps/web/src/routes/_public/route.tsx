import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { ShortcutScope } from "@/ui/shortcuts";
import { PublicFrame } from "./-PublicFrame";
import { CurriculumPage } from "./-curriculum/components/CurriculumPage";

export const Route = createFileRoute("/_public")({
  component: PublicLayout,
});

/**
 * The curriculum map is the home page and the costliest page to build. Once visited it stays
 * mounted and is only hidden while another page shows, so returning home does not rebuild it.
 * Its effects keep running (React Flow skips measuring while hidden); its keyboard shortcuts
 * are turned off. The index route renders nothing; this layout renders the page.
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
        <CurriculumPage />
      </ShortcutScope>
    </div>
  );
}
