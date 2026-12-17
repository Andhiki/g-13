import type { ServerIncident } from "@g13/domain/incidents";
import type { Incident, IncidentClient, IncidentUser } from "./capture";

/** Why an occurrence posts a new message instead of editing the current one. */
export type Notice = "new" | "regressed" | "growing";

/** The first failure of an episode posts, and so do the 10th, 100th, 1,000th, … */
export function noticeFor({ occurrences, openedAt, firstSeenAt }: ServerIncident): Notice | null {
  if (occurrences === 1) return openedAt === firstSeenAt ? "new" : "regressed";
  let threshold = 10;
  while (threshold < occurrences) threshold *= 10;
  return threshold === occurrences ? "growing" : null;
}

type EmbedField = { name: string; value: string; inline: boolean };

/** https://discord.com/developers/docs/resources/webhook#execute-webhook */
export type WebhookMessage = {
  content?: string;
  embeds: Array<{
    title: string;
    url: string;
    description?: string;
    color: number;
    fields: Array<EmbedField>;
    footer: { text: string };
  }>;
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
function when(epochMs: number): string {
  return `<t:${Math.floor(epochMs / 1000)}:R>`;
}

function clamp(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const suffix = "…";
  return text.slice(0, Math.max(0, limit - suffix.length)) + suffix;
}

/** A zero-width space after the first backtick keeps a ``` in the payload from closing the block. */
function codeBlock(text: string, maxLength: number): string {
  const wrapperLength = 8; // "```\n" + "\n```"
  const bodyLimit = Math.max(0, maxLength - wrapperLength);
  const body = clamp(text.replaceAll("```", "`\u200b``"), bodyLimit);
  return `\`\`\`\n${body}\n\`\`\``;
}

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
  const parts: string[] = [];
  if (client.ip) parts.push(client.ip);
  const location = [client.city, client.country].filter(Boolean).join(", ");
  if (location) parts.push(location);
  const base = parts.join(" · ");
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
  notice?: Notice,
): WebhookMessage {
  const { error } = incident;
  const title = clamp(`${incident.status} ${incident.method} ${incident.path}`, MAX_TITLE_LENGTH);
  const footer = `${import.meta.env.MODE} · ${row.fingerprint}`;
  const descriptionSource = error?.stack || incident.responseBody || null;
  const responseInDescription = !error?.stack && Boolean(incident.responseBody);

  const fields: EmbedField[] = [
    { name: "Error", value: clamp(formatErrorSummary(incident), MAX_FIELD_LENGTH), inline: false },
    { name: "URL", value: clamp(incident.url, MAX_FIELD_LENGTH), inline: false },
  ];

  if (incident.serverFn) {
    fields.push({
      name: "Server Fn",
      value: clamp(
        `\`${incident.serverFn.name}\` (\`${incident.serverFn.filename}\`)`,
        MAX_FIELD_LENGTH,
      ),
      inline: false,
    });
  }
  if (incident.referer) {
    fields.push({
      name: "Referer",
      value: clamp(incident.referer, MAX_FIELD_LENGTH),
      inline: false,
    });
  }

  fields.push(
    { name: "User", value: clamp(formatUser(incident.user), MAX_FIELD_LENGTH), inline: true },
    { name: "Client", value: clamp(formatClient(incident.client), MAX_FIELD_LENGTH), inline: true },
    { name: "Duration", value: `${incident.durationMs}ms`, inline: true },
  );

  if (incident.client.userAgent) {
    fields.push({
      name: "User-Agent",
      value: clamp(incident.client.userAgent, MAX_FIELD_LENGTH),
      inline: false,
    });
  }
  if (incident.input) {
    fields.push({
      name: "Input",
      value: codeBlock(incident.input, MAX_INLINE_BLOCK_LENGTH),
      inline: false,
    });
  }
  if (incident.responseBody && !responseInDescription) {
    fields.push({
      name: "Response",
      value: codeBlock(incident.responseBody, MAX_INLINE_BLOCK_LENGTH),
      inline: false,
    });
  }

  fields.push(
    { name: "Occurrences", value: String(row.occurrences), inline: true },
    { name: "Since", value: when(row.openedAt), inline: true },
    { name: "Last seen", value: when(row.lastSeenAt), inline: true },
    { name: "First seen", value: when(row.firstSeenAt), inline: true },
    { name: "Ray ID", value: incident.rayId ?? "none", inline: true },
  );

  const usedChars =
    title.length +
    footer.length +
    fields.reduce((total, field) => total + field.name.length + field.value.length, 0);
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
