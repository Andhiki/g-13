export function resourceHost(url: string): string {
  return new URL(url).hostname;
}
