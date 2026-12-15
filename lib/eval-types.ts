/** Shapes of the eval data stored under `eval/` (test cases, run files). No I/O here. */
import type { Contender, Router } from "./model";

export type ApiChangeKind = "removed" | "renamed" | "behavior" | "added";

export interface TestCaseDoc {
  _id: string;
  /** Row number in the eval table; `yarn eval --only N` selects by this. */
  order: number | null;
  question: string;
  targetVersion: string;
  assertScript?: string;
  expectApiChanges?: { symbol: string; replacement?: string; kind?: ApiChangeKind }[];
  /**
   * Documents the answer should rest on, written by hand: one group per fact, any path of a group
   * is enough. Reported next to the score, never part of `passed`.
   */
  mustRead?: string[][];
}

/** What one answer cost and did. Absent on runs recorded before the Postgres Knowledge Base. */
export interface EvalMetrics {
  tokensIn: number;
  /** Part of `tokensIn` the provider served from its prompt cache, billed at the cached rate. */
  cachedTokensIn: number;
  tokensOut: number;
  embeddingTokens: number;
  toolCalls: number;
  /** Tool calls that threw (database or embedding failure). */
  toolErrors: number;
  searchCalls: number;
  /** Paths passed to read_docs, duplicates included. */
  pathsRead: string[];
  /** Paths read_docs answered with "not found". */
  pathsNotFound: string[];
  /** Versions of the hits each search_docs call returned. */
  searchHitVersions: string[][];
  /** LLM + tools, without the Blender run. */
  latencyMs: number;
  costUsd: number;
  /** Sentry trace of this answer; null when tracing was off. */
  traceId: string | null;
}

export interface EvalRunDoc {
  _id: string;
  /** Older documents carry it inside `_id` (see lib/eval-runs.ts). */
  runId?: string;
  testCaseId: string;
  testCaseOrder: number | null;
  question: string;
  targetVersion: string;
  contender: Contender;
  /** Script ran in Blender AND the WATCH OUT / SOURCES contract held. */
  passed: boolean;
  blenderPassed?: boolean;
  watchOutPassed?: boolean;
  /** Undefined for the baseline: no Knowledge Base, nothing to cross-check. */
  sourcesPassed?: boolean;
  /** Human-readable reasons, contract failures first. */
  failures?: string[];
  stderr?: string;
  blenderBuild?: string;
  script?: string;
  rawAnswer?: string;
  modelId: string;
  provider: string;
  temperature?: number;
  ranAt: string;
  metrics?: EvalMetrics;
}

export type KbBackend = "postgres-pgvector" | "sanity-context";

/** One file in `eval/results/`. */
export interface EvalRunFile {
  runId: string;
  startedAt: string;
  backend: KbBackend;
  router: Router;
  embeddingModel: string;
  /** Price table the per-record `costUsd` was derived from. */
  pricesUsdPerMtok: { input: number; cachedInput: number; output: number; embedding: number };
  /** Free-form label, e.g. "baseline-1" or "after-fixes-2". */
  label?: string;
  records: EvalRunDoc[];
}
