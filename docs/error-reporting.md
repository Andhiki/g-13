# Production error reporting

Every 5xx the Worker answers is reported to a maintainer-only Discord channel
within seconds. The Worker does it itself, after the response, in
`waitUntil`: there is no poller, no separate host, and no Cloudflare API token.
Workers Logs, traces, and Issues stay on as well.

## What happens on a 5xx

1. [`captureIncidents`](../apps/web/src/server/incidents/capture.ts) wraps every
   request. `runHandler` records a server function's undeclared failure, or a
   declared one that answers 5xx, together with the function it happened in, so
   a page whose loaders run in parallel names the one that failed. The alumni
   directory records its upstream outages, and Better Auth's log and error hooks
   record why a sign-in failed. An uncaught throw is caught and answered with a
   plain `500` and `Cache-Control: no-store`. A 4xx is ignored.
2. The 5xx becomes an incident: the error, plus the request, user, and visitor
   details listed under [What a report contains](#what-a-report-contains). It is
   logged once as a `server_error` event, so Workers Logs keeps it even if
   Discord or D1 is down.
3. [`reportIncident`](../apps/web/src/server/incidents/service.ts) fingerprints
   it, counts it in the `server_incidents` table, and tells Discord:

| Occurrence                                      | Discord                                         |
| ----------------------------------------------- | ----------------------------------------------- |
| First of a fingerprint                          | New message: **New 5xx**                        |
| First after more than 7 days without one        | New message: **5xx is back after a quiet week** |
| 10th, 100th, 1,000th, … since the episode began | New message: **5xx reached N occurrences**      |
| Any other                                       | Edits the latest message, at most once a minute |

The fingerprint covers the failing server function (or the method and route when
none failed), the error name, and the top three stack frames without line numbers
or bundle hashes. One broken function is therefore one incident on every page that
calls it, and a deploy does not restart its count. The status stands in when no
error was recorded.

The upsert is one statement, so two simultaneous failures of a new fingerprint
post one message. If an episode's first message cannot be posted, the next
occurrence posts it. An edit replaces the message's details with those of the latest failure. A D1
or Discord failure is logged and dropped; the visitor's response is never delayed
or changed.

Two cases differ from the status code:

- A page that reads `/api/curriculum` or `/api/alumni` through the `SELF` binding
  and gets a 5xx only logs its own. That endpoint's request posts the alert.
- A GitHub sign-in callback that fails on our side redirects to an error page, so
  it is reported as a `302`. The visitor's own errors, such as a denied consent or
  an expired attempt, are not reported.

Route templates come from the router's routes. The map in `capture.ts` is typed
against the generated route tree, so adding a route without listing it fails
typecheck. A server function call is reported as `/_serverFn/<function name>`,
because the ID in its URL changes with every build, or as
`/_serverFn/$serverFn` when it failed before its name was known. A path no route
serves is reported as `/$unmatched`.

## Set up

1. In Discord, create a channel only maintainers can see. Channel settings →
   Integrations → Webhooks → New Webhook, and copy its URL.
2. From `apps/web`, store it as a Worker secret. Never put it in the repository,
   a channel, or a pull request.

   ```sh
   bunx cf workers secrets update DISCORD_ERROR_WEBHOOK_URL --mode staging   # staging
   bunx cf workers secrets update DISCORD_ERROR_WEBHOOK_URL                  # production
   ```

3. The deploy workflows apply the `server_incidents` migration.

Without the secret, reporting is off and nothing is written to D1; the
`server_error` event is still logged. Local development and E2E leave it unset.

To rotate the webhook, create a new one, update the secret, then delete the old
webhook in Discord.

## What a report contains

A report carries enough of the failed request to reproduce it. That includes
personal data, on purpose. Workers Logs gets every value below, and Discord gets
the same ones with long values cut further to fit its message limits.

| Recorded        | Details                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------ |
| Error           | Name, message (≤ 2,048 characters), stack (≤ 8,192), and chain of causes (≤ 1,024)               |
| Request         | Method, route template, full URL with its query string, referer, `cf-ray`, and duration          |
| Worker version  | ID of the deployed version (Discord only; Workers Logs shows it on every event)                  |
| Server function | Name and source file                                                                             |
| Input           | First 1,024 characters of the server function's input, or of the request body when there is none |
| Response        | Status and the first 1,024 characters of the body                                                |
| Signed-in user  | ID, name, email, and role, when the request checked the session                                  |
| Visitor         | IP address, country, city, Cloudflare data center, and user agent                                |

Other values are recorded as sent, without masking, so an input can hold text a
visitor typed, such as a review.

A report leaves out:

- Values that do not help debugging: the `code` and `state` query parameters, the
  `turnstileToken` and `browserId` inputs, and the bound values of a failed query.
- Cookies, the `Authorization` header, and any other header the table doesn't cover.
- Request bodies declared larger than 32 KB, and image, audio, video, binary, and
  multipart form bodies.
- The raw body of a server function call, which is recorded as its parsed input.

The `server_incidents` table keeps none of the personal data. A row holds the
fingerprint, method, route template, status, error name, timestamps, count, and
Discord message ID.

## Privacy

Reports name real people, so keep the Discord channel and Workers Logs limited to
maintainers. Keep raw reports out of commits, pull requests, and issues: use the
fingerprint and a summary there. Mentions are disabled on every message, so an
error text containing `@everyone` pings no one.
