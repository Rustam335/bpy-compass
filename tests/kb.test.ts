import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_READ_PATHS, readDocs, searchDocs, SEARCH_TOP_K, searchQueryText, STALE_WARNING, type KbDeps } from "../lib/kb";
import { buildStaleLinks, changeSections, linksFor, staleMarkers } from "../lib/kb-stale-links";
import { appliesTo, compareVersions, headingKeywords, renderOutlineFor } from "../lib/kb-outline";
import { toolUsageOf } from "../lib/tools";

type Call = { sql: string; params: unknown[] };

function fakeDeps(rows: Record<string, unknown>[]): { deps: KbDeps; calls: Call[]; embedded: string[] } {
  const calls: Call[] = [];
  const embedded: string[] = [];
  const deps: KbDeps = {
    query: async <Row extends object>(sql: string, params: unknown[]) => {
      calls.push({ sql, params });
      return { rows: rows as Row[] };
    },
    embed: async (text) => {
      embedded.push(text);
      return { embedding: [0.1, 0.2], tokens: 7 };
    },
  };
  return { deps, calls, embedded };
}

test("readDocs returns one result per path in request order and marks unknown paths", async () => {
  const { deps, calls } = fakeDeps([{ path: "4.5/a.md", content: "A", version: "4.5" }]);

  const out = await readDocs(["4.5/missing.md", "4.5/a.md"], deps);

  assert.deepEqual(out, [
    { path: "4.5/missing.md", error: "not found" },
    { path: "4.5/a.md", content: "A" },
  ]);
  assert.deepEqual(calls[0].params, [["4.5/missing.md", "4.5/a.md"]]);
});

test("readDocs trims, de-duplicates and caps the paths, and skips the query when none are left", async () => {
  const { deps, calls } = fakeDeps([]);
  const many = Array.from({ length: MAX_READ_PATHS + 5 }, (_, i) => `p${i}.md`);

  const capped = await readDocs([" p0.md ", "p0.md", ...many], deps);
  const empty = await readDocs(["  "], deps);

  assert.equal(capped.length, MAX_READ_PATHS);
  assert.deepEqual(empty, []);
  assert.equal(calls.length, 1);
});

test("readDocs flags a stale tutorial with a warning", async () => {
  const { deps } = fakeDeps([{ path: "stale/old.md", content: "old", version: "stale" }]);

  const out = await readDocs(["stale/old.md"], deps, { staleLinks: {} });

  assert.deepEqual(out, [{ path: "stale/old.md", warning: STALE_WARNING, content: "old" }]);
});

test("searchDocs filters to releases at or below the target and drops anything else a backend returns", async () => {
  const { deps, calls, embedded } = fakeDeps([
    { path: "4.2/x.md", title: "X", version: "4.2", score: "0.81234" },
    { path: "5.1/y.md", title: "Y", version: "5.1", score: "0.8" },
    { path: "stale/z.md", title: "Z", version: "stale", score: "0.7" },
  ]);

  const out = await searchDocs({ query: "boolean solver", version: "5.0" }, deps);

  assert.deepEqual(embedded, [searchQueryText("boolean solver", "5.0")]);
  assert.ok(embedded[0].includes("5.0"));
  assert.ok(/where/i.test(calls[0].sql) && calls[0].sql.includes("$3"));
  assert.deepEqual(calls[0].params, ["[0.1,0.2]", SEARCH_TOP_K, "5.0"]);
  await assert.rejects(() => searchDocs({ query: "q", version: "latest" }, deps), /Blender version/);
  assert.deepEqual(out, { hits: [{ path: "4.2/x.md", title: "X", version: "4.2", score: 0.812 }], embeddingTokens: 7 });
});

test("toolUsageOf counts calls, read paths, not-found paths and search hit versions", () => {
  const usage = toolUsageOf([
    {
      toolCalls: [{ toolName: "search_docs", input: { query: "q", version: "5.0" } }],
      toolResults: [{ toolName: "search_docs", output: [{ path: "a", version: "4.2" }, { path: "b", version: "5.0" }] }],
    },
    {
      toolCalls: [{ toolName: "read_docs", input: { paths: [" a", "nope"] } }],
      toolResults: [{ toolName: "read_docs", output: [{ path: "a", content: "A" }, { path: "nope", error: "not found" }] }],
    },
    { toolCalls: [{ toolName: "read_docs", input: { paths: ["b"] } }], toolResults: [], content: [{ type: "tool-call" }, { type: "tool-error" }] },
  ]);

  assert.deepEqual(usage, {
    toolCalls: 3,
    toolErrors: 1,
    searchCalls: 1,
    pathsRead: ["a", "nope", "b"],
    pathsNotFound: ["nope"],
    searchHitVersions: [["4.2", "5.0"]],
  });
});

test("versions compare as numbers, and a change applies only to targets at or above it", () => {
  assert.ok(compareVersions("2.80", "4.5") < 0);
  assert.ok(compareVersions("4.10", "4.9") > 0);
  assert.equal(appliesTo("4.5", "4.5"), true);
  assert.equal(appliesTo("5.0", "4.5"), false);
  assert.equal(appliesTo("stale", "5.0"), false);
});

