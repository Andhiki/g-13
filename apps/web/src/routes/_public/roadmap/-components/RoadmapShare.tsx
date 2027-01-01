import { useRef, useState } from "react";
import { useEarlyClick } from "@/ui/early-click";
import { useSharedLink } from "@/ui/use-shared-link";
import { useLocale } from "@/useLocale";
import { Dropdown } from "@/ui/dropdown";
import { toast } from "@/ui/toast";
import { motion as m, useReducedMotion } from "motion/react";
import { Typography } from "@/ui/typography";
import {
  RiCheckLine,
  RiImageDownloadLine,
  RiLinksLine,
  RiLoader4Line,
  RiShareLine,
} from "@remixicon/react";
import { Modal } from "@/ui/modal";
import { Button } from "@/ui/button";
import { FormInput } from "@/ui/form-control";
import type { Roadmap } from "../-shared/planner";
import type { PlanningInput } from "../-shared/planning-input";

export function RoadmapShare({
  selection,
  plan,
  input,
}: {
  selection: string;
  plan: Roadmap;
  input: PlanningInput;
}) {
  const { text, language, courseName } = useLocale("roadmap");
  const { share, copyLink, dismiss } = useSharedLink({ selection, copiedDuration: 2000 });
  const reducedMotion = useReducedMotion();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEarlyClick(trigger, setOpen);
  const [image, setImage] = useState<"idle" | "saving" | "failed">("idle");
  const copied = share?.status === "copied";
  const manualUrl = share?.status === "manual" ? share.url : null;

  async function sharePlan() {
    if (await copyLink()) {
      toast.success(text("Roadmap link copied."));
    }
  }

  async function saveImage() {
    setImage("saving");
    try {
      const { saveRoadmapImage } = await import("../-shared/roadmap-image");
      await saveRoadmapImage({ plan, input, language, text, courseName });
    } catch (error) {
      setImage("failed");
      // The menu stays open on a rejection, so the item can say what happened.
      throw error;
    }
    setImage("idle");
  }

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        <Dropdown.Root
          open={open}
          onOpenChange={setOpen}
          pendingAnnouncement={text("Saving image")}
        >
          <Dropdown.Trigger ref={trigger} asChild>
            <Button.Root variant="neutral" mode="stroke" className="max-[650px]:size-10">
              <span className="relative size-5 shrink-0" aria-hidden="true">
                {[
                  { Icon: RiShareLine, active: !copied },
                  { Icon: RiCheckLine, active: copied },
                ].map(({ Icon, active }, index) => (
                  <m.span
                    key={index}
                    initial={false}
                    className="absolute inset-0"
                    animate={{
                      opacity: active ? 1 : 0,
                      scale: active || reducedMotion ? 1 : 0.25,
                    }}
                    transition={
                      reducedMotion ? { duration: 0 } : { type: "spring", duration: 0.2, bounce: 0 }
                    }
                  >
                    <Icon className="size-5" />
                  </m.span>
                ))}
              </span>
              <span className="max-[650px]:sr-only">
                {copied ? text("Link copied") : text("Share")}
              </span>
            </Button.Root>
          </Dropdown.Trigger>
          <Dropdown.Content align="end">
            <Dropdown.Item onSelect={() => void sharePlan()}>
              <RiLinksLine className="size-5" aria-hidden="true" />
              {text("Copy link")}
            </Dropdown.Item>
            <Dropdown.Item onSelect={saveImage}>
              {image === "saving" ? (
                <RiLoader4Line className="size-5 motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <RiImageDownloadLine className="size-5" aria-hidden="true" />
              )}
              {image === "failed"
                ? text("Could not save the image. Try again")
                : text("Save as image")}
            </Dropdown.Item>
          </Dropdown.Content>
        </Dropdown.Root>
      </div>
      <span className="sr-only" role="status">
        {copied ? text("Roadmap link copied.") : ""}
      </span>
      <Modal.Root
        open={manualUrl !== null}
        onOpenChange={(open) => {
          if (!open) dismiss();
        }}
      >
        <Modal.Content>
          <Modal.Header>
            <Modal.Title asChild>
              <Typography as="h2" variant="subtitle1">
                {text("Share roadmap")}
              </Typography>
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Modal.Description asChild>
              <Typography as="p" variant="paragraph" color="muted">
                {text("Copy this link to open the same plan.")}
              </Typography>
            </Modal.Description>
            <FormInput
              aria-label={text("Roadmap link")}
              readOnly
              value={manualUrl ?? ""}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-4"
            />
          </Modal.Body>
        </Modal.Content>
      </Modal.Root>
    </>
  );
}
