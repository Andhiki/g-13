import { queryOptions } from "@tanstack/react-query";
import type { CurriculumId } from "@g13/domain/curricula";
import { loadAdminCurriculum } from "@/server/curricula/handler";
import {
  ADMIN_STALE_TIME,
  adminRefetchOnFocus,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

/** Every query a curriculum edit changes: the dashboard's and the public catalog. */
export const curriculumEditInvalidation = {
  predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
    queryKey[0] === "admin" || queryKey[0] === "curricula",
};

export const adminCurriculumQuery = (curriculumId: CurriculumId | null) =>
  queryOptions({
    queryKey: ["admin", "curriculum", curriculumId],
    queryFn: () => loadAdminCurriculum({ data: { curriculumId } }),
    staleTime: ADMIN_STALE_TIME,
    refetchOnWindowFocus: adminRefetchOnFocus,
    retry: false,
  });
