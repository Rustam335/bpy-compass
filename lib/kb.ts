/**
 * Knowledge Base queries. The only place SQL for the `docs` table lives at runtime.
 *
 * Changed after the baseline traces (docs/SENTRY-FINDINGS.md):
 *  - H7: `searchDocs` only returns releases at or below the target version and never a stale
 *    tutorial (17 of 75 baseline hits were newer than the target, 7 were stale). `readDocs`
 *    flags a stale tutorial in its result, because the agent also opens them from the outline.
 *  - H2: the outline is rendered per target version (lib/kb-outline.ts).
 *  - H9: `warmDb` opens the connection while the first model call is running.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { db, toVectorLiteral } from "./db";
import { embedQuery, type Embedded } from "./embeddings";
import { appliesTo, isReleaseVersion, renderOutlineFor, STALE_VERSION, type OutlineRow } from "./kb-outline";
import { linksFor, type StaleLinks } from "./kb-stale-links";
import { withDbSpan } from "./telemetry";

export const SEARCH_TOP_K = 5;
/** Same cap as the previous Knowledge Base tool. */
export const MAX_READ_PATHS = 20;
const OUTLINE_FILE = path.join(process.cwd(), "kb", "outline.json");
const STALE_LINKS_FILE = path.join(process.cwd(), "kb", "stale-links.json");
export const STALE_WARNING =
  "Old tutorial, kept to show what outdated code looks like. Its APIs may be removed. Before using any call from it, read the api-changes or release-notes section that covers that call.";

export interface SearchHit {
  path: string;
  title: string;
  version: string;
  /** Cosine similarity, 0..1, rounded to 3 decimals. */
  score: number;
}

export type ReadResult =
  | { path: string; content: string; warning?: string; readBeforeUsing?: string[] }
  | { path: string; error: "not found" };

/** Seams for tests: the real implementations hit Postgres and the embedding model. */
export interface KbDeps {
  query: <Row extends object>(sql: string, params: unknown[]) => Promise<{ rows: Row[] }>;
  embed: (text: string) => Promise<Embedded>;
}

const defaultDeps: KbDeps = {
  query: (sql, params) => withDbSpan(sql, () => db().query(sql, params)),
  embed: embedQuery,
};

/** Releases at or below the target, compared as (major, minor) integers; stale tutorials never match. */
const SEARCH_SQL = `
select path, title, version, 1 - (embedding <=> $1::vector) as score
from docs
where case
    when version ~ '^[0-9]+\\.[0-9]+$' then string_to_array(version, '.')::int[] <= string_to_array($3, '.')::int[]
    else false
  end
order by embedding <=> $1::vector
limit $2`;

const READ_SQL = "select path, content, version from docs where path = any($1::text[])";

/** The version stays in the embedded text as a hint; the hard filter is in SEARCH_SQL. */
export function searchQueryText(query: string, version: string): string {
  return `Blender ${version}: ${query}`;
}

export async function searchDocs(
  input: { query: string; version: string },
  deps: KbDeps = defaultDeps,
): Promise<{ hits: SearchHit[]; embeddingTokens: number }> {
  if (!isReleaseVersion(input.version)) throw new Error(`search_docs needs a Blender version like "4.5", got "${input.version}".`);
  const { embedding, tokens } = await deps.embed(searchQueryText(input.query, input.version));
  const { rows } = await deps.query<{ path: string; title: string; version: string; score: number | string }>(SEARCH_SQL, [
    toVectorLiteral(embedding),
    SEARCH_TOP_K,
    input.version,
  ]);
  // The SQL already filters; this keeps the contract true for any other KbDeps implementation.
  const hits = rows.filter((row) => appliesTo(row.version, input.version)).map((row) => ({
    path: row.path,
    title: row.title,
    version: row.version,
    score: Math.round(Number(row.score) * 1000) / 1000,
  }));
  return { hits, embeddingTokens: tokens };
}

export interface ReadOptions {
  /** Blender version of this answer: a stale tutorial is linked to the changes up to that release. */
  targetVersion?: string;
  /** Stale tutorial → api-changes entries; defaults to `kb/stale-links.json`. */
  staleLinks?: StaleLinks;
}

function staleResult(path: string, content: string, requested: string[], links: StaleLinks, targetVersion?: string): ReadResult {
  const linked = targetVersion ? [...new Set(linksFor(links, path, targetVersion).map((link) => link.path))] : [];
  const missing = linked.filter((linkedPath) => !requested.includes(linkedPath));
  if (linked.length === 0) return { path, warning: STALE_WARNING, content };
  const warning = `${STALE_WARNING} This tutorial uses APIs that changed in: ${linked.join(", ")}.${missing.length ? " Call read_docs with the paths in readBeforeUsing before you write the answer." : ""}`;
  return missing.length ? { path, warning, readBeforeUsing: missing, content } : { path, warning, content };
}

/** One result per requested path, in request order. Unknown paths do not throw. */
export async function readDocs(paths: string[], deps: KbDeps = defaultDeps, opts: ReadOptions = {}): Promise<ReadResult[]> {
  const requested = [...new Set(paths.map((p) => p.trim()).filter(Boolean))].slice(0, MAX_READ_PATHS);
  if (requested.length === 0) return [];
  const { rows } = await deps.query<{ path: string; content: string; version: string }>(READ_SQL, [requested]);
  const byPath = new Map(rows.map((row) => [row.path, row]));
  const hasStale = rows.some((row) => row.version === STALE_VERSION);
  const links = hasStale ? (opts.staleLinks ?? (await loadStaleLinks())) : {};
  return requested.map((p) => {
    const row = byPath.get(p);
    if (!row) return { path: p, error: "not found" as const };
    return row.version === STALE_VERSION ? staleResult(p, row.content, requested, links, opts.targetVersion) : { path: p, content: row.content };
  });
}

let cachedStaleLinks: StaleLinks | null = null;

/** `kb/stale-links.json`, generated by `yarn kb:outline`. */
async function loadStaleLinks(): Promise<StaleLinks> {
  if (cachedStaleLinks === null) cachedStaleLinks = JSON.parse(await readFile(STALE_LINKS_FILE, "utf8")) as StaleLinks;
  return cachedStaleLinks;
}

let cachedRows: OutlineRow[] | null = null;

/** Outline for one target version, from `kb/outline.json` (generated by `yarn kb:outline`). */
export async function loadOutline(targetVersion: string): Promise<string> {
  if (cachedRows === null) cachedRows = JSON.parse(await readFile(OUTLINE_FILE, "utf8")) as OutlineRow[];
  return renderOutlineFor(cachedRows, targetVersion);
}

/**
 * Open the database connection ahead of the first tool call (H9: a new connection cost 0.8–1.5 s
 * on top of a 0.26 s query). Call without awaiting; a failure here is reported by the real query.
 */
export function warmDb(deps: KbDeps = defaultDeps): void {
  deps.query("select 1", []).catch((err: unknown) => console.warn("[kb] warm-up query failed", err instanceof Error ? err.message : err));
}
