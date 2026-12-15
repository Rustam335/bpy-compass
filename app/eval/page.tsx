import { missingReads, summariseReading, type ReadingSummary } from "@/lib/eval-reading";
import { failureReason, provenanceOf } from "@/lib/eval-runs";
import { loadRunFiles, loadTestCases } from "@/lib/eval-store";
import {
  caseCells,
  groupRunSets,
  mean,
  passesPerRun,
  recordsOf,
  summarise,
  type CaseRunCell,
  type ContenderSummary,
  type RunMark,
  type RunSet,
} from "@/lib/eval-summary";
import type { EvalRunDoc, TestCaseDoc } from "@/lib/eval-types";
import { traceUrl } from "@/lib/telemetry";

/** What changed in the agent before each labelled set of runs (docs: README, "What the traces changed"). */
const SET_NOTES: Record<string, string> = {
  baseline: "Before any fix",
  after: "Search limited to the target version and older, outline per version, database connection kept warm",
  after2: "+ keywords in the outline, only read paths may be cited",
  after3: "+ an old tutorial points at the release notes that replaced its calls",
};

const MARK_STYLE: Record<RunMark, { letter: string; className: string; label: string }> = {
  pass: { letter: "P", className: "border-ok/60 bg-ok/10 text-ok", label: "pass" },
  contract: { letter: "k", className: "border-warn/60 bg-warn/10 text-warn", label: "script ran, contract failed" },
  script: { letter: "F", className: "border-bad/60 bg-bad/10 text-bad", label: "script failed in Blender" },
  missing: { letter: "–", className: "border-line text-ink-faint", label: "not run" },
};

const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function usd(value: number): string {
  return `$${value.toFixed(5)}`;
}

function list(values: string[], fallback = "—"): string {
  return values.length ? values.join(", ") : fallback;
}

/** "−44%" against the first set; empty for the first set itself or a zero reference. */
function change(value: number, reference: number, isFirst: boolean): string {
  if (isFirst || reference === 0) return "";
  const pct = Math.round(((value - reference) / reference) * 100);
  return `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct)}%`;
}

function Mark({ cell, run }: { cell: CaseRunCell; run?: number }) {
  const style = MARK_STYLE[cell.mark];
  const reason = cell.record && !cell.record.passed ? failureReason(cell.record) : "";
  const title = `${run ? `run ${run}: ` : ""}${style.label}${reason ? `. ${reason.slice(0, 160)}` : ""}`;
  const className = `inline-flex h-5 w-5 items-center justify-center rounded-sm border font-mono text-[11px] font-semibold ${style.className}`;
  const url = cell.record?.metrics?.traceId ? traceUrl(cell.record.metrics.traceId) : null;
  if (!url) return <span title={title} className={className}>{style.letter}</span>;
  return (
    <a href={url} title={`${title} (open the trace in Sentry)`} className={`${className} hover:brightness-125`}>
      {style.letter}
    </a>
  );
}

function Marks({ cells }: { cells: CaseRunCell[] }) {
  const firstFailure = cells.find((cell) => cell.record && !cell.record.passed);
  const reason = firstFailure?.record ? failureReason(firstFailure.record) : "";
  return (
    <td className="px-3 py-2 align-top">
      <span className="inline-flex gap-1">
        {cells.map((cell, i) => (
          <Mark key={i} cell={cell} run={i + 1} />
        ))}
      </span>
      {reason && <div className="mt-1 max-w-[16rem] font-mono text-[11px] leading-snug text-ink-faint">{reason.slice(0, 110)}</div>}
    </td>
  );
}

/** "2/3" plus, on hover, the documents each run missed. */
function RightDocs({ records, testCase }: { records: EvalRunDoc[]; testCase: TestCaseDoc }) {
  const verdicts = records.flatMap((record) => {
    const missing = missingReads(record, testCase);
    return missing ? [missing] : [];
  });
  if (verdicts.length === 0) return <td className="px-3 py-2 text-right align-top font-mono text-xs text-ink-faint">–</td>;
  const complete = verdicts.filter((missing) => missing.length === 0).length;
  const title = verdicts
    .map((missing, i) => `run ${i + 1}: ${missing.length ? `did not read ${missing.map((group) => group.join(" or ")).join("; ")}` : "read"}`)
    .join("\n");
  return (
    <td title={title} className={`px-3 py-2 text-right align-top font-mono text-xs ${complete < verdicts.length ? "text-warn" : ""}`}>
      {complete}/{verdicts.length}
    </td>
  );
}

