# Lecturer reviews: submission security and configuration

The lecturer directory (`/lecturers` and `/lecturers/$lecturerId`) accepts community
reviews without an account. Submissions use an hourly per-browser limit with a per-IP
backstop, [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/), and
server-side text moderation. These checks run through the `publishLecturerReview`
server function in [`handler.ts`](../apps/web/src/server/reviews/handler.ts);
the browser never calls Cloudflare Siteverify, OpenAI Moderations, or Groq directly.

## Submission flow

```
Browser (dialog on /lecturers/$lecturerId)
  │  field validation (shared schema)
  │  invisible Turnstile challenge → token
  ▼
publishLecturerReview (server function)
  │  verifyTurnstileToken(secret, token, remoteip)    ── rejected → 400 CAPTCHA_REJECTED
  │                                                    ── unavailable → 503 UNAVAILABLE
  │  validate lecturer/course references
  │  allowReviewAction(
  │    3 / browser / UTC hour,
  │    20 / IP / UTC hour backstop)                   ── fail → 429 "rate-limit"
  │  contact-detail check, OpenAI moderation, then local profanity
  │  when all clear: Qwen contextual moderation
  ▼
submitReview → D1 (pending if flagged, contextual, or unscorable)
```

The submission limit follows the browser, not the network. The browser sends the
random `lecturer-review-browser-id` UUID it already uses for likes; the server
HMACs it with `REVIEW_RATE_LIMIT_SECRET` before storing the counter. Visitors who
share a campus network, office NAT, or a mobile carrier's CGNAT therefore keep
their own quota. The per-IP ceiling bounds abuse from someone rotating browser
identifiers. When browser storage is unavailable, the IP keeps the strict
three-per-hour limit. Likes use separate buckets: 60 per browser per UTC hour with
a 300-per-IP backstop; when the browser identifier is absent, the stricter
60-per-IP quota applies. Likes never consume submission limits. The browser
identifier is a client-controlled hint, not an authenticated identity; Turnstile
remains the primary gate for every submission.

The strict no-browser like quota is a defensive rate-limit fallback. The public
like mutation still requires a browser identifier to persist and reload a
visitor's reaction, so the page disables likes when browser storage is unavailable.

Rate-limited submissions and likes return HTTP 429 with a `Retry-After` header
containing the number of seconds until the quota resets at the next UTC hour,
rounded up. The submission form and like error display the server's reset
timestamp in the visitor's local time and fall back to the browser clock if no
timestamp arrives.

The Worker checks the body and any chosen display name for URLs, bare domains,
email addresses, and Indonesian phone numbers. Messaging links such as `t.me`
and `wa.me` also match. A single contact detail places the review in Pending,
including legitimate course links that a moderator can approve. The local check
does not assess promotional intent or detect obfuscated links such as `example[.]com`.

If the local check is clear, the Worker sends the body and any chosen display name
to OpenAI's Moderations API with `omni-moderation-latest`. It omits the generated
`Anonymous` placeholder. Only flags for `harassment`, `harassment/threatening`,
`hate`, and `hate/threatening` place the review in Pending. Other category flags and the overall `flagged`
value are ignored. Provider errors,
timeouts, malformed responses, and missing API keys also send reviews to Pending.

