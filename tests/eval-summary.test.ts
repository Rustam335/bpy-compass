import assert from "node:assert/strict";
import { test } from "node:test";
import { caseCells, groupRunSets, passesPerRun, recordsOf, setNameOf, summarise } from "../lib/eval-summary";
import type { EvalRunDoc, EvalRunFile } from "../lib/eval-types";

function record(testCaseId: string, contender: EvalRunDoc["contender"], passed: boolean, extra: Partial<EvalRunDoc> = {}): EvalRunDoc {
  return { _id: `${testCaseId}-${contender}`, testCaseId, testCaseOrder: 1, question: "", targetVersion: "4.5", contender, passed, modelId: "m", provider: "p", ranAt: "", ...extra };
}

function file(runId: string, label: string | undefined, records: EvalRunDoc[]): EvalRunFile {
  return {
    runId,
    startedAt: runId,
    backend: "postgres-pgvector",
    router: "openrouter",
    embeddingModel: "e",
    pricesUsdPerMtok: { input: 0, cachedInput: 0, output: 0, embedding: 0 },
    ...(label ? { label } : {}),
    records,
  };
}

test("setNameOf drops the run number, and falls back to the run id", () => {
  assert.equal(setNameOf({ label: "baseline-2", runId: "r" }), "baseline");
  assert.equal(setNameOf({ label: "after2-1", runId: "r" }), "after2");
  assert.equal(setNameOf({ label: "after-fixes", runId: "r" }), "after-fixes");
  assert.equal(setNameOf({ runId: "2026-12-11T07" }), "2026-12-11T07");
});

test("groupRunSets orders sets by their first run and never merges different labels", () => {
  const sets = groupRunSets([
    file("2026-03", "after-1", []),
    file("2026-02", "baseline-2", []),
    file("2026-04", "after-2", []),
    file("2026-01", "baseline-1", []),
  ]);
  assert.deepEqual(sets.map((set) => [set.name, set.files.map((f) => f.runId)]), [
    ["baseline", ["2026-01", "2026-02"]],
    ["after", ["2026-03", "2026-04"]],
  ]);
});

test("passesPerRun and caseCells report each run of a set separately", () => {
  const [set] = groupRunSets([
    file("1", "s-1", [record("a", "bpy-compass", true), record("b", "bpy-compass", false, { blenderPassed: true }), record("a", "baseline", false)]),
    file("2", "s-2", [record("a", "bpy-compass", false, { blenderPassed: false })]),
  ]);
  assert.deepEqual(passesPerRun(set, "bpy-compass"), [1, 0]);
  assert.deepEqual(caseCells(set, "a", "bpy-compass").map((cell) => cell.mark), ["pass", "script"]);
  assert.deepEqual(caseCells(set, "b", "bpy-compass").map((cell) => cell.mark), ["contract", "missing"]);
  assert.equal(recordsOf(set, "baseline").length, 1);
});

test("summarise averages metrics only over records that have them", () => {
  const metrics = { cachedTokensIn: 40, tokensOut: 0, embeddingTokens: 0, toolCalls: 2, toolErrors: 0, searchCalls: 1, pathsRead: ["x"], pathsNotFound: ["y"], searchHitVersions: [["4.5", "4.0"], ["2.80"]], latencyMs: 1000, costUsd: 0.002, traceId: null };
  const s = summarise([
    record("a", "bpy-compass", true, { watchOutPassed: true, metrics: { ...metrics, tokensIn: 100 } }),
    record("b", "bpy-compass", false, { metrics: { ...metrics, tokensIn: 300 } }),
    record("c", "bpy-compass", false),
  ]);
  assert.equal(s.passed, 1);
  assert.equal(s.records, 3);
  assert.equal(s.knows, 1);
  assert.equal(s.meanTokensIn, 200);
  assert.equal(s.meanCachedTokensIn, 40);
  assert.equal(s.pathsNotFound, 2);
  assert.equal(s.searches, 4);
  assert.equal(s.searchesWithTargetVersion, 2);
});
