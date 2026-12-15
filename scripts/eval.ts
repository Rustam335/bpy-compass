/**
 * Eval harness: baseline (no tools) vs bpy-compass (KB tools) on every case in `eval/cases`,
 * executed in headless Blender, results written to `eval/results/<runId>.json`.
 *
 *   yarn eval                 run everything and write results
 *   yarn eval --dry-run       run, print, do not write a result file
 *   yarn eval --only 3        run only test case #3 (by `order`)
 *   yarn eval --label after-1 free-form label stored in the result file
 *
 * Runs locally only (Blender is not available on Vercel).
 */
import "./load-env";
import { TRACING_ENABLED } from "./sentry-init";
import * as Sentry from "@sentry/nextjs";
import { generateText, stepCountIs } from "ai";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDb } from "../lib/db";
import { env } from "../lib/env";
import { checkContract } from "../lib/eval-contract";
import { blenderReason } from "../lib/eval-runs";
import { loadTestCases, writeRunFile } from "../lib/eval-store";
import type { EvalMetrics, EvalRunDoc, EvalRunFile, TestCaseDoc } from "../lib/eval-types";
import { loadOutline, warmDb } from "../lib/kb";
import {
  assertValidModelConfig,
  costUsd,
  createChatModel,
  EMBEDDING_MODEL,
  PRICE_USD_PER_MTOK,
  MAX_OUTPUT_TOKENS,
  MAX_STEPS,
  MODEL_ID,
  PROVIDER,
  REASONING_MAX_TOKENS,
  ROUTER,
  TEMPERATURE,
  type Contender,
} from "../lib/model";
import { buildBaselinePrompt, buildSystemPrompt, buildUserPrompt } from "../lib/prompt";
import { BASELINE_FUNCTION_ID, EVAL_FUNCTION_ID, traceUrl } from "../lib/telemetry";
import { createKbTools, toolUsageOf } from "../lib/tools";

const BLENDER_TIMEOUT_MS = 120_000;

type RunResult = {
  script: string;
  rawAnswer: string;
  /** blenderPassed && watchOutPassed && sourcesPassed !== false */
  passed: boolean;
  blenderPassed: boolean;
  watchOutPassed: boolean;
  /** null for the baseline (no Knowledge Base to cross-check). */
  sourcesPassed: boolean | null;
  failures: string[];
  stderr: string;
  blenderBuild: string;
  metrics: EvalMetrics;
};

/** What one contender produced: the text, the KB paths it actually read (null = no KB) and what it cost. */
type Answer = { text: string; readPaths: string[] | null; metrics: EvalMetrics };

/* ---------- CLI ---------- */

export function parseArgs(argv: string[]): { dryRun: boolean; only?: number; label?: string } {
  const labelIdx = argv.indexOf("--label");
  const label = labelIdx >= 0 ? argv[labelIdx + 1] : undefined;
  if (labelIdx >= 0 && (!label || label.startsWith("--"))) throw new Error("--label expects a value.");
  const dryRun = argv.includes("--dry-run");
  const onlyIdx = argv.indexOf("--only");
  if (onlyIdx < 0) return { dryRun, ...(label ? { label } : {}) };
  // A typo here must not silently run the whole suite (issue #7).
  const raw = argv[onlyIdx + 1];
  if (!raw || !/^[1-9]\d*$/.test(raw)) {
    throw new Error(`--only expects a positive integer test-case order, got "${raw ?? ""}".`);
  }
  return { dryRun, only: Number(raw), ...(label ? { label } : {}) };
}

/* ---------- LLM ---------- */

function model() {
  return createChatModel({ reasoningMaxTokens: REASONING_MAX_TOKENS });
}

type Usage = { inputTokens?: number; inputTokenDetails?: { cacheReadTokens?: number }; outputTokens?: number };

function metricsOf(opts: { usage: Usage; startedAt: number; embeddingTokens: number; tools: ReturnType<typeof toolUsageOf> }): EvalMetrics {
  const tokensIn = opts.usage.inputTokens ?? 0;
  const cachedTokensIn = opts.usage.inputTokenDetails?.cacheReadTokens ?? 0;
  const tokensOut = opts.usage.outputTokens ?? 0;
  return {
    tokensIn,
    cachedTokensIn,
    tokensOut,
    embeddingTokens: opts.embeddingTokens,
    ...opts.tools,
    latencyMs: Date.now() - opts.startedAt,
    costUsd: costUsd({ input: tokensIn, cachedInput: cachedTokensIn, output: tokensOut, embedding: opts.embeddingTokens }),
    traceId: null,
  };
}

