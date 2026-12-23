import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Drawer } from "./drawer";
import { Button } from "./button";
import { LinkButton } from "./link-button";
import { Settings } from "./settings";

const MOBILE_NAV_ITEMS = [
  { to: "/", labelKey: "navigation.curriculum", search: {} },
  { to: "/exam", labelKey: "navigation.examArchive" },
  { to: "/alumni", labelKey: "navigation.alumni" },
  { to: "/lecturers", labelKey: "navigation.lecturers" },
  { to: "/resources", labelKey: "navigation.resources" },
  { to: "/roadmap", labelKey: "navigation.roadmap", search: { lulus: 8, semesterPaparan: 6 } },
  { to: "/faq", labelKey: "navigation.faq" },
] as const;

const ACTIVE_NAV_PROPS = {
  className: "decoration-current",
  "aria-current": "page" as const,
};

export function MobileNavDrawer({
  menuOpen,
  onOpenChange,
  onClose,
  brandLogo,
  menuIcon,
}: {
  menuOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onClose: () => void;
  brandLogo: ReactNode;
  menuIcon: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Drawer.Root open={menuOpen} onOpenChange={onOpenChange} side="right">
      <Drawer.Content
        aria-describedby={undefined}
        className="w-[min(85vw,340px)] max-w-none pt-0 text-text-strong-950 md:hidden"
      >
        <Drawer.Title className="sr-only">{t("navigation.label")}</Drawer.Title>
        <div className="flex h-[var(--app-header-height)] shrink-0 items-center justify-between border-b border-stroke-soft-200 px-4 pt-[env(safe-area-inset-top)]">
          {brandLogo}
          <Drawer.Close asChild>
            <Button.Root
              data-drawer-no-drag=""
              variant="neutral"
              mode="ghost"
              className="size-11 p-2.5"
              aria-label={t("navigation.close")}
            >
              {menuIcon}
            </Button.Root>
          </Drawer.Close>
        </div>
        <nav
          aria-label={t("navigation.mobileLabel")}
          className="flex flex-col divide-y divide-stroke-soft-200 px-6"
        >
          {MOBILE_NAV_ITEMS.map((item) => (
            <LinkButton.Root key={item.to} asChild className="h-14 justify-start text-lg">
              <Link
                to={item.to}
                search={"search" in item ? item.search : undefined}
                onClick={onClose}
                activeProps={ACTIVE_NAV_PROPS}
              >
                {t(item.labelKey)}
              </Link>
            </LinkButton.Root>
          ))}
        </nav>
        <div className="mx-6 mt-auto flex justify-end gap-2 border-t border-stroke-soft-200 py-5">
          <Settings />
        </div>
      </Drawer.Content>
    </Drawer.Root>
  );
}
