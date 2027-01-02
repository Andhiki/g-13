/** Structured content for `/privacy`, keyed by English strings in the `privacy` i18n namespace. */

export const PRIVACY_EFFECTIVE_DATE_KEY = "25 December 2026";
export const PRIVACY_VERSION = "1.0";

export const TURNSTILE_PRIVACY_ADDENDUM_URL =
  "https://www.cloudflare.com/trust-hub/privacy-and-compliance/";
export const SECURITY_POLICY_URL = "https://github.com/Andhiki/g-13/blob/main/SECURITY.md";
export const SECURITY_ADVISORIES_URL = "https://github.com/Andhiki/g-13/security/advisories/new";
export const GITHUB_ISSUES_URL = "https://github.com/Andhiki/g-13/issues";

export const privacySections = [
  { id: "overview", title: "Overview" },
  { id: "services", title: "Services and data processed" },
  { id: "reviews-hashing", title: "Rate-limit hashing vs. review likes" },
  { id: "storage", title: "Cookies and browser storage" },
  { id: "retention", title: "Retention and deletion" },
  { id: "contact", title: "Contact and requests" },
] as const;

export const serviceDisclosures = [
  {
    name: "Cloudflare Workers, D1 & Observability",
    description:
      "Hosts the site, caches public pages at the edge, stores application data in Cloudflare D1 (curricula, courses, lecturers, reviews, review likes, rate-limit hashes, announcements, learning resources, accounts/sessions, notifications, and 5xx incident counters), and persists Worker request logs, traces, and issues for debugging.",
  },
  {
    name: "Cloudflare Web Analytics",
    description:
      "A cookieless beacon loaded after the page becomes idle on deployed non-local hosts to measure aggregate page visits without cookies or personal profiles. It is currently kept as-is while future analytics changes are tracked in GitHub issue #121.",
  },
  {
    name: "Cloudflare Turnstile",
    description:
      "An invisible anti-abuse check that runs only when you submit a lecturer review. Your IP address (from CF-Connecting-IP) is sent to Cloudflare Siteverify as remoteip to validate the single-use token (valid for 300 seconds). Use of Turnstile is covered by the",
    link: {
      label: "Cloudflare Turnstile Privacy Addendum",
      href: TURNSTILE_PRIVACY_ADDENDUM_URL,
    },
  },
  {
    name: "GitHub OAuth (sign-in only)",
    description:
      "Used only to sign in to the moderation and admin dashboard (/dashboard). Password login is disabled. We store your GitHub profile name, email, email verification status, avatar URL, and assigned role. OAuth tokens are encrypted at rest, account linking is disabled, and session records do not store IP addresses or user agents.",
  },
  {
    name: "OpenAI Moderations",
    description:
      "Checks submitted lecturer review text and any chosen display name (the default Anonymous label is omitted) using omni-moderation-latest after local contact-detail screening. Only harassment and hate category flags hold a review. Ratings, review/lecturer/course IDs, IP addresses, browser IDs, and Turnstile tokens are never sent.",
  },
  {
    name: "Groq contextual moderation",
    description:
      "Runs only when contact-detail, OpenAI, and local profanity checks pass and all three ratings are at least 3. Sends the review body and any chosen display name as separate fields in one request to qwen/qwen3.8-27b for contextual abuse screening. Ratings, review/lecturer/course IDs, IP addresses, browser IDs, and Turnstile tokens are never sent.",
  },
  {
    name: "Langfuse (optional moderation tracing)",
    description:
      "Disabled with zero network calls unless credentials and a valid base URL are configured. When enabled, post-pre-check moderation runs emit asynchronous, fail-open OTLP traces to the configured Langfuse instance (default: EU Cloud, cloud.langfuse.com) with emails, phone numbers, IP addresses, auth headers, and API keys redacted. Ratings, review/lecturer/course IDs, requester IPs, browser IDs, and Turnstile tokens are never included.",
  },
  {
    name: "Discord error alerts (optional)",
    description:
      "Disabled unless a webhook URL is configured. When enabled, HTTP 5xx server errors send diagnostic alerts to a maintainer Discord channel with route, status, error details, request URL, referer, User-Agent, client IP and approximate Cloudflare location, Ray ID, truncated input/response snippets, and signed-in user info if the error occurred on an authenticated request.",
  },
  {
    name: "Strapi alumni directory",
    description:
      "Public alumni profiles (marked public upstream) are fetched server-side from strapi.kagamailkomp.id when configured. Visitor IP addresses, cookies, and browser data are not sent to Strapi.",
  },
] as const satisfies readonly {
  name: string;
  description: string;
  link?: { label: string; href: string };
}[];

export const cookieEntries = [
  {
    key: "g13-language",
    purpose:
      "Stores your selected language (id or en) for server-rendered and client-rendered pages.",
    lifetime: "1 year (SameSite=Lax, Path=/)",
  },
  {
    key: "better-auth.session_token",
    purpose:
      "Dashboard session cookie set by Better Auth after GitHub OAuth sign-in. IP address and user agent are stripped from database session records.",
    lifetime: "7 days, refreshed daily while active (HttpOnly, SameSite=Lax, Secure on HTTPS)",
  },
  {
    key: "better-auth.state",
    purpose:
      "Temporary OAuth state and CSRF protection cookie set by Better Auth during GitHub sign-in.",
    lifetime: "Short-lived during OAuth sign-in (HttpOnly, SameSite=Lax, Secure on HTTPS)",
  },
  {
    key: "g13-auth-origin",
    purpose:
      "Remembers the browser-facing origin when OAuth sign-in starts on a proxy domain so the callback returns to the same host.",
    lifetime:
      "Up to 10 minutes; cleared on callback (Path=/api/auth, HttpOnly, SameSite=Lax, Secure on HTTPS)",
  },
] as const;

