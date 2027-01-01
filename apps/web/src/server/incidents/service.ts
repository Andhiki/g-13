import { Clock, Effect } from "effect";
import { fingerprint } from "./capture";
import type { Incident } from "./capture";
import { incidentMessage, noticeFor, openingNotice } from "./message";
import { claimMessage, recordOccurrence, releaseMessage, saveMessage } from "./repository";
import { ErrorWebhook } from "./webhook";

/** Counts a 5xx, then posts a new Discord message or edits the current one. */
export const reportIncident = Effect.fn("reportIncident")(function* (incident: Incident) {
  const webhook = yield* ErrorWebhook;
  if (!webhook.enabled()) return;
  const now = yield* Clock.currentTimeMillis;
  const key = fingerprint(incident);
  const row = yield* recordOccurrence(key, incident, now);

  let notice = noticeFor(row);
  if (!notice) {
    const claimed = yield* claimMessage(key, now);
    if (!claimed) return;
    if (claimed.messageId) {
      yield* webhook.edit(claimed.messageId, incidentMessage(row, incident, webhook.version));
      return;
    }
    notice = openingNotice(row);
  }
  const messageId = yield* webhook.post(incidentMessage(row, incident, webhook.version, notice));
  yield* messageId ? saveMessage(key, messageId, now) : releaseMessage(key, now);
});
