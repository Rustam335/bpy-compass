import { versionTally, type ChatMessageMetadata, type ReadActivity, type ReadStatus, type SearchActivity, type ToolActivity } from "@/lib/tool-activity";

const READ_STATUS_STYLE: Record<ReadStatus, string> = {
  ok: "border-line-strong text-ink",
  stale: "border-warn/60 bg-warn/10 text-warn",
  "not found": "border-bad/60 bg-bad/10 text-bad",
};

const tokens = new Intl.NumberFormat("en-US");

function StepNumber({ n, failed }: { n: number; failed: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border font-mono text-[11px] ${
        failed ? "border-bad/60 text-bad" : "border-line-strong text-ink-faint"
      }`}
    >
      {n}
    </span>
  );
}

function Outcome({ state, error, children }: { state: ToolActivity["state"]; error?: string; children: React.ReactNode }) {
  if (state === "running") return <span className="text-ink-faint">running…</span>;
  if (state === "error") return <span className="text-bad">failed{error ? `: ${error.slice(0, 140)}` : ""}</span>;
  return <span className="text-ink-dim">{children}</span>;
}

function SearchRow({ activity }: { activity: SearchActivity }) {
  const best = activity.hits[0];
  return (
    <div className="min-w-0 space-y-1">
      <p className="break-words">
        <span className="font-semibold text-accent">search_docs</span> <span className="text-ink">&ldquo;{activity.query}&rdquo;</span>{" "}
        <span aria-hidden="true" className="text-ink-faint">→</span>{" "}
        <Outcome state={activity.state} error={activity.error}>
          {activity.hits.length === 0
            ? "0 hits"
            : `${activity.hits.length} hits from releases ${versionTally(activity.hits.map((hit) => hit.version))}`}
        </Outcome>
      </p>
      {best && (
        <p className="break-all text-ink-faint">
          best match {best.path} ({best.score.toFixed(3)})
        </p>
      )}
    </div>
  );
}

function ReadRow({ activity }: { activity: ReadActivity }) {
  const missing = activity.paths.filter((p) => p.status === "not found").length;
  const stale = activity.paths.filter((p) => p.status === "stale").length;
  const ok = activity.paths.length - missing;
  return (
    <div className="min-w-0 space-y-1.5">
      <p>
        <span className="font-semibold text-accent">read_docs</span>{" "}
        <span className="text-ink">{activity.paths.length} {activity.paths.length === 1 ? "path" : "paths"}</span>{" "}
        <span aria-hidden="true" className="text-ink-faint">→</span>{" "}
        <Outcome state={activity.state} error={activity.error}>
          {ok} ok
          {stale > 0 && <span className="text-warn">, {stale} old tutorial</span>}
          {missing > 0 && <span className="text-bad">, {missing} not found</span>}
        </Outcome>
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {activity.paths.map(({ path, status }) => (
          <li key={path} className={`break-all rounded-sm border px-1.5 py-0.5 ${status ? READ_STATUS_STYLE[status] : "border-line text-ink-dim"}`}>
            {path}
            {status && status !== "ok" && <span className="ml-1.5 font-sans text-[10px] uppercase tracking-wide">{status === "stale" ? "old tutorial" : status}</span>}
          </li>
        ))}
      </ul>
      {activity.readBeforeUsing.length > 0 && (
        <p className="break-all text-warn">told to read first: {activity.readBeforeUsing.join(", ")}</p>
      )}
    </div>
  );
}

function hasProblem(activity: ToolActivity): boolean {
  return activity.state === "error" || (activity.kind === "read" && activity.paths.some((p) => p.status === "not found"));
}

type Props = {
  activity: ToolActivity[];
  metadata: ChatMessageMetadata;
  /** The answer is still streaming: an empty list means "no call yet", not "no call at all". */
  isStreaming: boolean;
};

/** What the agent did with its tools for this answer, in call order, plus the trace it left in Sentry. */
export function ToolActivityPanel({ activity, metadata, isStreaming }: Props) {
  if (activity.length === 0 && isStreaming) return null;
  const { traceId, traceUrl, inputTokens, outputTokens } = metadata;
  return (
    <section aria-label="Tool activity" className="rounded-md border border-line bg-bg">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-3 py-1.5 text-xs">
        <span className="font-semibold">
          Tool activity
          <span className="ml-2 font-normal text-ink-faint">
            {activity.length} {activity.length === 1 ? "call" : "calls"}
            {inputTokens !== undefined && ` · ${tokens.format(inputTokens)} tokens in`}
            {outputTokens !== undefined && ` · ${tokens.format(outputTokens)} out`}
          </span>
        </span>
        {traceId &&
          (traceUrl ? (
            <a href={traceUrl} target="_blank" rel="noopener noreferrer" className="font-mono text-ink-dim underline decoration-line-strong underline-offset-4 hover:text-accent">
              Sentry trace {traceId.slice(0, 8)}
            </a>
          ) : (
            <span className="font-mono text-ink-faint">trace {traceId.slice(0, 8)}</span>
          ))}
      </header>
      {activity.length === 0 ? (
        <p className="px-3 py-2.5 text-xs text-warn">
          The agent answered without opening the Knowledge Base. Treat the script as unverified.
        </p>
      ) : (
        <ol className="space-y-3 px-3 py-3 font-mono text-xs leading-relaxed">
          {activity.map((item, i) => (
            <li key={item.id} className="flex gap-2.5">
              <StepNumber n={i + 1} failed={hasProblem(item)} />
              {item.kind === "search" ? <SearchRow activity={item} /> : <ReadRow activity={item} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
