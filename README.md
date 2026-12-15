# bpy-compass

> **Blender Python answers that run on the version you actually have.**
> Every answer is read from a Knowledge Base built from the official release notes, says which popular pattern broke, in which version, and what replaced it, and leaves a Sentry trace of every model call, tool call and database query behind it.

[![Live app](https://img.shields.io/badge/live-bpy--compass.vercel.app-e87d0d?style=flat-square)](https://bpy-compass.vercel.app)
[![Sentry Agent Tracing](https://img.shields.io/badge/Sentry-Agent%20Tracing-362d59?style=flat-square&logo=sentry&logoColor=white)](https://docs.sentry.io/platforms/javascript/guides/nextjs/agent-tracing/vercelai/)
[![Postgres + pgvector](https://img.shields.io/badge/Postgres-pgvector-4169e1?style=flat-square&logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Blender](https://img.shields.io/badge/Blender-3.6%20%C2%B7%204.2%20%C2%B7%204.5%20%C2%B7%205.0-e87d0d?style=flat-square&logo=blender&logoColor=white)](https://docs.blender.org/api/current/)
[![Eval](https://img.shields.io/badge/headless%20eval-34%2F36%20vs%2024%2F36-7cc36e?style=flat-square)](https://bpy-compass.vercel.app/eval)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](LICENSE)

Entry for the **DEV Sentry Agent Tracing Challenge**. The first version of this project read its Knowledge Base through Sanity Context and was an entry for the DEV Sanity Challenge ([write-up](https://dev.to/rustam335/bpy-compass-blender-python-answers-that-run-on-the-version-you-actually-have-5gdi)); the Knowledge Base now lives in Postgres, so eval numbers from the two versions are not directly comparable.

---

## 🧭 The problem

You copy a render-setup script from a Blender 4.2 tutorial, run it in Blender 5.0, and get:

> `TypeError: bpy_struct: item.attr = val: enum "BLENDER_EEVEE_NEXT" not found in ('BLENDER_EEVEE', ...)`

Ask a plain LLM to write that script for 5.0 and it can hand you the very same line. That is exactly what happened in the eval below (case 10).

The `bpy` API breaks in almost every major release: `scene.objects.link` died in 2.80, the context-override dict for operators died in 4.0, the EEVEE engine identifier changed in 4.2 and changed back in 5.0, the fast boolean solver was renamed in 5.0. Old tutorials keep ranking, and a plain LLM answers from a memory where every version is blended together.

**bpy-compass** answers for the version you pick, from a Knowledge Base whose conflicts a human has already resolved. Every answer has three blocks:

| Block | What it holds |
|---|---|
| **ANSWER** | A script valid for the requested version |
| **WATCH OUT** | Patterns that stopped working, in which version, and what replaced them. Each bullet cites its Knowledge Base entry |
| **SOURCES** | The Knowledge Base entry paths the agent actually read |

Code the Knowledge Base does not back is marked `# NOT in Knowledge Base:` and highlighted, never cited.

## 🎯 Try it

> **Live app:** https://bpy-compass.vercel.app (no login, 10 questions per minute per IP)

### 🔀 Same question, two versions
Pick **4.2**, click *"Set the render engine to EEVEE and the boolean solver to the fast one."* → `BLENDER_EEVEE_NEXT` and `FAST`. Switch to **5.0**, click it again → `BLENDER_EEVEE` and `FLOAT`. A keyword search over the release notes returns both identifiers with no way to tell which one applies to you.

![The same question on Blender 4.2 and 5.0](.github/readme/versions-4.2-vs-5.0.png)

### 🧟 The stale tutorial, side by side
On **4.5**, click *"Join two meshes with a boolean union and apply it."*, then **Show what a stale tutorial would say**. The old-tutorial version appears next to the answer, and WATCH OUT already names every line that breaks.

### 🚫 Outside the Knowledge Base
Ask *"Add a text object that says Hello and extrude it 0.2 units."* The Knowledge Base has no entry for text objects, so those lines come back highlighted as `# NOT in Knowledge Base:` instead of with an invented citation.

### 🔎 What the agent opened
Under every answer, **Tool activity** lists the calls the agent made: what it searched, which releases the hits came from, which paths it read, and whether one was an old tutorial or did not exist. It is the same information Sentry records as tool spans.

### 📊 The receipts
Open [`/eval`](https://bpy-compass.vercel.app/eval): every script from both contenders, executed in headless Blender, three runs before the trace-driven fixes and three after each round, failures included.

## 🏗️ Architecture

```
Browser ── Next.js (App Router, Vercel)
              │  POST /api/chat  { messages, version }   header: x-conversation-id   (rate-limited)
              ├── system prompt = rules + outline of the documents that apply to that version
              ├── Vercel AI SDK ── OpenRouter ── z-ai/glm-5.3-flash, provider pinned, temperature 0 (lib/model.ts)
              │     ├── search_docs(query) ── embed (baai/bge-m3) ──► nearest sections, target version and older
              │     └── read_docs(paths)   ───────────────────────► section text; an old tutorial comes back
              │                                                      flagged, with the release notes to read first
              └── Sentry: one trace per answer
                    invoke_agent ─ generate_content ─ execute_tool ─ embeddings ─ db

kb/**/*.md ── yarn kb:ingest ──► Postgres + pgvector (Neon) ── yarn kb:outline ──► kb/outline.json

Local only:
scripts/eval.ts ─► agent + plain model ─► blender -b --python ─► eval/results/*.json ─► /eval
```

Per request:

1. The server renders the Knowledge Base outline for the requested Blender version (one line per file, with keywords) into the system prompt, so the model knows which paths exist.
2. The model calls `read_docs` with the paths it needs, or `search_docs` when the outline does not name the right section (up to five steps). The page shows each call.
3. The answer comes back in the three-block contract above, with the trace id of the run.

## 📚 Knowledge Base

Everything the agent can read is markdown in [`kb/`](kb/README.md); the database is a build artifact of that folder.

| Source | What it contributes |
|---|---|
| **Release notes** (18 files) | The official Python API release notes for 2.80, 3.6, 4.0, 4.1, 4.2, 4.4, 4.5 and 5.0, verbatim |
| **`api-changes.md`** (27 changes, one file per release) | Symbol, kind (removed / renamed / behavior), replacement and before/after code, each checked against the release note it links |
| **Stale tutorials** (4 files) | Written in the 2.7x style on purpose and without a warning banner, like the real ones |

## 🔬 What the traces changed

The 12-case eval ran three times under tracing before anything was tuned. Each case and contender is one trace, tagged with case id, target version, run id and label; the web app sends the same span shape. Reading the spans of the 36 baseline answers gave three findings and several rejected guesses.

| Finding | Evidence in the spans | Fix |
|---|---|---|
| **Outline tax** | The first model call of every answer carried about 4,300 input tokens against 311 for the plain model, and the outline was re-sent on each of 2.47 calls per answer: about 80% of 11,878 input tokens | Outline rendered per target version, one line per file with keywords (`lib/kb-outline.ts`) |
| **Unusable search hits** | 17 of 75 `search_docs` hits came from releases newer than the target, 7 were old tutorials; an old tutorial was read in 12 of 36 answers | SQL filter to the target release and older, never a tutorial; the target version is bound on the server (`lib/kb.ts`, `lib/tools.ts`) |
| **Reconnecting database** | 71% of `db` spans took 1.0 to 1.9 s instead of 0.26 s: the pool closed idle connections after 10 s, shorter than one model call | Longer idle timeout, keep-alive, warm-up query during the first model call (`lib/db.ts`) |

Looked for and not found: paths that do not exist (0 of 79 reads), reading too many paths (2.2 per answer of 20 allowed), swallowed tool errors (0), retrieval dominating latency (model calls were 83% of agent time).

| bpy-compass, 36 answers per set | baseline | after | after2 | after3 |
|---|---|---|---|---|
| **Pass** | 29/36 | 27/36 | 34/36 | **34/36** |
| Input tokens / answer | 11,878 | 5,693 | 6,649 | 6,741 |
| Latency / answer | 13.6 s | 11.1 s | 9.9 s | 10.0 s |
| Input tokens from the provider's cache | 10,754 | 133 | 69 | 0 |
| Cost / answer | $0.00069 | $0.00103 | $0.00118 | $0.00120 |
| Answers citing a path never read | 4 | 3 | 0 | 0 |
| Plain LLM pass, same runs | 25/36 | 22/36 | 26/36 | 24/36 |

- `after` made the pass rate worse: the trimmed outline dropped the titles and the agent stopped opening the 2.80 notes that case 3 needs (0/3). `after2` put keywords back and added the rule that only read paths may be cited. The `after` files stay in the repository.
- `after3` links each old tutorial to the release notes that replaced its calls. It did not move the total; the evidence for it is two traces of case 4 in which the agent follows the link and uses `temp_override` instead of copying the removed override dictionary.
- The plain model was never changed, and its pass count moved between 22 and 26. That is the noise band to read the agent's numbers against.
- Latency was measured on a laptop far from the database region.
- The outline fix cut tokens but raised the cost per answer. The provider caches prompt prefixes on its own and bills them at a fifth of the input price: 88 of 89 baseline calls hit that cache, 0 of 86 in `after3`, whose prompts are shorter. Until 15 Dec 2026 this table priced all input at the full rate and showed a saving.

## 📊 Eval

Same model, same prompt, temperature 0. Only the Knowledge Base differs. Each script runs in headless Blender (one exact build per target: 4.2.23 LTS, 4.5.14 LTS, 5.0.1), followed by the test case's assert script. Answers vary between runs even at temperature 0, so every set is three full runs.

| Latest set (`after3`, 11 Dec 2026) | Plain LLM | bpy-compass |
|---|---|---|
| **Pass rate, 3 runs of 12 cases** | **24/36** | **34/36** |

- The clearest gap is at the newest boundary: cases 10 and 12 target 5.0, where the plain model fails 6 of 6 and bpy-compass passes 6 of 6.
- bpy-compass's two failures: case 4 once (a working script whose WATCH OUT does not mention the removed override dictionary) and case 1 once (an object that was never linked to the view layer, unrelated to versions). Both stay in the table.

<details>
<summary><b>Eval rules (so the numbers mean something)</b></summary>

- Exact model ID, one pinned provider (`allow_fallbacks: false`), temperature 0. All three are constants in `lib/model.ts`, stored on every record and printed on `/eval` from the records.
- Baseline and bpy-compass share model, provider, temperature, output contract and user prompt. The system prompt differs only in the Knowledge Base: the compass gets the KB tools, the KB outline and the rules for using them; the baseline is told it has no Knowledge Base (`buildBaselinePrompt` in `lib/prompt.ts` is `buildSystemPrompt` with `knowledgeBase: false`).
- Grounding policy: answers are grounded in the Knowledge Base first. Code the KB does not back is allowed, but must start with a `# NOT in Knowledge Base:` comment and is never cited as a source.
- Every generated script is executed in headless Blender with `--factory-startup`, followed by the test case's assert script. Failures are stored and shown unedited.
- A result passes only if the script ran **and** the answer kept its contract (issue #2): WATCH OUT must name every API change the test case expects that is a trap, i.e. kind removed/renamed/behavior (old symbol and replacement, keyword match, see `lib/eval-contract.ts`; an `added` API is not a trap), and SOURCES must list at least one Knowledge Base path and only paths that were actually passed to `read_docs` in that answer. The three verdicts (`blenderPassed`, `watchOutPassed`, `sourcesPassed`) and the failure reasons are stored on each record; the SOURCES check does not apply to the baseline.
- One exact Blender build per target version. The harness runs `blender --version` for every target before the first LLM call and aborts on a mismatch, and each record stores the build that executed it (issue #1).
- `/eval` also shows whether the agent read the right documents. Each case lists them by hand (`mustRead`: one group per API fact, any path of a group is enough) and `lib/eval-reading.ts` compares the list with the recorded reads. It was added after the recorded runs and is not part of the pass rule: in the last set 29 of 36 answers read what they should have, and 6 passed without it. In case 4 it separates the results exactly, over all 12 recorded answers: the 6 failures skipped the 4.0 note on context overrides, the 6 passes read it.
- Each run is one file in `eval/results` with its label, router, embedding model and price table; every record carries tokens, tool calls, paths read, latency, cost and its Sentry trace id. `/eval` groups runs by label (`baseline-1..3` is the set `baseline`), shows every run of a set as its own mark, and never combines records of different sets (issue #4). Recorded runs go to OpenRouter directly; a dev router is refused.

</details>

## ⚡ Quickstart

```bash
yarn install --ignore-engines      # Node 22.16 locally; one transitive dep asks for >=22.20
cp .env.example .env.local         # OpenRouter key, Postgres URL, Sentry DSN
psql "$DATABASE_URL" -f db/schema.sql
yarn kb:ingest && yarn kb:outline  # embed kb/ into Postgres, write the outline
yarn dev                           # http://localhost:3000
```

| Script | What it does |
|---|---|
| `yarn dev` / `yarn build` | Next.js app |
| `yarn typecheck` | `next typegen && tsc --noEmit` |
| `yarn test` | Unit tests for the prompt, Knowledge Base queries, chunker, tool activity, rate limiter, eval CLI, contract checks and summaries |
| `yarn kb:fetch` | Rebuild `kb/` from the upstream release notes and the seed |
| `yarn kb:ingest` / `yarn kb:outline` | Chunk, embed and upsert `kb/` into Postgres; write `kb/outline.json` and `kb/stale-links.json` |
| `yarn eval [--dry-run] [--only N] [--label name-1]` | Run plain LLM vs bpy-compass in headless Blender under tracing, write `eval/results/<runId>.json` |
| `yarn eval:summary [--label name]` | Pass rate, tokens, tool use, latency and cost per contender, plus a per-case grid |

The eval harness needs one local Blender build per target version used by the test cases (`BLENDER_BIN_36`, `BLENDER_BIN_42`, `BLENDER_BIN_45`, `BLENDER_BIN_50`; portable zips from download.blender.org work). Each build is checked with `blender --version` before the run, so a test case targeting 4.2 can only execute in Blender 4.2. Blender does not run on Vercel; the site only displays the stored result files on `/eval`.

## 🗂️ Repository layout

```
app/          page.tsx (chat + version picker) · eval/ · about/ · api/chat/route.ts
              components/ chat.tsx · answer.tsx · tool-activity.tsx
lib/          model.ts · prompt.ts · tools.ts (search_docs, read_docs) · kb.ts (all SQL) · db.ts · embeddings.ts
              kb-outline.ts · kb-stale-links.ts · kb-markdown.ts (chunker) · telemetry.ts (Sentry helpers)
              eval-contract.ts · eval-store.ts · eval-summary.ts · tool-activity.ts · rate-limit.ts · env.ts
kb/           the Knowledge Base as markdown (release notes, api-changes, stale tutorials) + generated outline
db/           schema.sql (docs table, pgvector index)
eval/         cases/*.json · asserts/*.py · results/*.json · legacy/ (runs from the Sanity version)
scripts/      eval.ts · eval-summary.ts · fetch-kb.ts · ingest.ts · build-outline.ts · sentry-init.ts
tests/        node:test suites for the pure helpers (`yarn test`)
kb-sources/   seed/api-changes.json · stale/ tutorials + ATTRIBUTION.md · sanity-export/ (the previous Knowledge Base)
```

## ⚠️ Limits

- Four target versions: 3.6, 4.2, 4.5 and 5.0.
- Twelve eval cases on one model (GLM 5.3 Flash). They show where the Knowledge Base helps this model, not how every model behaves; a stronger model may already know some of the 5.0 renames.
- 36 answers per set is a small sample: the unchanged plain model moved by four passes between sets.
- The Knowledge Base is only as right as its sources, and the agent can still pick the wrong document: case 4 fails when it never opens the note about the removed override dictionary.
- Trace links on `/eval` and under answers open in Sentry and need access to the project.
- Code outside the Knowledge Base is marked `# NOT in Knowledge Base:`, not verified. It can still be wrong.

## 🙏 Contributors

- [Rustam335](https://github.com/Rustam335): author.
- [kiky217](https://github.com/kiky217) (KY): independent code review before publication. Filed issues #1 to #13, covering the eval harness (exact Blender build per target, contract checks, run pairing, `--only`, temp files), the API route (message validation, model-config guard, rate limiter) and the grounding policy. Every issue was fixed and is referenced in the commits.

## License

Code: MIT. The stale tutorials in `kb-sources/stale/` and `kb/stale/` were written for this project (MIT). The release notes in `kb/<version>/release-notes*.md` are copied unmodified from [blender-developer-docs](https://projects.blender.org/blender/blender-developer-docs), © Blender Foundation and contributors, CC BY-SA 4.0; see [`kb/README.md`](kb/README.md).
