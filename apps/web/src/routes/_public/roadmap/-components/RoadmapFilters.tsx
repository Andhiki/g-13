import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import * as SegmentedControl from "@/ui/segmented-control";
import { Select } from "@/ui/select";
import type { RoadmapSearch } from "../-shared/search";

export function RoadmapFilters({
  answers,
  update,
}: {
  answers: RoadmapSearch;
  update: (next: RoadmapSearch) => void;
}) {
  const { text } = useLocale("roadmap");
  return (
    <>
      <div className="flex flex-col gap-[5px]">
        <Typography
          as="p"
          variant="labelSmall"
          color="muted"
          id="roadmap-target-label"
          className="m-0"
        >
          {text("Target selesai")}
        </Typography>
        <SegmentedControl.Root
          value={String(answers.lulus)}
          onValueChange={(value) => update({ ...answers, lulus: value === "7" ? 7 : 8 })}
          aria-labelledby="roadmap-target-label"
        >
          <SegmentedControl.Indicator />
          <SegmentedControl.Item value="7">{text("7 semester")}</SegmentedControl.Item>
          <SegmentedControl.Item value="8">{text("8 semester")}</SegmentedControl.Item>
        </SegmentedControl.Root>
      </div>
      {answers.iup === "ya" && ["exchange", "internship"].includes(answers.paparan ?? "") && (
        <div className="flex flex-col gap-[5px]">
          <Typography as="label" variant="labelSmall" color="muted" htmlFor="roadmap-exposure">
            {text("Semester exposure")}
          </Typography>
          <Select.Root
            value={String(answers.semesterPaparan)}
            onValueChange={(value) =>
              update({ ...answers, semesterPaparan: value === "7" ? 7 : 6 })
            }
          >
            <Select.Trigger id="roadmap-exposure" aria-label={text("Semester exposure")}>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="6">{text("Semester 6")}</Select.Item>
              <Select.Item value="7">{text("Semester 7")}</Select.Item>
            </Select.Content>
          </Select.Root>
        </div>
      )}
    </>
  );
}
