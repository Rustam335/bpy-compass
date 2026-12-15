import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { missingReads, summariseReading } from "../lib/eval-reading";
import { loadTestCases } from "../lib/eval-store";
import type { EvalMetrics, EvalRunDoc, TestCaseDoc } from "../lib/eval-types";
import { chunkKbFile } from "../lib/kb-markdown";
import { appliesTo, isReleaseVersion } from "../lib/kb-outline";

const CASE: TestCaseDoc = { _id: "c", order: 1, question: "", targetVersion: "4.5", mustRead: [["a", "b"], ["c"]] };

function record(pathsRead: string[], extra: Partial<EvalRunDoc> = {}, pathsNotFound: string[] = []): EvalRunDoc {
  const metrics = { pathsRead, pathsNotFound } as unknown as EvalMetrics;
  return { _id: "r", testCaseId: "c", testCaseOrder: 1, question: "", targetVersion: "4.5", contender: "bpy-compass", passed: true, modelId: "m", provider: "p", ranAt: "", metrics, ...extra };
}

test("missingReads wants one path per group and ignores extra reads", () => {
  assert.deepEqual(missingReads(record(["b", "c", "stale/x"]), CASE), []);
  assert.deepEqual(missingReads(record(["a", "b"]), CASE), [["c"]]);
});

test("missingReads does not count a path read_docs could not find", () => {
  assert.deepEqual(missingReads(record(["a", "c"], {}, ["c"]), CASE), [["c"]]);
});

test("missingReads has no verdict without a list, without metrics, or for the plain model", () => {
  assert.equal(missingReads(record(["a"]), { mustRead: [] }), null);
  assert.equal(missingReads(record(["a"], { metrics: undefined }), CASE), null);
  assert.equal(missingReads(record(["a"], { contender: "baseline" }), CASE), null);
});

test("summariseReading counts passes that never read the required document", () => {
  const records = [record(["a", "c"]), record(["a"]), record([], { passed: false }), record(["a"], { testCaseId: "unknown" })];
  assert.deepEqual(summariseReading(records, [CASE]), { judged: 3, complete: 1, passedWithout: 1 });
});

test("every mustRead path in eval/cases is a readable document no newer than the target", async () => {
  const files = readdirSync("kb", { recursive: true }).map((f) => String(f).replace(/\\/g, "/"));
  const chunks = files
    .filter((f) => f.includes("/") && f.endsWith(".md"))
    .flatMap((f) => chunkKbFile(f, readFileSync(`kb/${f}`, "utf8")));
  const versionOf = new Map(chunks.map((chunk) => [chunk.path, chunk.version]));
  for (const tc of await loadTestCases()) {
    assert.ok(tc.mustRead?.length, `case ${tc.order} has no mustRead`);
    for (const path of tc.mustRead.flat()) {
      const version = versionOf.get(path);
      assert.ok(version, `case ${tc.order}: ${path} is not in kb/`);
      assert.ok(isReleaseVersion(version) && appliesTo(version, tc.targetVersion), `case ${tc.order}: ${path} does not apply`);
    }
  }
});
