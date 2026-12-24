import { Typography } from "@/ui/typography";
import { RiBriefcaseLine, RiGraduationCapLine, RiLinkedinBoxFill } from "@remixicon/react";
import { useLocale } from "@/useLocale";
import { Button } from "@/ui/button";
import { alumniAvatarTone, alumniInitials } from "@/server/alumni/directory";
import type { AlumniCard } from "@/server/alumni/directory";
import { companyLogo } from "../-shared/company-logo";

function AlumniCardHeader({ alumnus }: { alumnus: AlumniCard }) {
  const { text } = useLocale("alumni");
  const tone = alumniAvatarTone(alumnus.id);
  return (
    <div className="flex min-h-10 items-center gap-3">
      <div
        aria-hidden="true"
        className={`grid size-8 shrink-0 place-items-center rounded-full text-label-sm ${tone.solid}`}
      >
        {alumniInitials(alumnus.name)}
      </div>
      <Typography
        as="h2"
        variant="subtitle2"
        color="strong"
        className="m-0 min-w-0 flex-1 break-words"
      >
        {alumnus.name}
      </Typography>
      {alumnus.linkedin && (
        <Button.Root asChild variant="neutral" mode="ghost" iconOnly className="shrink-0">
          <a
            href={alumnus.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={text("Open {{v0}} on LinkedIn (new tab)", { v0: alumnus.name })}
            title="LinkedIn"
          >
            <RiLinkedinBoxFill aria-hidden="true" className="size-5" />
          </a>
        </Button.Root>
      )}
    </div>
  );
}

function AlumniCareerRow({
  position,
  employer,
  logo,
}: {
  position?: string | null;
  employer?: string | null;
  logo?: string | null;
}) {
  const { text } = useLocale("alumni");
  if (!position && !employer) return null;
  return (
    <div className="flex items-start gap-2">
      <RiBriefcaseLine aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <Typography as="p" className="m-0 min-w-0 break-words">
        {position && <span className="text-label-sm text-text-strong-950">{position}</span>}
        {position && employer && <span className="mx-1.5">{text("at")}</span>}
        {logo && (
          <img
            src={logo}
            alt=""
            className="mr-1.5 inline-block h-4 w-auto max-w-12 align-[-3px] object-contain dark:brightness-125"
          />
        )}
        {employer && <span className="text-label-sm text-text-strong-950">{employer}</span>}
      </Typography>
    </div>
  );
}

export function AlumniDirectoryCard({ alumnus }: { alumnus: AlumniCard }) {
  const { text } = useLocale("alumni");
  const logo = companyLogo(alumnus.employer);

  return (
    <article className="h-full rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-4">
      <AlumniCardHeader alumnus={alumnus} />
      <div className="mt-3 flex flex-col gap-2 text-paragraph-sm text-text-sub-600">
        <AlumniCareerRow position={alumnus.position} employer={alumnus.employer} logo={logo} />
        <div className="flex items-start gap-2">
          <RiGraduationCapLine aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <Typography as="p" className="m-0 min-w-0 break-words">
            {alumnus.education && `${alumnus.education} · `}
            {text("Class of {{v0}}", { v0: String(alumnus.batch) })}
          </Typography>
        </div>
      </div>
    </article>
  );
}
