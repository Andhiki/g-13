import { useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { UserRole } from "@g13/domain/users";
import {
  RiArrowDownSLine,
  RiCloseLine,
  RiExternalLinkLine,
  RiLogoutBoxLine,
  RiMenuLine,
  RiSettings3Line,
  RiUser3Line,
} from "@remixicon/react";
import { Button } from "@/ui/button";
import { Drawer } from "@/ui/drawer";
import { Dropdown } from "@/ui/dropdown";
import { SettingsModal } from "@/ui/settings";
import { Skeleton } from "@/ui/skeleton";
import { Typography } from "@/ui/typography";
import { authClient } from "@/routes/-auth/client/auth";
import { getFirstName, useDashboardIdentity } from "../-client/identity";
import type { DashboardIdentity } from "../-client/identity";
import { useAdminLayout } from "./AdminLayoutContext";
import { NotificationsPopover } from "./NotificationsPopover";
import { getVisibleSectionGroups } from "./navigation-sections";
import type { ModerationSection } from "./navigation-sections";

const navLinkClass =
  "flex w-full items-center gap-2 rounded-lg px-2.5 text-label-xs text-text-sub-600 outline-none transition-colors hover:bg-bg-soft-200/60 hover:text-text-strong-950 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:outline-offset-0 focus-visible:outline-stroke-strong-950/60 aria-[current=page]:bg-bg-soft-200 aria-[current=page]:font-medium aria-[current=page]:text-text-strong-950";

function NavigationFooter({
  identity,
  mobile = false,
}: {
  identity: DashboardIdentity;
  mobile?: boolean;
}) {
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [hasSignOutError, setHasSignOutError] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  const firstName = getFirstName(identity.name);

  async function signOut() {
    setHasSignOutError(false);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setHasSignOutError(true);
        return;
      }
      queryClient.clear();
      await router.navigate({ to: "/dashboard/login" });
    } catch {
      setHasSignOutError(true);
    }
  }

  return (
    <div className="mt-auto pt-4">
      {hasSignOutError && (
        <div className="mb-1.5 px-2">
          <Typography role="alert" variant="caption" color="danger">
            Sign-out failed. Try again.
          </Typography>
        </div>
      )}
      <div className="flex items-center justify-between gap-1 border-t border-stroke-soft-200 pt-2">
        <Dropdown.Root>
          <Dropdown.Trigger asChild>
            <Button.Root
              variant="nav"
              size="xsmall"
              className="min-w-0 justify-start"
              aria-label="Account menu"
            >
              {identity.image && identity.image !== failedAvatarUrl ? (
                <img
                  src={identity.image}
                  alt=""
                  className="size-5 shrink-0 rounded-full object-cover"
                  onError={() => identity.image && setFailedAvatarUrl(identity.image)}
                />
              ) : (
                <RiUser3Line
                  aria-hidden="true"
                  className="size-5 shrink-0 p-0.5 text-text-sub-600"
                />
              )}
              <span className="truncate font-medium">{firstName}</span>
              <RiArrowDownSLine
                aria-hidden="true"
                className="size-3.5 shrink-0 text-text-sub-600"
              />
            </Button.Root>
          </Dropdown.Trigger>
          <Dropdown.Content
            side="top"
            align="start"
            sideOffset={8}
            className="w-[232px] max-w-[calc(100vw-24px)] gap-0.5 rounded-xl p-1"
          >
            {identity.email && (
              <div className="truncate px-2 py-1 text-xs text-text-sub-600">{identity.email}</div>
            )}
            <Dropdown.Item asChild className="px-2 py-1">
              <Link to="/lecturers">
                <RiExternalLinkLine className="size-4 shrink-0 text-text-sub-600" />
                Public view
              </Link>
            </Dropdown.Item>
            <Dropdown.Item className="px-2 py-1" onSelect={() => setIsSettingsOpen(true)}>
              <RiSettings3Line className="size-4 shrink-0 text-text-sub-600" />
              Settings
            </Dropdown.Item>
            <Dropdown.Separator className="my-0.5" />
            <Dropdown.Item
              className="px-2 py-1 text-error-base data-[highlighted]:bg-error-lighter"
              onSelect={() => void signOut()}
            >
              <RiLogoutBoxLine className="size-4 shrink-0" />
              Sign out
            </Dropdown.Item>
          </Dropdown.Content>
        </Dropdown.Root>
        <SettingsModal open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
        {!mobile && <NotificationsPopover />}
      </div>
    </div>
  );
}

