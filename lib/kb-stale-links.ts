/**
 * Links from a stale tutorial to the curated api-changes entries that contradict it. Pure, no I/O.
 *
 * Trace finding (docs/SENTRY-FINDINGS.md, case 4): the agent read the stale boolean tutorial, got a
 * generic "this is old" warning, and still copied its override dictionary, because nothing told it
 * which release note to open. `read_docs` now names those entries.
 *
 * Rule: an api-changes section applies to a tutorial when the tutorial uses an identifier that the
 * section's "Before" code has and its "From" code no longer has (or one from the section heading).
 */
import { appliesTo } from "./kb-outline";

export interface KbRow {
  path: string;
  version: string;
  content: string;
}

export interface StaleLink {
  /** Path to pass to read_docs. */
  path: string;
  /** Release the change landed in. */
  version: string;
  /** Heading of the api-changes section, e.g. "bpy.types.Mesh.calc_normals". */
  symbol: string;
}

export type StaleLinks = Record<string, StaleLink[]>;

const API_CHANGES_FILE = /\/api-changes\.md(#|$)/;
const IDENTIFIER = /[A-Za-z_][A-Za-z0-9_]*/g;
/** Shorter names (obj, mod, bpy) are too common to prove anything. */
const MIN_IDENTIFIER_LENGTH = 5;
const GENERIC = new Set(["types", "context", "object", "objects", "scene", "data", "import", "print", "false", "true", "none", "self"]);

interface ChangeSection {
  symbol: string;
  before: string;
  after: string;
}

function identifiers(text: string): Set<string> {
  return new Set((text.match(IDENTIFIER) ?? []).filter((id) => id.length >= MIN_IDENTIFIER_LENGTH && !GENERIC.has(id.toLowerCase())));
}

function codeAfter(section: string, label: RegExp): string {
  const match = new RegExp(`\\*\\*${label.source}[^*]*\\*\\*\\s*\`\`\`[a-z]*\\n([\\s\\S]*?)\`\`\``).exec(section);
  return match ? match[1] : "";
}

/** The `## symbol` sections of an api-changes document with their Before / From code. */
export function changeSections(markdown: string): ChangeSection[] {
  return markdown
    .split(/^## /m)
    .slice(1)
    .map((section) => ({
      symbol: section.split(/\r?\n/, 1)[0].replace(/\\([_<>*])/g, "$1").trim(),
      before: codeAfter(section, /Before/),
      after: codeAfter(section, /From/),
    }));
}

/** Identifiers that mark the old form: in the heading or the Before code, and gone from the From code. */
export function staleMarkers(section: ChangeSection): string[] {
  const kept = identifiers(section.after);
  return [...new Set([...identifiers(section.symbol), ...identifiers(section.before)])].filter((id) => !kept.has(id));
}

function usesAny(text: string, markers: string[]): boolean {
  return markers.some((marker) => new RegExp(`(?<![A-Za-z0-9_])${marker}(?![A-Za-z0-9_])`).test(text));
}

export function buildStaleLinks(rows: KbRow[], staleVersion: string): StaleLinks {
  const changes = rows
    .filter((row) => API_CHANGES_FILE.test(row.path))
    .flatMap((row) => changeSections(row.content).map((section) => ({ path: row.path, version: row.version, section })));
  const links: StaleLinks = {};
  for (const tutorial of rows.filter((row) => row.version === staleVersion)) {
    const found = changes
      .filter((change) => usesAny(tutorial.content, staleMarkers(change.section)))
      .map((change) => ({ path: change.path, version: change.version, symbol: change.section.symbol }));
    // A whole-file row and its #section rows hold the same section: keep the most specific path.
    const bySymbol = new Map<string, StaleLink>();
    for (const link of found) {
      const current = bySymbol.get(`${link.version} ${link.symbol}`);
      if (!current || link.path.length > current.path.length) bySymbol.set(`${link.version} ${link.symbol}`, link);
    }
    links[tutorial.path] = [...bySymbol.values()].sort((a, b) => a.path.localeCompare(b.path) || a.symbol.localeCompare(b.symbol));
  }
  return links;
}

/** Entries a script for `target` must respect: changes that landed in that release or earlier. */
export function linksFor(links: StaleLinks, stalePath: string, target: string): StaleLink[] {
  return (links[stalePath.split("#")[0]] ?? []).filter((link) => appliesTo(link.version, target));
}
