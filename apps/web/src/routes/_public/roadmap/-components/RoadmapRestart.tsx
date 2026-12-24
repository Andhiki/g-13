import { RiRefreshLine } from "@remixicon/react";
import { useLocale } from "@/useLocale";
import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { Typography } from "@/ui/typography";

export function RoadmapRestart({ restart }: { restart: () => void }) {
  const { text } = useLocale("roadmap");
  return (
    <Modal.Root>
      <Modal.Trigger asChild>
        <Button.Root variant="primary" mode="filled" className="pointer-events-auto">
          <RiRefreshLine className="size-5" aria-hidden="true" />
          {text("Start over")}
        </Button.Root>
      </Modal.Trigger>
      <Modal.Content>
        <Modal.Header>
          <Modal.Title asChild>
            <Typography as="h2" variant="subtitle1">
              {text("Start the roadmap over?")}
            </Typography>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Modal.Description asChild>
            <Typography as="p" variant="paragraph" color="muted">
              {text("The roadmap saved on this device will be deleted.")}
            </Typography>
          </Modal.Description>
        </Modal.Body>
        <Modal.Footer>
          <Modal.Close asChild>
            <Button.Root variant="neutral" mode="stroke">
              {text("Cancel")}
            </Button.Root>
          </Modal.Close>
          <Button.Root variant="error" onClick={restart}>
            {text("Start over")}
          </Button.Root>
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
}
