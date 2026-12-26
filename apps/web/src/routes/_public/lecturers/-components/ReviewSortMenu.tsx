import { RiSortDesc } from "@remixicon/react";
import { Select } from "@/ui/select";
import { useLocale } from "@/useLocale";
import type { ReviewOrder } from "@/server/reviews/schemas";
import type { LecturerOrder } from "../-shared/lecturer-order";

const optionsByKind = {
  lecturer: [
    ["reviews", "Most reviews"],
    ["reviews-asc", "Fewest reviews"],
    ["rating", "Highest rating"],
    ["rating-asc", "Lowest rating"],
    ["name", "Name A–Z"],
    ["name-desc", "Name Z–A"],
  ] satisfies [LecturerOrder, string][],
  review: [
    ["newest", "Newest first"],
    ["oldest", "Oldest first"],
    ["highest", "Highest rating"],
    ["lowest", "Lowest rating"],
  ] satisfies [ReviewOrder, string][],
};

type Props =
  | { kind: "lecturer"; value: LecturerOrder; onValueChange: (value: LecturerOrder) => void }
  | { kind: "review"; value: ReviewOrder; onValueChange: (value: ReviewOrder) => void };

export function ReviewSortMenu(props: Props) {
  const { text } = useLocale("lecturers");
  const isLecturer = props.kind === "lecturer";
  const options = optionsByKind[props.kind];
  return (
    <Select.Root
      variant="compact"
      value={props.value}
      onValueChange={(value) => {
        if (props.kind === "lecturer") {
          const match = optionsByKind.lecturer.find(([key]) => key === value);
          if (match) props.onValueChange(match[0]);
        } else {
          const match = optionsByKind.review.find(([key]) => key === value);
          if (match) props.onValueChange(match[0]);
        }
      }}
    >
      <Select.Trigger
        className="h-9 min-h-9 gap-2"
        aria-label={text(isLecturer ? "Lecturer order" : "Review order")}
      >
        <RiSortDesc aria-hidden="true" className="hidden size-5 sm:block" />
        <Select.Value />
      </Select.Trigger>
      <Select.Content align="end" viewportClassName={isLecturer ? "max-h-60" : undefined}>
        {options.map(([value, label]) => (
          <Select.Item key={value} value={value}>
            {text(label)}
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}
