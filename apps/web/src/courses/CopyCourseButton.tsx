import { useLocale } from "../useLocale";
import { useEffect, useState } from "react";
import { RiCheckLine, RiFileCopyLine } from "@remixicon/react";
import { toast, SuccessToast } from "../ui/toast";
import { CompactButton } from "../ui/compact-button";
import { Tooltip } from "../ui/tooltip";

export function CopyCourseButton({ value, label }: { value: string; label: string }) {
  const { text } = useLocale();
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  useEffect(() => {
    if (status === "idle") return;
    const timer = window.setTimeout(() => setStatus("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [status]);

  const statusLabel =
    status === "copied"
      ? text("{{v0}} copied", { v0: label })
      : status === "error"
        ? text("Could not copy. Please try again.")
        : text("Copy {{v0}}", { v0: label });
  const Icon = status === "copied" ? RiCheckLine : RiFileCopyLine;
  const copyValue = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
      toast.custom(() => <SuccessToast message={text("{{v0}} copied", { v0: label })} />);
    } catch {
      setStatus("error");
    }
  };
  return (
    <Tooltip.Provider>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <CompactButton aria-label={statusLabel} onClick={copyValue}>
            <span className="grid size-4" aria-hidden="true">
              <span
                key={status === "copied" ? "copied" : "copy"}
                className="col-start-1 row-start-1 flex items-center justify-center animate-in fade-in-0 zoom-in-75 duration-200 motion-reduce:animate-none"
              >
                <Icon className="size-4" />
              </span>
            </span>
          </CompactButton>
        </Tooltip.Trigger>
        <Tooltip.Content size="xsmall" side="bottom">
          {statusLabel}
        </Tooltip.Content>
      </Tooltip.Root>
      <span role="status" className="sr-only">
        {status === "idle" ? "" : statusLabel}
      </span>
    </Tooltip.Provider>
  );
}
