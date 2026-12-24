import { Loading } from "@/ui/loading";

export function AlumniDirectoryLoading() {
  return (
    <main className="flex min-h-[calc(100dvh-var(--app-header-height))]">
      <Loading />
    </main>
  );
}
