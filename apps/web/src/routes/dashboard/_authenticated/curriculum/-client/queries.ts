import { loadAdminCurriculum } from "@/server/curricula/handler";
import { adminQueryOptions } from "@/routes/dashboard/_authenticated/-client/admin-query";

/** Every query a curriculum edit changes: the dashboard's and the public catalog. */
export const curriculumEditInvalidation = {
  predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
    queryKey[0] === "admin" || queryKey[0] === "curricula",
};

export const adminCurriculumQuery = (curriculumId: string | null) =>
  adminQueryOptions(["admin", "curriculum", curriculumId] as const, () =>
    loadAdminCurriculum({ data: { curriculumId } }),
  );
