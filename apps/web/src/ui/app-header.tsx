import { lazy, useEffect, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { RiRouteLine, RiSettings3Line } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import { usePreference } from "@ui-sdk/react/preferences";
import { themeMode } from "./theme-preferences";
import { useKeyboardShortcuts } from "./shortcuts";
import { Button } from "./button";
import { DeferredContent } from "./deferred-content";
import { LinkButton } from "./link-button";
import { useTranslation } from "react-i18next";

const loadSettingsModal = () =>
  import("./settings").then((module) => ({ default: module.SettingsModal }));
const loadMobileNavDrawer = () =>
  import("./mobile-nav-drawer").then((module) => ({ default: module.MobileNavDrawer }));

const SettingsModal = lazy(loadSettingsModal);
const MobileNavDrawer = lazy(loadMobileNavDrawer);

export const NAV_ITEMS = [
  { to: "/", labelKey: "navigation.curriculum", search: {}, mobileOnly: true },
  { to: "/exam", labelKey: "navigation.examArchive" },
  { to: "/alumni", labelKey: "navigation.alumni" },
  { to: "/lecturers", labelKey: "navigation.lecturers" },
  { to: "/resources", labelKey: "navigation.resources" },
  {
    to: "/roadmap",
    labelKey: "navigation.roadmap",
    search: { lulus: 8, semesterPaparan: 6 },
    mobileOnly: true,
  },
  { to: "/faq", labelKey: "navigation.faq" },
] as const;

export const ACTIVE_NAV_PROPS = {
  className: "decoration-current",
  "aria-current": "page" as const,
};

export function SettingsIconButton(
  props: Omit<ComponentProps<typeof Button.Root>, "variant" | "mode" | "className" | "aria-label">,
) {
  const { t } = useTranslation();
  return (
    <Button.Root
      variant="neutral"
      mode="stroke"
      className="size-10 p-2.5"
      aria-label={t("settings.title")}
      {...props}
    >
      <RiSettings3Line aria-hidden="true" className="size-5" />
    </Button.Root>
  );
}

const MENU_LINES = [
  { y: 7, openStyle: { transform: "translateY(5px) rotate(45deg)" } },
  { y: 12, openStyle: { opacity: 0, transform: "scaleX(0)" } },
  { y: 17, openStyle: { transform: "translateY(-5px) rotate(-45deg)" } },
] as const;

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      {MENU_LINES.map(({ y, openStyle }) => (
        <line
          key={y}
          x1="4"
          y1={y}
          x2="20"
          y2={y}
          className="origin-center transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none"
          style={open ? openStyle : undefined}
        />
      ))}
    </svg>
  );
}

const BRAND_LOGOS = [
  {
    base: "/brand/omahti",
    ext: "svg",
    alt: "OmahTI",
    width: 54,
    height: 21,
    className: "h-[21px] w-[54px] shrink-0",
  },
  {
    base: "/brand/himakom",
    ext: "png",
    alt: "HIMAKOM UGM",
    width: 25,
    height: 32,
    className: "h-8 w-[25px] shrink-0 object-contain",
  },
] as const;

const THEME_VARIANTS = [
  { mode: "light", visibility: "dark:hidden" },
  { mode: "dark", visibility: "hidden dark:block" },
] as const;

function BrandLogo({ onClick }: { onClick?: () => void }) {
  const { t } = useTranslation();
  return (
    <Link
      onClick={onClick}
      to="/"
      search={{}}
      aria-label={t("navigation.home")}
      className="pointer-events-auto flex h-10 w-fit shrink-0 items-center gap-1 rounded md:gap-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-base"
    >
      {BRAND_LOGOS.flatMap((logo) =>
        THEME_VARIANTS.map(({ mode, visibility }) => (
          <img
            key={`${logo.base}-${mode}`}
            src={`${logo.base}-${mode}.${logo.ext}`}
            alt={logo.alt}
            width={logo.width}
            height={logo.height}
            decoding="async"
            className={`${logo.className} ${visibility}`}
          />
        )),
      )}
    </Link>
  );
}

