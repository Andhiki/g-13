import { useEffect, useState, useSyncExternalStore } from "react";
import { RiDeleteBinLine, RiDownloadLine, RiPrinterLine } from "@remixicon/react";
import { editionFor } from "@/curriculum/edition";
import { useCurriculumCatalog } from "@/curriculum/queries";
import { Button } from "@/ui/button";
import { Modal } from "@/ui/modal";
import { Select } from "@/ui/select";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import {
  calculatePlannedCredits,
  checkPrerequisites,
  evaluateCreditLimit,
  validatePrintReadiness,
} from "../-shared/checks";
import { courseByIdMap } from "../-shared/courses";
import {
  addHistoryEntry,
  addPlannedCourse,
  applyImportedPassedCourses,
  clearDraft,
  emptyDraft,
  missingCatalogCourseIds,
  readActiveEditionId,
  readDraft,
  readPassedCoursesFromRoadmap,
  removeHistoryEntry,
  removePlannedCourse,
  updateHistoryStatus,
  writeActiveEditionId,
  writeDraft,
} from "../-shared/draft";
import type { HistoryStatus, PraKrsDraft } from "../-shared/draft";
import { CoursePicker } from "./CoursePicker";
import { HistoryListCard, TermDetailsCard, UpcomingPlanCard } from "./DraftLists";
import { PraKrsSummary } from "./PraKrsSummary";

type Catalog = ReturnType<typeof useCurriculumCatalog>;
type LocaleText = ReturnType<typeof useLocale>["text"];

const subscribeNever = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function NoticeBar({
  tone,
  children,
  role = "status",
}: {
  tone: "warning" | "information" | "error";
  children: string;
  role?: "status" | "alert";
}) {
  const toneClass =
    tone === "warning"
      ? "bg-warning-lighter text-warning-dark"
      : tone === "error"
        ? "bg-error-lighter text-error-dark"
        : "bg-information-lighter text-information-dark";
  return (
    <div role={role} className={`rounded-xl px-4 py-3 ${toneClass}`}>
      <Typography as="p" variant="caption">
        {children}
      </Typography>
    </div>
  );
}

