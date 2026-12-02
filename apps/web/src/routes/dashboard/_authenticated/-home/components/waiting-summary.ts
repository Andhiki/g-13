function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function waitingSummary(pendingReviews: number, accessRequests: number) {
  const parts = [
    pendingReviews > 0 && countLabel(pendingReviews, "review", "reviews"),
    accessRequests > 0 && countLabel(accessRequests, "access request", "access requests"),
  ].filter((part) => part !== false);
  if (parts.length === 0) return "Nothing is waiting for you.";
  const verb = parts.length === 1 && (pendingReviews || accessRequests) === 1 ? "is" : "are";
  return `${parts.join(" and ")} ${verb} waiting for you.`;
}