const DESKTOP_NAV_ITEMS = NAV_ITEMS.filter((item) => !("mobileOnly" in item));

function DesktopNav() {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("navigation.label")} className="hidden items-center gap-5 md:flex">
      {DESKTOP_NAV_ITEMS.map((item) => (
        <LinkButton.Root key={item.to} asChild>
          <Link to={item.to} activeProps={ACTIVE_NAV_PROPS}>
            {t(item.labelKey)}
          </Link>
        </LinkButton.Root>
      ))}
    </nav>
  );
}

type OverlayState = "unmounted" | "open" | "closed";

function LazySettingsTrigger() {
  const [settingsState, setSettingsState] = useState<OverlayState>("unmounted");
  return (
    <>
      <SettingsIconButton
        onPointerEnter={() => void loadSettingsModal()}
        onFocus={() => void loadSettingsModal()}
        onClick={() => setSettingsState("open")}
      />
      {settingsState !== "unmounted" && (
        <DeferredContent fallback={null}>
          <SettingsModal
            open={settingsState === "open"}
            onOpenChange={(open) => setSettingsState(open ? "open" : "closed")}
          />
        </DeferredContent>
      )}
    </>
  );
}

function DesktopActions() {
  const { t } = useTranslation();
  return (
    <div className="hidden shrink-0 items-center gap-2 md:flex">
      <LazySettingsTrigger />
      <Button.Root
        asChild
        variant="neutral-inverse"
        mode="filled"
        size="small"
        className="px-2 md:px-3"
      >
        <Link to="/roadmap" search={{ lulus: 8, semesterPaparan: 6 }}>
          <RiRouteLine aria-hidden="true" className="size-4" />
          {t("navigation.roadmap")}
        </Link>
      </Button.Root>
    </div>
  );
}

export function AppHeader({
  announcement,
  search,
}: {
  announcement?: ReactNode;
  search?: ReactNode;
} = {}) {
  const { resolved } = usePreference(themeMode);
  useKeyboardShortcuts({
    d: {
      run: () => themeMode.set(resolved === "dark" ? "light" : "dark"),
      description: "Switch theme",
    },
  });
  const [drawerState, setDrawerState] = useState<OverlayState>("unmounted");
  const menuOpen = drawerState === "open";
  const { t } = useTranslation();

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => {
      if (desktop.matches) {
        setDrawerState((current) => (current === "open" ? "closed" : current));
      }
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-60 pt-[env(safe-area-inset-top)] text-text-strong-950">
        {announcement}
        <header className="flex h-16 items-center gap-1 border-b border-stroke-soft-200 bg-bg-white-0 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] md:gap-6 md:pl-[max(1.5rem,env(safe-area-inset-left))] md:pr-[max(1.5rem,env(safe-area-inset-right))]">
          <BrandLogo />
          <DesktopNav />
          <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
            {search}
            <DesktopActions />
            <Button.Root
              variant="neutral"
              mode="ghost"
              className="size-11 p-2.5 md:hidden"
              aria-label={menuOpen ? t("navigation.close") : t("navigation.open")}
              aria-expanded={menuOpen}
              onPointerEnter={() => void loadMobileNavDrawer()}
              onFocus={() => void loadMobileNavDrawer()}
              onClick={() => setDrawerState("open")}
            >
              <MenuIcon open={menuOpen} />
            </Button.Root>
          </div>
        </header>
      </div>
      {drawerState !== "unmounted" && (
        <DeferredContent fallback={null}>
          <MobileNavDrawer
            menuOpen={menuOpen}
            onOpenChange={(open) => setDrawerState(open ? "open" : "closed")}
            brandLogo={<BrandLogo onClick={() => setDrawerState("closed")} />}
            menuIcon={<MenuIcon open={menuOpen} />}
          />
        </DeferredContent>
      )}
    </>
  );
}
