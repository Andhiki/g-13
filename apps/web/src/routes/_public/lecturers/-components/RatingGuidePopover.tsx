import { Link } from "@tanstack/react-router";
import { LinkButton } from "@/ui/link-button";
import { Typography } from "@/ui/typography";
import { Popover } from "@/ui/popover";
import { RiInformationLine, RiStarFill } from "@remixicon/react";
import { Button } from "@/ui/button";
import { useLocale } from "@/useLocale";

const ratingDescriptions: [string, string][] = [
  ["Clarity", "Clarity of explanations and examples."],
  ["Support", "Help and guidance when students need it."],
  ["Organization", "Structure of course materials and class activities."],
];

export function RatingGuidePopover() {
  const { text } = useLocale("lecturers");

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button.Root
          variant="neutral"
          mode="ghost"
          size="xsmall"
          iconOnly
          className="shrink-0"
          aria-label={text("About ratings and reviews")}
          title={text("About ratings and reviews")}
        >
          <RiInformationLine aria-hidden="true" className="size-5" />
        </Button.Root>
      </Popover.Trigger>
      <Popover.Content
        inline
        showArrow={false}
        aria-labelledby="rating-guide-title"
        className="absolute start-0 top-full mt-2 w-full max-w-sm rounded-10 p-4 text-left focus:outline-none"
      >
        <section aria-labelledby="rating-guide-title">
          <div className="flex items-center gap-2">
            <RiStarFill aria-hidden="true" className="size-4 shrink-0 text-primary-base" />
            <Typography as="h2" variant="label" id="rating-guide-title" className="m-0">
              {text("Understanding the ratings")}
            </Typography>
          </div>
          <dl className="mb-0 mt-3 space-y-2.5">
            {ratingDescriptions.map(([label, description]) => (
              <div key={label}>
                <Typography as="dt" variant="label">
                  {text(label)}
                </Typography>
                <Typography as="dd" variant="caption" color="muted" className="m-0 mt-0.5">
                  {text(description)}
                </Typography>
              </div>
            ))}
          </dl>
          <Typography as="p" variant="caption" color="muted" className="mb-0 mt-3">
            {text("Overall is the average of these three (1–5).")}
          </Typography>
        </section>
        <div className="mt-3 space-y-2 border-t border-stroke-soft-200 pt-3">
          <Typography as="p" variant="caption" color="muted" className="m-0">
            {text(
              "Community-submitted reviews — unverified and not an official university service.",
            )}
          </Typography>
          <LinkButton.Root asChild variant="gray" size="small" underline>
            <Link to="/privacy">{text("Privacy Notice")}</Link>
          </LinkButton.Root>
        </div>
      </Popover.Content>
    </Popover.Root>
  );
}
