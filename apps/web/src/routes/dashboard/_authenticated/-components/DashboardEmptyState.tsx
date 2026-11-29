import type { ReactNode } from "react";
import { EmptyState } from "@/ui/empty-state";

export function DashboardEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid min-h-64 flex-1 place-items-center px-5">
      <EmptyState.Root>
        <EmptyState.Icon>{icon}</EmptyState.Icon>
        <EmptyState.Title>{title}</EmptyState.Title>
        {description && <EmptyState.Description>{description}</EmptyState.Description>}
        {action && <EmptyState.Actions>{action}</EmptyState.Actions>}
      </EmptyState.Root>
    </div>
  );
}
