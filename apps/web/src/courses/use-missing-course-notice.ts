import { useEffect, useEffectEvent } from "react";
import { toast } from "@/ui/toast";
import { useLocale } from "@/useLocale";

/** Says that the course a link names does not exist, and drops it from the URL. */
export function useMissingCourseNotice(missing: boolean, dropCourse: () => void) {
  const { text } = useLocale();
  const notify = useEffectEvent(() => {
    toast(text("Course not found. The link may be old or mistyped."), {
      id: "course-not-found",
      duration: 8000,
    });
    dropCourse();
  });
  useEffect(() => {
    if (missing) notify();
  }, [missing]);
}
