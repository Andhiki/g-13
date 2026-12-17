import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { Modal, useModalOpen } from "@/ui/modal";
import { Typography } from "@/ui/typography";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";

const HOLD_DURATION_MS = 850;
const CANCEL_DURATION_MS = 150;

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
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelHold = useCallback(() => {
    clearTimer();
    setHolding(false);
  }, [clearTimer]);

  const startHold = useCallback(() => {
    if (pending || !open) return;
    clearTimer();
    setHolding(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      onConfirm();
    }, HOLD_DURATION_MS);
  }, [clearTimer, onConfirm, open, pending]);

  // A hold ends when the modal closes or the action starts.
  if (holding && (!open || pending)) setHolding(false);
  useEffect(() => {
    if (!open || pending) clearTimer();
  }, [clearTimer, open, pending]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.repeat) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      startHold();
    }
  };
  const handleKeyUp = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      cancelHold();
    }
  };

  return (
    <ButtonPrimitive
      disabled={pending}
      aria-busy={pending || undefined}
      aria-label={`Hold to ${confirmLabel}`}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onLostPointerCapture={cancelHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={cancelHold}
      className="relative inline-flex h-8 shrink-0 touch-none select-none items-center justify-center rounded-lg bg-error-base px-3 text-label-sm text-static-white outline-none transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error-base disabled:pointer-events-none disabled:opacity-60 pointer-coarse:before:absolute pointer-coarse:before:top-1/2 pointer-coarse:before:left-1/2 pointer-coarse:before:size-full pointer-coarse:before:min-h-11 pointer-coarse:before:-translate-x-1/2 pointer-coarse:before:-translate-y-1/2 pointer-coarse:before:content-['']"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <span
          style={{
            transform: holding ? "scaleX(1)" : "scaleX(0)",
            transformOrigin: "left center",
            transitionProperty: "transform",
            transitionTimingFunction: holding ? "linear" : "cubic-bezier(0.22, 1, 0.36, 1)",
            transitionDuration: holding ? `${HOLD_DURATION_MS}ms` : `${CANCEL_DURATION_MS}ms`,
          }}
          className="block size-full bg-static-white/25"
        />
      </span>
      <span className="relative z-10">{confirmLabel}</span>
    </ButtonPrimitive>
  );
}

function ConfirmActionFooter({
  destructive,
  confirmLabel,
  pending,
  onClose,
  onConfirm,
}: {
  destructive: boolean;
  confirmLabel: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal.Footer>
      <Button.Root
        size="xsmall"
        variant="neutral"
        mode="stroke"
        wide
        disabled={pending}
        onClick={onClose}
      >
        Cancel
      </Button.Root>
      {destructive ? (
        <HoldConfirmButton confirmLabel={confirmLabel} pending={pending} onConfirm={onConfirm} />
      ) : (
        <FancyButton.Root size="xsmall" isLoading={pending} onClick={onConfirm}>
          {confirmLabel}
        </FancyButton.Root>
      )}
    </Modal.Footer>
  );
}

export function ConfirmActionModal({
  open,
  title,
  description,
  children,
  confirmLabel,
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
        <ConfirmActionFooter
          destructive={destructive}
          confirmLabel={confirmLabel}
          pending={pending}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      </Modal.Content>
    </Modal.Root>
  );
}
