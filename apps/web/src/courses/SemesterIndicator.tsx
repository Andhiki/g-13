import { Typography } from "../ui/typography";
import { useLocale } from "../useLocale";

const SEMESTER_COUNT = 8;

export function SemesterIndicator({
  label,
  semesters,
}: {
  label: string;
  semesters: readonly number[];
}) {
  const { text } = useLocale();
  if (semesters.length === 0) {
    return (
      <Typography variant="label" color="strong" className="m-0 mt-2">
        {text(label)}
      </Typography>
    );
  }
  const recommended = new Set(semesters);
  const anchor = semesters[0];
  const semesterText = semesters.join(" / ");

  return (
    <div role="img" aria-label={text("recommendedSemester", { semester: semesterText })}>
      <div
        aria-hidden="true"
        className="relative mt-3 grid grid-cols-8 pt-10 before:absolute before:inset-x-[6.25%] before:top-[45px] before:h-px before:bg-stroke-sub-300"
      >
        {Array.from({ length: SEMESTER_COUNT }, (_, index) => {
          const semester = index + 1;
          const selected = recommended.has(semester);
          return (
            <div key={semester} className="relative flex flex-col items-center gap-3">
              {semester === anchor && (
                <>
                  <Typography
                    as="span"
                    variant="labelSmall"
                    className={`absolute -top-10 whitespace-nowrap rounded-sm bg-bg-strong-950 px-2 py-1 text-text-white-0 ${index === 0 ? "left-0" : index === SEMESTER_COUNT - 1 ? "right-0" : "left-1/2 -translate-x-1/2"}`}
                  >
                    {text("Semester")} {semesterText}
                  </Typography>
                  <span className="absolute -top-5 size-2 rotate-45 bg-bg-strong-950" />
                </>
              )}
              <span
                className={`relative size-[10px] rounded-full border-2 ${selected ? "border-bg-strong-950 bg-bg-strong-950" : "border-stroke-sub-300 bg-bg-white-0"}`}
              />
              <Typography
                as="span"
                variant="labelSmall"
                className={`tabular-nums ${selected ? "text-text-strong-950" : "text-text-sub-600"}`}
              >
                {semester}
              </Typography>
            </div>
          );
        })}
      </div>
    </div>
  );
}
