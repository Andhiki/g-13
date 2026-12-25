import type { PrerequisiteTiming } from "@g13/domain/curricula";
import type { BadgeTone } from "@/ui/badge";
import type {
  AmbiguousReason,
  ChangeField,
  ComparisonStatus,
  MatchMethod,
} from "../-shared/compare-curricula";

export type CompareBadgeAppearance = {
  label: string;
  tone: BadgeTone;
};

/** Status badge appearance aligned with DESIGN.md tone meanings. */
export const statusAppearance: Record<ComparisonStatus, CompareBadgeAppearance> = {
  changed: { label: "Changed", tone: "information" },
  added: { label: "Added", tone: "success" },
  removed: { label: "Removed", tone: "error" },
  unchanged: { label: "Unchanged", tone: "light" },
};

/** Changed-field badge appearance aligned with DESIGN.md tone meanings. */
export const changeFieldAppearance: Record<ChangeField, CompareBadgeAppearance> = {
  code: { label: "Code", tone: "light" },
  title: { label: "Title", tone: "light" },
  credits: { label: "SKS", tone: "away" },
  semester: { label: "Semester", tone: "information" },
  category: { label: "Category", tone: "feature" },
  prerequisites: { label: "Prerequisites", tone: "verified" },
};

/** Prerequisite timing badges match DESIGN.md (`before` = verified, `concurrent` = highlighted). */
export const timingAppearance: Record<PrerequisiteTiming, CompareBadgeAppearance> = {
  before: { label: "Before", tone: "verified" },
  concurrent: { label: "Concurrent", tone: "highlighted" },
};

/** Warning badges for entries that need manual verification rather than automatic pairing. */
export const ambiguousReasonLabel: Record<AmbiguousReason, string> = {
  shared_course_id: "Ambiguous catalog link",
  shared_code: "Ambiguous course code",
  shared_title: "Same title in other edition",
  conflicting_course_id: "Conflicting catalog links",
  duplicate_explicit: "Duplicate equivalence entry",
};

export const matchMethodLabel: Record<MatchMethod, string> = {
  course_id: "Matched by catalog link",
  code: "Matched by exact code",
  explicit: "Explicit equivalence",
};