function PraKrsHeader({
  catalog,
  editionId,
  editionLabel,
  clearModalOpen,
  onClearModalOpenChange,
  onSelectEdition,
  onImportRoadmap,
  onClearConfirm,
  onPrint,
}: {
  catalog: Catalog;
  editionId: string;
  editionLabel: string;
  clearModalOpen: boolean;
  onClearModalOpenChange: (open: boolean) => void;
  onSelectEdition: (nextEditionId: string) => void;
  onImportRoadmap: () => void;
  onClearConfirm: () => void;
  onPrint: () => void;
}) {
  const { text } = useLocale("praKrs");
  return (
    <header className="space-y-4 print:hidden">
      <div className="space-y-1.5">
        <Typography as="h1" variant="pageTitle" className="m-0">
          {text("Pra-KRS")}
        </Typography>
        <Typography as="p" variant="paragraph" color="muted" className="max-w-3xl">
          {text(
            "Prepare your academic history and upcoming semester draft as a personal reference document. Everything stays in this browser; no account, name, NIM, grades, or SIMASTER credentials are collected.",
          )}
        </Typography>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52">
          <Select.Root value={editionId} onValueChange={onSelectEdition}>
            <Select.Trigger aria-label={text("Curriculum edition")}>
              <Select.Value>
                {() => text("Kurikulum {{edition}}", { edition: editionLabel })}
              </Select.Value>
            </Select.Trigger>
            <Select.Content>
              {catalog.map((item) => (
                <Select.Item key={item.curriculum.id} value={item.curriculum.id}>
                  {text("Kurikulum {{edition}}", { edition: item.curriculum.edition })}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </div>

        <Button.Root variant="neutral" mode="stroke" onClick={onImportRoadmap}>
          <RiDownloadLine aria-hidden="true" className="size-4" />
          {text("Import passed from Roadmap")}
        </Button.Root>

        <Modal.Root open={clearModalOpen} onOpenChange={onClearModalOpenChange}>
          <Modal.Trigger asChild>
            <Button.Root variant="neutral" mode="stroke">
              <RiDeleteBinLine aria-hidden="true" className="size-4" />
              {text("Clear draft")}
            </Button.Root>
          </Modal.Trigger>
          <Modal.Content>
            <Modal.Header>
              <Modal.Title asChild>
                <Typography as="h2" variant="subtitle1">
                  {text("Clear this edition's draft?")}
                </Typography>
              </Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Modal.Description asChild>
                <Typography as="p" variant="paragraph" color="muted">
                  {text(
                    "This removes the academic history, term details, and upcoming plan saved for Kurikulum {{edition}} on this device. Drafts for other editions are kept.",
                    { edition: editionLabel },
                  )}
                </Typography>
              </Modal.Description>
            </Modal.Body>
            <Modal.Footer>
              <Modal.Close asChild>
                <Button.Root variant="neutral" mode="stroke">
                  {text("Cancel")}
                </Button.Root>
              </Modal.Close>
              <Button.Root variant="error" onClick={onClearConfirm}>
                {text("Clear draft")}
              </Button.Root>
            </Modal.Footer>
          </Modal.Content>
        </Modal.Root>

        <Button.Root variant="primary" mode="filled" onClick={onPrint} className="sm:ml-auto">
          <RiPrinterLine aria-hidden="true" className="size-4" />
          {text("Print / Save PDF")}
        </Button.Root>
      </div>
    </header>
  );
}

function PraKrsNotices({
  storageUnavailable,
  recoveredCorrupt,
  editionLabel,
  missingCount,
  statusMessage,
}: {
  storageUnavailable: boolean;
  recoveredCorrupt: boolean;
  editionLabel: string;
  missingCount: number;
  statusMessage: string | null;
}) {
  const { text } = useLocale("praKrs");
  return (
    <div className="space-y-2 empty:hidden print:hidden">
      {storageUnavailable && (
        <NoticeBar tone="warning" role="alert">
          {text(
            "Browser storage is unavailable. Changes stay on this page until you close or reload it.",
          )}
        </NoticeBar>
      )}
      {recoveredCorrupt && (
        <NoticeBar tone="warning">
          {text(
            "A corrupted saved draft for Kurikulum {{edition}} could not be read and was reset.",
            { edition: editionLabel },
          )}
        </NoticeBar>
      )}
      {missingCount > 0 && (
        <NoticeBar tone="warning">
          {text(
            "{{count}} saved courses are no longer in the current catalog for this edition. You can remove them below.",
            { count: missingCount },
          )}
        </NoticeBar>
      )}
      {statusMessage && <NoticeBar tone="information">{statusMessage}</NoticeBar>}
    </div>
  );
}

function formatImportFeedback(addedCount: number, skippedCount: number, text: LocaleText): string {
  if (addedCount === 0) {
    return text("All {{count}} passed courses from your Roadmap draft are already in history.", {
      count: skippedCount,
    });
  }
  if (skippedCount > 0) {
    return text(
      "Imported {{added}} passed courses from your Roadmap draft ({{skipped}} already in history).",
      { added: addedCount, skipped: skippedCount },
    );
  }
  return text("Imported {{added}} passed courses from your Roadmap draft.", { added: addedCount });
}

function loadInitialState(catalog: Catalog, hydrated: boolean) {
  const defaultEdition = editionFor(catalog, undefined);
  if (!hydrated) {
    return {
      editionId: defaultEdition.curriculum.id,
      draft: emptyDraft(),
      storageUnavailable: false,
      recoveredCorrupt: false,
    };
  }
  const resolved = editionFor(catalog, readActiveEditionId() ?? undefined);
  const loaded = readDraft(resolved.curriculum.id, undefined, { removeCorrupt: false });
  return {
    editionId: resolved.curriculum.id,
    draft: loaded.draft,
    storageUnavailable: loaded.storageUnavailable,
    recoveredCorrupt: loaded.recoveredCorrupt,
  };
}

function usePraKrsDraft(catalog: Catalog, hydrated: boolean) {
  const { text } = useLocale("praKrs");
  const [initial] = useState(() => loadInitialState(catalog, hydrated));
  const [activeEditionId, setActiveEditionId] = useState<string>(initial.editionId);
  const [draft, setDraft] = useState<PraKrsDraft>(initial.draft);
  const [storageUnavailable, setStorageUnavailable] = useState(initial.storageUnavailable);
  const [recoveredCorrupt, setRecoveredCorrupt] = useState(initial.recoveredCorrupt);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showPrintValidation, setShowPrintValidation] = useState(false);

  const edition = editionFor(catalog, activeEditionId);
  const editionId = edition.curriculum.id;

  useEffect(() => {
    if (hydrated && recoveredCorrupt) clearDraft(editionId);
  }, [editionId, hydrated, recoveredCorrupt]);

  const commitDraft = (next: PraKrsDraft) => {
    setDraft(next);
    if (hydrated && !writeDraft(editionId, next)) setStorageUnavailable(true);
  };

  const selectEdition = (nextEditionId: string) => {
    if (nextEditionId === editionId) return;
    const resolved = editionFor(catalog, nextEditionId);
    const loaded = readDraft(resolved.curriculum.id);
    setActiveEditionId(resolved.curriculum.id);
    setDraft(loaded.draft);
    setRecoveredCorrupt(loaded.recoveredCorrupt);
    setShowPrintValidation(false);
    setStatusMessage(null);
    if (!writeActiveEditionId(resolved.curriculum.id) || loaded.storageUnavailable) {
      setStorageUnavailable(true);
    }
  };

  const addPlanCourse = (courseId: string) => {
    const result = addPlannedCourse(draft, courseId);
    if (!result.added) {
      setStatusMessage(text("Already in plan."));
      return;
    }
    setStatusMessage(null);
    commitDraft(result.draft);
  };

  const addHistoryCourse = (courseId: string, status: HistoryStatus) => {
    const result = addHistoryEntry(draft, courseId, status);
    if (!result.added) {
      setStatusMessage(text("Already in history."));
      return;
    }
    setStatusMessage(null);
    commitDraft(result.draft);
  };

  const importFromRoadmap = () => {
    const result = readPassedCoursesFromRoadmap(edition, catalog);
    if (result.status === "storage_unavailable") {
      setStorageUnavailable(true);
      setStatusMessage(text("Could not read Roadmap data because browser storage is unavailable."));
      return;
    }
    if (result.status === "no_saved" || result.status === "wrong_edition") {
      setStatusMessage(
        text("No saved Roadmap draft was found for Kurikulum {{edition}}.", {
          edition: edition.curriculum.edition,
        }),
      );
      return;
    }
    if (result.status === "no_passed") {
      setStatusMessage(text("No passed courses were found in your saved Roadmap draft."));
      return;
    }
    const applied = applyImportedPassedCourses(draft, result.courseIds);
    commitDraft(applied.draft);
    setStatusMessage(formatImportFeedback(applied.addedCount, applied.skippedCount, text));
  };

  const clearCurrentDraft = () => {
    setDraft(emptyDraft());
    setShowPrintValidation(false);
    setRecoveredCorrupt(false);
    if (!clearDraft(editionId)) setStorageUnavailable(true);
    setStatusMessage(
      text("Draft cleared for Kurikulum {{edition}}.", { edition: edition.curriculum.edition }),
    );
  };

  const printDraft = () => {
    if (!validatePrintReadiness(draft).ready) {
      setShowPrintValidation(true);
      return;
    }
    setShowPrintValidation(false);
    window.print();
  };

  return {
    edition,
    editionId,
    draft,
    storageUnavailable,
    recoveredCorrupt,
    statusMessage,
    showPrintValidation,
    commitDraft,
    selectEdition,
    addPlanCourse,
    addHistoryCourse,
    importFromRoadmap,
    clearCurrentDraft,
    printDraft,
  };
}

function PraKrsWorkspace({ catalog, hydrated }: { catalog: Catalog; hydrated: boolean }) {
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const state = usePraKrsDraft(catalog, hydrated);
  const courseById = courseByIdMap(state.edition);
  const historyStatusById = new Map(
    state.draft.history.map((entry) => [entry.courseId, entry.status]),
  );
  const plannedIds = new Set(state.draft.plannedCourseIds);
  const credits = calculatePlannedCredits(state.draft.plannedCourseIds, courseById);
  const limitCheck = evaluateCreditLimit(credits, state.draft.sksLimit);
  const prerequisites = checkPrerequisites(
    state.edition,
    state.draft.plannedCourseIds,
    state.draft.history,
  );
  const printValidation = validatePrintReadiness(state.draft);
  const missingIds = hydrated ? missingCatalogCourseIds(state.draft, courseById) : [];

  return (
    <main className="min-h-[calc(100dvh-var(--app-header-height))] bg-bg-weak-25 px-4 py-8 text-text-strong-950 sm:px-6 sm:py-10 lg:px-10 print:min-h-0 print:bg-bg-white-0 print:p-0">
      <div className="mx-auto max-w-7xl space-y-6 print:max-w-none print:space-y-0">
        <PraKrsHeader
          catalog={catalog}
          editionId={state.editionId}
          editionLabel={state.edition.curriculum.edition}
          clearModalOpen={clearModalOpen}
          onClearModalOpenChange={setClearModalOpen}
          onSelectEdition={state.selectEdition}
          onImportRoadmap={state.importFromRoadmap}
          onClearConfirm={() => {
            setClearModalOpen(false);
            state.clearCurrentDraft();
          }}
          onPrint={state.printDraft}
        />
        <PraKrsNotices
          storageUnavailable={state.storageUnavailable}
          recoveredCorrupt={state.recoveredCorrupt}
          editionLabel={state.edition.curriculum.edition}
          missingCount={missingIds.length}
          statusMessage={state.statusMessage}
        />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] print:block">
          <div className="space-y-5 print:hidden">
            <TermDetailsCard
              draft={state.draft}
              showValidation={state.showPrintValidation}
              onChange={(patch) => state.commitDraft({ ...state.draft, ...patch })}
            />
            <CoursePicker
              edition={state.edition}
              plannedIds={plannedIds}
              historyStatusById={historyStatusById}
              onAddToPlan={state.addPlanCourse}
              onAddToHistory={state.addHistoryCourse}
            />
            <UpcomingPlanCard
              credits={credits}
              historyStatusById={historyStatusById}
              onRemove={(courseId) => state.commitDraft(removePlannedCourse(state.draft, courseId))}
            />
            <HistoryListCard
              history={state.draft.history}
              courseById={courseById}
              onUpdateStatus={(courseId, status) =>
                state.commitDraft(updateHistoryStatus(state.draft, courseId, status))
              }
              onRemove={(courseId) => state.commitDraft(removeHistoryEntry(state.draft, courseId))}
            />
          </div>
          <div className="xl:sticky xl:top-24 xl:self-start print:static">
            <PraKrsSummary
              edition={state.edition}
              draft={state.draft}
              courseById={courseById}
              historyStatusById={historyStatusById}
              credits={credits}
              limitCheck={limitCheck}
              prerequisites={prerequisites}
              printValidation={printValidation}
              showPrintValidation={state.showPrintValidation}
            />
          </div>
        </div>
      </div>
    </main>
  );
}

export function PraKrsPage() {
  const catalog = useCurriculumCatalog();
  const isClient = useSyncExternalStore(subscribeNever, getClientSnapshot, getServerSnapshot);
  return (
    <PraKrsWorkspace key={isClient ? "client" : "server"} catalog={catalog} hydrated={isClient} />
  );
}
