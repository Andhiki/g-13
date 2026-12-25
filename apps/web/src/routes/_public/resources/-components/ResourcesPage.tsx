import { useSuspenseQuery } from "@tanstack/react-query";
import { useLocale } from "@/useLocale";
import { RiExternalLinkLine } from "@remixicon/react";
import { LinkButton } from "@/ui/link-button";
import { Typography } from "@/ui/typography";
import { PublicSplitPage } from "../../-PublicFrame";
import { learningResourcesQueryOptions } from "../-client/queries";

export function ResourcesPage() {
  const { data: resources } = useSuspenseQuery(learningResourcesQueryOptions());
  const { text, language } = useLocale("resources");
  return (
    <PublicSplitPage title={text("Learning resources")}>
      <section
        aria-label={text("Helpful resources")}
        className="grid grid-cols-[minmax(0,1fr)] content-start divide-y divide-stroke-soft-200"
      >
        {resources.map((resource) => {
          const title = language === "en" ? resource.titleEn : resource.titleId;
          const description = language === "en" ? resource.descriptionEn : resource.descriptionId;
          return (
            <article key={resource.id} className="py-6 first:pt-0 last:pb-0">
              <LinkButton.Root
                asChild
                variant="black"
                className="h-auto max-w-full justify-start whitespace-normal text-left"
              >
                <a href={resource.url} target="_blank" rel="noopener noreferrer">
                  <Typography
                    as="span"
                    variant="subtitle1"
                    color="strong"
                    className="min-w-0 wrap-break-word"
                  >
                    {title}
                  </Typography>
                  <RiExternalLinkLine aria-hidden="true" className="size-4 shrink-0" />
                  <span className="sr-only"> {text("(opens in a new tab)")}</span>
                </a>
              </LinkButton.Root>
              <Typography
                as="p"
                variant="paragraph"
                color="muted"
                className="mb-0 mt-3 wrap-break-word"
              >
                {description}
              </Typography>
            </article>
          );
        })}
      </section>
    </PublicSplitPage>
  );
}
