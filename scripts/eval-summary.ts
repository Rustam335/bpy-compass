/**
 * Summarise the run files in `eval/results` (Sentry brief §8): pass rate, WATCH OUT accuracy,
 * tokens, tool use, retrieval hit rate, latency and cost per contender, plus a per-case grid.
 *
 *   yarn eval:summary                 every run file
 *   yarn eval:summary --label baseline   only runs whose label starts with "baseline"
 */
import { summarise } from "../lib/eval-summary";
import { loadRunFiles } from "../lib/eval-store";
import type { EvalRunDoc, EvalRunFile } from "../lib/eval-types";
import type { Contender } from "../lib/model";

const CONTENDERS: Contender[] = ["baseline", "bpy-compass"];

function printSummary(title: string, records: EvalRunDoc[]): void {
  console.log(`\n${title}`);
  for (const contender of CONTENDERS) {
    const s = summarise(records.filter((r) => r.contender === contender));
    if (s.records === 0) continue;
    console.log(
      `  ${contender.padEnd(11)} pass ${s.passed}/${s.records}  knows ${s.knows}/${s.records}  blender ${s.blenderPassed}/${s.records}` +
        `  in ${s.meanTokensIn.toFixed(0)} (cached ${s.meanCachedTokensIn.toFixed(0)})  out ${s.meanTokensOut.toFixed(0)}  emb ${s.meanEmbeddingTokens.toFixed(1)}` +
        `  tools ${s.meanToolCalls.toFixed(2)}  search ${s.meanSearchCalls.toFixed(2)}  read ${s.meanPathsRead.toFixed(2)}` +
        `  notFound ${s.pathsNotFound}  toolErrors ${s.toolErrors}  searchHit ${s.searchesWithTargetVersion}/${s.searches}` +
        `  latency ${s.meanLatencyMs.toFixed(0)}ms (p95 ${s.p95LatencyMs.toFixed(0)})  $${s.meanCostUsd.toFixed(5)}`,
    );
  }
}

function printGrid(files: EvalRunFile[]): void {
  const records = files.flatMap((file) => file.records);
  const orders = [...new Set(records.map((r) => r.testCaseOrder ?? 0))].sort((a, b) => a - b);
  console.log(`\nper case (one mark per run, P = pass, k = script ran but contract failed, F = script failed)`);
  for (const order of orders) {
    const cells = CONTENDERS.map((contender) => {
      const marks = files.map((file) => {
        const r = file.records.find((x) => x.testCaseOrder === order && x.contender === contender);
        if (!r) return "-";
        return r.passed ? "P" : r.blenderPassed ? "k" : "F";
      });
      return `${contender} ${marks.join("")}`;
    });
    const target = records.find((r) => r.testCaseOrder === order)?.targetVersion ?? "";
    console.log(`  #${String(order).padStart(2)} [${target}]  ${cells.join("   ")}`);
  }
}

async function main(): Promise<void> {
  const labelIdx = process.argv.indexOf("--label");
  const prefix = labelIdx >= 0 ? process.argv[labelIdx + 1] : undefined;
  const files = (await loadRunFiles()).filter((file) => !prefix || file.label?.startsWith(prefix));
  if (files.length === 0) throw new Error("No matching run files in eval/results.");
  for (const file of files) printSummary(`${file.runId}  label=${file.label ?? "-"}  router=${file.router}`, file.records);
  if (files.length > 1) printSummary(`all ${files.length} runs`, files.flatMap((file) => file.records));
  printGrid(files);
}

if (process.argv[1] && /eval-summary\.ts$/.test(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
