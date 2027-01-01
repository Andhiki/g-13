import { useSyncExternalStore } from "react";
import { useLocale } from "@/useLocale";
import { Button } from "@/ui/button";
import { toast } from "@/ui/toast";
import { Typography } from "@/ui/typography";
import {
  parseStoredRoadmap,
  planKey,
  readStoredRoadmap,
  subscribeStoredRoadmap,
} from "../-client/roadmap-storage";
import type { RoadmapSearch } from "../-shared/search";

/** Offers to save a roadmap opened from a link, which is not the one saved on this device. */
export function RoadmapSave({ answers, save }: { answers: RoadmapSearch; save: () => void }) {
  const { text } = useLocale("roadmap");
  // Read here, not in the page: a page update during hydration makes React rebuild the whole roadmap.
  const stored = useSyncExternalStore(subscribeStoredRoadmap, readStoredRoadmap, () => undefined);
  if (stored === undefined) return null;
  const saved = parseStoredRoadmap(stored);
  if (saved && planKey(saved) === planKey(answers)) return null;
  return (
    <section
      aria-label={text("Save roadmap")}
      className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-16 z-10 flex max-[1100px]:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-[1100px]:left-3 min-[650px]:right-4 min-[650px]:justify-center"
    >
      <div className="pointer-events-auto flex h-10 items-center gap-3 rounded-10 bg-bg-white-0 pr-1 pl-3.5 text-text-strong-950 shadow-regular-md ring-1 ring-inset ring-stroke-soft-200">
        <Typography as="p" variant="label" className="m-0">
          {text("Not saved")}
        </Typography>
        <Button.Root
          variant="neutral"
          size="xsmall"
          onClick={() => {
            save();
            toast.success(text("Roadmap saved."));
          }}
        >
          {text(saved ? "Replace my roadmap" : "Save")}
        </Button.Root>
      </div>
    </section>
  );
}
