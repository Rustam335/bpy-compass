/**
 * Turns the tool parts of one assistant message into the rows of the "Tool activity" panel:
 * what the agent searched, what came back, which paths it read and which of them were missing.
 * Pure and client-safe (no server imports), so the same data that Sentry shows as tool spans
 * is visible on the page.
 */

/** UI part types the AI SDK derives from the tool names in lib/tools.ts. */
const SEARCH_PART = "tool-search_docs";
const READ_PART = "tool-read_docs";

export type ToolState = "running" | "done" | "error";

export interface SearchActivity {
  kind: "search";
  id: string;
  state: ToolState;
  query: string;
  hits: { path: string; version: string; score: number }[];
  error?: string;
}

export type ReadStatus = "ok" | "stale" | "not found";

export interface ReadActivity {
  kind: "read";
  id: string;
  state: ToolState;
  /** One entry per requested path; `status` is undefined while the call is running. */
  paths: { path: string; status?: ReadStatus }[];
  /** Release notes a stale tutorial told the agent to read first. */
  readBeforeUsing: string[];
  error?: string;
}

export type ToolActivity = SearchActivity | ReadActivity;

/** The fields of a tool UI part this module reads; everything arrives over the wire, so `unknown`. */
export interface ToolPartLike {
  type: string;
  toolCallId?: string;
  state?: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function stateOf(part: ToolPartLike): ToolState {
  if (part.state === "output-available") return "done";
  if (part.state === "output-error" || part.state === "output-denied") return "error";
  return "running";
}

function searchActivity(part: ToolPartLike, id: string): SearchActivity {
  const query = isRecord(part.input) && typeof part.input.query === "string" ? part.input.query : "";
  const hits = records(part.output).map((hit) => ({
    path: String(hit.path ?? ""),
    version: String(hit.version ?? ""),
    score: Number(hit.score ?? 0),
  }));
  return { kind: "search", id, state: stateOf(part), query, hits, ...(part.errorText ? { error: part.errorText } : {}) };
}

function readStatus(doc: Record<string, unknown>): ReadStatus {
  if (doc.error === "not found") return "not found";
  return typeof doc.warning === "string" ? "stale" : "ok";
}

function readActivity(part: ToolPartLike, id: string): ReadActivity {
  const requested = isRecord(part.input) && Array.isArray(part.input.paths) ? part.input.paths.filter((p): p is string => typeof p === "string") : [];
  const docs = records(part.output);
  const statusByPath = new Map(docs.map((doc) => [String(doc.path ?? ""), readStatus(doc)]));
  // read_docs trims and de-duplicates its input; mirror that so every row finds its result.
  const paths = [...new Set(requested.map((p) => p.trim()).filter(Boolean))].map((path) => ({ path, status: statusByPath.get(path) }));
  const readBeforeUsing = docs.flatMap((doc) => (Array.isArray(doc.readBeforeUsing) ? doc.readBeforeUsing.filter((p): p is string => typeof p === "string") : []));
  return {
    kind: "read",
    id,
    state: stateOf(part),
    paths,
    readBeforeUsing: [...new Set(readBeforeUsing)],
    ...(part.errorText ? { error: part.errorText } : {}),
  };
}

/** Tool calls of one message, in the order the agent made them. */
export function toolActivityOf(parts: readonly ToolPartLike[]): ToolActivity[] {
  return parts.flatMap((part, index): ToolActivity[] => {
    const id = part.toolCallId ?? `${part.type}-${index}`;
    if (part.type === SEARCH_PART) return [searchActivity(part, id)];
    if (part.type === READ_PART) return [readActivity(part, id)];
    return [];
  });
}

/** "4.5 ×2, 4.0, 2.80" in first-seen order: which releases a search returned. */
export function versionTally(versions: string[]): string {
  const counts = new Map<string, number>();
  for (const version of versions) counts.set(version, (counts.get(version) ?? 0) + 1);
  return [...counts.entries()].map(([version, count]) => (count > 1 ? `${version} ×${count}` : version)).join(", ");
}

/** Message metadata the chat route attaches (see app/api/chat/route.ts). */
export interface ChatMessageMetadata {
  traceId?: string;
  /** Present only when the server knows its Sentry organisation. */
  traceUrl?: string;
  inputTokens?: number;
  outputTokens?: number;
}

export function chatMetadataOf(value: unknown): ChatMessageMetadata {
  if (!isRecord(value)) return {};
  const text = (key: string) => (typeof value[key] === "string" ? (value[key] as string) : undefined);
  const count = (key: string) => (typeof value[key] === "number" ? (value[key] as number) : undefined);
  const traceUrl = text("traceUrl");
  return {
    traceId: text("traceId"),
    // Rendered as a link: accept https only.
    traceUrl: traceUrl?.startsWith("https://") ? traceUrl : undefined,
    inputTokens: count("inputTokens"),
    outputTokens: count("outputTokens"),
  };
}