/** Same prompt, contract and settings as the compass; the only thing missing is the Knowledge Base (issue #3). */
async function askBaseline(tc: TestCaseDoc): Promise<Answer> {
  const startedAt = Date.now();
  const { text, totalUsage } = await generateText({
    model: model(),
    system: buildBaselinePrompt(tc.targetVersion),
    prompt: buildUserPrompt(tc.targetVersion, tc.question),
    temperature: TEMPERATURE,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    telemetry: { functionId: BASELINE_FUNCTION_ID },
  });
  return { text, readPaths: null, metrics: metricsOf({ usage: totalUsage, startedAt, embeddingTokens: 0, tools: toolUsageOf([]) }) };
}

async function askCompass(tc: TestCaseDoc): Promise<Answer> {
  const startedAt = Date.now();
  const outline = await loadOutline(tc.targetVersion);
  warmDb();
  const embeddingCalls: number[] = [];
  const { text, steps, totalUsage } = await generateText({
    model: model(),
    system: buildSystemPrompt({ version: tc.targetVersion, outline }),
    prompt: buildUserPrompt(tc.targetVersion, tc.question),
    tools: createKbTools({ targetVersion: tc.targetVersion, onEmbeddingTokens: (tokens) => embeddingCalls.push(tokens) }),
    stopWhen: stepCountIs(MAX_STEPS),
    temperature: TEMPERATURE,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    telemetry: { functionId: EVAL_FUNCTION_ID },
  });
  const tools = toolUsageOf(steps);
  const embeddingTokens = embeddingCalls.reduce((sum, tokens) => sum + tokens, 0);
  // SOURCES may only list documents that exist: a path that came back "not found" was not read.
  // Paths of a call that threw were not read either; nothing downstream needs them beyond SOURCES.
  const notFound = new Set(tools.pathsNotFound);
  return {
    text,
    readPaths: tools.toolErrors > 0 ? [] : tools.pathsRead.filter((p) => !notFound.has(p)),
    metrics: metricsOf({ usage: totalUsage, startedAt, embeddingTokens, tools }),
  };
}

/**
 * Pull the python script out of an answer. Accepts either a fenced ```python block
 * (baseline) or the 4-space-indented block under "ANSWER" (bpy-compass format).
 */
export function extractScript(answer: string): string {
  const fenced = answer.match(/```(?:python|py)?\s*\n([\s\S]*?)```/);
  if (fenced) return fenced[1].trimEnd();

  const answerBlock = answer.split(/\n(?:WATCH OUT|SOURCES)\b/)[0];
  const indented = answerBlock
    .split("\n")
    .filter((line) => line.startsWith("    "))
    .map((line) => line.slice(4));
  return indented.join("\n").trim();
}

/* ---------- Blender ---------- */

/** Verified `major.minor` -> build string, so each binary is probed once per run. */
const verifiedBuilds = new Map<string, string>();

/**
 * Resolve the exact Blender build for a target version and verify it before use, so an
 * `evalRun` for target X.Y can only ever come from a Blender X.Y runtime (issue #1).
 */
function blenderFor(targetVersion: string): { bin: string; build: string } {
  const { name, path: bin } = env.blender.binFor(targetVersion);
  if (!bin) throw new Error(`No Blender binary configured for target ${targetVersion}: set ${name} in .env.local.`);

  const cached = verifiedBuilds.get(targetVersion);
  if (cached) return { bin, build: cached };

  const out = spawnSync(bin, ["--version"], { encoding: "utf8" });
  // Some builds print allocator notices first, so take the first line that names the build.
  const firstLine = (out.stdout ?? "").split("\n").map((l) => l.trim()).find((l) => l.startsWith("Blender ")) ?? "";
  const runtime = /^Blender (\d+\.\d+)/.exec(firstLine)?.[1];
  if (!runtime) throw new Error(`${name}=${bin} did not report a Blender version (got: "${out.stdout?.trim() || out.error?.message || ""}").`);
  if (runtime !== targetVersion) {
    throw new Error(`${name} is Blender ${runtime}, but test cases targeting ${targetVersion} need a ${targetVersion} build.`);
  }

  verifiedBuilds.set(targetVersion, firstLine);
  return { bin, build: firstLine };
}

