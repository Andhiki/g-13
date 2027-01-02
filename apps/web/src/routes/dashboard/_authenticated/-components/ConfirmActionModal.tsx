import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { bindHold } from "@ui-sdk/core";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { Modal, useModalOpen } from "@/ui/modal";
import { Typography } from "@/ui/typography";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";

const HOLD_DURATION_MS = 850;

function HoldConfirmButton({
  confirmLabel,
  pending,
  onConfirm,
}: {
  confirmLabel: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  const open = useModalOpen();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const stateRef = useRef({ open, pending, onConfirm });

  useEffect(() => {
    stateRef.current = { open, pending, onConfirm };
  }, [open, pending, onConfirm]);

  useEffect(() => {
    const el = buttonRef.current;
    if (!el || !open || pending) return;
    return bindHold(el, {
      delay: HOLD_DURATION_MS,
      disabled: () => stateRef.current.pending || !stateRef.current.open,
      onHold: () => {
        stateRef.current.onConfirm();
      },
    });
  }, [open, pending]);

  return (
    <ButtonPrimitive
      ref={buttonRef}
      disabled={pending}
      aria-busy={pending || undefined}
      aria-label={`Hold to ${confirmLabel}`}
      className="group relative inline-flex h-8 shrink-0 touch-none select-none items-center justify-center rounded-lg bg-error-base px-3 text-label-sm text-static-white outline-none transition-opacity focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error-base disabled:pointer-events-none disabled:opacity-60 pointer-coarse:before:absolute pointer-coarse:before:top-1/2 pointer-coarse:before:left-1/2 pointer-coarse:before:size-full pointer-coarse:before:min-h-11 pointer-coarse:before:-translate-x-1/2 pointer-coarse:before:-translate-y-1/2 pointer-coarse:before:content-['']"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <span className="block size-full origin-left scale-x-0 bg-static-white/25 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-holding:scale-x-100 group-data-holding:duration-(--hold-delay) group-data-holding:ease-linear" />
      </span>
      <span className="relative z-10">{confirmLabel}</span>
    </ButtonPrimitive>
  );
}

export function ConfirmActionModal({
  open,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  error,
  pending,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  error?: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) onClose();
      }}
    >
      <Modal.Content>
        <Modal.Header>
          <Modal.Title asChild>
            <Typography as="h2" variant="subtitle2" color="strong">
              {title}
            </Typography>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Modal.Description asChild>
            <Typography variant="paragraph" color="muted">
              {description}
            </Typography>
          </Modal.Description>
          {children}
          {error && (
            <Typography role="alert" variant="caption" color="danger" className="mt-3">
              {error}
            </Typography>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button.Root
            size="xsmall"
            variant="neutral"
            mode="stroke"
            wide
            disabled={pending}
            onClick={onClose}
          >
            {cancelLabel}
          </Button.Root>
          {destructive ? (
            <HoldConfirmButton
              confirmLabel={confirmLabel}
              pending={pending}
              onConfirm={onConfirm}
            />
          ) : (
            <FancyButton.Root size="xsmall" isLoading={pending} onClick={onConfirm}>
              {confirmLabel}
            </FancyButton.Root>
          )}
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
}
