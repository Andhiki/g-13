import type { AnnouncementVariant } from "@g13/domain/announcements";
import { RiArrowRightUpLine, RiCloseLine } from "@remixicon/react";
import { cn } from "./tv";
import { Button } from "@/ui/button";
import { AnnouncementCountdown } from "@/ui/announcement-countdown";
import { announcementSurfaces } from "@/ui/announcement-copy";

export function AnnouncementBannerRow({
  variant,
  title,
  body,
  titlePlaceholder,
  bodyPlaceholder,
  ctaLabel,
  ctaHref,
  ctaOpenInNewTab,
  closeLabel,
  onDismiss,
  interactiveCta = true,
  countdownAt = null,
  countdownNow = null,
  countdownText,
  className,
}: {
  title: string;
  body: string;
  variant: AnnouncementVariant;
  titlePlaceholder?: string;
  bodyPlaceholder?: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  ctaOpenInNewTab: boolean;
  closeLabel: string;
  onDismiss: () => void;
  interactiveCta?: boolean;
  countdownAt?: number | null;
  countdownNow?: number | null;
  countdownText?: (key: string) => string;
  className?: string;
}) {
  const hasTitle = title.trim().length > 0;
  const hasBody = body.trim().length > 0;
  const displayedTitle = hasTitle ? title : (titlePlaceholder ?? "");
  const displayedBody = hasBody ? body : (bodyPlaceholder ?? "");

  return (
    <div
      className={cn(
        "flex min-h-11 items-center gap-3 py-1.5 pl-4 pr-2 md:pl-6 md:pr-3",
        announcementSurfaces[variant],
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
        <p className="min-w-0 text-label-sm sm:flex-1">
          <span className={hasTitle ? "font-semibold" : "font-semibold opacity-55"}>
            {displayedTitle}
          </span>{" "}
          <span className={hasBody ? undefined : "opacity-55"}>{displayedBody}</span>
          {countdownAt !== null && countdownText && (
            <AnnouncementCountdown
              countdownAt={countdownAt}
              now={countdownNow}
              text={countdownText}
            />
          )}
        </p>
        {ctaHref &&
          ctaLabel &&
          (interactiveCta ? (
            <Button.Root
              asChild
              variant="neutral-inverse"
              mode="filled"
              size="xxsmall"
              className="shrink-0"
            >
              <a
                href={ctaHref}
                {...(ctaOpenInNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                {ctaLabel}
                {ctaOpenInNewTab && <RiArrowRightUpLine aria-hidden="true" className="size-3.5" />}
              </a>
            </Button.Root>
          ) : (
            <Button.Root
              variant="neutral-inverse"
              mode="filled"
              size="xxsmall"
              className="shrink-0"
              onClick={(event) => event.preventDefault()}
            >
              {ctaLabel}
              {ctaOpenInNewTab && <RiArrowRightUpLine aria-hidden="true" className="size-3.5" />}
            </Button.Root>
          ))}
      </div>
      <Button.Root
        variant="neutral"
        mode="ghost"
        size="xsmall"
        iconOnly
        className={
          "size-7 shrink-0 text-current hover:bg-current/10 hover:text-current focus-visible:text-current focus-visible:outline-current"
        }
        aria-label={closeLabel}
        onClick={onDismiss}
      >
        <RiCloseLine aria-hidden="true" className="size-4" />
      </Button.Root>
    </div>
  );
}
