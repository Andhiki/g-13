import type { CurriculumId } from "@g13/domain/curricula";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import * as SegmentedControl from "@/ui/segmented-control";

export function CurriculumVersionFilter({
  curriculum,
  onChange,
}: {
  curriculum: CurriculumId;
  onChange: (value: string) => void;
}) {
  const { text } = useLocale();
  const catalog = useCurriculumCatalog();
  return (
    <div className="flex min-w-0 flex-col gap-[5px]">
      <Typography
        as="p"
        variant="labelSmall"
        color="muted"
        className="m-0"
        id="curriculum-version-label"
      >
        {text("Curriculum version")}
      </Typography>
      <SegmentedControl.Root
        value={curriculum}
        onValueChange={(value) => {
          if (value !== null) onChange(value);
        }}
        aria-labelledby="curriculum-version-label"
      >
        <SegmentedControl.Indicator />
        {catalog.map(({ curriculum: item }) => (
          <SegmentedControl.Item key={item.id} value={item.id}>
            {item.id === "2021" ? text("2021 (rev. 2023)") : item.id}
          </SegmentedControl.Item>
        ))}
      </SegmentedControl.Root>
    </div>
  );
}
