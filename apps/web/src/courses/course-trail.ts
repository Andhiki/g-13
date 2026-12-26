import { useRouter } from "@tanstack/react-router";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** Set on entries added by opening a course: how many there are, and whose scroll they share. */
    courseTrail?: { depth: number; scrollKey: string | undefined };
  }
}

/**
 * Browser history for the course drawer. Opening a course adds an entry, so Back returns to the
 * course or the page before it, and closing the drawer leaves all of those entries at once.
 * A course that came with the page's own link has nothing to go back to, so it is replaced.
 */
export function useCourseTrail() {
  const router = useRouter();
  return {
    open(courseOpen: boolean) {
      const { courseTrail, __TSR_key } = router.history.location.state;
      if (courseOpen && !courseTrail) return { replace: true, state: {} };
      return {
        replace: false,
        state: {
          courseTrail: {
            depth: (courseTrail?.depth ?? 0) + 1,
            scrollKey: courseTrail ? courseTrail.scrollKey : __TSR_key,
          },
        },
      };
    },
    /** Returns false when there is no entry to go back to; the caller then clears the course. */
    close() {
      const { courseTrail } = router.history.location.state;
      if (!courseTrail) return false;
      router.history.go(-courseTrail.depth);
      return true;
    },
  };
}
