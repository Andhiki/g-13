import { useId, useRef } from "react";
import type { ReactNode } from "react";
import { Button } from "@/ui/button";
import { FancyButton } from "@/ui/fancy-button";
import { Modal } from "@/ui/modal";
import { FormInput, FormTextarea } from "@/ui/form-control";
import { Typography } from "@/ui/typography";

export function AdminFormModal({
  open,
  pending,
  contentClassName = "max-w-[460px]",
  onClose,
  children,
}: {
  open: boolean;
  pending: boolean;
  contentClassName?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) onClose();
      }}
    >
      <Modal.Content className={contentClassName} aria-describedby={undefined}>
        {open && children}
      </Modal.Content>
    </Modal.Root>
  );
}

export function AdminForm({
  title,
  submitLabel,
  pending,
  error,
  beforeFields,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  submitLabel: string;
  pending: boolean;
  error?: string;
  beforeFields?: ReactNode;
  onClose: () => void;
  onSubmit: () => boolean | void;
  children: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  return (
    // Forms submit through TanStack Start server functions, which need JavaScript.
    // react-doctor-disable-next-line react-doctor/no-prevent-default
    <form
      ref={formRef}
      noValidate
      className="flex min-h-0 flex-auto flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        if (onSubmit() === false) {
          requestAnimationFrame(() =>
            formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
          );
        }
      }}
    >
      <Modal.Header>
        <Modal.Title asChild>
          <Typography as="h2" variant="subtitle2" color="strong">
            {title}
          </Typography>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="p-0">
        {beforeFields}
        <fieldset disabled={pending} className="space-y-4 p-5 disabled:opacity-70">
          {children}
          {error && (
            <Typography role="alert" variant="caption" color="danger">
              {error}
            </Typography>
          )}
        </fieldset>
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
          Cancel
        </Button.Root>
        <FancyButton.Root type="submit" size="xsmall" isLoading={pending}>
          {submitLabel}
        </FancyButton.Root>
      </Modal.Footer>
    </form>
  );
}

export function AdminFormField({
  id,
  name,
  label,
  value,
  maxLength,
  placeholder,
  error,
  type = "text",
  multiline = false,
  rows = 3,
  inputMode,
  autoComplete,
  readOnly = false,
  showCounter = false,
  onChange,
  onBlur,
}: {
  id: string;
  name: string;
  /** Omit when an `AdminFormRow` with `htmlFor` labels this field. */
  label?: string;
  value: string;
  maxLength: number;
  placeholder: string;
  error?: string;
  type?: "text" | "number";
  multiline?: boolean;
  rows?: number;
  inputMode?: "text" | "url" | "numeric";
  autoComplete?: string;
  readOnly?: boolean;
  showCounter?: boolean;
  onChange: (value: string) => void;
  onBlur?: () => void;
}) {
  const errorId = `${id}-error`;
  const controlProps = {
    id,
    name,
    placeholder,
    value,
    readOnly,
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? errorId : undefined,
    onValueChange: onChange,
    onBlur,
  };

  return (
    <div>
      {label && (
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <Typography as="label" variant="labelSmall" color="strong" htmlFor={id}>
            {label}
          </Typography>
          {showCounter && (
            <Typography
              variant="caption"
              color={value.length > maxLength ? "danger" : "muted"}
              className="shrink-0 tabular-nums"
            >
              {value.length}/{maxLength}
            </Typography>
          )}
        </div>
      )}
      {multiline ? (
        <FormTextarea
          {...controlProps}
          rows={rows}
          maxLength={maxLength}
          className="sm:pointer-fine:min-h-8 read-only:text-text-sub-600"
        />
      ) : (
        <FormInput
          {...controlProps}
          className="sm:pointer-fine:min-h-8 read-only:text-text-sub-600"
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          maxLength={type === "text" ? maxLength : undefined}
          step={type === "number" ? 1 : undefined}
        />
      )}
      {error && (
        <Typography variant="caption" color="danger" id={errorId} className="mt-1.5">
          {error}
        </Typography>
      )}
    </div>
  );
}

/**
 * One row of a dashboard form: the label sits in a left column on wider screens.
 * With `htmlFor` the label names that single control; otherwise it names the
 * group of labelled fields in the right column.
 */
export function AdminFormRow({
  label,
  htmlFor,
  optional = false,
  centered = false,
  children,
}: {
  label: string;
  htmlFor?: string;
  optional?: boolean;
  centered?: boolean;
  children: ReactNode;
}) {
  const labelId = useId();
  return (
    <div
      className={`grid gap-x-6 gap-y-2 sm:grid-cols-[128px_minmax(0,1fr)] ${centered ? "sm:items-center" : htmlFor ? "sm:items-baseline" : ""}`}
    >
      <div>
        {htmlFor ? (
          <Typography as="label" htmlFor={htmlFor} variant="labelSmall" color="strong">
            {label}
          </Typography>
        ) : (
          <Typography id={labelId} variant="labelSmall" color="strong">
            {label}
          </Typography>
        )}
        {optional && (
          <Typography variant="caption" color="muted">
            Optional
          </Typography>
        )}
      </div>
      <div role={htmlFor ? undefined : "group"} aria-labelledby={htmlFor ? undefined : labelId}>
        {children}
      </div>
    </div>
  );
}
