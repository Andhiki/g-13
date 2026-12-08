import { Typography } from "../ui/typography";
import { useLocale } from "../useLocale";
export function SemesterIndicator({ label }: { label: string }) {
  const { text } = useLocale();
  const match = /^Semester ([1-8])$/.exec(label);
  if (!match)
    return (
      <Typography variant="label" color="strong" className="m-0 mt-2">
        {text(label)}
      </Typography>
    );
  const recommended = Number(match[1]);

  return (
    <div role="img" aria-label={text("recommendedSemester", { semester: recommended })}>
      <Typography as="p" variant="caption" color="muted" className="m-0 mb-2" aria-hidden="true">
        {text("Semester")} {recommended}
      </Typography>
      <div
        aria-hidden="true"
        className="relative grid grid-cols-8 before:absolute before:inset-x-[6.25%] before:top-[4.5px] before:h-px before:bg-stroke-sub-300"
      >
        {Array.from({ length: 8 }, (_, index) => {
          const semester = index + 1;
          const selected = semester === recommended;
          return (
            <div key={semester} className="relative flex flex-col items-center gap-1.5">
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
