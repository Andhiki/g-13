import { useSharedLink } from "@/ui/use-shared-link";
import { useLocale } from "@/useLocale";
import { Tooltip } from "@/ui/tooltip";
import { toast } from "@/ui/toast";
import { useRef } from "react";
import {
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCheckLine,
  RiCloseLine,
  RiDownloadLine,
  RiFileCopyLine,
  RiDriveLine,
} from "@remixicon/react";
import { Button, buttonVariants } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { Typography } from "@/ui/typography";
import { paperLinks } from "../-shared/archive";
import type { ArchiveLocation, ExamPaper, ExamYear } from "../-shared/contracts";
import type { RefObject } from "react";
import { FormInput } from "@/ui/form-control";

const iconButton = buttonVariants({
  variant: "neutral",
  mode: "stroke",
  size: "xsmall",
  iconOnly: true,
});

type ListedPaper = { paper: ExamPaper; year: string };

function PaperPager({
  index,
  total,
  onMove,
}: {
  index: number;
  total: number;
  onMove: (step: -1 | 1) => void;
}) {
  const { text } = useLocale("exam");
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-stroke-soft-200 p-2">
      <Button.Root
        variant="neutral"
        mode="ghost"
        size="small"
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        <RiArrowLeftSLine className="size-5" aria-hidden="true" />
        {text("Previous")}
      </Button.Root>
      <Typography as="span" variant="caption" color="muted" role="status">
        {text("{{index}} of {{total}}", { index: index + 1, total })}
      </Typography>
      <Button.Root
        variant="neutral"
        mode="ghost"
        size="small"
        disabled={index === total - 1}
        onClick={() => onMove(1)}
      >
        {text("Next")}
        <RiArrowRightSLine className="size-5" aria-hidden="true" />
      </Button.Root>
    </div>
  );
}

export function PaperPreview({
  paper,
  years,
  location,
  onShow,
  onClose,
  list,
}: {
  paper: ExamPaper | null;
  /** The papers in the list behind the preview, in its order. */
  years: readonly Pick<ExamYear, "name" | "papers">[];
  location: ArchiveLocation;
  onShow: (next: ListedPaper) => void;
  onClose: () => void;
  list: RefObject<HTMLDivElement | null>;
}) {
  const { text } = useLocale("exam");
  const { share, copyLink } = useSharedLink({
    selection: JSON.stringify([...location, paper?.id]),
  });
  const modalTitleRef = useRef<HTMLHeadingElement>(null);
  const shownPaperIdRef = useRef<string | null>(null);
  const papers: ListedPaper[] = years.flatMap((year) =>
    year.papers.map((item) => ({ paper: item, year: year.name })),
  );
  const index = papers.findIndex((item) => item.paper === paper);
  const links = paper ? paperLinks(paper) : null;
  const copied = share?.status === "copied";

  function move(step: -1 | 1) {
    const next = index === -1 ? undefined : papers[index + step];
    if (!next) return;
    shownPaperIdRef.current = next.paper.id;
    // The button that reaches either end turns off, and would drop the focus out of the dialog.
    if (!papers[index + 2 * step]) modalTitleRef.current?.focus();
    onShow(next);
  }

  async function sharePaper() {
    if (await copyLink()) {
      toast.success(text("Exam archive link copied"));
    }
  }

  return (
    <Modal.Root
      presentation="dialog"
      open={paper !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Content
        className="flex h-[90dvh] max-w-5xl flex-col overflow-hidden"
        showClose={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          shownPaperIdRef.current = paper?.id ?? null;
          modalTitleRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const row = list.current?.querySelector<HTMLAnchorElement>(
            `[data-paper="${shownPaperIdRef.current}"]`,
          );
          (row ?? list.current)?.focus();
        }}
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          if (event.target instanceof HTMLInputElement) return;
          if (event.key === "ArrowLeft") move(-1);
          if (event.key === "ArrowRight") move(1);
        }}
      >
        <Modal.Header className="flex min-w-0 items-center justify-between gap-4 p-4">
          <Modal.Title asChild>
            <Typography
              ref={modalTitleRef}
              as="h2"
              tabIndex={-1}
              variant="label"
              className={
                // oxlint-disable-next-line shadcn/no-restyle -- programmatic focus target; keyboard focus is shown by the modal's toolbar buttons
                "line-clamp-2 min-w-0 flex-1 break-words outline-none sm:line-clamp-1"
              }
              title={paper?.name}
            >
              {paper?.name}
            </Typography>
          </Modal.Title>
          {links && (
            <div
              className="flex shrink-0 items-center gap-1"
              role="group"
              aria-label={text("File actions")}
            >
              <a
                href={links.download}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={text("Download")}
                title={text("Download")}
                className={iconButton}
              >
                <RiDownloadLine className="size-4" aria-hidden="true" />
              </a>
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <Button.Root
                    variant="neutral"
                    mode="stroke"
                    size="xsmall"
                    iconOnly
                    className={
                      // oxlint-disable-next-line shadcn/no-restyle -- copy-link press feedback: a deliberate quick transform scale with its own timing
                      "transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:active:scale-[0.98]"
                    }
                    aria-label={copied ? text("Link copied successfully") : text("Copy link")}
                    onClick={() => {
                      void sharePaper();
                    }}
                  >
                    {copied ? (
                      <RiCheckLine
                        key="copied"
                        className="size-4 animate-in fade-in-0 zoom-in-75 text-success-base duration-200"
                        aria-hidden="true"
                      />
                    ) : (
                      <RiFileCopyLine key="copy" className="size-4" aria-hidden="true" />
                    )}
                  </Button.Root>
                </Tooltip.Trigger>
                <Tooltip.Content side="bottom">
                  {copied ? text("Link copied") : text("Copy link")}
                </Tooltip.Content>
              </Tooltip.Root>
              <a
                href={links.drive}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={text("Open in Drive")}
                title={text("Open in Drive")}
                className={iconButton}
              >
                <RiDriveLine className="size-4" aria-hidden="true" />
              </a>
              <Modal.Close asChild>
                <Button.Root
                  variant="neutral"
                  mode="stroke"
                  size="xsmall"
                  iconOnly
                  aria-label={text("Close dialog")}
                  title={text("Close")}
                >
                  <RiCloseLine className="size-4" aria-hidden="true" />
                </Button.Root>
              </Modal.Close>
            </div>
          )}
          <span className="sr-only" role="status" aria-live="polite">
            {copied ? text("Link copied successfully") : ""}
          </span>
        </Modal.Header>
        {share?.status === "manual" && (
          <div className="shrink-0 border-b border-stroke-soft-200 px-4 py-2">
            <Typography variant="caption" role="status">
              {text("Could not copy automatically. Copy the link below.")}
            </Typography>
            <FormInput
              aria-label={text("File link")}
              readOnly
              value={share.url}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-2"
            />
          </div>
        )}
        {paper && links && (
          <iframe
            // A new frame per paper: changing `src` would add a step to the browser history.
            key={paper.id}
            title={paper.name}
            src={links.preview}
            className="min-h-0 w-full flex-1 border-0"
            allow="fullscreen"
            // Google Drive's cross-origin viewer needs scripts and its own origin to render.
            // react-doctor-disable-next-line react-doctor/iframe-missing-sandbox
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads"
          />
        )}
        {index !== -1 && papers.length > 1 && (
          <PaperPager index={index} total={papers.length} onMove={move} />
        )}
      </Modal.Content>
    </Modal.Root>
  );
}
