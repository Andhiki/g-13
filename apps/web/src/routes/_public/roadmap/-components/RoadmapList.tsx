import { CourseList } from "@/courses/CourseList";
import type { CourseSection } from "@/courses/CourseTable";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";
import type { Roadmap } from "../-shared/planner";
import { roadmapSemesters } from "../-shared/semesters";

export function RoadmapList({
  plan,
  target,
  current,
  summary,
  selectedId,
  choose,
  navigation,
  onVisibleSemesters,
}: {
  plan: Roadmap;
  target: number;
  current?: number;
  summary: string;
  selectedId: string | null;
  choose: (id: string) => void;
  navigation: { semester: number } | null;
  onVisibleSemesters: (semesters: number[]) => void;
}) {
  const { text } = useLocale("roadmap");
  const sections = roadmapSemesters({ plan, target, current, text }).map(
    ({ semester, courses, activities, credits, suffix }): CourseSection => ({
      id: `semester-${semester}`,
      title: `Semester ${semester}`,
      kind: "planned",
      summary: text("{{v0}} credits", { v0: credits }).concat(suffix),
      courses: courses.map((item) => item.course),
      activities: activities.map((activity) => ({
        id: activity.id,
        title: text(activity.title),
        detail: text(activity.detail),
        credits: activity.semester === semester ? activity.recommendedCredits : 0,
        ...(activity.id === "graduation"
          ? { label: text("Milestone"), tone: "light" }
          : { label: text("Activity"), tone: "away" }),
      })),
    }),
  );
  return (
    <CourseList
      header={
        <div className="mb-8 max-[640px]:mb-6">
          <Typography as="h1" variant="title" color="strong" className="m-0">
            {text("Personal Roadmap")}
          </Typography>
          <Typography as="p" variant="paragraph" color="muted" className="mb-0 mt-2">
            {summary}
          </Typography>
        </div>
      }
      sections={sections}
      navigation={navigation}
      onVisibleSemesters={onVisibleSemesters}
      selectedId={selectedId}
      select={choose}
    />
  );
}