async function runInBlender(bin: string, script: string, assertScript?: string) {
  // One scratch directory per execution, removed after the result is collected (issue #13).
  const dir = await mkdtemp(path.join(tmpdir(), "bpy-compass-"));
  try {
    const file = path.join(dir, "case.py");
    const body = [script, "", "# ---- assertions ----", assertScript ?? ""].join("\n");
    await writeFile(file, body, "utf8");

    const out = spawnSync(bin, ["-b", "--factory-startup", "--python-exit-code", "1", "--python", file], {
      encoding: "utf8",
      timeout: BLENDER_TIMEOUT_MS,
      // Test cases that write files read this path instead of inventing one.
      env: { ...process.env, BPY_OUT_OBJ: path.join(dir, "out.obj") },
    });
    // The temp dir holds the local user name; result files are public.
    const stderr = ((out.stderr ?? "") + (out.error ? `\n${out.error.message}` : "")).replaceAll(tmpdir(), "<tmp>");
    return { passed: out.status === 0, stderr };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/* ---------- Orchestration ---------- */

/**
 * One contender on one test case: the script must run in the exact Blender build AND the
 * WATCH OUT / SOURCES blocks must hold up (issue #2). Both verdicts are stored separately.
 */
async function evaluate(tc: TestCaseDoc, contender: Contender): Promise<RunResult> {
  const { text: rawAnswer, readPaths, metrics } = contender === "baseline" ? await askBaseline(tc) : await askCompass(tc);
  const contract = checkContract({ answer: rawAnswer, expected: tc.expectApiChanges ?? [], readPaths });
  const script = extractScript(rawAnswer);
  const blender = script
    ? await runScript(tc, script)
    : { passed: false, stderr: "No python script found in answer.", build: "n/a" };

  const failures = [...contract.failures, ...(blender.passed ? [] : [`Blender: ${blenderReason(blender.stderr)}`])];
  return {
    script,
    rawAnswer,
    passed: blender.passed && contract.watchOutPassed && contract.sourcesPassed !== false,
    blenderPassed: blender.passed,
    watchOutPassed: contract.watchOutPassed,
    sourcesPassed: contract.sourcesPassed,
    failures,
    stderr: blender.stderr,
    blenderBuild: blender.build,
    metrics,
  };
}

async function runScript(tc: TestCaseDoc, script: string) {
  const { bin, build } = blenderFor(tc.targetVersion);
  return Sentry.startSpan({ name: "blender.run", op: "blender", attributes: { "blender.version": build } }, async (span) => {
    const result = await runInBlender(bin, script, tc.assertScript);
    span.setAttributes({ passed: result.passed, stderr_excerpt: blenderReason(result.stderr).slice(0, 300) });
    return { ...result, build };
  });
}

/** One trace per case and contender, tagged so a trace can be found from the result file and back. */
async function evaluateTraced(tc: TestCaseDoc, contender: Contender, run: { runId: string; label?: string }): Promise<RunResult> {
  const attributes = {
    "case.id": tc._id,
    "case.order": tc.order ?? 0,
    "case.target_version": tc.targetVersion,
    variant: contender,
    model: MODEL_ID,
    provider: PROVIDER,
    router: ROUTER,
    "run.id": run.runId,
    ...(run.label ? { "run.label": run.label } : {}),
  };
  return Sentry.startSpan({ name: `eval-case #${tc.order} ${contender}`, op: "eval", forceTransaction: true, attributes }, async (span) => {
    const result = await evaluate(tc, contender);
    span.setAttributes({ passed: result.passed, "blender.passed": result.blenderPassed, knows: result.watchOutPassed });
    const traceId = TRACING_ENABLED ? span.spanContext().traceId : null;
    return { ...result, metrics: { ...result.metrics, traceId } };
  });
}

function evalRunDoc(tc: TestCaseDoc, contender: Contender, r: RunResult, runId: string): EvalRunDoc {
  return {
    _id: `evalRun-${runId}-${tc._id}-${contender}`,
    runId,
    testCaseId: tc._id,
    testCaseOrder: tc.order,
    question: tc.question,
    targetVersion: tc.targetVersion,
    contender,
    passed: r.passed,
    blenderPassed: r.blenderPassed,
    watchOutPassed: r.watchOutPassed,
    ...(r.sourcesPassed === null ? {} : { sourcesPassed: r.sourcesPassed }),
    failures: r.failures,
    stderr: r.stderr.slice(0, 4000),
    blenderBuild: r.blenderBuild,
    script: r.script,
    rawAnswer: r.rawAnswer,
    modelId: MODEL_ID,
    provider: PROVIDER,
    temperature: TEMPERATURE,
    ranAt: new Date().toISOString(),
    metrics: r.metrics,
  };
}

function metricsLine(m: EvalMetrics): string {
  const notFound = (m.pathsNotFound.length ? ` notFound=${m.pathsNotFound.length}` : "") + (m.toolErrors ? ` toolErrors=${m.toolErrors}` : "");
  return `in=${m.tokensIn} cached=${m.cachedTokensIn} out=${m.tokensOut} emb=${m.embeddingTokens} tools=${m.toolCalls} search=${m.searchCalls} read=${m.pathsRead.length}${notFound} ${m.latencyMs}ms $${m.costUsd.toFixed(5)}`;
}

async function main() {
  const { dryRun, only, label } = parseArgs(process.argv.slice(2));
  assertValidModelConfig();
  // A dev router may answer with another model than the one requested; never record that.
  if (!dryRun && ROUTER !== "openrouter") throw new Error("OPENROUTER_BASE_URL is set (dev router). Recorded runs go to OpenRouter directly; unset it or pass --dry-run.");

  const all = await loadTestCases();
  if (all.length === 0) throw new Error("No test cases found in eval/cases.");
  const cases = only === undefined ? all : all.filter((tc) => tc.order === only);
  if (cases.length === 0) throw new Error(`No test case has order ${only}. Available: ${all.map((tc) => tc.order).join(", ")}.`);

  // Fail before any LLM call if a required Blender build is missing or the wrong version.
  for (const targetVersion of new Set(cases.map((tc) => tc.targetVersion))) {
    console.log(`blender ${targetVersion} -> ${blenderFor(targetVersion).build}`);
  }

  const startedAt = new Date().toISOString();
  const runId = startedAt.replace(/[:.]/g, "-");
  const header: Omit<EvalRunFile, "records"> = {
    runId,
    startedAt,
    backend: "postgres-pgvector",
    router: ROUTER,
    embeddingModel: EMBEDDING_MODEL,
    pricesUsdPerMtok: PRICE_USD_PER_MTOK,
    ...(label ? { label } : {}),
  };

  console.log(`tracing=${TRACING_ENABLED ? "sentry" : "off"}`);
  console.log(`model=${MODEL_ID} provider=${PROVIDER} router=${ROUTER} temperature=${TEMPERATURE} cases=${cases.length} run=${runId}`);

  let records: EvalRunDoc[] = [];
  for (const [i, tc] of cases.entries()) {
    for (const contender of ["baseline", "bpy-compass"] as const) {
      // A fresh trace per case: without this every case would hang off one process-wide trace.
      const r = await Sentry.startNewTrace(() => evaluateTraced(tc, contender, { runId, label }));
      console.log(`#${tc.order ?? i + 1} [${tc.targetVersion}] ${contender.padEnd(11)} ${r.passed ? "PASS" : "FAIL"}  ${tc.question}`);
      console.log(`   ${metricsLine(r.metrics)}`);
      if (r.metrics.traceId) console.log(`   trace ${traceUrl(r.metrics.traceId) ?? r.metrics.traceId}`);
      for (const f of r.failures) console.log(`   ${f}`);
      records = [...records, evalRunDoc(tc, contender, r, runId)];
      if (!dryRun) await writeRunFile({ ...header, records });
    }
  }

  for (const contender of ["baseline", "bpy-compass"] as const) {
    const own = records.filter((record) => record.contender === contender);
    console.log(`${contender}: ${own.filter((record) => record.passed).length}/${own.length}`);
  }
}

if (process.argv[1] && /eval\.ts$/.test(process.argv[1])) {
  main()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await closeDb();
      await Sentry.flush(10_000);
    });
}
