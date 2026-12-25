import type { ReactNode } from "react";
import { WebMcpProvider } from "@/agents/WebMcpProvider";
import { AppHeader } from "@/ui/app-header";
import { SkipLink } from "@/ui/skip-link";
import { Typography } from "@/ui/typography";
import { AnnouncementBanner } from "./-announcements/banner";
import { GlobalSearch } from "./-search/GlobalSearch";

export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh pt-[var(--app-header-height)] print:min-h-0 print:pt-0">
      <SkipLink />
      <AppHeader announcement={<AnnouncementBanner />} search={<GlobalSearch />} />
      {children}
      <WebMcpProvider />
    </div>
  );
}

export function PublicSplitPage({
  title,
  headerAction,
  children,
}: {
  title: string;
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-white-0 px-5 py-10 text-text-strong-950 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(250px,0.85fr)_minmax(0,1.15fr)] lg:gap-16 xl:gap-24">
        <header className="lg:sticky lg:top-28 lg:self-start">
          <Typography as="h1" variant="pageTitle" className="m-0">
            {title}
          </Typography>
          {headerAction}
        </header>
        {children}
      </div>
    </main>
  );
}
