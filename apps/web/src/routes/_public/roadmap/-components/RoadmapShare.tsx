import { useRef } from "react";
import { useEarlyClick } from "@/ui/early-click";
import { useSharedLink } from "@/ui/use-shared-link";
import { useLocale } from "@/useLocale";
import { Tooltip } from "@/ui/tooltip";
import { toast } from "@/ui/toast";
import { motion as m, useReducedMotion } from "motion/react";
import { Typography } from "@/ui/typography";
import { RiShareLine, RiCheckLine } from "@remixicon/react";
import { Modal } from "@/ui/modal";
import { Button } from "@/ui/button";
import { FormInput } from "@/ui/form-control";

export function RoadmapShare({ selection }: { selection: string }) {
  const { text } = useLocale("roadmap");
  const { share, copyLink, dismiss } = useSharedLink({ selection, copiedDuration: 2000 });
  const reducedMotion = useReducedMotion();
  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  useEarlyClick(triggerButtonRef);
  const copied = share?.status === "copied";
  const manualUrl = share?.status === "manual" ? share.url : null;

  async function sharePlan() {
    if (await copyLink()) {
      toast.success(text("Roadmap link copied."));
    }
  }

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <Button.Root
              ref={triggerButtonRef}
              variant="neutral"
              mode="stroke"
              onClick={() => void sharePlan()}
              className="max-[650px]:size-10"
            >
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
          </Tooltip.Trigger>
          <Tooltip.Content side="bottom">
            {copied ? text("Link copied") : text("Copy roadmap link")}
          </Tooltip.Content>
        </Tooltip.Root>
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
