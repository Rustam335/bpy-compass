/**
 * Generate `kb/outline.md` from the `docs` table: the list of paths the agent may pass to
 * `read_docs`. The outline is inlined into the system prompt, so its size is a fixed token cost
 * per model call (hypothesis H2 in the Sentry brief) — the script prints it.
 *
 *   yarn kb:outline
 */
import "./load-env";
import { writeFile } from "node:fs/promises";
import { closeDb, db } from "../lib/db";
import { estimateTokens } from "../lib/kb-markdown";
import { headingKeywords, renderOutlineFor, STALE_VERSION } from "../lib/kb-outline";
import { buildStaleLinks } from "../lib/kb-stale-links";

const OUTLINE_FILE = "kb/outline.md";
/** What the app reads: lib/kb.ts renders a per-version outline from these rows. */
const OUTLINE_JSON_FILE = "kb/outline.json";
/** Stale tutorial → api-changes entries that contradict it; read_docs attaches them. */
const STALE_LINKS_FILE = "kb/stale-links.json";

interface OutlineRow {
  path: string;
  title: string;
  version: string;
  tokens: number;
  content: string;
}

/** Numeric release order with "stale" last; path order inside a version. */
function byVersionThenPath(a: OutlineRow, b: OutlineRow): number {
  const rank = (version: string) => (Number.isNaN(Number(version)) ? Number.POSITIVE_INFINITY : Number(version));
  return rank(a.version) - rank(b.version) || a.path.localeCompare(b.path);
}

export function renderOutline(rows: OutlineRow[]): string {
  const sorted = [...rows].sort(byVersionThenPath);
  const versions = [...new Set(sorted.map((row) => row.version))];
  const sections = versions.map((version) => {
    const heading = version === "stale" ? "## stale (old tutorials, never ground truth)" : `## Blender ${version}`;
    const lines = sorted.filter((row) => row.version === version).map((row) => `- ${row.path} — ${row.title}`);
    return [heading, ...lines].join("\n");
  });
  return ["# bpy-compass Knowledge Base outline", "", `${rows.length} documents. Copy paths verbatim.`, "", sections.join("\n\n"), ""].join("\n");
}

async function main(): Promise<void> {
  try {
    const { rows } = await db().query<OutlineRow>("select path, title, version, tokens, content from docs");
    if (rows.length === 0) throw new Error("`docs` is empty. Run `yarn kb:ingest` first.");
    const outline = renderOutline(rows);
    await writeFile(OUTLINE_FILE, outline, "utf8");
    const jsonRows = [...rows].sort(byVersionThenPath).map(({ path, title, version, content }) => {
      const ownHeading = title.split(" › ").pop();
      const keywords = headingKeywords(content).filter((keyword) => keyword !== ownHeading);
      return keywords.length ? { path, title, version, keywords } : { path, title, version };
    });
    await writeFile(OUTLINE_JSON_FILE, JSON.stringify(jsonRows, null, 1) + "\n", "utf8");
    const staleLinks = buildStaleLinks(rows, STALE_VERSION);
    await writeFile(STALE_LINKS_FILE, JSON.stringify(staleLinks, null, 1) + "\n", "utf8");
    console.log(`${STALE_LINKS_FILE}: ${Object.entries(staleLinks).map(([file, links]) => `${file.split("/")[1]} → ${links.length}`).join(", ")}`);
    for (const target of ["4.2", "4.5", "5.0"]) {
      console.log(`  prompt outline for ${target}: ~${estimateTokens(renderOutlineFor(jsonRows, target))} tokens`);
    }
    console.log(`${OUTLINE_FILE}: ${rows.length} paths, ~${estimateTokens(outline)} tokens (full list, for humans)`);
  } finally {
    await closeDb();
  }
}

if (process.argv[1] && /build-outline\.ts$/.test(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
