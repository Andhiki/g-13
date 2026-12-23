import type { AnnouncementVariant } from "@g13/domain/announcements";
import type { Language } from "@g13/i18n";

export type AnnouncementCopySource = {
  titleId: string;
  titleEn: string;
  bodyId: string;
  bodyEn: string;
  ctaHref: string | null;
  ctaOpenInNewTab: boolean;
  ctaLabelId: string | null;
  ctaLabelEn: string | null;
};

export type ResolvedAnnouncementCopy = {
  title: string;
  body: string;
  ctaHref: string | null;
  ctaLabel: string | null;
  ctaOpenInNewTab: boolean;
};

export function resolveAnnouncementCopy(
  row: AnnouncementCopySource,
  language: Language,
  defaultCtaLabel: string,
): ResolvedAnnouncementCopy {
  const ctaHref = row.ctaHref?.trim() || null;
  const localizedCta = (language === "en" ? row.ctaLabelEn : row.ctaLabelId)?.trim() || null;
  return {
    title: language === "en" ? row.titleEn : row.titleId,
    body: language === "en" ? row.bodyEn : row.bodyId,
    ctaHref,
    ctaLabel: ctaHref ? (localizedCta ?? defaultCtaLabel) : null,
    ctaOpenInNewTab: ctaHref !== null && row.ctaOpenInNewTab,
  };
}

export const announcementSurfaces = {
  primary: "bg-primary-base text-static-white dark:text-static-black",
  error: "bg-red-800 text-static-white",
  neutral: "bg-neutral-700 text-static-white",
} satisfies Record<AnnouncementVariant, string>;
