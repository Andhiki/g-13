import type { ServerIncident } from "@g13/domain/incidents";
import type { Incident } from "./capture";

/** Why an occurrence posts a new message instead of editing the current one. */
export type Notice = "new" | "regressed" | "growing";

/**
 * Whether this occurrence posts. The first failure of an episode posts as new
 * or regressed; 10, 100, 1,000, … post again so growth is not hidden in an edit.
 */
export function noticeFor({ occurrences, openedAt, firstSeenAt }: ServerIncident): Notice | null {
  if (occurrences === 1) return openedAt === firstSeenAt ? "new" : "regressed";
  let threshold = 10;
  while (threshold < occurrences) threshold *= 10;
  return threshold === occurrences ? "growing" : null;
}

/** A Discord webhook message: https://discord.com/developers/docs/resources/webhook#execute-webhook */
export type WebhookMessage = {
  content?: string;
  embeds: Array<{
    title: string;
    url: string;
    description: string;
    color: number;
    fields: Array<{ name: string; value: string; inline: boolean }>;
    footer: { text: string };
  }>;
  allowed_mentions: { parse: [] };
};

const worker = import.meta.env.MODE === "staging" ? "g-13-staging" : "g-13";
const logsUrl = `https://dash.cloudflare.com/?to=/:account/workers/services/view/${worker}/production/observability/logs`;

function headline(notice: Notice, occurrences: number): string {
  if (notice === "new") return "New 5xx";
  if (notice === "regressed") return "5xx is back after a quiet week";
  return `5xx reached ${occurrences} occurrences`;
}

/** A Discord timestamp, rendered in each reader's own time zone. */
function when(epochMs: number): string {
  return `<t:${Math.floor(epochMs / 1000)}:R>`;
}

/**
 * Keeps the diagnostic inside its code block: a stack line with ``` would close
 * it early, so a zero-width space (U+200B) goes after its first backtick.
 */
function codeBlock(text: string): string {
  const body = text.replaceAll("```", "`\u200b``").slice(0, 3_900);
  return `\`\`\`\n${body}\n\`\`\``;
}

/**
 * The embed for one incident. Mentions are disabled, so an error message that
 * says `@everyone` pings no one. Pass `notice` to post; omit it to edit, which
 * keeps the original headline.
 */
export function incidentMessage(
  row: ServerIncident,
  incident: Incident,
  notice?: Notice,
): WebhookMessage {
  const { error } = incident;
  return {
    ...(notice ? { content: headline(notice, row.occurrences) } : {}),
    embeds: [
      {
        title: `${incident.status} ${incident.method} ${incident.path}`,
        url: logsUrl,
        description: error
          ? codeBlock(error.stack || `${error.name}: ${error.message}`)
          : "No error was recorded for this response.",
        color: 0xe5484d,
        fields: [
          ...(error
            ? [
                {
                  name: "Error",
                  value: `${error.name}: ${error.message}`.slice(0, 1_024),
                  inline: false,
                },
              ]
            : []),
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
