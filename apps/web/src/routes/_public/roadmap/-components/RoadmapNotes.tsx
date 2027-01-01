import { useLocale } from "@/useLocale";
import { Tooltip } from "@/ui/tooltip";
import { Typography } from "@/ui/typography";
import { RiInformationLine } from "@remixicon/react";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { formatConflict } from "../-shared/conflict-format";
import type { Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";
import { GraduationProgress } from "./GraduationProgress";

export function RoadmapNotes({
  plan,
  input,
  target,
}: {
  plan: Roadmap;
  input: PlanningInput;
  target: number;
}) {
  const { text, courseName } = useLocale("roadmap");
  const { conflicts } = plan;
  const label = `${text("Progress and notes")}${
    conflicts.length ? text(" · {{v0}} items to review", { v0: conflicts.length }) : ""
  }`;
  return (
    <Modal.Root>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <Modal.Trigger asChild>
            <Button.Root variant="neutral" mode="stroke" iconOnly aria-label={label}>
              <RiInformationLine className="size-5" aria-hidden="true" />
              {conflicts.length > 0 && (
                <Badge.Root variant="warning" className="absolute -top-1.5 -right-1.5 tabular-nums">
                  {conflicts.length}
                </Badge.Root>
              )}
            </Button.Root>
          </Modal.Trigger>
        </Tooltip.Trigger>
        <Tooltip.Content side="left">{label}</Tooltip.Content>
      </Tooltip.Root>
      <Modal.Content className="max-w-[560px]">
        <Modal.Header>
          <Modal.Title asChild>
            <Typography as="h2" variant="title" className="m-0">
              {text("Progress and notes")}
            </Typography>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="space-y-6">
          <GraduationProgress plan={plan} input={input} />
          <section className="space-y-2">
            <Typography as="h3" variant="subtitle2">
              {conflicts.length
                ? text("{{v0}} items to review", { v0: conflicts.length })
                : text("Plan checks")}
            </Typography>
            {target === 7 && conflicts.length > 0 && (
              <Typography as="p" variant="paragraph" color="muted">
                {text(
                  "Compare an 8-semester target to find more room. The 8-semester scenario also needs review.",
                )}
              </Typography>
            )}
            {conflicts.length ? (
              <ul className="list-disc space-y-2 pl-4 text-text-sub-600">
                {conflicts.map((note) => (
                  <li key={JSON.stringify(note)}>
                    <Typography as="span" variant="paragraph">
                      {formatConflict(note, { text, courseName })}
                    </Typography>
                  </li>
                ))}
              </ul>
            ) : (
              <Typography variant="paragraph" color="muted">
                {text(
                  "No conflicts found in the basic checks. This does not guarantee a valid course registration or graduation plan.",
                )}
              </Typography>
            )}
          </section>
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  );
}
