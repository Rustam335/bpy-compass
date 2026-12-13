import assert from "node:assert/strict";
import { test } from "node:test";
import { chunkKbFile, MAX_CHUNK_TOKENS, CHARS_PER_TOKEN, parseKbFile, slugify, splitByHeading } from "../lib/kb-markdown";

const FRONT = ['---', 'title: "Blender 4.5 LTS: Python API"', 'version: "4.5"', 'topic: "release-notes"', "---", ""].join("\n");
const filler = (tokens: number) => "x".repeat(tokens * CHARS_PER_TOKEN);

test("parses front matter and strips it from the body", () => {
  const { meta, body } = parseKbFile(`${FRONT}# Heading\n\ntext\n`);
  assert.deepEqual(meta, { title: "Blender 4.5 LTS: Python API", version: "4.5", topic: "release-notes", source: undefined, license: undefined });
  assert.equal(body, "# Heading\n\ntext");
});

test("throws when front matter or a required key is missing", () => {
  assert.throws(() => parseKbFile("# no front matter"), /front matter/i);
  assert.throws(() => parseKbFile('---\ntitle: "t"\nversion: "4.5"\n---\nbody'), /topic/);
});

test("a small file stays one row at the file path", () => {
  const chunks = chunkKbFile("4.5/release-notes.md", `${FRONT}# T\n\n## A\n\nshort\n\n## B\n\nshort\n`);
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].path, "4.5/release-notes.md");
  assert.equal(chunks[0].version, "4.5");
  assert.equal(chunks[0].title, "Blender 4.5 LTS: Python API");
});

test("a file over the budget is split per H2, and an oversized H2 per H3", () => {
  const big = MAX_CHUNK_TOKENS;
  const body = `# T\n\nintro\n\n## Breaking Changes\n\n### gpu\n\n${filler(big)}\n\n### Video Sequencer\n\n${filler(big)}\n\n## Additions\n\nsmall\n`;
  const chunks = chunkKbFile("4.5/release-notes.md", FRONT + body);
  assert.deepEqual(chunks.map((c) => c.path), [
    "4.5/release-notes.md",
    "4.5/release-notes.md#breaking-changes",
    "4.5/release-notes.md#breaking-changes-gpu",
    "4.5/release-notes.md#breaking-changes-video-sequencer",
    "4.5/release-notes.md#additions",
  ]);
  assert.equal(chunks[2].title, "Blender 4.5 LTS: Python API › Breaking Changes › gpu");
});

test("duplicate section slugs get a numeric suffix", () => {
  const body = `# T\n\n## Additions\n\n${filler(MAX_CHUNK_TOKENS)}\n\n## Additions\n\n${filler(MAX_CHUNK_TOKENS)}\n`;
  const paths = chunkKbFile("5.0/release-notes.md", FRONT + body).map((c) => c.path);
  assert.deepEqual(paths.slice(-2), ["5.0/release-notes.md#additions", "5.0/release-notes.md#additions-2"]);
});

test("headings inside fenced code are not split points", () => {
  const sections = splitByHeading("## Real\n\n```python\n## not a heading\n```\n", 2);
  assert.equal(sections.length, 1);
});

test("slugify drops backticks and punctuation", () => {
  assert.equal(slugify("`bpy.ops.<op>(override_dict, ...)`"), "bpy-ops-op-override-dict");
});
