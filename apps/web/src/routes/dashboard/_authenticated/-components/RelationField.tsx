import {
  Combobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemText,
  ComboboxList,
  ComboboxValue,
} from "@ui-sdk/react/combobox";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { useId, useRef, useState } from "react";
import {
  RiArrowRightUpLine,
  RiCheckLine,
  RiCheckboxCircleFill,
  RiCloseLine,
  RiErrorWarningFill,
} from "@remixicon/react";
import { Button } from "@/ui/button";
import { Typography } from "@/ui/typography";

export type RelationOption<Id extends string> = {
  id: Id;
  label: string;
  detail?: string;
};

/** What one edit adds and removes; added links go right after `after`, or first when it is null. */
export type RelationChange<Id extends string> = { add: Id[]; after: Id | null; remove: Id[] };

function changeBetween<Id extends string>(from: readonly Id[], to: readonly Id[]) {
  const add = to.filter((id) => !from.includes(id));
  const after = add[0] === undefined ? null : (to[to.indexOf(add[0]) - 1] ?? null);
  return { add, after, remove: from.filter((id) => !to.includes(id)) };
}

function applyChange<Id extends string>(
  links: readonly Id[],
  { add, after, remove }: RelationChange<Id>,
) {
  const kept = links.filter((id) => !add.includes(id) && !remove.includes(id));
  const at = after === null ? 0 : kept.indexOf(after) + 1 || kept.length;
  return [...kept.slice(0, at), ...add, ...kept.slice(at)];
}

/**
 * A relationship edited where the record is inspected: chips for the linked records and a
 * searchable list to add more. Each change saves at once, so a finished save offers Undo.
 * `single` keeps at most one link, and choosing another replaces it. `chipShowsDetail` names a
 * chip by its option's detail, such as a course code, with the label on hover. With `onOpen`, a chip's
 * label opens the linked record. A failed save shows its reason under the field. Set `canUndo`
 * to false when saving the reverse change would not restore the links exactly.
 */
