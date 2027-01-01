import { useLocale } from "@/useLocale";
import { Typography } from "@/ui/typography";
import { graduationProgress } from "../-shared/graduation-progress";
import type { CreditCategory } from "../-shared/graduation-progress";
import type { Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";

const categories: Record<CreditCategory, { label: string; passed: string; planned: string }> = {
  required: { label: "Wajib", passed: "bg-information-base", planned: "bg-information-light" },
  interest: {
    label: "Required specialization",
    passed: "bg-feature-base",
    planned: "bg-feature-light",
  },
  elective: { label: "Electives", passed: "bg-stable-base", planned: "bg-stable-light" },
  total: { label: "Total", passed: "bg-bg-strong-950", planned: "bg-bg-sub-300" },
};

export function GraduationProgress({ plan, input }: { plan: Roadmap; input: PlanningInput }) {
  const { text, courseName } = useLocale("roadmap");
  const { credits, milestones, unknownCredits } = graduationProgress(plan, input);
  return (
    <>
      <section className="space-y-3">
        <Typography as="h3" variant="subtitle2">
          {text("Credits")}
        </Typography>
        <ul className="space-y-3">
          {credits.map(({ category, passed, planned, needed }) => {
            const { label, ...bar } = categories[category];
            return (
              <li key={category}>
                <div className="flex flex-wrap justify-between gap-x-4">
                  <Typography as="span" variant="label">
                    {text(label)}
                  </Typography>
                  <Typography as="span" variant="paragraph" color="muted" className="tabular-nums">
                    {input.progress
                      ? text("{{v0}} passed, {{v1}} planned of {{v2}}", {
                          v0: passed,
                          v1: planned,
                          v2: needed,
                        })
                      : text("{{v0}} planned of {{v1}}", { v0: planned, v1: needed })}
                  </Typography>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-bg-weak-50"
                >
                  {/* A plan can hold more than needed; the track clips the excess. */}
                  <div
                    className={`shrink-0 ${bar.passed}`}
                    style={{ width: `${(passed / needed) * 100}%` }}
                  />
                  <div
                    className={`shrink-0 ${bar.planned}`}
                    style={{ width: `${(planned / needed) * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {unknownCredits > 0 && (
          <Typography as="p" variant="paragraph" color="muted" className="m-0">
            {text("unknownCredits", { count: unknownCredits })}
          </Typography>
        )}
      </section>
      <section className="space-y-3">
        <Typography as="h3" variant="subtitle2">
          {text("Milestones")}
        </Typography>
        <ul className="space-y-2">
          {milestones.map((item) => {
            const detail =
              item.kind === "course"
                ? item.requirements.map((part) => text(part)).join(", ")
                : text(item.activity.title);
            return (
              <li key={item.kind === "course" ? item.course.id : item.kind}>
                <div className="flex justify-between gap-4">
                  <Typography as="span" variant="paragraph">
                    {item.kind === "course"
                      ? courseName(item.course)
                      : text("International exposure")}
                  </Typography>
                  <Typography as="span" variant="paragraph" color="muted" className="shrink-0">
                    {item.passed
                      ? text("Passed")
                      : text("Semester {{v0}}", {
                          v0:
                            item.endSemester > item.semester
                              ? `${item.semester}–${item.endSemester}`
                              : item.semester,
                        })}
                  </Typography>
                </div>
                {detail && !item.passed && (
                  <Typography as="p" variant="caption" color="muted" className="m-0">
                    {detail}
                  </Typography>
                )}
              </li>
            );
          })}
        </ul>
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text("Official status is in SIMASTER.")}
        </Typography>
      </section>
    </>
  );
}
