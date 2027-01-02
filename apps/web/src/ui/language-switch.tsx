import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import type { Language } from "@g13/i18n";
import { loadMessages } from "@g13/i18n/messages";
import { useTranslation } from "react-i18next";
import { messageNamespace } from "../i18n";
import { SegmentedControl } from "./segmented-control";
import { Typography } from "./typography";
import { toast } from "./toast";

function persistLanguageCookie(language: Language) {
  try {
    document.cookie = `g13-language=${language}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // The router retains the selection when cookies cannot be persisted.
  }
}

export function LanguageSwitch() {
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const [isPending, setIsPending] = useState(false);
  const language: Language = i18n.resolvedLanguage === "en" ? "en" : "id";

  async function changeLanguage(nextLanguage: Language) {
    // The choices stay enabled while loading: disabling the focused one would drop focus.
    if (isPending || nextLanguage === language) return;
    const pathname = router.state.location.pathname;
    setIsPending(true);
    try {
      await Promise.all([
        loadMessages(nextLanguage, "common"),
        loadMessages(nextLanguage, messageNamespace(pathname)),
      ]);
      if (router.state.location.pathname === pathname) {
        router.update({ context: { ...router.options.context, language: nextLanguage } });
        persistLanguageCookie(nextLanguage);
        await router.invalidate();
      }
    } catch {
      toast.error(t("language.loadFailed"), {
        action: { label: t("language.reload"), onAction: () => window.location.reload() },
      });
    }
    setIsPending(false);
  }

  return (
    <SegmentedControl.Root
      className="shrink-0"
      value={language}
      onValueChange={(value) => {
        if (value === "id" || value === "en") void changeLanguage(value);
      }}
      aria-label={t("settings.language")}
      aria-busy={isPending}
    >
      <SegmentedControl.Indicator />
      <SegmentedControl.Item
        value="en"
        lang="en"
        aria-label="English"
        className="focus-visible:ring-2 focus-visible:ring-primary-base"
      >
        <Typography as="span" variant="label">
          EN
        </Typography>
      </SegmentedControl.Item>
      <SegmentedControl.Item
        value="id"
        lang="id"
        aria-label="Bahasa Indonesia"
        className="focus-visible:ring-2 focus-visible:ring-primary-base"
      >
        <Typography as="span" variant="label">
          ID
        </Typography>
      </SegmentedControl.Item>
    </SegmentedControl.Root>
  );
}
