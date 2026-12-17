import { useEffect, useRef } from "react";
import {
  AdminTableInspectButton,
  AdminTableMeta,
  AdminTableRow,
} from "@/routes/dashboard/_authenticated/-components/AdminTable";
import { Typography } from "@/ui/typography";
import { createSearchHighlight } from "../../-client/search-highlight";
import {
  curriculumSearchFields,
  curriculumTableColumns,
  placementSummary,
  textOnly,
} from "../-client/curriculum-course";
import type { AdminCurriculumCourse } from "../-client/curriculum-course";
import { textOnlyAppearance } from "../-client/curriculum-enums";
import { EnumBadge } from "./EnumBadge";

const Highlight = createSearchHighlight(curriculumSearchFields);

export function CurriculumCourseRow({
  course,
  selected,
  onSelect,
}: {
  course: AdminCurriculumCourse;
  selected: boolean;
  onSelect: () => void;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  // Opening a course from a chip or a link may select a row outside the visible list.
  useEffect(() => {
    if (selected) anchor.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  const semesters = placementSummary(course, "semesterLabel") || "—";
  const prerequisites = course.prerequisites.length;
  return (
    <AdminTableRow
      selected={selected}
      onSelect={onSelect}
      className={`${curriculumTableColumns} lg:items-center`}
    >
      <Typography
        variant="code"
        color="strong"
        weight="medium"
        className="hidden truncate lg:block"
      >
        <Highlight field="code">{course.code || "—"}</Highlight>
      </Typography>
      <div ref={anchor} className="min-w-0">
        <AdminTableInspectButton
          ariaLabel={`Inspect ${course.title}`}
          selected={selected}
          onSelect={onSelect}
        >
          <Highlight field="title">{course.title}</Highlight>
        </AdminTableInspectButton>
        <Typography variant="caption" color="muted" className="mt-0.5 hidden truncate lg:block">
          <Highlight field="englishTitle">{course.englishTitle}</Highlight>
        </Typography>
        <AdminTableMeta>
          <span className="shrink-0 font-mono">
            <Highlight field="code">{course.code || "—"}</Highlight>
          </span>
          <span className="shrink-0">· Semester {semesters}</span>
          {prerequisites > 0 && <span className="shrink-0">· {prerequisites} prerequisites</span>}
          {textOnly(course) && <EnumBadge appearance={textOnlyAppearance} />}
        </AdminTableMeta>
      </div>
      <Typography
        variant="caption"
        color="muted"
        className="hidden tabular-nums lg:block lg:text-right"
      >
        {semesters}
      </Typography>
      <Typography
        variant="caption"
        color="muted"
        className="hidden tabular-nums lg:block lg:text-right"
      >
        {placementSummary(course, "credits") || "—"}
      </Typography>
      {textOnly(course) ? (
        <div className="hidden lg:flex lg:justify-end">
          <EnumBadge appearance={textOnlyAppearance} />
        </div>
      ) : (
        <Typography
          variant="caption"
          color="muted"
          className="hidden tabular-nums lg:block lg:text-right"
        >
          {prerequisites || "—"}
        </Typography>
      )}
    </AdminTableRow>
  );
}
