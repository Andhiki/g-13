import type { AnnouncementVariant } from "@g13/domain/announcements";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnnouncementBannerRow } from "@/ui/announcement-banner";
import { resolveAnnouncementCopy } from "@/ui/announcement-copy";
import { useAnnouncementClock } from "@/ui/announcement-countdown";
import { useLocale } from "@/useLocale";
import { activeAnnouncementsQuery } from "./queries";
import { dismissAnnouncement, parseDismissedAnnouncements } from "./dismissals";
import {
  readDismissals,
  readServerDismissals,
  subscribeDismissals,
  writeDismissals,
} from "./dismissal-store";
import { nextVisibilityChange, visibleAnnouncements } from "./visibility";

// setTimeout overflows above 2^31-1 ms; re-arm in steps for far-off windows.
const maxTimerDelay = 2_147_483_647;

export function AnnouncementBanner() {
  const { text, language } = useLocale();
  const { data } = useQuery({ ...activeAnnouncementsQuery(), retry: false });
  const storedDismissals = useSyncExternalStore(
    subscribeDismissals,
    readDismissals,
    readServerDismissals,
  );
  const dismissed = parseDismissedAnnouncements(storedDismissals);

  const [now, setNow] = useState(() => Date.now());
  const nextChange = data ? nextVisibilityChange(data, now) : null;

  // The query is cached for minutes; re-check each window on the client clock
  // so an announcement disappears the moment it ends.
  useEffect(() => {
    if (nextChange === null) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(nextChange - Date.now(), 0), maxTimerDelay),
    );
    return () => window.clearTimeout(timer);
  }, [nextChange]);

  const rows = data ? visibleAnnouncements(data, dismissed, now) : [];
  const latestCountdown = rows.reduce(
    (latest, row) => Math.max(latest, row.countdownAt?.getTime() ?? 0),
    0,
  );
  const countdownNow = useAnnouncementClock(latestCountdown || null);
  const barListRef = useRef<HTMLDivElement | null>(null);
  const visible = rows.length > 0;

  // Publish the bar height so pages reserving `--app-header-height` below the
  // fixed navbar stack make room for the banner as well.
  useLayoutEffect(() => {
    const bars = barListRef.current;
    if (!bars || !visible) {
      document.documentElement.style.removeProperty("--app-banner-height");
      return;
    }
    const apply = () => {
      document.documentElement.style.setProperty(
        "--app-banner-height",
        `${bars.getBoundingClientRect().height}px`,
      );
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(bars);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--app-banner-height");
    };
  }, [visible, rows.length]);

  function dismiss(announcementId: string) {
    writeDismissals(JSON.stringify(dismissAnnouncement(dismissed, announcementId)));
  }

  if (data === undefined) return null;

  return (
    <section
      ref={barListRef}
      aria-label={visible ? text("Announcement") : undefined}
      className={
        visible ? "animate-in fade-in-0 duration-200 motion-reduce:animate-none" : undefined
      }
    >
      {visible &&
        rows.map((row) => {
          const copy = resolveAnnouncementCopy(row, language, text("Learn more"));
          return (
            <AnnouncementRow
              key={row.id}
              variant={row.variant}
              title={copy.title}
              body={copy.body}
              ctaLabel={copy.ctaLabel}
              ctaHref={copy.ctaHref}
              ctaOpenInNewTab={copy.ctaOpenInNewTab}
              closeLabel={text("Dismiss announcement")}
              countdownAt={row.countdownAt?.getTime() ?? null}
              countdownNow={countdownNow}
              countdownText={text}
              onDismiss={() => dismiss(row.id)}
            />
          );
        })}
    </section>
  );
}

function AnnouncementRow({
  variant,
  title,
  body,
  ctaLabel,
  ctaHref,
  ctaOpenInNewTab,
  closeLabel,
  countdownAt,
  countdownNow,
  countdownText,
  onDismiss,
}: {
  variant: AnnouncementVariant;
  title: string;
  body: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  ctaOpenInNewTab: boolean;
  closeLabel: string;
  countdownAt: number | null;
  countdownNow: number | null;
  countdownText: (key: string) => string;
  onDismiss: () => void;
}) {
  return (
    <div className="group overflow-hidden">
      <AnnouncementBannerRow
        className="border-t border-static-white/20 group-first:border-t-0"
        variant={variant}
        title={title}
        body={body}
        ctaLabel={ctaLabel}
        ctaHref={ctaHref}
        ctaOpenInNewTab={ctaOpenInNewTab}
        closeLabel={closeLabel}
        countdownAt={countdownAt}
        countdownNow={countdownNow}
        countdownText={countdownText}
        onDismiss={onDismiss}
      />
    </div>
  );
}
