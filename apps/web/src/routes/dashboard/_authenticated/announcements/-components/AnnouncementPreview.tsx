import { useState } from "react";
import type { Language } from "@g13/i18n";
import { loadMessages } from "@g13/i18n/messages";
import { useTranslation } from "react-i18next";
import { EnumBadge } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import { resolveAnnouncementStatus } from "@/server/announcements/schedule";
import { AnnouncementBannerRow } from "@/ui/announcement-banner";
import { resolveAnnouncementCopy } from "@/ui/announcement-copy";
import { useAnnouncementClock } from "@/ui/announcement-countdown";
import { dateTimePartsToTimestamp } from "@/ui/date-time-value";
import { SegmentedControl } from "@/ui/segmented-control";
import { toast } from "@/ui/toast";
import { announcementStatusAppearance } from "../-shared/status";
import type { AnnouncementDraft } from "./AnnouncementFormModal";

export function AnnouncementPreview({ draft }: { draft: AnnouncementDraft }) {
  const { i18n } = useTranslation("common");
  const [previewLanguage, setPreviewLanguage] = useState<Language>(
    i18n.resolvedLanguage === "en" ? "en" : "id",
  );
  const previewText = i18n.getFixedT(previewLanguage, "common");

  async function changePreviewLanguage(language: Language) {
    try {
      if (!i18n.hasResourceBundle(language, "common")) {
        i18n.addResourceBundle(language, "common", await loadMessages(language, "common"));
      }
      setPreviewLanguage(language);
    } catch {
      toast.error(i18n.t("language.loadFailed"));
    }
  }

  const countdownAtMs = dateTimePartsToTimestamp(draft.countdownAt);
  const startsAtMs = dateTimePartsToTimestamp(draft.startsAt);
  const endsAtMs = dateTimePartsToTimestamp(draft.endsAt);
  const latestTarget = Math.max(countdownAtMs ?? 0, startsAtMs ?? 0, endsAtMs ?? 0);
  // oxlint-disable-next-line react/purity -- the preview re-renders on every edit, so reading the clock here keeps its status current
  const now = Math.max(useAnnouncementClock(latestTarget) ?? 0, Date.now());
  const scheduleStatus = resolveAnnouncementStatus(
    {
      enabled: draft.enabled,
      startsAt: new Date(startsAtMs ?? now),
      endsAt: endsAtMs === null ? null : new Date(endsAtMs),
    },
    now,
  );
  const titlePlaceholder = previewLanguage === "en" ? "Midterm schedule" : "Jadwal UTS";
  const bodyPlaceholder =
    previewLanguage === "en"
      ? "Midterm schedule is out, check the exam archive."
      : "Jadwal UTS sudah terbit, cek arsip ujian.";

  const copy = resolveAnnouncementCopy(draft, previewLanguage, "Learn more");

  return (
    <section
      aria-label="Banner preview"
      className="space-y-3 border-b border-stroke-soft-200 bg-bg-weak-50 px-5 py-4"
    >
      <div className="flex items-center justify-between gap-3">
        <EnumBadge appearance={announcementStatusAppearance[scheduleStatus]} />
        <SegmentedControl.Root
          aria-label="Preview language"
          value={previewLanguage}
          onValueChange={(next) => {
            if (next === "id" || next === "en") void changePreviewLanguage(next);
          }}
          className="w-fit shrink-0"
        >
          <SegmentedControl.Indicator />
          <SegmentedControl.Item value="id">ID</SegmentedControl.Item>
          <SegmentedControl.Item value="en">EN</SegmentedControl.Item>
        </SegmentedControl.Root>
      </div>
      <div className="overflow-hidden rounded-xl border border-stroke-soft-200 bg-bg-white-0 shadow-regular-xs">
        <AnnouncementBannerRow
          variant={draft.variant}
          title={copy.title}
          body={copy.body}
          titlePlaceholder={titlePlaceholder}
          bodyPlaceholder={bodyPlaceholder}
          ctaLabel={copy.ctaLabel}
          ctaHref={copy.ctaHref}
          ctaOpenInNewTab={copy.ctaOpenInNewTab}
          closeLabel="Dismiss announcement"
          interactiveCta={false}
          countdownAt={countdownAtMs}
          countdownNow={now}
          countdownText={(key) => previewText(key, { keySeparator: false, defaultValue: key })}
          onDismiss={() => {}}
        />
        <div aria-hidden="true" className="flex items-center gap-3 px-4 py-3">
          <span className="h-3 w-8 rounded-sm bg-bg-soft-200" />
          <span className="h-2 w-12 rounded-sm bg-bg-weak-50" />
          <span className="h-2 w-10 rounded-sm bg-bg-weak-50" />
          <span className="h-2 w-14 rounded-sm bg-bg-weak-50" />
          <span className="ms-auto h-5 w-16 rounded-md bg-bg-weak-50" />
        </div>
      </div>
    </section>
  );
}
