import type { EnumAppearance } from "@/curriculum/category-appearance";
import { Badge } from "@/ui/badge";
import { Select } from "@/ui/select";
import { useLocale } from "@/useLocale";
import { historyStatusAppearance } from "../-shared/appearance";
import { historyStatuses } from "../-shared/draft";
import type { HistoryStatus } from "../-shared/draft";

export function StatusBadge({
  appearance,
  shape = "pill",
}: {
  appearance: EnumAppearance;
  shape?: "pill" | "tag";
}) {
  const { text } = useLocale("praKrs");
  return (
    <Badge.Root variant={appearance.tone} size="medium" shape={shape}>
      {text(appearance.label)}
    </Badge.Root>
  );
}

export function HistoryStatusSelect({
  value,
  onValueChange,
  ariaLabel,
}: {
  value: HistoryStatus;
  onValueChange: (next: HistoryStatus) => void;
  ariaLabel: string;
}) {
  return (
    <Select.Root
      variant="compact"
      value={value}
      onValueChange={(next) => {
        const match = historyStatuses.find((status) => status === next);
        if (match) onValueChange(match);
      }}
    >
      <Select.Trigger aria-label={ariaLabel}>
        <Select.Value>
          {() => <StatusBadge appearance={historyStatusAppearance[value]} />}
        </Select.Value>
      </Select.Trigger>
      <Select.Content>
        {historyStatuses.map((status) => (
          <Select.Item key={status} value={status}>
            <StatusBadge appearance={historyStatusAppearance[status]} />
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}
