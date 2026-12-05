/** Title, description, and their Open Graph twins for a public page. */
export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title },
      { property: "og:title", content: title },
      { name: "description", content: description },
      { property: "og:description", content: description },
    ],
  };
}
