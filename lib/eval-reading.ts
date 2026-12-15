/**
 * Did the answer rest on the right documents? Compares the paths an answer read with the
 * hand-written `mustRead` groups of its test case. Pure, no I/O.
 *
 * Reported next to the pass count and never part of it: an answer can pass on what the model already
 * knew or on the outline alone, which is what this makes visible. Extra reads are not counted against an answer.
 * The list is deliberately not derived from `kb/stale-links.json`: `read_docs` uses that map, so a
 * wrong link in it would go unnoticed here too.
 */
import type { EvalRunDoc, TestCaseDoc } from "./eval-types";

/** Groups with no path among the documents that were read; null when there is nothing to judge. */
export function missingReads(record: EvalRunDoc, testCase: Pick<TestCaseDoc, "mustRead">): string[][] | null {
  const groups = testCase.mustRead ?? [];
  if (groups.length === 0 || !record.metrics || record.contender !== "bpy-compass") return null;
  const notFound = new Set(record.metrics.pathsNotFound);
  const read = new Set(record.metrics.pathsRead.filter((path) => !notFound.has(path)));
  return groups.filter((group) => !group.some((path) => read.has(path)));
}

export interface ReadingSummary {
  /** Answers that could be judged. */
  judged: number;
  /** Answers that read a document from every group. */
  complete: number;
  /** Answers that passed the eval without doing so. */
  passedWithout: number;
}

export function summariseReading(records: EvalRunDoc[], testCases: TestCaseDoc[]): ReadingSummary {
  const byId = new Map(testCases.map((tc) => [tc._id, tc]));
  const judged = records.flatMap((record) => {
    const testCase = byId.get(record.testCaseId);
    const missing = testCase ? missingReads(record, testCase) : null;
    return missing ? [{ passed: record.passed, complete: missing.length === 0 }] : [];
  });
  return {
    judged: judged.length,
    complete: judged.filter((r) => r.complete).length,
    passedWithout: judged.filter((r) => r.passed && !r.complete).length,
  };
}
