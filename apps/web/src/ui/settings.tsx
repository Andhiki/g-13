import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { usePreference } from "@ui-sdk/react/preferences";
import { SettingsIconButton } from "./app-header";
import { LanguageSwitch } from "./language-switch";
import { LinkButton } from "./link-button";
import { Modal } from "./modal";
import { ThemeSwitch } from "./theme-switch";
import { Switch } from "./switch";
import { blurPreference, cursorPreference } from "./theme-preferences";
import { Typography } from "./typography";

function SettingsSwitchRow({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <Typography as="label" htmlFor={id} variant="label">
        {label}
      </Typography>
      <Switch.Root id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

function SettingsBody() {
  const { t } = useTranslation();
  const { value: cursor } = usePreference(cursorPreference);
  const { value: blur } = usePreference(blurPreference);

  return (
    <Modal.Body className="space-y-6">
      <section
        aria-labelledby="settings-language"
        className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center"
      >
        <Typography as="h3" id="settings-language" variant="label" className="font-semibold">
          {t("settings.language")}
        </Typography>
        <LanguageSwitch />
      </section>
      <section
        aria-labelledby="settings-appearance"
        className="space-y-4 border-t border-stroke-soft-200 pt-6"
      >
        <Typography as="h3" id="settings-appearance" variant="label" className="font-semibold">
          {t("settings.appearance")}
        </Typography>
        <ThemeSwitch />
        <SettingsSwitchRow
          id="backdrop-blur"
          label={t("settings.blur")}
          checked={blur === "on"}
          onCheckedChange={(checked) => blurPreference.set(checked ? "on" : "off")}
        />
      </section>
      <section
        aria-labelledby="settings-behaviour"
        className="space-y-3 border-t border-stroke-soft-200 pt-6"
      >
        <Typography as="h3" id="settings-behaviour" variant="label" className="font-semibold">
          {t("settings.behaviour")}
        </Typography>
        <SettingsSwitchRow
          id="pointer-cursor"
          label={t("settings.pointerCursor")}
          checked={cursor === "pointer"}
          onCheckedChange={(checked) => cursorPreference.set(checked ? "pointer" : "default")}
        />
      </section>
    </Modal.Body>
  );
}

function SettingsFooter({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal.Footer className="flex-wrap justify-between gap-x-4 gap-y-2 py-3">
      <LinkButton.Root
        asChild
        variant="gray"
        size="small"
        underline
        className="h-auto whitespace-normal text-left"
      >
        <a href="https://github.com/Andhiki/g-13" target="_blank" rel="noopener noreferrer">
          <Typography as="span" variant="caption">
            {t("settings.contributeLink")}
          </Typography>
        </a>
      </LinkButton.Root>
      <LinkButton.Root asChild variant="gray" size="small" underline className="h-auto shrink-0">
        <Link to="/privacy" onClick={onNavigate}>
          <Typography as="span" variant="caption">
            {t("settings.privacyLink")}
          </Typography>
        </Link>
      </LinkButton.Root>
    </Modal.Footer>
  );
}

export function SettingsModal({
  open,
  onOpenChange,
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <Modal.Root open={open} onOpenChange={onOpenChange}>
      {children}
      <Modal.Content aria-describedby={undefined} className="max-w-[640px]">
        <Modal.Header className="pr-14">
          <Modal.Title asChild>
            <Typography as="h2" variant="subtitle1">
              {t("settings.title")}
            </Typography>
          </Modal.Title>
        </Modal.Header>
        <SettingsBody />
        <SettingsFooter onNavigate={() => onOpenChange?.(false)} />
      </Modal.Content>
    </Modal.Root>
  );
}

export function Settings() {
  return (
    <SettingsModal>
      <Modal.Trigger asChild>
        <SettingsIconButton />
      </Modal.Trigger>
    </SettingsModal>
  );
}
