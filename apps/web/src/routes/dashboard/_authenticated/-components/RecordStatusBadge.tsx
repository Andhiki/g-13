import { Badge } from "@/ui/badge";

export function RecordStatusBadge({ deleted }: { deleted: boolean }) {
  return (
    <Badge.Root size="medium" variant={deleted ? "error" : "success"} className="shrink-0">
      {deleted ? "Deleted" : "Active"}
    </Badge.Root>
  );
}
