# Production error reporting

Every 5xx the Worker answers is reported to a maintainer-only Discord channel
within seconds. The Worker does it itself, after the response, in
`waitUntil`: there is no poller, no separate host, and no Cloudflare API token.
Workers Logs, traces, and Issues stay on as well.

## What happens on a 5xx

1. [`captureIncidents`](../apps/web/src/server/incidents/capture.ts) wraps every
   request. A server function's undeclared failure is recorded into the
   request's scope by `runHandler`; an uncaught throw is caught and answered
   with a plain `500` and `Cache-Control: no-store`. A 4xx is ignored.
2. The 5xx becomes an incident: method, route template, status, `cf-ray`, and
   the error's name, message (≤ 2 KB), and stack (≤ 8 KB). It is logged once as
   a `server_error` event, so Workers Logs keeps it even if Discord or D1 is down.
3. [`reportIncident`](../apps/web/src/server/incidents/service.ts) fingerprints
   it (method, route, error name, top three stack frames without line numbers),
   counts it in the `server_incidents` table, and tells Discord:

| Occurrence                                      | Discord                                         |
| ----------------------------------------------- | ----------------------------------------------- |
| First of a fingerprint                          | New message: **New 5xx**                        |
| First after more than 7 days without one        | New message: **5xx is back after a quiet week** |
| 10th, 100th, 1,000th, … since the episode began | New message: **5xx reached N occurrences**      |
| Any other                                       | Edits the latest message, at most once a minute |

The upsert is one statement, so two simultaneous failures of a new fingerprint
post one message. A D1 or Discord failure is logged and dropped; the visitor's
response is never delayed or changed.

Route templates come from the router's routes. The map in `capture.ts` is typed
against the generated route tree, so adding a route without listing it fails
typecheck. A server function call is reported as `/_serverFn/$serverFn`, because its ID changes with every build. A path no route serves is reported as `/$unmatched`.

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

Without the secret, reporting is off and nothing is written to D1. Local
development and E2E leave it unset.

To rotate the webhook, create a new one, update the secret, then delete the old
webhook in Discord.

## Privacy

Headers, cookies, bodies, query strings, raw URLs, and user identifiers are
never recorded. A message or stack can still quote a value the failing code put
in it, so keep the channel private and keep raw diagnostics out of commits, pull
requests, and issues: use the fingerprint and a summary there. Mentions are
disabled on every message, so an error text containing `@everyone` pings no one.
