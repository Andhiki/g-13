import type { CourseCategory, CurriculumId } from "@g13/domain/curricula";
import { categoryAppearance } from "@/curriculum/category-appearance";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { useLocale } from "@/useLocale";
import { Badge } from "@/ui/badge";
import { Select } from "@/ui/select";
import { Typography } from "@/ui/typography";
import { SegmentedControl } from "@/ui/segmented-control";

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
            {item.edition}
          </SegmentedControl.Item>
        ))}
      </SegmentedControl.Root>
    </div>
  );
}

export function CourseCategoryFilter({
  categories,
  category,
  onChange,
}: {
  categories: readonly CourseCategory[];
  category: CourseCategory | null;
  onChange: (category: CourseCategory | null) => void;
}) {
  const { text } = useLocale();
  const badge = (value: CourseCategory) => (
    <Badge.Root variant={categoryAppearance[value].tone} size="medium" shape="tag">
      {text(value)}
    </Badge.Root>
  );
  return (
    <Select.Root
      variant="compact"
      value={category ?? "all"}
      onValueChange={(value) => onChange(categories.find((item) => item === value) ?? null)}
    >
      <Select.Trigger aria-label={text("Category filter")} className="h-9 min-h-9">
        <Select.Value>{category ? badge(category) : text("All categories")}</Select.Value>
      </Select.Trigger>
      <Select.Content align="end" viewportClassName="max-h-80">
        <Select.Item value="all">{text("All categories")}</Select.Item>
        {categories.map((item) => (
          <Select.Item key={item} value={item}>
            {badge(item)}
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}
