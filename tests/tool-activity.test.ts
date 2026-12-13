import assert from "node:assert/strict";
import { test } from "node:test";
import { chatMetadataOf, toolActivityOf, versionTally } from "../lib/tool-activity";

test("a finished search lists its hits and the releases they come from", () => {
  const [search] = toolActivityOf([
    { type: "text" },
    {
      type: "tool-search_docs",
      toolCallId: "c1",
      state: "output-available",
      input: { query: "boolean solver" },
      output: [
        { path: "4.5/api-changes.md#solver", title: "t", version: "4.5", score: 0.71 },
        { path: "2.80/api-changes.md", title: "t", version: "2.80", score: 0.6 },
      ],
    },
  ]);
  assert.equal(search.kind, "search");
  assert.equal(search.state, "done");
  assert.deepEqual(search.kind === "search" && search.hits.map((hit) => hit.version), ["4.5", "2.80"]);
});

test("a read marks each requested path as ok, old tutorial or not found", () => {
  const [read] = toolActivityOf([
    {
      type: "tool-read_docs",
      toolCallId: "c2",
      state: "output-available",
      input: { paths: [" 4.5/api-changes.md", "stale/old.md", "4.5/nope.md", "stale/old.md"] },
      output: [
        { path: "4.5/api-changes.md", content: "..." },
        { path: "stale/old.md", content: "...", warning: "Old tutorial", readBeforeUsing: ["4.0/api-changes.md#override"] },
        { path: "4.5/nope.md", error: "not found" },
      ],
    },
  ]);
  assert.ok(read.kind === "read");
  assert.deepEqual(read.paths, [
    { path: "4.5/api-changes.md", status: "ok" },
    { path: "stale/old.md", status: "stale" },
    { path: "4.5/nope.md", status: "not found" },
  ]);
  assert.deepEqual(read.readBeforeUsing, ["4.0/api-changes.md#override"]);
});

test("a call without output is running, a thrown tool is an error with its text", () => {
  const [running, failed] = toolActivityOf([
    { type: "tool-read_docs", state: "input-available", input: { paths: ["4.5/a.md"] } },
    { type: "tool-search_docs", state: "output-error", input: { query: "q" }, errorText: "connection reset" },
  ]);
  assert.equal(running.state, "running");
  assert.deepEqual(running.kind === "read" && running.paths, [{ path: "4.5/a.md", status: undefined }]);
  assert.equal(failed.state, "error");
  assert.equal(failed.error, "connection reset");
});

test("malformed tool parts do not throw", () => {
  const activity = toolActivityOf([
    { type: "tool-read_docs", state: "output-available", input: "nope", output: { not: "an array" } },
    { type: "tool-search_docs", state: "output-available", input: null, output: [null, 3] },
  ]);
  assert.deepEqual(activity.map((a) => a.kind), ["read", "search"]);
});

test("versionTally counts repeated releases in first-seen order", () => {
  assert.equal(versionTally(["4.5", "4.0", "4.5", "2.80"]), "4.5 ×2, 4.0, 2.80");
  assert.equal(versionTally([]), "");
});

test("chatMetadataOf keeps only well-typed fields and https trace links", () => {
  assert.deepEqual(chatMetadataOf({ traceId: "abc", traceUrl: "javascript:alert(1)", inputTokens: "9" }), {
    traceId: "abc",
    traceUrl: undefined,
    inputTokens: undefined,
    outputTokens: undefined,
  });
  assert.equal(chatMetadataOf({ traceUrl: "https://o.sentry.io/explore/traces/trace/abc/" }).traceUrl, "https://o.sentry.io/explore/traces/trace/abc/");
  assert.deepEqual(chatMetadataOf(undefined), {});
});