export function RelationField<Id extends string>({
  label,
  options,
  value,
  placeholder,
  emptyText,
  single = false,
  disabled = false,
  errorMessage,
  onChange,
  onOpen,
  chipShowsDetail = false,
  chipStyle,
  canUndo = true,
}: {
  label: string;
  options: readonly RelationOption<Id>[];
  value: readonly Id[];
  placeholder: string;
  emptyText: string;
  single?: boolean;
  disabled?: boolean;
  /** Why a save failed; the field returns to the saved links. */
  errorMessage: (error: unknown) => string;
  /** Saves the change and resolves once the inspector has the saved value. */
  onChange: (change: RelationChange<Id>) => Promise<void>;
  onOpen?: (id: Id) => void;
  chipShowsDetail?: boolean;
  /** Tint for a linked record's chip, from the enum value its link carries. */
  chipStyle?: (id: Id) => { className: string } | undefined;
  canUndo?: boolean;
}) {
  const id = useId();
  const [field, setField] = useState<HTMLDivElement | null>(null);
  // Shown while a save is in flight, so the chip moves at once.
  const [optimistic, setOptimistic] = useState<Id[] | null>(null);
  // Each pick saves on its own, so the list closes and the inspector stays readable.
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [status, setStatus] = useState<"saving" | "saved" | null>(null);
  // Reverses the last saved change, leaving links someone else added since alone.
  const [undoChange, setUndoChange] = useState<RelationChange<Id> | null>(null);
  const latest = useRef(0);
  // Each save sends only its own change, so quick edits reach the server in the order made.
  const queue = useRef(Promise.resolve());
  const shown = optimistic ?? [...value];
  const linkedIds = new Set(shown);
  const byId = new Map(options.map((option) => [option.id, option]));
  const labelOf = (optionId: Id) => byId.get(optionId)?.label ?? optionId;
  const chipText = (optionId: Id) =>
    (chipShowsDetail && byId.get(optionId)?.detail) || labelOf(optionId);

  async function save(change: RelationChange<Id>, undoing = false) {
    const turn = ++latest.current;
    const next = applyChange(shown, change);
    const inverse = changeBetween(next, shown);
    setOptimistic(next);
    setUndoChange(null);
    // While edits are still saving, an earlier one's failure stays on screen.
    if (!optimistic) setFailure(null);
    setStatus("saving");
    try {
      const saved = queue.current.then(() => onChange(change));
      queue.current = saved.catch(() => {});
      await saved;
      if (turn === latest.current) {
        setStatus("saved");
        if (canUndo && !undoing) setUndoChange(inverse);
      }
    } catch (error) {
      // Also for an earlier edit: later ones do not send its change again.
      setFailure(errorMessage(error));
      if (turn === latest.current) setStatus(null);
    }
    if (turn === latest.current) setOptimistic(null);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <Typography as="label" variant="labelSmall" color="strong" htmlFor={id}>
          {label}
        </Typography>
        <SaveStatus
          status={status}
          label={label}
          onUndo={undoChange ? () => void save(undoChange, true) : undefined}
        />
      </div>
      <Combobox
        multiple
        autoHighlight
        value={shown}
        itemToLabel={labelOf}
        open={open}
        onOpenChange={setOpen}
        onValueChange={(next) => {
          setOpen(false);
          void save(changeBetween(shown, single ? next.slice(-1) : next));
        }}
        disabled={disabled}
      >
        <ComboboxChips
          ref={setField}
          aria-invalid={failure !== null}
          className="flex min-h-9 w-full flex-wrap items-center gap-1 rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 transition-colors focus-within:border-stroke-strong-950 aria-invalid:border-error-base data-disabled:opacity-60"
        >
          <ComboboxValue>
            {() =>
              shown.map((linked) => {
                const style = chipStyle?.(linked);
                return (
                  <ComboboxChip
                    key={linked}
                    value={linked}
                    className={`flex h-7 max-w-full items-center gap-0.5 rounded-md ps-2 pe-0.5 text-label-xs ${style?.className ?? "bg-bg-weak-50 text-text-strong-950 data-highlighted:bg-bg-soft-200"}`}
                  >
                    {onOpen ? (
                      <ButtonPrimitive
                        title={`Open ${labelOf(linked)}`}
                        aria-label={labelOf(linked)}
                        className="flex min-w-0 items-center gap-0.5 underline-offset-2 hover:underline"
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpen(linked);
                        }}
                      >
                        <span className="truncate">{chipText(linked)}</span>
                        <RiArrowRightUpLine
                          aria-hidden="true"
                          className="size-3.5 shrink-0 text-text-strong-950"
                        />
                      </ButtonPrimitive>
                    ) : (
                      <span
                        className="truncate"
                        title={chipShowsDetail ? labelOf(linked) : byId.get(linked)?.detail}
                      >
                        {chipText(linked)}
                      </span>
                    )}
                    <ComboboxChipRemove
                      aria-label={`Remove ${labelOf(linked)}`}
                      className={`flex size-6 shrink-0 items-center justify-center rounded text-text-sub-600 hover:bg-bg-soft-200 hover:text-text-strong-950 ${onOpen ? "ms-1 rounded-s-none border-s border-stroke-sub-300" : ""}`}
                    >
                      <RiCloseLine aria-hidden="true" className="size-3.5" />
                    </ComboboxChipRemove>
                  </ComboboxChip>
                );
              })
            }
          </ComboboxValue>
          <ComboboxInput
            id={id}
            placeholder={placeholder}
            onKeyDown={(event) => {
              // Holding Backspace to clear a search must not go on to delete saved links.
              if (event.key === "Backspace" && event.repeat && event.currentTarget.value === "") {
                event.preventDefault();
              }
            }}
            className={`h-6 ${single ? "min-w-24" : "min-w-44"} flex-1 bg-transparent px-2 text-paragraph-sm text-text-strong-950 outline-none placeholder:text-text-sub-600`}
          />
        </ComboboxChips>
        <ComboboxContent
          anchor={field}
          side="bottom"
          align="start"
          sideOffset={4}
          className="z-50 max-h-52 w-[var(--anchor-width)] overflow-y-auto rounded-10 border border-stroke-soft-200 bg-bg-white-0 p-1 shadow-regular-md"
        >
          <ComboboxEmpty className="p-3 text-paragraph-sm text-text-sub-600 empty:hidden">
            {emptyText}
          </ComboboxEmpty>
          <ComboboxList aria-label={label}>
            {options
              .filter((option) => !linkedIds.has(option.id))
              .map((option) => (
                <RelationOptionItem key={option.id} option={option} />
              ))}
            {single || shown.length === 0 ? null : (
              <ComboboxGroup className="mt-1 border-t border-stroke-soft-200 pt-1">
                <ComboboxGroupLabel className="px-2 py-1 text-label-xs text-text-sub-600">
                  Linked
                </ComboboxGroupLabel>
                {options
                  .filter((option) => linkedIds.has(option.id))
                  .map((option) => (
                    <RelationOptionItem key={option.id} option={option} />
                  ))}
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {failure && <SaveFailure message={failure} />}
    </div>
  );
}

