/**
 * Rebuild `kb/` — the markdown source of truth for the Knowledge Base (Sentry challenge brief §6.2).
 *
 *   yarn kb:fetch
 *
 * Three kinds of documents, each with a small front matter block that scripts/ingest.ts reads:
 *   kb/<version>/release-notes*.md   official "Python API" release notes, fetched verbatim from the
 *                                    blender-developer-docs repository (CC BY-SA 4.0)
 *   kb/<version>/api-changes.md      one H2 per curated `apiChange` from kb-sources/seed/api-changes.json
 *   kb/stale/*.md                    the intentionally outdated tutorials from kb-sources/stale/
 *
 * `version` is the release a document describes (the release a change landed in), not the
 * versions it is valid for: a 4.5 question still needs the 2.80 and 4.0 notes.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const KB_DIR = "kb";
const STALE_SRC = "kb-sources/stale";
const SEED = "kb-sources/seed/api-changes.json";
const UPSTREAM_RAW = "https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes";
const UPSTREAM_SITE = "https://developer.blender.org/docs/release_notes";
const UPSTREAM_LICENSE = "CC BY-SA 4.0 (Blender Developer Documentation)";
const STALE_LICENSE = "MIT (self-authored, intentionally outdated)";

/** Releases whose Python API notes are one page. */
const SINGLE_PAGE_VERSIONS = ["3.6", "4.0", "4.1", "4.2", "4.4", "4.5", "5.0"] as const;
/** 2.80 splits its Python API notes into an index plus sub-pages. */
const SPLIT_VERSION = "2.80";
const SPLIT_PAGES = [
  "index",
  "addons",
  "scene_and_object_api",
  "mesh_api",
  "preferences_api",
  "ui_api",
  "ui_design",
  "draw_api",
  "timer_api",
  "animation_api",
  "modules",
] as const;

interface FrontMatter {
  title: string;
  version: string;
  topic: string;
  source: string;
  license: string;
}

interface ApiChange {
  id: string;
  symbol: string;
  kind: string;
  changedIn: string;
  replacement?: string;
  summary: string;
  before?: string;
  after?: string;
  sourceUrl?: string;
  area: string;
}

function withFrontMatter(meta: FrontMatter, body: string): string {
  const lines = Object.entries(meta).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  return ["---", ...lines, "---", "", body.trim(), ""].join("\n");
}

function firstHeading(markdown: string, fallback: string): string {
  return /^#\s+(.+)$/m.exec(markdown)?.[1].trim() ?? fallback;
}

async function writeDoc(relPath: string, meta: FrontMatter, body: string): Promise<void> {
  const file = path.join(KB_DIR, relPath);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, withFrontMatter(meta, body), "utf8");
  console.log(`kb/${relPath}`);
}

async function fetchMarkdown(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status} ${res.statusText}`);
  return res.text();
}

async function fetchReleaseNotes(): Promise<number> {
  for (const version of SINGLE_PAGE_VERSIONS) {
    const body = await fetchMarkdown(`${UPSTREAM_RAW}/${version}/python_api.md`);
    await writeDoc(`${version}/release-notes.md`, {
      title: firstHeading(body, `Blender ${version}: Python API`),
      version,
      topic: "release-notes",
      source: `${UPSTREAM_SITE}/${version}/python_api/`,
      license: UPSTREAM_LICENSE,
    }, body);
  }
  for (const page of SPLIT_PAGES) {
    const body = await fetchMarkdown(`${UPSTREAM_RAW}/${SPLIT_VERSION}/python_api/${page}.md`);
    const isIndex = page === "index";
    await writeDoc(`${SPLIT_VERSION}/release-notes${isIndex ? "" : `-${page.replace(/_/g, "-")}`}.md`, {
      title: firstHeading(body, `Blender ${SPLIT_VERSION}: ${page}`),
      version: SPLIT_VERSION,
      topic: isIndex ? "release-notes" : page.replace(/_/g, "-"),
      source: `${UPSTREAM_SITE}/${SPLIT_VERSION}/python_api/${isIndex ? "" : `${page}/`}`,
      license: UPSTREAM_LICENSE,
    }, body);
  }
  return SINGLE_PAGE_VERSIONS.length + SPLIT_PAGES.length;
}

function codeBlock(label: string, code: string | undefined): string[] {
  return code ? [`**${label}**`, "", "```python", code, "```", ""] : [];
}

function apiChangeSection(change: ApiChange): string {
  return [
    `## ${change.symbol}`,
    "",
    `- Kind: ${change.kind} in Blender ${change.changedIn}`,
    `- Area: ${change.area}`,
    ...(change.replacement ? [`- Replacement: \`${change.replacement}\``] : []),
    ...(change.sourceUrl ? [`- Source: ${change.sourceUrl}`] : []),
    "",
    change.summary,
    "",
    ...codeBlock(`Before ${change.changedIn}`, change.before),
    ...codeBlock(`From ${change.changedIn}`, change.after),
  ].join("\n");
}

async function buildApiChanges(): Promise<number> {
  const changes = JSON.parse(await readFile(SEED, "utf8")) as ApiChange[];
  const versions = [...new Set(changes.map((change) => change.changedIn))].sort((a, b) => Number(a) - Number(b));
  for (const version of versions) {
    const ofVersion = changes.filter((change) => change.changedIn === version);
    const title = `Blender ${version}: curated bpy API changes`;
    const body = [`# ${title}`, "", ...ofVersion.map(apiChangeSection)].join("\n");
    await writeDoc(`${version}/api-changes.md`, {
      title,
      version,
      topic: "api-changes",
      source: `${UPSTREAM_SITE}/${version}/python_api/`,
      license: "MIT (curated from the release notes linked in each section)",
    }, body);
  }
  return versions.length;
}

async function copyStale(): Promise<number> {
  const files = (await readdir(STALE_SRC)).filter((name) => name.endsWith(".md") && name !== "ATTRIBUTION.md");
  for (const name of files) {
    const body = await readFile(path.join(STALE_SRC, name), "utf8");
    await writeDoc(`stale/${name}`, {
      title: firstHeading(body, name.replace(/\.md$/, "")),
      version: "stale",
      topic: name.replace(/\.md$/, ""),
      source: `kb-sources/stale/${name}`,
      license: STALE_LICENSE,
    }, body);
  }
  return files.length;
}

/** Remove only what this script generates, so hand-written files (kb/README.md, kb/notes/) survive. */
async function clean(): Promise<void> {
  const generated = [SPLIT_VERSION, ...SINGLE_PAGE_VERSIONS, "stale"];
  await Promise.all(generated.map((dir) => rm(path.join(KB_DIR, dir), { recursive: true, force: true })));
}

async function main(): Promise<void> {
  await clean();
  const notes = await fetchReleaseNotes();
  const changes = await buildApiChanges();
  const stale = await copyStale();
  console.log(`release notes: ${notes} · api-changes: ${changes} · stale: ${stale}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
