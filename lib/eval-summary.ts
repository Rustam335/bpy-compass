/**
 * Pure aggregation over eval run files: the numbers behind `yarn eval:summary` and the
 * before/after tables on /eval (Sentry brief §8). No I/O here.
 *
 * A "set" is every run file sharing a label once the trailing run number is dropped:
 * `baseline-1`, `baseline-2`, `baseline-3` are the set `baseline`. Runs inside a set are
 * aggregated on purpose (answers vary between runs at temperature 0); records of different
 * sets are never combined.
 */
import type { EvalRunDoc, EvalRunFile } from "./eval-types";
import type { Contender } from "./model";

export function mean(values: number[]): number {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

export interface ContenderSummary {
  records: number;
  passed: number;
  knows: number;
  blenderPassed: number;
  meanTokensIn: number;
  meanCachedTokensIn: number;
  meanTokensOut: number;
  meanEmbeddingTokens: number;
  meanToolCalls: number;
  meanSearchCalls: number;
  meanPathsRead: number;
  pathsNotFound: number;
  toolErrors: number;
  /** Searches whose hits include at least one document of the case's target version. */
  searchesWithTargetVersion: number;
  searches: number;
  meanLatencyMs: number;
  p95LatencyMs: number;
  meanCostUsd: number;
}

export function summarise(records: EvalRunDoc[]): ContenderSummary {
  const withMetrics = records.filter((r) => r.metrics);
  const metric = (pick: (m: NonNullable<EvalRunDoc["metrics"]>) => number) => withMetrics.map((r) => pick(r.metrics!));
  const searches = withMetrics.flatMap((r) => r.metrics!.searchHitVersions.map((versions) => versions.includes(r.targetVersion)));
  return {
    records: records.length,
    passed: records.filter((r) => r.passed).length,
    knows: records.filter((r) => r.watchOutPassed).length,
    blenderPassed: records.filter((r) => r.blenderPassed).length,
    meanTokensIn: mean(metric((m) => m.tokensIn)),
    meanCachedTokensIn: mean(metric((m) => m.cachedTokensIn)),
    meanTokensOut: mean(metric((m) => m.tokensOut)),
    meanEmbeddingTokens: mean(metric((m) => m.embeddingTokens)),
    meanToolCalls: mean(metric((m) => m.toolCalls)),
    meanSearchCalls: mean(metric((m) => m.searchCalls)),
    meanPathsRead: mean(metric((m) => m.pathsRead.length)),
    pathsNotFound: metric((m) => m.pathsNotFound.length).reduce((sum, v) => sum + v, 0),
    toolErrors: metric((m) => m.toolErrors).reduce((sum, v) => sum + v, 0),
    searchesWithTargetVersion: searches.filter(Boolean).length,
    searches: searches.length,
    meanLatencyMs: mean(metric((m) => m.latencyMs)),
    p95LatencyMs: percentile(metric((m) => m.latencyMs), 95),
    meanCostUsd: mean(metric((m) => m.costUsd)),
  };
}

export interface RunSet {
  /** Label without its run number, e.g. "baseline"; the run id for an unlabelled file. */
  name: string;
  /** Oldest first. */
  files: EvalRunFile[];
}

const RUN_NUMBER_SUFFIX = /-\d+$/;

export function setNameOf(file: Pick<EvalRunFile, "label" | "runId">): string {
  return file.label ? file.label.replace(RUN_NUMBER_SUFFIX, "") : file.runId;
}

/** Sets in the order their first run started, so "before" comes before "after". */
export function groupRunSets(files: EvalRunFile[]): RunSet[] {
  const ordered = [...files].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const sets = new Map<string, EvalRunFile[]>();
  for (const file of ordered) {
    const name = setNameOf(file);
    sets.set(name, [...(sets.get(name) ?? []), file]);
  }
  return [...sets.entries()].map(([name, grouped]) => ({ name, files: grouped }));
}

export function recordsOf(set: RunSet, contender: Contender): EvalRunDoc[] {
  return set.files.flatMap((file) => file.records.filter((r) => r.contender === contender));
}

/** Passes per run file, in file order: the "(10, 9, 10)" next to a set's total. */
export function passesPerRun(set: RunSet, contender: Contender): number[] {
  return set.files.map((file) => file.records.filter((r) => r.contender === contender && r.passed).length);
}

export type RunMark = "pass" | "contract" | "script" | "missing";

export interface CaseRunCell {
  mark: RunMark;
  record?: EvalRunDoc;
}

/** One cell per run file of the set, for one test case and contender. */
export function caseCells(set: RunSet, testCaseId: string, contender: Contender): CaseRunCell[] {
  return set.files.map((file) => {
    const record = file.records.find((r) => r.testCaseId === testCaseId && r.contender === contender);
    if (!record) return { mark: "missing" as const };
    const mark: RunMark = record.passed ? "pass" : record.blenderPassed ? "contract" : "script";
    return { mark, record };
  });
}
