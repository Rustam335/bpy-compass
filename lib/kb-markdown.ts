/**
 * Pure helpers that turn one `kb/` markdown file into the rows stored in `docs`.
 *
 * Chunking rule (brief §6.2): one row per file; a file over the token budget is split per H2,
 * and an H2 section still over the budget is split per H3. Chunk paths are `<file>#<slug>`.
 */

/** Rough token estimate used for budgets and the `tokens` column. Not a tokenizer. */
export const CHARS_PER_TOKEN = 4;
/** A file or section above this is split one heading level further. */
export const MAX_CHUNK_TOKENS = 1200;

export interface KbFrontMatter {
  title: string;
  version: string;
  topic: string;
  source?: string;
  license?: string;
}

export interface KbChunk {
  path: string;
  version: string;
  topic: string;
  title: string;
  content: string;
  tokens: number;
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

/** Parse the `key: "value"` front matter block written by scripts/fetch-kb.ts. */
export function parseKbFile(raw: string): { meta: KbFrontMatter; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (!match) throw new Error("Missing front matter block.");
  const fields: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([a-z]+):\s*(.+)$/.exec(line.trim());
    if (!pair) continue;
    fields[pair[1]] = pair[2].startsWith('"') ? (JSON.parse(pair[2]) as string) : pair[2];
  }
  for (const key of ["title", "version", "topic"] as const) {
    if (!fields[key]) throw new Error(`Front matter is missing "${key}".`);
  }
  const meta: KbFrontMatter = {
    title: fields.title,
    version: fields.version,
    topic: fields.topic,
    source: fields.source,
    license: fields.license,
  };
  return { meta, body: raw.slice(match[0].length).trim() };
}

export function slugify(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface Section {
  /** Empty for the text before the first heading of this level. */
  heading: string;
  text: string;
}

/** Split on headings of exactly `level`, ignoring `#` lines inside fenced code blocks. */
export function splitByHeading(markdown: string, level: 2 | 3): Section[] {
  const marker = "#".repeat(level) + " ";
  const sections: Section[] = [];
  let current: Section = { heading: "", text: "" };
  let inFence = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (!inFence && line.startsWith(marker)) {
      sections.push(current);
      current = { heading: line.slice(marker.length).trim(), text: line + "\n" };
    } else {
      current = { ...current, text: current.text + line + "\n" };
    }
  }
  sections.push(current);
  return sections.filter((section) => section.text.trim().length > 0);
}

interface Piece {
  slugs: string[];
  headings: string[];
  text: string;
}

function splitOversized(piece: Piece, level: 2 | 3): Piece[] {
  if (estimateTokens(piece.text) <= MAX_CHUNK_TOKENS) return [piece];
  const sections = splitByHeading(piece.text, level);
  if (sections.length <= 1) return [piece];
  const pieces = sections.map((section) => ({
    slugs: section.heading ? [...piece.slugs, slugify(section.heading)] : piece.slugs,
    headings: section.heading ? [...piece.headings, section.heading] : piece.headings,
    text: section.text.trim(),
  }));
  return level === 2 ? pieces.flatMap((p) => splitOversized(p, 3)) : pieces;
}

/** Make chunk paths unique within a file (two "Additions" sections must not collide). */
function uniquePaths(paths: string[]): string[] {
  const seen = new Map<string, number>();
  return paths.map((p) => {
    const count = (seen.get(p) ?? 0) + 1;
    seen.set(p, count);
    return count === 1 ? p : `${p}-${count}`;
  });
}

/** `relPath` is the file path relative to `kb/`, with forward slashes. */
export function chunkKbFile(relPath: string, raw: string): KbChunk[] {
  const { meta, body } = parseKbFile(raw);
  const pieces = splitOversized({ slugs: [], headings: [], text: body }, 2);
  const paths = uniquePaths(pieces.map((p) => (p.slugs.length ? `${relPath}#${p.slugs.join("-")}` : relPath)));
  return pieces.map((piece, i) => ({
    path: paths[i],
    version: meta.version,
    topic: meta.topic,
    title: [meta.title, ...piece.headings].join(" › "),
    content: piece.text,
    tokens: estimateTokens(piece.text),
  }));
}
