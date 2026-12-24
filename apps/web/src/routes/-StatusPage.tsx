import { HalftoneIllustration } from "../ui/halftone";
import { Typography } from "../ui/typography";
import { Button } from "../ui/button";
import { RiArrowLeftLine, RiRefreshLine } from "@remixicon/react";
import { Link, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { isNoIndexEnvironment } from "../seo/head";

export function StatusPage({ kind, reset }: { kind: "notFound" | "error"; reset?: () => void }) {
  const { t } = useTranslation();
  const title = t(`${kind}.title`);
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title;
    return () => {
      // The next page may have set its own title already; only a retry in place needs the old one.
      if (document.title === title) document.title = previousTitle;
    };
  }, [title]);
  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-6 py-16 text-center">
      {!isNoIndexEnvironment && <meta name="robots" content="noindex, nofollow" />}
      <div
        role={kind === "error" ? "alert" : undefined}
        className="flex w-full max-w-lg flex-col items-center"
      >
        <HalftoneIllustration
          items={[{ glyph: kind === "error" ? "warning" : "pin" }]}
          className="mb-8 h-36 w-auto"
        />
        <Typography as="h1" variant="title">
          {t(`${kind}.title`)}
        </Typography>
        <Typography color="muted" wrap="pretty" className="mt-3">
          {t(`${kind}.description`)}
        </Typography>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {kind === "error" && (
            <Button.Root onClick={reset}>
              <RiRefreshLine className="size-5" />
              {t("error.retry")}
            </Button.Root>
          )}
          <Button.Root
            asChild
            variant={kind === "error" ? "neutral" : "primary"}
            mode={kind === "error" ? "stroke" : "filled"}
          >
            <Link to="/" search={{}}>
              <RiArrowLeftLine className="size-5" />
              {t("notFound.home")}
            </Link>
          </Button.Root>
        </div>
      </div>
    </main>
  );
}

/** Route error screen. Invalidating reruns failed loaders; the boundary's own `reset` does not. */
export function RouteErrorPage() {
  const router = useRouter();
  return <StatusPage kind="error" reset={() => void router.invalidate()} />;
}
