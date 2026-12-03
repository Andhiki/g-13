import { Clock, Effect } from "effect";
import { fingerprint, type Incident } from "./capture";
import { incidentMessage, noticeFor } from "./message";
import { claimEdit, recordOccurrence, saveMessage } from "./repository";
import { ErrorWebhook } from "./webhook";

/**
 * Counts a 5xx and tells the maintainer channel. The first failure of an
 * episode and every power of ten post a new message; anything else edits the
 * current one, at most once a minute.
 */
export const reportIncident = Effect.fn("reportIncident")(function* (incident: Incident) {
  const webhook = yield* ErrorWebhook;
  if (!webhook.enabled()) return;
  const now = yield* Clock.currentTimeMillis;
  const key = yield* Effect.promise(() => fingerprint(incident));
  const row = yield* recordOccurrence(key, incident, now);

  const notice = noticeFor(row);
  if (notice) {
    const messageId = yield* webhook.post(incidentMessage(row, incident, notice));
    if (messageId) yield* saveMessage(key, messageId, now);
    return;
  }
  const messageId = yield* claimEdit(key, now);
  if (messageId) yield* webhook.edit(messageId, incidentMessage(row, incident));
});
