import {
  AdminTableInspectButton,
  AdminTableMeta,
  AdminTableRow,
} from "@/routes/dashboard/_authenticated/-components/AdminTable";
import { Typography } from "@/ui/typography";
import type { loadAdminCurriculum } from "@/server/curricula/handler";
import { createSearchHighlight } from "../../-client/search-highlight";

export const curriculumSearchFields = ["code", "title", "englishTitle"] as const;
const Highlight = createSearchHighlight(curriculumSearchFields);

export const curriculumTableColumns = "lg:grid-cols-[148px_minmax(0,1fr)_88px_64px_104px]";

export type AdminCurriculum = Awaited<ReturnType<typeof loadAdminCurriculum>>;
export type AdminCurriculumCourse = AdminCurriculum["courses"][number];

/** The distinct values of a placement field, in source order, such as semesters "3, 5". */
export function placementSummary(
  course: AdminCurriculumCourse,
  field: "semesterLabel" | "credits",
): string {
  const values = course.placements.map((placement) => placement[field]);
  return [...new Set(values.filter((value) => value !== null && value !== ""))].join(", ");
}

export function CurriculumCourseRow({
  course,
  selected,
  onSelect,
}: {
  course: AdminCurriculumCourse;
  selected: boolean;
  onSelect: () => void;
}) {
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
      <div className="min-w-0">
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
        </AdminTableMeta>
      </div>
      <Typography variant="caption" color="muted" className="hidden tabular-nums lg:block">
        {semesters}
      </Typography>
      <Typography
        variant="caption"
        color="muted"
        className="hidden tabular-nums lg:block lg:text-right"
      >
        {placementSummary(course, "credits") || "—"}
      </Typography>
      <Typography
        variant="caption"
        color="muted"
        className="hidden tabular-nums lg:block lg:text-right"
      >
        {prerequisites || "—"}
      </Typography>
    </AdminTableRow>
  );
}
