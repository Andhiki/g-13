import { useTranslation } from "react-i18next";
import { Button } from "./button";
import { focusMainContent } from "./page-focus";

/** The first tab stop on a page: shows on focus and jumps past the header. */
export function SkipLink() {
  const { t } = useTranslation();
  return (
    <div className="fixed left-4 top-3 z-70 -translate-y-24 focus-within:translate-y-0">
      <Button.Root variant="neutral" mode="filled" onClick={focusMainContent}>
        {t("navigation.skip")}
      </Button.Root>
    </div>
  );
}
