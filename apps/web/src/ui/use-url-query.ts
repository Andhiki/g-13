import { useEffect, useState } from "react";

/**
 * Text typed into a page's search field. The list filters on what is typed; the URL follows
 * shortly after, so a search survives leaving the page, a reload, and sharing the link.
 */
export function useUrlQuery(
  pathname: string,
  urlQuery: string,
  updateUrl: (query: string | undefined) => void,
) {
  const [query, setQuery] = useState(urlQuery);
  const [syncedUrlQuery, setSyncedUrlQuery] = useState(urlQuery);
  const nextUrlQuery = query.trim();

  // The URL can change without typing, such as the header link that drops the query.
  if (syncedUrlQuery !== urlQuery) {
    setSyncedUrlQuery(urlQuery);
    if (nextUrlQuery !== urlQuery) setQuery(urlQuery);
  }

  useEffect(() => {
    if (nextUrlQuery === urlQuery) return;
    const timer = setTimeout(() => {
      // A fast click onto another page can fire before the component unmounts;
      // avoid replacing that page's URL with this one's search.
      if (window.location.pathname.replace(/\/+$/, "") !== pathname) return;
      updateUrl(nextUrlQuery || undefined);
    }, 200);
    return () => clearTimeout(timer);
  }, [updateUrl, pathname, nextUrlQuery, urlQuery]);

  return [query, setQuery] as const;
}
