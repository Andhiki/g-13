import type { ServerIncident } from "@g13/domain/incidents";
import type { Incident } from "./capture";

/** Why an occurrence posts a new message instead of editing the current one. */
export type Notice = "new" | "regressed" | "growing";

/** The first failure of an episode posts, and so do the 10th, 100th, 1,000th, … */
export function noticeFor({ occurrences, openedAt, firstSeenAt }: ServerIncident): Notice | null {
  if (occurrences === 1) return openedAt === firstSeenAt ? "new" : "regressed";
  let threshold = 10;
  while (threshold < occurrences) threshold *= 10;
  return threshold === occurrences ? "growing" : null;
}

/** https://discord.com/developers/docs/resources/webhook#execute-webhook */
export type WebhookMessage = {
  content?: string;
  embeds: Array<{
    title: string;
    url: string;
    description?: string;
    color: number;
    fields: Array<{ name: string; value: string; inline: boolean }>;
    footer: { text: string };
  }>;
  allowed_mentions: { parse: [] };
};

// Discord caps an embed field value at 1,024 characters and a description at
// 4,096; the code block takes the rest of the description budget.
const MAX_FIELD_LENGTH = 1_024;
const MAX_CODE_BLOCK_LENGTH = 3_900;

const worker = import.meta.env.MODE === "staging" ? "g-13-staging" : "g-13";
const logsUrl = `https://dash.cloudflare.com/?to=/:account/workers/services/view/${worker}/production/observability/logs`;

function headline(notice: Notice, occurrences: number): string {
  if (notice === "new") return "New 5xx";
  if (notice === "regressed") return "5xx is back after a quiet week";
  return `5xx reached ${occurrences} occurrences`;
}

/** Discord renders this in each reader's time zone. */
function when(epochMs: number): string {
  return `<t:${Math.floor(epochMs / 1000)}:R>`;
}

/** A zero-width space after the first backtick keeps a ``` in the stack from closing the block. */
function codeBlock(text: string): string {
  const body = text.replaceAll("```", "`\u200b``").slice(0, MAX_CODE_BLOCK_LENGTH);
  return `\`\`\`\n${body}\n\`\`\``;
}

/**
 * Pass `notice` to post a new message. Without it the message is an edit: only
 * the embed changes, so the posted headline stays. Mentions are disabled.
 */
export function incidentMessage(
  row: ServerIncident,
  incident: Incident,
  notice?: Notice,
): WebhookMessage {
  const { error } = incident;
  const summary = error ? `${error.name}: ${error.message}` : "No error was recorded";
  return {
    ...(notice ? { content: headline(notice, row.occurrences) } : {}),
    embeds: [
      {
        title: `${incident.status} ${incident.method} ${incident.path}`,
        url: logsUrl,
        ...(error?.stack ? { description: codeBlock(error.stack) } : {}),
        color: 0xe5484d,
        fields: [
          { name: "Error", value: summary.slice(0, MAX_FIELD_LENGTH), inline: false },
          { name: "Occurrences", value: String(row.occurrences), inline: true },
          { name: "Since", value: when(row.openedAt), inline: true },
          { name: "Last seen", value: when(row.lastSeenAt), inline: true },
          { name: "First seen", value: when(row.firstSeenAt), inline: true },
          { name: "Ray ID", value: incident.rayId ?? "none", inline: true },
        ],
        footer: { text: `${import.meta.env.MODE} · ${row.fingerprint}` },
      },
    ],
    allowed_mentions: { parse: [] },
  };
}
