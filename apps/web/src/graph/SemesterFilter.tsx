import { Typography } from "../ui/typography";
import { useLocale } from "../useLocale";
import { Button } from "../ui/button";

function SemesterPill({
  semester,
  active,
  onNavigate,
}: {
  semester: string;
  active: boolean;
  onNavigate: (semester: number) => void;
}) {
  const { text } = useLocale();
  return (
    <Button.Root
      variant={active ? "primary" : "neutral"}
      mode="ghost"
      size="xsmall"
      className="hover:bg-primary-alpha-16 hover:text-primary-base hover:ring-transparent max-[1100px]:min-w-0 max-[1100px]:px-0"
      aria-label={text("Semester {{v0}}", { v0: semester })}
      aria-pressed={active}
      aria-keyshortcuts={semester}
      title={text("Go to semester {{v0}}", { v0: semester })}
      onClick={() => onNavigate(Number(semester))}
    >
      {semester}
    </Button.Root>
  );
}

function SemesterTrack({
  visible,
  lastSemester,
  onNavigate,
}: {
  visible: number[];
  lastSemester: number;
  onNavigate: (semester: number) => void;
}) {
  const semesters = Array.from({ length: lastSemester }, (_, i) => String(i + 1));
  const visibleSemesters = new Set(visible);
  const firstVisible = (visible[0] ?? 1) - 1;
  const lastVisible = visible.at(-1);
  const visibleSpan = lastVisible === undefined ? 0 : lastVisible - visible[0] + 1;
  const trailingColumns = visible.length
    ? lastSemester - (firstVisible + visibleSpan)
    : lastSemester;
  const bandClip = `inset(0px calc(${(trailingColumns * 100) / lastSemester}% + ${(trailingColumns * 2) / lastSemester}px) 0px calc(${(firstVisible * 100) / lastSemester}% + ${(firstVisible * 2) / lastSemester}px) round 0.5rem)`;

  return (
    <div className="relative z-10 flex origin-center items-center gap-0.5 rounded-10 bg-bg-white-0 p-1 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 max-[1100px]:min-w-0 max-[1100px]:flex-1">
      <div
        className="relative grid w-full gap-0.5"
        style={{ gridTemplateColumns: `repeat(${lastSemester}, minmax(0, 1fr))` }}
      >
        <div
          aria-hidden="true"
          data-semester-band=""
          style={{
            clipPath: bandClip,
            opacity: visible.length ? 1 : 0,
          }}
          className="pointer-events-none absolute inset-0 rounded-lg bg-primary-alpha-10 transition-[clip-path,opacity] duration-200 ease-out motion-reduce:transition-none"
        />
        {semesters.map((semester) => (
          <SemesterPill
            key={semester}
            semester={semester}
            active={visibleSemesters.has(Number(semester))}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </div>
  );
}

export function semesterShortcuts(lastSemester: number, onNavigate: (semester: number) => void) {
  return Object.fromEntries(
    Array.from({ length: Math.min(lastSemester, 8) }, (_, index) => [
      String(index + 1),
      { run: () => onNavigate(index + 1), description: "Go to semester {{v0}}" },
    ]),
  );
}

export function SemesterFilter({
  visible,
  onNavigate,
  lastSemester = 8,
}: {
  visible: number[];
  onNavigate: (semester: number) => void;
  lastSemester?: number;
}) {
  const { text } = useLocale();

  return (
    <nav
      className="flex min-w-0 items-center gap-2 max-[1100px]:w-full max-[1100px]:max-w-[360px]"
      aria-label={text("Semester navigation")}
    >
      <span className="relative z-0">
        <Typography as="span" variant="label">
          {text("Semester")}
        </Typography>
      </span>
      <SemesterTrack visible={visible} lastSemester={lastSemester} onNavigate={onNavigate} />
    </nav>
  );
}