test("renderOutlineFor lists releases up to the target, one line per file, stale last", () => {
  const rows = [
    { path: "4.0/api-changes.md#b", title: "t", version: "4.0" },
    { path: "4.0/api-changes.md#a", title: "t", version: "4.0" },
    { path: "4.5/release-notes.md", title: "t", version: "4.5" },
    { path: "4.5/release-notes.md#breaking", title: "t", version: "4.5" },
    { path: "5.0/release-notes.md", title: "t", version: "5.0" },
    { path: "stale/old.md", title: "t", version: "stale" },
  ];

  const outline = renderOutlineFor(rows, "4.5");

  assert.ok(outline.includes("4.0/api-changes.md (sections only): #a #b"));
  assert.ok(outline.includes("4.5/release-notes.md: #breaking"));
  assert.ok(!outline.includes("5.0/"));
  assert.ok(outline.indexOf("stale/old.md") > outline.indexOf("4.5/release-notes.md"));
  assert.throws(() => renderOutlineFor(rows, "newest"), /Not a Blender version/);
});

test("headingKeywords takes headings outside code fences and strips markup", () => {
  const markdown = ["# Title", "## `bpy.types.Scene.update`", "```python", "## not a heading", "```", "### Matrix *multiplication*", "## `mathutils.Matrix.__mul__`", "## `bpy.types.Scene.update`"].join("\n");

  assert.deepEqual(headingKeywords(markdown), ["bpy.types.Scene.update", "Matrix multiplication", "mathutils.Matrix.__mul__"]);
  assert.deepEqual(headingKeywords(markdown, 1), ["bpy.types.Scene.update"]);
});

test("renderOutlineFor shows keywords for an unsplit file and for sections that have them", () => {
  const rows = [
    { path: "2.80/api-changes.md", title: "t", version: "2.80", keywords: ["mathutils.Matrix.__mul__", "bpy.types.Scene.update"] },
    { path: "4.5/release-notes.md#additions", title: "t", version: "4.5", keywords: ["Nodes", "Additions"] },
    { path: "4.5/release-notes.md#breaking", title: "t", version: "4.5" },
  ];

  const outline = renderOutlineFor(rows, "4.5");

  assert.ok(outline.includes("2.80/api-changes.md [mathutils.Matrix.__mul__; bpy.types.Scene.update]"));
  assert.ok(outline.includes("4.5/release-notes.md (sections only): #additions [Nodes] #breaking"));
});

const OVERRIDE_NOTE = [
  "# Blender 4.0: curated bpy API changes",
  "## bpy.ops.<op>(override\\_dict, ...)",
  "**Before 4.0**",
  "```python",
  "override = {\"object\": obj}",
  "bpy.ops.object.modifier_apply(override, modifier=\"Boolean\")",
  "```",
  "**From 4.0**",
  "```python",
  "with bpy.context.temp_override(object=obj):",
  "    bpy.ops.object.modifier_apply(modifier=\"Boolean\")",
  "```",
].join("\n");

test("staleMarkers keeps identifiers of the old form that the new form dropped", () => {
  const [section] = changeSections(OVERRIDE_NOTE);

  assert.equal(section.symbol, "bpy.ops.<op>(override_dict, ...)");
  assert.deepEqual(staleMarkers(section).sort(), ["override", "override_dict"]);
});

test("buildStaleLinks links a tutorial to the notes it contradicts; linksFor drops changes newer than the target", () => {
  const rows = [
    { path: "4.0/api-changes.md#bpy-ops-op-override-dict", version: "4.0", content: OVERRIDE_NOTE },
    { path: "5.0/api-changes.md", version: "5.0", content: OVERRIDE_NOTE.replace("4.0: curated", "5.0: curated") },
    { path: "stale/uses.md", version: "stale", content: "override = {}\nbpy.ops.object.modifier_apply(override)" },
    { path: "stale/clean.md", version: "stale", content: "with bpy.context.temp_override(object=obj): pass" },
  ];

  const links = buildStaleLinks(rows, "stale");

  assert.deepEqual(links["stale/clean.md"], []);
  assert.deepEqual(links["stale/uses.md"].map((link) => link.path), ["4.0/api-changes.md#bpy-ops-op-override-dict", "5.0/api-changes.md"]);
  assert.deepEqual(linksFor(links, "stale/uses.md", "4.5").map((link) => link.path), ["4.0/api-changes.md#bpy-ops-op-override-dict"]);
});

test("readDocs tells the agent which notes to read before using a stale tutorial, unless they are in the same call", async () => {
  const staleLinks = { "stale/old.md": [{ path: "4.0/api-changes.md#x", version: "4.0", symbol: "x" }, { path: "5.0/api-changes.md", version: "5.0", symbol: "y" }] };
  const rows = [{ path: "stale/old.md", content: "old", version: "stale" }, { path: "4.0/api-changes.md#x", content: "note", version: "4.0" }];

  const alone = await readDocs(["stale/old.md"], fakeDeps(rows).deps, { targetVersion: "4.5", staleLinks });
  const together = await readDocs(["stale/old.md", "4.0/api-changes.md#x"], fakeDeps(rows).deps, { targetVersion: "4.5", staleLinks });

  assert.deepEqual("readBeforeUsing" in alone[0] && alone[0].readBeforeUsing, ["4.0/api-changes.md#x"]);
  assert.ok("warning" in alone[0] && alone[0].warning?.includes("4.0/api-changes.md#x") && !alone[0].warning.includes("5.0/"));
  assert.ok(!("readBeforeUsing" in together[0]));
});
