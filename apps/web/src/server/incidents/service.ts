import { Clock, Effect } from "effect";
import { fingerprint } from "./capture";
import type { Incident } from "./capture";
import { incidentMessage, noticeFor } from "./message";
import { claimEdit, recordOccurrence, saveMessage } from "./repository";
import { ErrorWebhook } from "./webhook";

/** Counts a 5xx, then posts a new Discord message or edits the current one. */
export const reportIncident = Effect.fn("reportIncident")(function* (incident: Incident) {
  const webhook = yield* ErrorWebhook;
  if (!webhook.enabled()) return;
  const now = yield* Clock.currentTimeMillis;
  const key = fingerprint(incident);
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
