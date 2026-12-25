import { useMutation, useQueryClient } from "@tanstack/react-query";
import { loadAdminCurriculum } from "@/server/curricula/handler";
import {
  adminQueryOptions,
  adminRefetchOnFocus,
} from "@/routes/dashboard/_authenticated/-client/admin-query";
import { curriculumEditError } from "./curriculum-edit-error";

/** Every query a curriculum edit changes: the dashboard's and the public catalog. */
export const curriculumEditInvalidation = {
  predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
    queryKey[0] === "admin" || queryKey[0] === "curricula",
};

export const adminCurriculumQuery = (curriculumId: string | null) =>
  adminQueryOptions(
    ["admin", "curriculum", curriculumId] as const,
    () => loadAdminCurriculum({ data: { curriculumId } }),
    { refetchOnWindowFocus: adminRefetchOnFocus },
  );

export function useCurriculumMutation<TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  fallbackError: string,
  onSuccess?: (data: TData) => void,
) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn,
    onSuccess: async (data) => {
      await queryClient.invalidateQueries(curriculumEditInvalidation);
      onSuccess?.(data);
    },
  });
  return {
    ...mutation,
    errorMessage: mutation.isError ? curriculumEditError(mutation.error, fallbackError) : undefined,
  };
}