function SaveStatus({
  status,
  label,
  onUndo,
}: {
  status: "saving" | "saved" | null;
  label: string;
  onUndo: (() => void) | undefined;
}) {
  if (status === "saving") {
    return (
      <Typography as="span" role="status" variant="caption" color="muted">
        Saving…
      </Typography>
    );
  }
  if (status === "saved") {
    return (
      <span className="flex items-center gap-1.5">
        <span role="status" className="flex items-center gap-1 text-success-dark">
          <RiCheckboxCircleFill aria-hidden="true" className="size-3.5" />
          <Typography as="span" variant="caption">
            Saved
          </Typography>
        </span>
        {onUndo && (
          <Button.Root
            variant="link"
            size="xxsmall"
            aria-label={`Undo the last change to ${label}`}
            onClick={onUndo}
          >
            Undo
          </Button.Root>
        )}
      </span>
    );
  }
  return null;
}

function SaveFailure({ message }: { message: string }) {
  return (
    <div role="alert" className="mt-1.5 flex items-start gap-1 text-error-base">
      <RiErrorWarningFill aria-hidden="true" className="mt-px size-4 shrink-0" />
      <Typography as="p" variant="caption" color="danger">
        {message}
      </Typography>
    </div>
  );
}

function RelationOptionItem<Id extends string>({ option }: { option: RelationOption<Id> }) {
  return (
    <ComboboxItem
      value={option.id}
      label={option.label}
      keywords={option.detail ? [option.detail] : undefined}
      className="flex min-h-8 cursor-[var(--interactive-cursor)] items-center gap-2 rounded-md px-2 py-1 text-paragraph-sm text-text-sub-600 data-highlighted:bg-bg-soft-200 data-highlighted:text-text-strong-950"
    >
      {(state) => (
        <>
          <span className="min-w-0 flex-1 py-0.5">
            <ComboboxItemText className="block">
              {(text) =>
                text.segments.map((segment, index) =>
                  segment.match ? (
                    <mark key={index} className="bg-transparent font-semibold text-primary-base">
                      {segment.text}
                    </mark>
                  ) : (
                    segment.text
                  ),
                )
              }
            </ComboboxItemText>
            {option.detail && (
              <Typography as="span" variant="code" color="muted" className="block">
                {option.detail}
              </Typography>
            )}
          </span>
          <RiCheckLine
            aria-hidden="true"
            className={`size-4 shrink-0 text-primary-base ${state.selected ? "" : "invisible"}`}
          />
        </>
      )}
    </ComboboxItem>
  );
}