After OpenAI clears a review, the Worker checks the body and chosen display name
for profanity. Whole-word matches go to Pending. The matcher uses the conservative
dictionary from [indonesian-badwords](https://github.com/drizki/indonesian-badwords),
which excludes common literal terms such as `anjing`. For English, it uses literal
spellings from general entries rated moderate or higher in
[@dsojevic/profanity-list](https://github.com/dsojevic/profanity-list).

Only when the contact-detail check, OpenAI, and profanity are all clear does the
Worker ask Groq's
`qwen/qwen3.8-27b` for contextual moderation. The review body and any chosen
display name go in one request as separate fields; the model returns strict JSON
with an independent `clear`, `flag`, or `uncertain` decision for each. A `flag`
or `uncertain` decision places the review in Pending with the `contextual`
reason. The request has a 5-second timeout and no retries. Missing or invalid
`GROQ_API_KEY`, timeouts, non-2xx responses, malformed JSON, and schema failures
fail closed: the review goes to Pending with the `unscorable` reason. Reviews
already held by captcha, references, rate limits, contact details, OpenAI, or
profanity never reach Groq.

When screening is clear, a review publishes immediately, whatever its ratings.
Low ratings are not held: a critical review is not spam. Pending reviews
stay out of public listings, ratings, and search aggregates until a moderator approves
them. Only Pending submissions notify admins and maintainers.

The server renders a lecturer page's name, courses, and averages, which come from
published reviews only. It leaves the reviews themselves, with their text and
display names, to a request from the browser, so they are not in the HTML that
crawlers and link previews read. A lecturer's page is sent with `no-store`: a review
that a moderator hides, or a lecturer that is removed, is gone on the next load.
A missing or removed lecturer answers 404.

The server also renders the directory at `/lecturers`, from `/api/lecturers`. Both are
cached at the edge under the `lecturers` tag, as is the sitemap. Every review
submission, moderation action, dashboard edit to a lecturer, and course rename purges
that tag. If a purge fails, each copy still expires after five minutes, so an old rating
can last ten at most. New code that changes a published review, a lecturer, or a course
name must go through `runAndPurge` with that tag.

The confirmation dialog tells the submitter when a review enters moderation.
The browser saves the random review ID in lecturer-specific local storage so
the submitter can see the pending card after a reload. The lookup requires at
least one submitted ID and returns only pending, undeleted reviews for the
requested lecturer. Pending cards are excluded from public counts, rating
averages, and likes. Once a review leaves the queue, the browser drops its
stored ID after the next successful lookup. When local storage is unavailable,
the submission still shows the confirmation dialog.

The Turnstile widget is **invisible** (`execution: "execute"`, `appearance: "interaction-only"`).
Nothing is shown for ordinary visitors; the challenge runs only when the form is
submitted, and the token is generated on demand. See
[`TurnstileField.tsx`](../apps/web/src/routes/_public/lecturers/-components/TurnstileField.tsx).

## Configuration

| Variable                   | Required                   | Meaning                                                                                                                                                                                                             |
| -------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REVIEW_RATE_LIMIT_SECRET` | yes                        | 32+ random characters. Server-only; HMACs the per-IP rate-limit key.                                                                                                                                                |
| `TURNSTILE_SITE_KEY`       | no                         | Public widget site key. Delivered to the browser through the `loadTurnstileSiteKey` server function, not the bundle.                                                                                                |
| `TURNSTILE_SECRET_KEY`     | no                         | Server-only Turnstile secret used by Siteverify. Never reaches the browser.                                                                                                                                         |
| `OPENAI_API_KEY`           | yes for staging/production | Server-only Moderations API key. If missing or invalid, reviews are held in Pending.                                                                                                                                |
| `GROQ_API_KEY`             | yes for staging/production | Server-only Groq key for Qwen contextual moderation. If missing or invalid, otherwise-publishable reviews are held in Pending.                                                                                      |
| `LANGFUSE_PUBLIC_KEY`      | no                         | Server-only Langfuse public key (`pk-lf-...`). Must be paired with `LANGFUSE_SECRET_KEY`; tracing is disabled otherwise.                                                                                            |
| `LANGFUSE_SECRET_KEY`      | no                         | Server-only Langfuse secret key (`sk-lf-...`). Must be paired with `LANGFUSE_PUBLIC_KEY`; tracing is disabled otherwise.                                                                                            |
| `LANGFUSE_BASE_URL`        | no                         | Optional Langfuse base URL (HTTPS, or localhost HTTP). Not a secret: a plain-text binding in `cloudflare.config.ts`, so the region is visible in config. Empty defaults to `https://cloud.langfuse.com` (EU Cloud). |

`packages/env` validates these values in `parseSubmissionEnvironment`. `REVIEW_RATE_LIMIT_SECRET`
must be present. The Turnstile keys are optional **but fail closed**: when
`TURNSTILE_SECRET_KEY` is empty, `verifyTurnstileToken` fails with
`CaptchaUnavailable` and every submission answers `503 UNAVAILABLE`. There is no "skip when unset" mode — to
accept reviews, both Turnstile keys must be configured together (a site key and secret
from the **same** widget).

Local development: copy [`apps/web/.env.example`](../apps/web/.env.example) to
`apps/web/.env`. It ships local-only placeholder secrets and Cloudflare's public
"always passes" Turnstile test keys; add moderation keys only to test moderation.

Production: set each value as a Worker secret from `apps/web`:

```sh
bunx cf workers secrets update REVIEW_RATE_LIMIT_SECRET
bunx cf workers secrets update TURNSTILE_SITE_KEY
bunx cf workers secrets update TURNSTILE_SECRET_KEY
bunx cf workers secrets update OPENAI_API_KEY
bunx cf workers secrets update GROQ_API_KEY
bunx cf workers secrets update LANGFUSE_PUBLIC_KEY
bunx cf workers secrets update LANGFUSE_SECRET_KEY
```

The bindings are declared in [`cloudflare.config.ts`](../apps/web/cloudflare.config.ts).
Set `OPENAI_API_KEY` and `GROQ_API_KEY` on staging and production before rollout.
Local E2E mode injects deterministic clear results and contacts neither OpenAI nor
Groq. A deployment without `GROQ_API_KEY` still accepts submissions, but every
review that would otherwise publish waits in Pending with the `unscorable` reason.

## Moderation tracing (Langfuse)

[`langfuse.ts`](../apps/web/src/server/reviews/langfuse.ts) optionally instruments
post-pre-check moderation runs via Langfuse's v4 OTLP endpoint
(`POST {LANGFUSE_BASE_URL}/api/public/otel/v1/traces` with Basic auth and
`x-langfuse-ingestion-version: 4`):

- **Quota preservation:** Tracing starts only after Turnstile verification,
  requester IP check, lecturer/course validation, and rate limiting pass.
- **Span hierarchy:** One parent span (`lecturer-review-moderation`) tagged with
  the environment (`production`, `staging`, or `development`) and outcome
  (`clear`, `flagged`, `blocked`, or `error`), plus an `omni-moderation`
  generation span (when Omni runs) and a `qwen` generation span (when Qwen runs,
  including model parameters and token `usageDetails`).
- **Async fail-open flushing:** Traces are dispatched synchronously to
  Cloudflare's `waitUntil(...)` with a 5-second timeout and swallowed errors,
  adding no latency and never breaking submissions.
- **Disabled when unconfigured:** Missing either key or configuring an invalid
  base URL disables tracing with zero network calls.
- **Retention & region:** Defaults to Langfuse EU Cloud (`https://cloud.langfuse.com`);
  the free Hobby tier provides 50,000 observations/month and 30-day data access.

## Fail-closed behavior

`verifyTurnstileToken` in
[`turnstile.ts`](../apps/web/src/server/reviews/turnstile.ts)
never lets a review through unverified. It separates two cases:

| Case                      | When                                                                                                                                                                  | Answer                                                                |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Cloudflare rejected token | The token is empty, or Siteverify answers `success: false` with only `missing-input-response`, `invalid-input-response` or `timeout-or-duplicate` (or no code)        | `400 CAPTCHA_REJECTED`, not logged                                    |
| We could not verify       | The secret is empty, Siteverify answers non-2xx, malformed JSON or any other error code (such as `invalid-input-secret`), or the request errors or exceeds 10 seconds | `503 UNAVAILABLE`, logged and reported as a [5xx](error-reporting.md) |

Turnstile tokens are single-use and expire after 300 seconds, so verification happens
on every submission; a stale token must be re-challenged. The client shows
"Complete the security check and try again." when no token is produced,
"Security verification failed. Please try again." when Cloudflare rejects the token,
and, when we could not verify, that the review was not sent and can be submitted again
in a few minutes. The draft stays in the form in every case.

Contextual moderation fails closed too. Qwen returns `clear` only for an explicit
clear decision on every present field. A `flag` or `uncertain` decision holds the
review with the `contextual` reason; a request, timeout, non-2xx, malformed JSON,
schema, or missing-key failure holds it with the `unscorable` reason. Submission
itself never fails because Groq is unavailable.

## Dependency failure logs

Each failure below writes one `dependency_failure` line to Workers Logs with the
`dependency`, a `reason`, and the `httpStatus` when it is known. A line never
holds review text, tokens, or IP addresses.

| `dependency`    | Logged when                                                                  | Effect                                                        |
| --------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `turnstile`     | A token could not be verified                                                | The submission answers 503                                    |
| `openai`        | The key is missing, or the request or its response failed                    | The review waits in Pending as `unscorable`                   |
| `groq`          | The key is missing, or the request or its response failed                    | The review waits in Pending as `unscorable`                   |
| `notifications` | A notification could not be stored, for a review, a sign-up or a role change | The work it announces is saved; nobody is notified            |
| `edge-cache`    | Purging a cache `tag` after a dashboard edit failed twice                    | The edit is saved; visitors see it when the edge copy expires |

Only `turnstile` also reaches Discord, because only it answers a 5xx. That report
includes the visitor's IP address and the start of the submitted input, so review
text and sometimes the token; see [error reporting](error-reporting.md).

## Deployment and domains

Turnstile has two independent requirements that are easy to confuse:

1. **The widget authorises the visible hostname.** In the Turnstile dashboard, a
   widget's _Hostname Management_ list must include every hostname the app is served
   from (root domains also cover their subdomains). The widget used here already lists
   `omahti.com`, `andhiki.tech`, `andhikiandre.workers.dev`, `localhost`, and
   `127.0.0.1`.
2. **The secret must live in the worker that runs verification.** Siteverify runs in
   the worker that executes the server function, so `TURNSTILE_SECRET_KEY` must be set
   on _that_ worker.

Because of (2), a deployment that only **proxies** requests to another worker does not
verify anything itself: the secret belongs on the origin worker that serves the app,
not on the proxy. For example, if `csugm.omahti.com` is a Cloudflare Worker that just
forwards `fetch(request)` to `csugm.andhiki.tech`, then verification happens on the
`csugm.andhiki.tech` worker, and `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` are set
there. The widget still works on both domains as long as its hostname list covers both.

`TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are always a matched pair from one
widget; mixing a site key from one widget with a secret from another fails verification.

## Testing

Cloudflare publishes dummy keys that work on any hostname, including `localhost`
(see [Turnstile testing](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)):

| Site key                   | Secret key                            | Result                          |
| -------------------------- | ------------------------------------- | ------------------------------- |
| `1x00000000000000000000BB` | `1x0000000000000000000000000000000AA` | Invisible widget, always passes |
| `2x00000000000000000000BB` | `2x0000000000000000000000000000000AA` | Invisible widget, always fails  |

Use the "always passes" pair for local UI work and the "always fails" pair to exercise
the rejection path. Production keys reject dummy tokens and vice versa.

## Privacy

Invisible mode requires referencing Cloudflare's
[Turnstile Privacy Addendum](https://www.cloudflare.com/trust-hub/privacy-and-compliance/)
in the app's own privacy policy. The server passes the visitor's `CF-Connecting-IP` to
Siteverify as `remoteip`. The hourly IP quotas for submissions and likes group IPv6
addresses by their `/64` network, so rotating privacy addresses within a network
share a quota. IPv4 and IPv4-mapped IPv6 addresses use the same IPv4 quota.
Rate-limit identities and the submission browser identifier are HMAC'd before
storage. Raw IPs are not stored in review records
(see `packages/db/README.md`).

OpenAI and Groq receive only the review body and a chosen display name. When
Langfuse tracing is configured, post-pre-check moderation traces send the
screened text and model request/response payloads to Langfuse with emails, phone
numbers, IP addresses, auth headers, and API keys redacted. Traces never include
the ratings. Review, lecturer, and course IDs,
requester IP addresses, browser IDs, and Turnstile tokens are never included in
moderation requests or traces.

## Verifying a change

```sh
bun run build:packages
bun run check
bun run build
bun run dev
```

## Evaluating contextual moderation

The local synthetic evaluation is separate from the live submission flow. It
compares the existing exact profanity dictionary with a small explicit typo and
abbreviation list. It also reports per-field metrics for Qwen when a live run is
requested. The held-out Indonesian, English, and mixed-language fixtures are
synthetic and cover wordless attacks, misspellings, abbreviations, academic or
literal usage, reported speech, ordinary criticism, and missing chosen names.

Run local checks without credentials or network access:

```sh
bun run --cwd apps/web evaluate:moderation
```

To send each synthetic review and its optional chosen display name as separate
fields in one Groq request, first set `GROQ_API_KEY` in the shell, then run:

```sh
bun run --cwd apps/web evaluate:moderation -- --live
```

The JSON report separates model uncertainty, request failures, schema or
validation failures, and local matcher results for each field. It does not save
raw provider responses. A local-only run does not establish Groq model behavior;
a live Groq evaluation must be recorded and reviewed before rollout. The
evaluation and the submission path share `classifyWithGroq` in
[`contextual.ts`](../apps/web/src/server/reviews/contextual.ts);
the evaluation keeps the pilot's 10-second timeout while submissions use 5
seconds.

Open a lecturer detail page, submit a review, and confirm it is stored. Then set
`TURNSTILE_SECRET_KEY` to the "always fails" secret and confirm the submission is
rejected with the security message, then to blank and confirm it answers 503 and keeps
the draft. Automated tests cover token
verification in
[`turnstile.test.ts`](../apps/web/src/server/reviews/turnstile.test.ts)
and the rate limit in `service.test.ts`; the widget itself is verified manually.
