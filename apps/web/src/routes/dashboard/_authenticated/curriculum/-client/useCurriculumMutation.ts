import { useMutation, useQueryClient } from "@tanstack/react-query";
import { curriculumEditError } from "./curriculum-edit-error";
import { curriculumEditInvalidation } from "./queries";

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
