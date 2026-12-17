import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { parseAlumniDirectory } from "@/server/alumni/directory";
import type { AlumniDirectoryData } from "@/server/alumni/directory";

export type AlumniDirectoryState =
  | { status: "loading" }
  | { status: "ready"; data: AlumniDirectoryData }
  | { status: "unavailable" };

async function fetchAlumniDirectory(signal: AbortSignal): Promise<AlumniDirectoryData> {
  const response = await fetch("/api/alumni", { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(String(response.status));
  const data = parseAlumniDirectory(await response.json());
  if (!data) throw new Error("Invalid directory data");
  return data;
}

// Initial data comes from the server loader; retries use the cached API route.
export function useAlumniDirectory(
  initialData: AlumniDirectoryData | null,
): AlumniDirectoryState & { reload: () => void } {
  const [attempt, setAttempt] = useState(0);
  const retry = useQuery({
    queryKey: ["alumni-directory", attempt],
    queryFn: ({ signal }) => fetchAlumniDirectory(signal),
    enabled: attempt > 0,
    retry: false,
    staleTime: Infinity,
  });
  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  if (attempt === 0)
    return initialData
      ? { status: "ready", data: initialData, reload }
      : { status: "unavailable", reload };
  if (retry.isPending) return { status: "loading", reload };
  if (retry.isError) return { status: "unavailable", reload };
  return { status: "ready", data: retry.data, reload };
}
