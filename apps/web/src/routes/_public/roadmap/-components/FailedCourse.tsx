import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import { formatConflict } from "../-shared/conflict-format";
import { failedCourse } from "../-shared/failed-course";
import type { PlannedCourse, Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";

type Props = { item: PlannedCourse; plan: Roadmap; input: PlanningInput };

function Outcome({ item, plan, input }: Props) {
  const { text, courseName } = useLocale("roadmap");
  const { repeat, moved, conflicts } = failedCourse(input, plan, item);
  return (
    <>
      <Modal.Header>
        <Modal.Title asChild>
          <Typography as="h2" variant="subtitle1">
            {text("If you don't pass {{v0}}", { v0: courseName(item.course) })}
          </Typography>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="space-y-5">
        <Modal.Description asChild>
          <Typography as="p" variant="paragraph">
            {text("Repeat it in semester {{v0}}.", { v0: repeat })}{" "}
            {moved.length
              ? text("otherCoursesMove", { count: moved.length })
              : text("No other course moves.")}
          </Typography>
        </Modal.Description>
        {moved.length > 0 && (
          <ul className="space-y-2">
            {moved.map(({ course, from, to }) => (
              <li key={course.id} className="flex justify-between gap-4">
                <Typography as="span" variant="paragraph" className="min-w-0">
                  {courseName(course)}
                </Typography>
                <Typography
                  as="span"
                  variant="paragraph"
                  color="muted"
                  className="shrink-0 tabular-nums"
                >
                  {text("Semester {{v0}} → {{v1}}", { v0: from, v1: to })}
                </Typography>
              </li>
            ))}
          </ul>
        )}
        {conflicts.length > 0 && (
          <section className="space-y-2">
            <Typography as="h3" variant="subtitle2" className="m-0">
              {text("Roadmap notes")}
            </Typography>
            <ul className="list-disc space-y-2 pl-4 text-text-sub-600">
              {conflicts.map((note) => (
                <li key={JSON.stringify(note)}>
                  <Typography as="span" variant="paragraph">
                    {formatConflict(note, { text, courseName })}
                  </Typography>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Typography as="p" variant="caption" color="muted">
          {text("This uses the usual semesters and assumes you pass the rest.")}{" "}
          {text("Confirm with your program.")}
        </Typography>
      </Modal.Body>
    </>
  );
}

/** Shows what a failed course would move, without saving anything to the roadmap. */
export function FailedCourse(props: Props) {
  const { text } = useLocale("roadmap");
  return (
    <Modal.Root>
      <Modal.Trigger asChild>
        <Button.Root variant="neutral" mode="stroke">
          {text("What if I don't pass?")}
        </Button.Root>
      </Modal.Trigger>
      <Modal.Content className="max-w-[560px]">
        <Outcome {...props} />
      </Modal.Content>
    </Modal.Root>
  );
}