export const localStorageEntries = [
  {
    key: "curriculum-theme",
    purpose:
      "Stores your light, dark, or system color mode (kept under the legacy key so existing choices carry over).",
    lifetime: "Until cleared by you",
  },
  {
    key: "g13-theme-light",
    purpose: "Stores the selected accent theme for light mode (omahti or himakom).",
    lifetime: "Until cleared by you",
  },
  {
    key: "g13-theme-dark",
    purpose: "Stores the selected accent theme for dark mode (omahti or himakom).",
    lifetime: "Until cleared by you",
  },
  {
    key: "g13-blur",
    purpose: "Stores your background blur preference (on or off).",
    lifetime: "Until cleared by you",
  },
  {
    key: "g13-cursor",
    purpose: "Stores your pointer cursor preference (default or pointer).",
    lifetime: "Until cleared by you",
  },
  {
    key: "g13-dismissed-announcements",
    purpose:
      "Stores timestamps for dismissed announcement banners so they stay hidden briefly across reloads.",
    lifetime: "Entries expire after 5 minutes",
  },
  {
    key: "g13-star-nudge",
    purpose:
      "Stores whether you acted on the GitHub star prompt, unique course IDs viewed (up to the 5-course threshold), and when the prompt was last shown.",
    lifetime: "Until cleared by you (1-hour display cooldown)",
  },
  {
    key: "cs-courses:roadmap",
    purpose:
      "Saves your personal roadmap quiz answers locally. Active roadmap choices are also encoded in the /roadmap URL query string (for example kurikulum, minat, iup, paparan, magang, durasi, lulus, semesterPaparan, ganti, semester, selesai, pindah, batas, langkah, hasil) so links can be shared.",
    lifetime: "Until cleared or reset when no curriculum is selected",
  },
  {
    key: "cs-courses:puzzle",
    purpose:
      "Saves the day's puzzle number and the courses you guessed on /tebak, so a reload continues the same game.",
    lifetime: "Replaced when you play the next day's puzzle",
  },
  {
    key: "lecturer-review-browser-id",
    purpose:
      "Random UUID generated in your browser for remembering liked reviews and per-browser hourly rate limits on review submissions and likes. Never linked to an account, name, email, or IP.",
    lifetime: "Until cleared by you",
  },
  {
    key: "lecturer-pending-reviews:<lecturerId>",
    purpose:
      "Random UUIDs of your reviews that are still awaiting moderation for a specific lecturer, so your pending card remains visible after reload.",
    lifetime: "Removed once a lookup shows the review left the pending queue",
  },
] as const;

export const sessionStorageEntries = [
  {
    key: "tsr-scroll-restoration-v1_3",
    purpose:
      "Remembers scroll positions so going back or reloading returns you to the same place on the page.",
    lifetime: "Until you close the tab",
  },
  {
    key: "tanstack_router_reload:<error>",
    purpose:
      "Records that a page was reloaded once after part of it failed to load, so it does not keep reloading.",
    lifetime: "Until you close the tab",
  },
  {
    key: "lecturer-review-draft:<lecturerId>",
    purpose:
      "Your unfinished review for a specific lecturer (course, term, ratings, text, and any display name you typed), so it survives a reload or going back. It is not sent anywhere until you submit.",
    lifetime: "Removed when you submit the review or close the tab",
  },
] as const;

export const retentionEntries = [
  {
    item: "Moderator notifications",
    rule: "A scheduled daily job at 03:00 UTC deletes notifications and orphaned notification events older than 90 days.",
  },
  {
    item: "Rate-limit counters",
    rule: "Review and like limits run on 1-hour UTC windows; auth limits run on 60-second windows. Expired rows are deleted on the next rate-limit check.",
  },
  {
    item: "Lecturer reviews and likes",
    rule: "Kept until moderated (hidden or soft-deleted) or removed by a maintainer. A lecturer's own page is served with Cache-Control: no-store, so hidden or removed reviews disappear on the next page load. The lecturer list is cached without review text; the cache is cleared when a review changes and expires within 10 minutes otherwise.",
  },
  {
    item: "Auth sessions and cookies",
    rule: "Dashboard sessions expire after 7 days (refreshed daily while active). The g13-auth-origin cookie expires in 10 minutes or immediately on OAuth callback. The g13-language cookie lasts 1 year.",
  },
  {
    item: "Server incident counters",
    rule: "Aggregated 5xx incident records are kept in D1 to deduplicate alerts (episodes reopen after 7 quiet days). No automatic deletion schedule is currently configured.",
  },
  {
    item: "Optional moderation traces",
    rule: "When Langfuse tracing is configured, retention follows the configured Langfuse instance (the default EU Cloud free Hobby tier retains data for 30 days).",
  },
  {
    item: "Browser storage",
    rule: "You can remove cookies, localStorage, and sessionStorage entries at any time through your browser settings.",
  },
] as const;
