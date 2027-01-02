import { loadAdminCurriculum } from "@/server/curricula/handler";
import { adminQueryOptions } from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminCurriculumQueryOptions = (curriculumId: string | null) =>
  adminQueryOptions(["admin", "curriculum", curriculumId] as const, () =>
    loadAdminCurriculum({ data: { curriculumId } }),
  );
