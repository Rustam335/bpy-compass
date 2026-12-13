import Link from "next/link";
import { NOT_IN_KB_MARKER } from "@/lib/prompt";

const REPO_URL = "https://github.com/Rustam335/bpy-compass";
const SANITY_POST_URL = "https://dev.to/rustam335/bpy-compass-blender-python-answers-that-run-on-the-version-you-actually-have-5gdi";

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-10 mb-3 text-xl font-semibold tracking-tight">{children}</h2>;
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded-sm border border-line bg-panel px-1">{children}</code>;
}

export default function AboutPage() {
  return (
    <article className="max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight">How bpy-compass works</h1>
      <p className="mt-3 text-ink-dim">
        The Blender Python API changes in every major release, and the internet is full of tutorials
        that no longer run. A plain LLM answers from a memory that blends every version together.
        bpy-compass answers for one version, from release notes it has to open first, and every run
        leaves a trace that shows what it opened.
      </p>

      <dl className="mt-6 grid gap-x-6 gap-y-2 rounded-md border border-line bg-panel p-4 font-mono text-xs sm:grid-cols-[auto_1fr]">
        <dt className="text-ink-faint">Knowledge Base</dt>
        <dd>29 markdown files in kb/, 118 sections in Postgres with pgvector (Neon)</dd>
        <dt className="text-ink-faint">Embeddings</dt>
        <dd>baai/bge-m3, 1024 dimensions</dd>
        <dt className="text-ink-faint">Model</dt>
        <dd>z-ai/glm-5.3-flash via OpenRouter, provider z-ai (pinned), temperature 0</dd>
        <dt className="text-ink-faint">Tracing</dt>
        <dd>Sentry Agent Tracing: model calls, tool calls, embeddings, database queries</dd>
        <dt className="text-ink-faint">Code</dt>
        <dd>
          <a href={REPO_URL} className="underline hover:text-accent">
            github.com/Rustam335/bpy-compass
          </a>
        </dd>
      </dl>

      <H2>Pipeline</H2>
      <pre className="overflow-x-auto rounded-md border border-line bg-panel p-4 text-xs leading-relaxed">
{`Browser ── Next.js (App Router, Vercel)
              │  POST /api/chat  { messages, version }   header: x-conversation-id
              ├── system prompt = rules + outline of the documents that apply to that version
              ├── Vercel AI SDK ── OpenRouter ── pinned model + provider
              │     ├── search_docs(query) ── embed ──► nearest sections, target version and older
              │     └── read_docs(paths)   ──────────► section text; an old tutorial comes back
              │                                         flagged, with the release notes to read first
              └── Sentry: one trace per answer
                    invoke_agent ─ generate_content ─ execute_tool ─ embeddings ─ db

kb/**/*.md ── yarn kb:ingest ──► Postgres + pgvector ── yarn kb:outline ──► kb/outline.json

Local only:
scripts/eval.ts ─► agent + plain model ─► blender -b --python ─► eval/results/*.json ─► /eval`}
      </pre>
      <p className="mt-3 text-sm text-ink-dim">
        The agent has two tools, <Code>search_docs</Code> and <Code>read_docs</Code>. The outline in
        its prompt lists the document paths, so a typical answer is one read call; search is the
        fallback when the outline does not name the right section. The panel under each answer
        shows the calls it made.
      </p>

      <H2>What is in the Knowledge Base</H2>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
        <li>
          The Python API release notes for 2.80, 3.6, 4.0, 4.1, 4.2, 4.4, 4.5 and 5.0, copied
          verbatim from the Blender developer documentation (CC BY-SA 4.0).
        </li>
        <li>
          One <Code>api-changes.md</Code> per release: 27 curated changes, each with the symbol, the
          kind of change, the replacement and before/after code. That structure is what lets the
          agent say &ldquo;removed in 4.0, use <Code>context.temp_override()</Code>&rdquo; instead
          of guessing.
        </li>
        <li>
          Four tutorials written in the old style on purpose. Real stale tutorials carry no warning
          banner, so neither do these; they are the trap the agent has to get past.
        </li>
      </ul>

      <H2>What the traces changed</H2>
      <p className="text-sm leading-relaxed">
        The eval ran three times under tracing before anything was tuned. Reading the spans of those
        36 answers turned up three things the pass rate alone did not show:
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed">
        <li>
          <strong>The outline was a token tax.</strong> It was re-sent with every model call and made
          up about 80% of the 11,878 input tokens per answer. It is now rendered per target version,
          one line per file with a few keywords.
        </li>
        <li>
          <strong>Search returned documents the answer could not use.</strong> 17 of 75 hits were
          from releases newer than the target and 7 were old tutorials. Search is now limited in SQL
          to the target release and older, and never returns a tutorial.
        </li>
        <li>
          <strong>Most database queries paid for a new connection.</strong> 71% of the query spans
          took 1 to 1.9 seconds instead of 0.26, because the connection was closed between two model
          calls. It is now kept open and warmed while the first model call runs.
        </li>
      </ul>
      <p className="mt-3 text-sm leading-relaxed">
        After the fixes the agent passes 34 of 36 answers (29 before), with 43% fewer input tokens
        and about a quarter less latency. One fix made things worse first: the trimmed outline
        dropped the titles, and the agent stopped opening the 2.80 notes one question needs. That
        intermediate result is kept. The numbers for every step, failures included, are on the{" "}
        <Link href="/eval" className="underline hover:text-accent">
          eval page
        </Link>
        .
      </p>

      <H2>Honesty rules</H2>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
        <li>Every answer lists the Knowledge Base paths it read, and only those.</li>
        <li>
          If the Knowledge Base does not cover a question, the agent says so. When it covers only part
          of it, the rest may come from the model&apos;s own knowledge, but every such code section is
          marked <code>{NOT_IN_KB_MARKER}</code> inside the script and is never cited as a source.
        </li>
        <li>
          <Link href="/eval" className="underline hover:text-accent">
            Eval results
          </Link>{" "}
          come from real headless-Blender runs and are shown as they ran. The plain model and
          bpy-compass share the same model, provider, temperature, output contract and user prompt;
          the only difference is that the plain model has no Knowledge Base.
        </li>
      </ul>

      <H2>History</H2>
      <p className="text-sm leading-relaxed text-ink-dim">
        The first version of bpy-compass read its Knowledge Base through Sanity Context and was an
        entry for the DEV Sanity Challenge (
        <a href={SANITY_POST_URL} className="underline hover:text-accent">
          write-up
        </a>
        ). The Knowledge Base has since moved to Postgres, so eval numbers from that version and
        from this one are not directly comparable.
      </p>
    </article>
  );
}
