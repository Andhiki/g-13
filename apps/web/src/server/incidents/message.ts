import type { ServerIncident } from "@g13/domain/incidents";
import type { Incident, IncidentClient, IncidentUser } from "./capture";

/** Why an occurrence posts a new message instead of editing the current one. */
export type Notice = "new" | "regressed" | "growing";

/** The notice for an episode's first message. */
export function openingNotice({ openedAt, firstSeenAt }: ServerIncident): Notice {
  return openedAt === firstSeenAt ? "new" : "regressed";
}

/** The first failure of an episode posts, and so do the 10th, 100th, 1,000th, … */
export function noticeFor(row: ServerIncident): Notice | null {
  const { occurrences } = row;
  if (occurrences === 1) return openingNotice(row);
  let threshold = 10;
  while (threshold < occurrences) threshold *= 10;
  return threshold === occurrences ? "growing" : null;
}

type EmbedField = { name: string; value: string; inline: boolean };

/** https://discord.com/developers/docs/resources/webhook#execute-webhook */
export type WebhookMessage = {
  content?: string;
  embeds: {
    title: string;
    url: string;
    description?: string;
    color: number;
    fields: EmbedField[];
    footer: { text: string };
  }[];
  allowed_mentions: { parse: [] };
};

// Discord caps: title 256, field value 1,024, description 4,096, total embed 6,000.
const MAX_TITLE_LENGTH = 256;
const MAX_FIELD_LENGTH = 1024;
const MAX_INLINE_BLOCK_LENGTH = 512;
const MAX_DESCRIPTION_LENGTH = 3900;
const MAX_EMBED_TOTAL_LENGTH = 5900;

const worker = import.meta.env.MODE === "staging" ? "g-13-staging" : "g-13";
const logsUrl = `https://dash.cloudflare.com/?to=/:account/workers/services/view/${worker}/production/observability/logs`;

function headline(notice: Notice, occurrences: number): string {
  if (notice === "new") return "New 5xx";
  if (notice === "regressed") return "5xx is back after a quiet week";
  return `5xx reached ${occurrences} occurrences`;
}

/** Discord renders this in each reader's time zone. */
const when = (epochMs: number) => `<t:${Math.floor(epochMs / 1000)}:R>`;

function clamp(text: string, limit: number): string {
  return text.length <= limit ? text : `${text.slice(0, Math.max(0, limit - 1))}…`;
}

/** A zero-width space after the first backtick keeps a ``` in the payload from closing the block. */
function codeBlock(text: string, maxLength: number): string {
  const body = clamp(text.replaceAll("```", "`\u200b``"), Math.max(0, maxLength - 8));
  return `\`\`\`\n${body}\n\`\`\``;
}

const field = (name: string, value: string, inline = false): EmbedField => ({
  name,
  value: clamp(value, MAX_FIELD_LENGTH),
  inline,
});

const blockField = (name: string, value: string): EmbedField => ({
  name,
  value: codeBlock(value, MAX_INLINE_BLOCK_LENGTH),
  inline: false,
});

function formatErrorSummary(incident: Incident): string {
  const { error } = incident;
  if (error) {
    const head = error.message ? `${error.name}: ${error.message}` : error.name;
    return error.cause ? `${head}\nCaused by: ${error.cause}` : head;
  }
  if (incident.statusText) {
    return `HTTP ${incident.status} ${incident.statusText} (no exception recorded)`;
  }
  return "No error was recorded";
}

function formatUser(user: IncidentUser | null): string {
  if (!user) return "Anonymous";
  const identity =
    user.name && user.email ? `${user.name} <${user.email}>` : (user.email ?? user.name ?? user.id);
  const roleSuffix = user.role ? ` (${user.role})` : "";
  const idLine = user.name || user.email ? `\nID: \`${user.id}\`` : "";
  return `${identity}${roleSuffix}${idLine}`;
}

function formatClient(client: IncidentClient): string {
  const location = [client.city, client.country].filter(Boolean).join(", ");
  const base = [client.ip, location].filter(Boolean).join(" · ");
  if (client.colo) return base ? `${base} (${client.colo})` : client.colo;
  return base || "Unknown";
}

/**
 * Pass `notice` to post a new message. Without it the message is an edit: only
 * the embed changes, so the posted headline stays. Mentions are disabled.
 */
export function incidentMessage(
  row: ServerIncident,
  incident: Incident,
  version: string,
  notice?: Notice,
): WebhookMessage {
  const { error } = incident;
  const title = clamp(`${incident.status} ${incident.method} ${incident.path}`, MAX_TITLE_LENGTH);
  const footer = `${import.meta.env.MODE} · ${row.fingerprint}`;
  const descriptionSource = error?.stack || incident.responseBody || null;
  const responseInDescription = !error?.stack && Boolean(incident.responseBody);

  const fields = [
    field("Error", formatErrorSummary(incident)),
    field("URL", incident.url),
    incident.serverFn
      ? field("Server Fn", `\`${incident.serverFn.name}\` (\`${incident.serverFn.filename}\`)`)
      : null,
    incident.referer ? field("Referer", incident.referer) : null,
    field("User", formatUser(incident.user), true),
    field("Client", formatClient(incident.client), true),
    field("Duration", `${incident.durationMs}ms`, true),
    incident.client.userAgent ? field("User-Agent", incident.client.userAgent) : null,
    incident.input ? blockField("Input", incident.input) : null,
    incident.responseBody && !responseInDescription
      ? blockField("Response", incident.responseBody)
      : null,
    field("Occurrences", String(row.occurrences), true),
    field("Since", when(row.openedAt), true),
    field("Last seen", when(row.lastSeenAt), true),
    field("First seen", when(row.firstSeenAt), true),
    field("Ray ID", incident.rayId ?? "none", true),
    field("Worker version", version, true),
  ].filter((entry): entry is EmbedField => entry !== null);

  const usedChars =
    title.length +
    footer.length +
    fields.reduce((total, item) => total + item.name.length + item.value.length, 0);
  const descriptionBudget = Math.min(
    MAX_DESCRIPTION_LENGTH,
    Math.max(0, MAX_EMBED_TOTAL_LENGTH - usedChars),
  );
  const description =
    descriptionSource && descriptionBudget > 20
      ? codeBlock(descriptionSource, descriptionBudget)
      : undefined;

  return {
    ...(notice ? { content: headline(notice, row.occurrences) } : null),
    embeds: [
      {
        title,
        url: logsUrl,
        ...(description ? { description } : null),
        color: 0xe5_48_4d,
        fields,
        footer: { text: footer },
      },
    ],
    allowed_mentions: { parse: [] },
  };
}
