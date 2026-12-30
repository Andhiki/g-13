import type { CurriculumCourse } from "@g13/domain/curricula";
import type { Language } from "@g13/i18n";
import { formatDate } from "@/date-format";
import { siteOrigin } from "@/seo/site";
import type { PlannedCourse, Roadmap } from "./planner";
import type { PlanningInput } from "./planning-input";
import { roadmapSemesters } from "./semesters";

type RoadmapImage = {
  title: string;
  subtitle: string;
  semesters: {
    title: string;
    summary: string;
    rows: { name: string; color: string }[];
  }[];
  site: string;
  note: string;
};

const width = 1080;
const height = 1920;
const margin = 56;
const columnGap = 40;
const columnWidth = (width - 2 * margin - columnGap) / 2;
// Leaves the top of the image free for a lock screen's clock.
const titleTop = 200;
const semestersTop = 364;
const semestersBottom = 1800;
const semesterGap = 48;
const semesterHeading = 48;
const footerBaseline = 1864;

const kindColors: Record<PlannedCourse["kind"], string> = {
  required: "--color-information-base",
  interest: "--color-feature-base",
  elective: "--color-stable-base",
  internship: "--color-away-base",
};

function fitText(context: CanvasRenderingContext2D, value: string, maxWidth: number) {
  if (context.measureText(value).width <= maxWidth) return value;
  let end = value.length;
  while (end > 0 && context.measureText(`${value.slice(0, end).trimEnd()}…`).width > maxWidth) {
    end--;
  }
  return `${value.slice(0, end).trimEnd()}…`;
}

async function drawRoadmap(canvas: HTMLCanvasElement, image: RoadmapImage) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue(name).trim();
  const heading = (size: number) => `500 ${size}px ${token("--font-display")}`;
  const body = (size: number) => `400 ${size}px ${token("--font-sans")}`;
  // Canvas text does not wait for web fonts; without this the first image uses a fallback.
  await Promise.all([document.fonts.load(heading(28)), document.fonts.load(body(24))]);
  const strong = token("--color-text-strong-950");
  const muted = token("--color-text-sub-600");

  canvas.width = width;
  canvas.height = height;
  context.fillStyle = token("--color-bg-white-0");
  context.fillRect(0, 0, width, height);

  context.fillStyle = strong;
  context.font = heading(56);
  context.fillText(image.title, margin, titleTop + 44);
  context.fillStyle = muted;
  context.font = body(28);
  context.fillText(fitText(context, image.subtitle, width - 2 * margin), margin, titleTop + 96);

  const pairs = Array.from({ length: Math.ceil(image.semesters.length / 2) }, (_, index) =>
    image.semesters.slice(index * 2, index * 2 + 2),
  );
  const pairRows = pairs.map((pair) => Math.max(...pair.map((semester) => semester.rows.length)));
  const rowSpace =
    semestersBottom -
    semestersTop -
    pairs.length * semesterHeading -
    (pairs.length - 1) * semesterGap;
  // Double degree plans can put over 20 courses in one semester, so rows shrink to fit.
  const rowHeight = Math.min(36, rowSpace / pairRows.reduce((sum, rows) => sum + rows, 0));
  const rowFont = body(Math.min(24, rowHeight * 0.8));

  let top = semestersTop;
  for (const [index, pair] of pairs.entries()) {
    for (const [column, semester] of pair.entries()) {
      const left = margin + column * (columnWidth + columnGap);
      context.fillStyle = strong;
      context.font = heading(28);
      context.fillText(semester.title, left, top + 24);
      context.fillStyle = muted;
      context.font = body(24);
      context.textAlign = "right";
      context.fillText(semester.summary, left + columnWidth, top + 24);
      context.textAlign = "left";

      context.font = rowFont;
      context.textBaseline = "middle";
      for (const [row, { name, color }] of semester.rows.entries()) {
        const middle = top + semesterHeading + (row + 0.5) * rowHeight;
        const barHeight = rowHeight * 0.65;
        context.fillStyle = token(color);
        context.beginPath();
        context.roundRect(left, middle - barHeight / 2, 6, barHeight, 3);
        context.fill();
        context.fillStyle = strong;
        context.fillText(fitText(context, name, columnWidth - 20), left + 20, middle);
      }
      context.textBaseline = "alphabetic";
    }
    top += semesterHeading + pairRows[index] * rowHeight + semesterGap;
  }

  context.fillStyle = muted;
  context.font = body(24);
  context.fillText(image.site, margin, footerBaseline);
  context.textAlign = "right";
  context.fillText(image.note, width - margin, footerBaseline);
}

/** Draws the plan in the current theme, then opens a phone's share sheet or downloads the PNG. */
export async function saveRoadmapImage({
  plan,
  input,
  language,
  text,
  courseName,
}: {
  plan: Roadmap;
  input: PlanningInput;
  language: Language;
  text: (key: string, values?: Record<string, unknown>) => string;
  courseName: (course: CurriculumCourse) => string;
}) {
  const edition = input.edition.curriculum.id;
  const semesters = roadmapSemesters({
    plan,
    target: input.lulus,
    current: input.progress?.semester,
    text,
  });
  const canvas = document.createElement("canvas");
  await drawRoadmap(canvas, {
    title: text("My study roadmap"),
    subtitle: [
      text("Curriculum {{edition}}", { edition }),
      ...(input.minat === "tanpa-minat" ? [] : [text(input.minat.replace(/^Lab /, ""))]),
      text("{{v0}} credits", { v0: plan.totalCredits }),
    ].join(" · "),
    semesters: semesters.map(({ semester, courses, activities, credits, suffix }) => ({
      title: `Semester ${semester}`,
      summary: text("{{v0}} credits", { v0: credits }).concat(suffix),
      rows: [
        ...courses.map(({ course, kind }) => ({
          // The curriculum book marks some names with footnote asterisks.
          name: courseName(course).replace(/\*+$/, ""),
          color: kindColors[kind],
        })),
        ...activities.map((activity) => ({
          name: text(activity.title),
          color: activity.id === "graduation" ? "--color-stroke-sub-300" : "--color-away-base",
        })),
      ],
    })),
    site: `${new URL(siteOrigin).host}/roadmap · ${formatDate(Date.now(), language)}`,
    note: text("Plan, not an official document"),
  });
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  if (!blob) throw new Error("The roadmap image could not be encoded");
  const file = new File([blob], `roadmap-${edition}.png`, { type: "image/png" });

  // Desktop share dialogs often have no way to save a file, so only touch devices use them.
  if (
    window.matchMedia("(pointer: coarse)").matches &&
    "canShare" in navigator &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      // The student closed the share sheet. Any other refusal falls back to the download.
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  // Safari reads the blob after the click returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