function metricMean(records: EvalRunDoc[], pick: (m: NonNullable<EvalRunDoc["metrics"]>) => number): number {
  return mean(records.flatMap((r) => (r.metrics ? [pick(r.metrics)] : [])));
}

function CaseTable({ set, testCases }: { set: RunSet; testCases: TestCaseDoc[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-strong text-left text-xs text-ink-dim">
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2">Question</th>
            <th className="px-3 py-2">Target</th>
            <th className="px-3 py-2">Plain LLM</th>
            <th className="px-3 py-2">bpy-compass</th>
            <th className="px-3 py-2 text-right">Right docs</th>
            <th className="px-3 py-2 text-right">Tokens in</th>
            <th className="px-3 py-2 text-right">Tool calls</th>
            <th className="px-3 py-2 text-right">Paths read</th>
            <th className="px-3 py-2 text-right">Latency</th>
          </tr>
        </thead>
        <tbody>
          {testCases.map((tc) => {
            const compass = caseCells(set, tc._id, "bpy-compass");
            const records = compass.flatMap((cell) => (cell.record ? [cell.record] : []));
            return (
              <tr key={tc._id} className="border-b border-line">
                <td className="px-3 py-2 align-top text-ink-faint">{tc.order}</td>
                <td className="px-3 py-2 align-top">{tc.question}</td>
                <td className="px-3 py-2 align-top font-mono text-accent">{tc.targetVersion}</td>
                <Marks cells={caseCells(set, tc._id, "baseline")} />
                <Marks cells={compass} />
                <RightDocs records={records} testCase={tc} />
                <td className="px-3 py-2 text-right align-top font-mono text-xs">{int.format(metricMean(records, (m) => m.tokensIn))}</td>
                <td className="px-3 py-2 text-right align-top font-mono text-xs">{metricMean(records, (m) => m.toolCalls).toFixed(1)}</td>
                <td className="px-3 py-2 text-right align-top font-mono text-xs">{metricMean(records, (m) => m.pathsRead.length).toFixed(1)}</td>
                <td className="px-3 py-2 text-right align-top font-mono text-xs">{seconds(metricMean(records, (m) => m.latencyMs))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

interface SetColumn {
  set: RunSet;
  compass: ContenderSummary;
  plain: ContenderSummary;
  reading: ReadingSummary;
}

function ComparisonRow({
  label,
  columns,
  value,
  number,
  strong = false,
}: {
  label: string;
  columns: SetColumn[];
  value: (column: SetColumn) => string;
  /** When given, the change against the first set is shown under the value. */
  number?: (column: SetColumn) => number;
  strong?: boolean;
}) {
  return (
    <tr className="border-b border-line">
      <th scope="row" className="px-3 py-2 text-left font-normal text-ink-dim">{label}</th>
      {columns.map((column, i) => (
        <td key={column.set.name} className={`px-3 py-2 text-right font-mono text-xs ${strong ? "text-sm font-semibold" : ""}`}>
          {value(column)}
          {number && <span className="ml-1.5 text-ink-faint">{change(number(column), number(columns[0]), i === 0)}</span>}
        </td>
      ))}
    </tr>
  );
}

function ComparisonTable({ columns }: { columns: SetColumn[] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-line bg-panel">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-strong text-xs text-ink-dim">
            <th className="px-3 py-2 text-left">bpy-compass, per answer</th>
            {columns.map(({ set }) => (
              <th key={set.name} className="px-3 py-2 text-right align-top">
                <span className="font-mono text-ink">{set.name}</span>
                <span className="block font-normal text-ink-faint">{set.files.length} runs</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <ComparisonRow
            label="Pass (script runs + contract)"
            columns={columns}
            strong
            value={({ set, compass }) => `${compass.passed}/${compass.records} (${passesPerRun(set, "bpy-compass").join(", ")})`}
          />
          <ComparisonRow label="WATCH OUT names every expected change" columns={columns} value={({ compass }) => `${compass.knows}/${compass.records}`} />
          <ComparisonRow label="Script runs in Blender" columns={columns} value={({ compass }) => `${compass.blenderPassed}/${compass.records}`} />
          <ComparisonRow
            label="Read the right documents (passed without them)"
            columns={columns}
            value={({ reading }) => `${reading.complete}/${reading.judged} (${reading.passedWithout})`}
          />
          <ComparisonRow label="Input tokens" columns={columns} value={({ compass }) => int.format(compass.meanTokensIn)} number={({ compass }) => compass.meanTokensIn} />
          <ComparisonRow label="Input tokens served from the provider's cache" columns={columns} value={({ compass }) => int.format(compass.meanCachedTokensIn)} />
          <ComparisonRow label="Output tokens" columns={columns} value={({ compass }) => int.format(compass.meanTokensOut)} />
          <ComparisonRow
            label="Tool calls (of which search)"
            columns={columns}
            value={({ compass }) => `${compass.meanToolCalls.toFixed(2)} (${compass.meanSearchCalls.toFixed(2)})`}
          />
          <ComparisonRow label="Paths read" columns={columns} value={({ compass }) => compass.meanPathsRead.toFixed(2)} />
          <ComparisonRow
            label="Paths not found / tool errors, whole set"
            columns={columns}
            value={({ compass }) => `${compass.pathsNotFound} / ${compass.toolErrors}`}
          />
          <ComparisonRow
            label="Latency, model + tools (p95)"
            columns={columns}
            value={({ compass }) => `${seconds(compass.meanLatencyMs)} (${seconds(compass.p95LatencyMs)})`}
            number={({ compass }) => compass.meanLatencyMs}
          />
          <ComparisonRow label="Cost" columns={columns} value={({ compass }) => usd(compass.meanCostUsd)} number={({ compass }) => compass.meanCostUsd} />
          <ComparisonRow
            label="Plain LLM pass, same runs (nothing changed for it)"
            columns={columns}
            value={({ set, plain }) => `${plain.passed}/${plain.records} (${passesPerRun(set, "baseline").join(", ")})`}
          />
        </tbody>
      </table>
    </div>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-dim">
      {(["pass", "contract", "script"] as const).map((mark) => (
        <li key={mark} className="inline-flex items-center gap-1.5">
          <Mark cell={{ mark }} />
          {MARK_STYLE[mark].label}
        </li>
      ))}
      <li>One mark per run, oldest first.</li>
    </ul>
  );
}

export default async function EvalPage() {
  let sets: RunSet[] = [];
  let testCases: TestCaseDoc[] = [];
  let loadError: string | null = null;
  try {
    const [files, cases] = await Promise.all([loadRunFiles(), loadTestCases()]);
    sets = groupRunSets(files);
    testCases = cases;
  } catch (err) {
    loadError = err instanceof Error ? err.message : "Failed to load eval runs";
  }

  const columns: SetColumn[] = sets.map((set) => ({
    set,
    compass: summarise(recordsOf(set, "bpy-compass")),
    plain: summarise(recordsOf(set, "baseline")),
    reading: summariseReading(recordsOf(set, "bpy-compass"), testCases),
  }));
  const files = sets.flatMap((set) => set.files);
  const meta = provenanceOf(files.flatMap((file) => file.records));
  const hasTraceLinks = Boolean(process.env.SENTRY_ORG);

  return (
    <article className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Eval: plain LLM vs bpy-compass, before and after the trace fixes</h1>
        <p className="mt-3 max-w-3xl text-ink-dim">
          Twelve questions, each answered by the plain model and by the agent, each script executed in
          headless Blender in the exact build of its target version ({list(meta.builds, "one build per version")}).
          A result passes only when the script runs with the test case&apos;s assert script <em>and</em> the
          answer keeps its contract: WATCH OUT names every API change the case expects, SOURCES lists only
          Knowledge Base paths the agent actually read. Every set below is three full runs, because answers
          vary between runs even at temperature 0. Results are the JSON files in <code>eval/results</code>,
          shown unedited, failures included.
        </p>
      </header>

      <dl className="grid grid-cols-1 gap-3 rounded-md border border-line bg-panel p-4 font-mono text-xs sm:grid-cols-4">
        <div><dt className="text-ink-faint">model</dt><dd>{list(meta.models)}</dd></div>
        <div><dt className="text-ink-faint">provider (pinned, no fallback)</dt><dd>{list(meta.providers)}</dd></div>
        <div><dt className="text-ink-faint">temperature</dt><dd>{list(meta.temperatures)}</dd></div>
        <div><dt className="text-ink-faint">knowledge base</dt><dd>{list([...new Set(files.map((file) => `${file.backend}, ${file.embeddingModel}`))])}</dd></div>
      </dl>
      <p className="-mt-5 text-xs text-ink-faint">
        Read from the run records, never from the server&apos;s current configuration.
        {meta.mixed && <strong className="ml-1 text-bad">These runs mix more than one model, provider or temperature.</strong>}
      </p>

      {loadError && (
        <p className="rounded-md border border-bad/60 bg-bad/10 p-3 text-sm text-bad">Could not load eval runs: {loadError}</p>
      )}

      {!loadError && sets.length === 0 && (
        <p className="text-sm text-ink-dim">No eval runs yet. Run <code>yarn eval --label baseline-1</code> locally to fill this page.</p>
      )}

      {sets.length > 0 && (
        <>
          <section className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight">Before and after</h2>
            <ComparisonTable columns={columns} />
            <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[auto_1fr]">
              {sets.map((set) => (
                <div key={set.name} className="contents">
                  <dt className="font-mono text-ink">{set.name}</dt>
                  <dd className="text-ink-dim">{SET_NOTES[set.name] ?? "No note for this label."}</dd>
                </div>
              ))}
            </dl>
            <p className="max-w-3xl text-xs text-ink-faint">
              Percentages compare with the first set. Latency is measured on a laptop far from the database
              region, without the Blender run; cost is tokens times the price table stored in each run file,
              with cached input at the cached rate. Until 15 Dec 2026 this row priced all input at the full
              rate and showed a saving; the baseline prompt was almost fully cached, the trimmed one is not.
              The plain model was not changed between sets, so the spread of its pass count is the noise
              to read the agent&apos;s numbers against.
            </p>
            <p className="max-w-3xl text-xs text-ink-faint">
              &ldquo;Right documents&rdquo; was added on 15 Dec 2026, after these runs, and is not part of the pass
              rule. Each case lists by hand the documents that state the API facts it depends on
              (<code>mustRead</code> in <code>eval/cases</code>), and the recorded reads are checked against that
              list. The number in brackets is answers that passed without reading all of them: the model may
              have known the fact already, or picked it up from the outline or another document. Reading extra documents is not counted against an answer.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold tracking-tight">Per test case</h2>
            <Legend />
            <p className="text-xs text-ink-faint">
              Tokens, tool calls, paths and latency are the agent&apos;s means over the runs of the set.
              {hasTraceLinks && " Each mark links to the Sentry trace of that answer; opening it needs access to the Sentry project, the trace ids are in the result files."}
            </p>
            {[...sets].reverse().map((set, i) => (
              <details key={set.name} open={i === 0} className="rounded-md border border-line">
                <summary className="cursor-pointer bg-panel px-3 py-2 text-sm hover:bg-panel-2">
                  <span className="font-mono font-semibold">{set.name}</span>
                  <span className="ml-2 text-ink-dim">{SET_NOTES[set.name] ?? ""}</span>
                  <span className="ml-2 font-mono text-xs text-ink-faint">{set.files.map((file) => file.runId).join(" · ")}</span>
                </summary>
                <CaseTable set={set} testCases={testCases} />
              </details>
            ))}
          </section>
        </>
      )}
    </article>
  );
}
