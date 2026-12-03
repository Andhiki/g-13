import type { AnnouncementVariant } from "@g13/domain/announcements";
import { RiArrowRightUpLine, RiCloseLine } from "@remixicon/react";
import { cn } from "cn";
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
        "flex min-h-11 items-center gap-3 py-1.5 pl-4 pr-2 md:pl-6 md:pr-3 text-static-white",
        announcementSurfaces[variant],
        className,
      )}
    >
      <p className="min-w-0 flex-1 text-label-sm">
        <span className={hasTitle ? "font-semibold" : "font-semibold opacity-55"}>
          {displayedTitle}
        </span>{" "}
        <span className={hasBody ? "text-static-white/75" : "text-static-white/45"}>
          {displayedBody}
        </span>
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
      <Button.Root
        variant="neutral"
        mode="ghost"
        size="xsmall"
        iconOnly
        className={
          // oxlint-disable-next-line shadcn/no-restyle -- banner close button sits on the announcement's colored surface: static-white icon with a translucent white hover
          "size-7 shrink-0 text-static-white hover:bg-static-white/10"
        }
        aria-label={closeLabel}
        onClick={onDismiss}
      >
        <RiCloseLine aria-hidden="true" className="size-4" />
      </Button.Root>
    </div>
  );
}
