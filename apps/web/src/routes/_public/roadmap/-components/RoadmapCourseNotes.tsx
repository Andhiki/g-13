import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import type { PlannedCourse, Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";
import { lastPlanningSemester } from "../-shared/schedule";
import { ElectiveReplacement } from "./ElectiveReplacement";
import { FailedCourse } from "./FailedCourse";

const kinds = {
  required: "Wajib",
  interest: "Required specialization",
  elective: "Recommended elective",
  internship: "Optional internship",
} as const;

export function RoadmapCourseNotes({
  item,
  plan,
  input,
  replace,
}: {
  item: PlannedCourse;
  plan: Roadmap;
  input: PlanningInput;
  replace: (id: string) => void;
}) {
  const { text, courseName } = useLocale("roadmap");
  const repeated = input.progress?.changed[item.course.id] === "taken";
  const waiting = repeated
    ? plan.courses.filter(
        (other) =>
          !other.passed &&
          plan.relations.some(
            (link) => link.source === item.course.id && link.target === other.course.id,
          ),
      )
    : [];
  return (
    <div className="grid justify-items-start gap-3">
      <Typography as="p" variant="paragraph" className="m-0">
        {text(kinds[item.kind])}{" "}
        {item.passed
          ? text("· Passed")
          : `${text(repeated ? "· Repeat in semester" : "· Planned semester")} ${item.semester}`}
      </Typography>
      {repeated && (
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {waiting.length
            ? text("Still need you to pass this first: {{v0}}.", {
                v0: waiting.map((other) => courseName(other.course)).join(", "),
              })
            : text("No later course in this roadmap waits for you to pass it.")}{" "}
          {text("Confirm with your program.")}
        </Typography>
      )}
      {(item.kind === "required" || item.kind === "interest") &&
        !item.passed &&
        !repeated &&
        item.semester < lastPlanningSemester && (
          <FailedCourse key={item.course.id} item={item} plan={plan} input={input} />
        )}
      {item.kind === "elective" && !item.passed && (
        <ElectiveReplacement
          key={item.course.id}
          item={item}
          plan={plan}
          input={input}
          replace={replace}
        />
      )}
    </div>
  );
}
