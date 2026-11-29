import { useLocale } from "@/useLocale";
import { Tooltip } from "@/ui/tooltip";
import { Typography } from "@/ui/typography";
import { RiInformationLine } from "@remixicon/react";
import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { formatConflict } from "../-shared/conflict-format";
import type { Roadmap } from "../-shared/planner";

function RoadmapNotesTrigger({ conflictCount }: { conflictCount: number }) {
  const { text } = useLocale("roadmap");
  return (
    <Tooltip.Provider>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <Modal.Trigger asChild>
            <Button.Root
              variant="neutral"
              mode="stroke"
              iconOnly
              aria-label={text("Roadmap notes")}
            >
              <RiInformationLine className="size-5" aria-hidden="true" />
            </Button.Root>
          </Modal.Trigger>
        </Tooltip.Trigger>
        <Tooltip.Content size="xsmall" side="left">
          {text("Roadmap notes")}
          {conflictCount ? text(" · {{v0}} items to review", { v0: conflictCount }) : ""}
        </Tooltip.Content>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

function RoadmapConflictsSection({
  conflicts,
  target,
}: {
  conflicts: Roadmap["conflicts"];
  target: number;
}) {
  const { text, courseName } = useLocale("roadmap");
  return (
    <section className="space-y-2">
      <Typography as="h3" variant="subtitle2" className="m-0">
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
  );
}

function RoadmapAssumptionsSection({
  sourceTitle,
  notes,
}: {
  sourceTitle: string;
  notes: Roadmap["notes"];
}) {
  const { text } = useLocale("roadmap");
  return (
    <section className="space-y-2">
      <Typography as="h3" variant="subtitle2" className="m-0">
        {text("Assumptions and sources")}
      </Typography>
      <Typography variant="paragraph" color="muted">
        {sourceTitle}
        {text(". Recommended semesters are not the actual course offering schedule.")}
      </Typography>
      <ul className="list-disc space-y-2 pl-4 text-text-sub-600">
        {notes.map((note) => (
          <li key={JSON.stringify(note)}>
            <Typography as="span" variant="paragraph">
              {text(note)}
            </Typography>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RoadmapNotes({
  plan,
  target,
  sourceTitle,
}: {
  plan: Roadmap;
  target: number;
  sourceTitle: string;
}) {
  const { text } = useLocale("roadmap");
  return (
    <Modal.Root>
      <RoadmapNotesTrigger conflictCount={plan.conflicts.length} />
      <Modal.Content className="max-w-[560px]">
        <Modal.Header>
          <Modal.Title asChild>
            <Typography as="h2" variant="title" className="m-0">
              {text("Roadmap notes")}
            </Typography>
          </Modal.Title>
          <Modal.Description asChild>
            <Typography as="p" variant="caption" className="sr-only">
              {text("Plan checks, assumptions, and curriculum sources.")}
            </Typography>
          </Modal.Description>
        </Modal.Header>
        <Modal.Body className="space-y-6">
          <RoadmapConflictsSection conflicts={plan.conflicts} target={target} />
          <RoadmapAssumptionsSection sourceTitle={sourceTitle} notes={plan.notes} />
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  );
}