function ModerationNavItem({
  section,
  closeOnNavigate,
}: {
  section: ModerationSection;
  closeOnNavigate: boolean;
}) {
  const { to, label, Icon } = section;
  const link = (
    <Link
      to={to}
      activeOptions={{ exact: true, includeSearch: false }}
      className={`${navLinkClass} ${closeOnNavigate ? "min-h-11" : "h-8"}`}
    >
      <Icon className="size-4 shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
  if (!closeOnNavigate) return link;
  return <Drawer.Close asChild>{link}</Drawer.Close>;
}

function ModerationNavSections({
  role,
  closeOnNavigate = false,
}: {
  role: UserRole;
  closeOnNavigate?: boolean;
}) {
  const groups = getVisibleSectionGroups(role);
  return (
    <nav aria-label="Moderation sections" className="space-y-4">
      {groups.map((group) => (
        <div key={group.heading ?? "home"} className="space-y-1">
          {group.heading && (
            <div className="px-2.5">
              <Typography variant="caption" color="muted">
                {group.heading}
              </Typography>
            </div>
          )}
          <div className="space-y-0.5">
            {group.items.map((section) => (
              <ModerationNavItem
                key={section.to}
                section={section}
                closeOnNavigate={closeOnNavigate}
              />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function ModerationSidebarSkeleton({ mobile = false }: { mobile?: boolean }) {
  const rowClass = `flex w-full items-center gap-2 rounded-lg px-2.5 ${mobile ? "min-h-11" : "h-8"}`;
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading navigation"
      className="flex min-h-0 flex-1 flex-col"
    >
      <span className="sr-only">Loading navigation</span>
      <div aria-hidden="true" className="space-y-4">
        <div className="space-y-0.5">
          <div className={rowClass}>
            <Skeleton className="size-4 shrink-0" />
            <Skeleton className="h-4 w-9" />
          </div>
        </div>
        <div className="space-y-1">
          <div className="px-2.5">
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="space-y-0.5">
            <div className={rowClass}>
              <Skeleton className="size-4 shrink-0" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className={rowClass}>
              <Skeleton className="size-4 shrink-0" />
              <Skeleton className="h-4 w-[70px]" />
            </div>
            <div className={rowClass}>
              <Skeleton className="size-4 shrink-0" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
        </div>
        <div className="space-y-1">
          <div className="px-2.5">
            <Skeleton className="h-4 w-12" />
          </div>
          <div className="space-y-0.5">
            <div className={rowClass}>
              <Skeleton className="size-4 shrink-0" />
              <Skeleton className="h-4 w-12" />
            </div>
            <div className={rowClass}>
              <Skeleton className="size-4 shrink-0" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className={rowClass}>
              <Skeleton className="size-4 shrink-0" />
              <Skeleton className="h-4 w-14" />
            </div>
            <div className={rowClass}>
              <Skeleton className="size-4 shrink-0" />
              <Skeleton className="h-4 w-28" />
            </div>
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-1 border-t border-stroke-soft-200 pt-2">
          <div className="flex h-8 items-center gap-2 px-2">
            <Skeleton className="size-5 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-12" />
          </div>
          {!mobile && <Skeleton className="size-8 shrink-0 rounded-lg" />}
        </div>
      </div>
    </div>
  );
}

function ModerationNavBody({
  identity,
  mobile = false,
}: {
  identity?: DashboardIdentity;
  mobile?: boolean;
}) {
  if (!identity) return <ModerationSidebarSkeleton mobile={mobile} />;
  return (
    <>
      <ModerationNavSections role={identity.role} closeOnNavigate={mobile} />
      <NavigationFooter identity={identity} mobile={mobile} />
    </>
  );
}

export function ModerationSidebar({ identity }: { identity?: DashboardIdentity }) {
  const { isSidebarOpen } = useAdminLayout();
  return (
    <aside
      id="moderation-sidebar"
      inert={!isSidebarOpen}
      className="absolute inset-y-0 start-0 hidden w-(--sidebar-width) flex-col py-2.5 pl-1 pr-2.5 md:flex"
    >
      <ModerationNavBody identity={identity} />
    </aside>
  );
}

export function MobileModerationMenu() {
  const identity = useDashboardIdentity();
  return (
    <Drawer.Root side="left">
      <Drawer.Trigger asChild>
        <Button.Root
          variant="neutral"
          mode="ghost"
          size="xsmall"
          iconOnly
          className="md:hidden"
          aria-label="Open navigation"
        >
          <RiMenuLine className="size-5" />
        </Button.Root>
      </Drawer.Trigger>
      <Drawer.Content className="max-w-[220px]">
        <Drawer.Title className="sr-only">Moderation navigation</Drawer.Title>
        <Drawer.Description className="sr-only">
          Choose a moderation section or return to public reviews.
        </Drawer.Description>
        <Drawer.Header className="justify-end px-2 py-1.5">
          <Drawer.Close asChild>
            <Button.Root
              variant="neutral"
              mode="ghost"
              size="xsmall"
              iconOnly
              className="shrink-0"
              aria-label="Close navigation"
            >
              <RiCloseLine className="size-5" />
            </Button.Root>
          </Drawer.Close>
        </Drawer.Header>
        <Drawer.Body className="flex min-h-0 flex-1 flex-col px-2 pb-2">
          <ModerationNavBody identity={identity} mobile />
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
}
