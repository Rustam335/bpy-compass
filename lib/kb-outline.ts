/**
 * The Knowledge Base outline that is inlined into the system prompt. Pure functions, no I/O.
 *
 * Trace finding H2: the first outline listed all 118 paths with their titles and cost about
 * 3,800 input tokens on every model call. This one is built per target version: only releases
 * at or below the target, one line per file, sections as bare anchors (the slug already says
 * what the section is about).
 *
 * The first compact version had no words at all besides paths, and the agent stopped opening
 * unsplit files such as 2.80/api-changes.md (eval case 3 went from 2/3 to 0/3). Each row now
 * carries `keywords`: the headings found inside its content.
 */

export interface OutlineRow {
  path: string;
  title: string;
  version: string;
  /** Headings inside the document, so a path says what it covers. Optional: older outline files lack it. */
  keywords?: string[];
}

export const MAX_KEYWORDS_PER_PATH = 14;
const FENCE_PATTERN = /^\s*(```|~~~)/;
const HEADING_PATTERN = /^#{2,4}\s+(.+?)\s*#*$/;

/** Headings (levels 2–4) of a markdown document, outside code fences, markup stripped, deduplicated. */
export function headingKeywords(markdown: string, limit: number = MAX_KEYWORDS_PER_PATH): string[] {
  const found: string[] = [];
  let inFence = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (FENCE_PATTERN.test(line)) {
      inFence = !inFence;
      continue;
    }
    const match = inFence ? null : HEADING_PATTERN.exec(line);
    if (!match) continue;
    const text = match[1].replace(/[`*]/g, "").replace(/\\([_<>*])/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim();
    if (text && !found.includes(text)) found.push(text);
  }
  return found.slice(0, limit);
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Keywords the path does not already spell out. */
function withKeywords(label: string, row: OutlineRow | undefined): string {
  const keywords = (row?.keywords ?? []).filter((keyword) => !row?.path.includes(slug(keyword)));
  return keywords.length ? `${label} [${keywords.join("; ")}]` : label;
}

export const STALE_VERSION = "stale";
const VERSION_PATTERN = /^\d+\.\d+$/;

export function isReleaseVersion(version: string): boolean {
  return VERSION_PATTERN.test(version);
}

/** "2.80" < "4.5" < "5.0": compare major, then minor, as numbers. */
export function compareVersions(a: string, b: string): number {
  const [aMajor, aMinor] = a.split(".").map(Number);
  const [bMajor, bMinor] = b.split(".").map(Number);
  return aMajor - bMajor || aMinor - bMinor;
}

/** A change that landed in `version` affects a script for `target` only if it is not newer. */
export function appliesTo(version: string, target: string): boolean {
  return isReleaseVersion(version) && compareVersions(version, target) <= 0;
}

function fileLines(rows: OutlineRow[]): string[] {
  const files = [...new Set(rows.map((row) => row.path.split("#")[0]))].sort();
  return files.map((file) => {
    const sections = rows.filter((row) => row.path.startsWith(`${file}#`)).sort((a, b) => a.path.localeCompare(b.path));
    const wholeFile = rows.find((row) => row.path === file);
    // A split file's sections already name its topics; keywords matter for a file read as one piece.
    if (sections.length === 0) return withKeywords(file, wholeFile);
    const anchors = sections.map((row) => withKeywords(row.path.slice(file.length), row));
    return `${file}${wholeFile ? "" : " (sections only)"}: ${anchors.join(" ")}`;
  });
}

export function renderOutlineFor(rows: OutlineRow[], target: string): string {
  if (!isReleaseVersion(target)) throw new Error(`Not a Blender version: "${target}".`);
  const versions = [...new Set(rows.map((row) => row.version))].filter((v) => appliesTo(v, target)).sort(compareVersions);
  const sections = versions.map((version) => [`Blender ${version}`, ...fileLines(rows.filter((row) => row.version === version))].join("\n"));
  const stale = fileLines(rows.filter((row) => row.version === STALE_VERSION));
  return [
    `Releases up to Blender ${target}. A path is a file name, or a file name followed by one of its #sections, e.g. 4.0/api-changes.md#bpy-types-mesh-calc-normals. Words in [brackets] are the topics inside, not part of the path.`,
    "",
    sections.join("\n\n"),
    ...(stale.length ? ["", "stale (old tutorials, never ground truth)", ...stale] : []),
  ].join("\n");
}
