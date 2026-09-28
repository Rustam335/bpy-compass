# bpy-compass

> **Blender Python answers that run on the version you actually have.**
> Every answer is grounded in a Sanity Context Knowledge Base built from the official release notes, and says which popular pattern broke, in which version, and what replaced it.

[![Live app](https://img.shields.io/badge/live-bpy--compass.vercel.app-e87d0d?style=flat-square)](https://bpy-compass.vercel.app)
[![Demo video](https://img.shields.io/badge/demo-3%20min%20video-625df5?style=flat-square&logo=loom&logoColor=white)](https://www.loom.com/share/8f5408db7eb94aad81d7fc9b1ab06a23)
[![Sanity Context](https://img.shields.io/badge/Sanity-Context%20MCP-f03e2f?style=flat-square&logo=sanity&logoColor=white)](https://www.sanity.io/docs/ai/sanity-context)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Blender](https://img.shields.io/badge/Blender-3.6%20%C2%B7%204.2%20%C2%B7%204.5%20%C2%B7%205.0-e87d0d?style=flat-square&logo=blender&logoColor=white)](https://docs.blender.org/api/current/)
[![Eval](https://img.shields.io/badge/headless%20eval-11%2F12%20vs%208%2F12-7cc36e?style=flat-square)](https://bpy-compass.vercel.app/eval)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](LICENSE)

![bpy-compass: 4.2 → BLENDER_EEVEE_NEXT / FAST, 5.0 → BLENDER_EEVEE / FLOAT, plain LLM 8/12 vs bpy-compass 11/12](.github/readme/banner.png)

Entry for the **DEV Sanity Challenge, Path One: Ship an Agent That Queries Real Content.**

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

### 📊 The receipts
Open [`/eval`](https://bpy-compass.vercel.app/eval): every script from both contenders, executed in headless Blender, failures included.

## 🏗️ Architecture

```
Browser ── Next.js (App Router, Vercel)
              │  /api/chat  (server-only, rate-limited)
              ├── Vercel AI SDK ── OpenRouter ── z-ai/glm-5.3-flash, provider pinned, temperature 0 (lib/model.ts)
              └── MCP client ──► Sanity Context MCP (mode: knowledge_base)
                                     └── Knowledge Base "bpy-compass"
                                           ├── dataset source : *[_type=="apiChange"]  (27 curated changes)
                                           ├── website source : release notes 2.80 · 3.6 · 4.0 · 4.1 · 4.2 · 4.4 · 4.5 · 5.0
                                           └── file source    : 4 deliberately stale tutorials (kb-sources/stale)

Local only:
scripts/eval.ts ─► agent + baseline ─► blender -b --python ─► evalRun documents in Sanity ─► /eval
```

Per request:

1. The server fetches the Knowledge Base outline and inlines it into the system prompt with the requested Blender version, so the model knows which entry paths exist.
2. The model calls `knowledge_base_read` with the paths it needs (up to five tool steps). The UI shows the paths as they are read.
3. The answer comes back in the three-block contract above.

## 🧠 How Sanity is used

| Source | What it contributes |
|---|---|
| **Dataset** (`apiChange`, 27 docs) | Symbol, kind (removed / renamed / behavior), replacement, before/after code, the `blenderVersion` it changed in, and the release-note URL it was verified against. The *relationship* a keyword search cannot reconstruct |
| **Website** (8 release-note pages) | The official Python API release notes, 2.80 to 5.0 |
| **Files** (4 stale tutorials) | Written in the 2.7x style on purpose, so the build *finds* the conflicts a real user runs into |

**What the build found.** Adding the stale tutorials next to the release notes made Sanity Context raise **6 Critical conflicts** (EEVEE identifier, boolean solver names, `calc_normals` removal, ...). Four of them were facts that are *true for different versions*, so "pick a side" was the wrong tool. They were resolved with version-scoped picks plus standing Instructions. Before/after screenshots are on the [How it works](https://bpy-compass.vercel.app/about) page.

> Lesson: stale tutorials that carry an "intentionally outdated" banner produce **zero** conflicts, because the build reads the banner and files them as history. Real stale tutorials have no banner, so neither do ours (see `kb-sources/stale/ATTRIBUTION.md`).

**Project details:** Sanity project `uuc8lnyk` · public dataset `production` · Knowledge Base `bpy-compass` (`kbMlSqMSn4Q9`) · MCP endpoint `bpy-compass` · Studio at [`/studio`](https://bpy-compass.vercel.app/studio).

## 📊 Eval

Same model, same prompt, temperature 0. Only the Knowledge Base differs. Each script runs in headless Blender (one exact build per target: 4.2.23 LTS, 4.5.14 LTS, 5.0.1), followed by the test case's assert script.

| | Plain LLM | bpy-compass |
|---|---|---|
| **Pass rate** (run of 25 Sep 2026) | **8/12** | **11/12** |

- The gap is at the newest boundary: on cases 10 and 12 the baseline writes the 4.2–4.5 names (`BLENDER_EEVEE_NEXT`, `FAST`) into a 5.0 script and Blender rejects both.
- bpy-compass's one failure (case 12) is a scripting bug unrelated to versions: it knew `FAST` became `FLOAT`, but created the cutter with `objects.new` without linking it and then called `select_set`. It stays in the table.
- Under the old harness (script execution only, baseline with a different prompt) the same cases scored 11/12 vs 12/12. The stricter numbers are the ones that count.

<details>
<summary><b>Eval rules (so the numbers mean something)</b></summary>

- Exact model ID, one pinned provider (`allow_fallbacks: false`), temperature 0. All three are constants in `lib/model.ts` and printed on `/eval`.
- Baseline and bpy-compass share model, provider, temperature, output contract and user prompt. The system prompt differs only in the Knowledge Base: the compass gets the KB tools, the KB outline and the rules for using them; the baseline is told it has no Knowledge Base (`buildBaselinePrompt` in `lib/prompt.ts` is `buildSystemPrompt` with `knowledgeBase: false`).
- Grounding policy: answers are grounded in the Knowledge Base first. Code the KB does not back is allowed, but must start with a `# NOT in Knowledge Base:` comment and is never cited as a source.
- Every generated script is executed in headless Blender with `--factory-startup`, followed by the test case's assert script. Failures are stored and shown unedited.
- A result passes only if the script ran **and** the answer kept its contract (issue #2): WATCH OUT must name every `apiChange` the test case expects that is a trap, i.e. kind removed/renamed/behavior (old symbol and replacement, keyword match, see `lib/eval-contract.ts`; an `added` API is not a trap), and SOURCES must list at least one Knowledge Base entry and only entries that were actually passed to `knowledge_base_read` in that answer. The three verdicts (`blenderPassed`, `watchOutPassed`, `sourcesPassed`) and the failure reasons are stored on each `evalRun`; the SOURCES check does not apply to the baseline.
- One exact Blender build per target version. The harness runs `blender --version` for every target before the first LLM call and aborts on a mismatch, and each `evalRun` records the build that executed it (issue #1).
- `/eval` shows one run: the newest `runId` that has both contenders for every test case (issues #4, #5). Results from different runs are never paired; if no run is complete, the newest one is shown flagged as partial, with missing cells marked "not run" and left out of the pass-rate denominator. Model, provider and temperature on the page are read from the displayed records, and a run mixing configurations is flagged (issue #6).

</details>

## ⚡ Quickstart

```bash
yarn install --ignore-engines      # Node 22.16 locally; one transitive dep asks for >=22.20
cp .env.example .env.local         # fill in Sanity + OpenRouter values
yarn dev                           # http://localhost:3000, Studio at /studio
```

| Script | What it does |
|---|---|
| `yarn dev` / `yarn build` | Next.js app |
| `yarn typecheck` | `next typegen && tsc --noEmit` |
| `yarn test` | Unit tests for the prompt, rate limiter, eval CLI parsing, contract checks and run selection |
| `yarn schema:deploy` | Deploy Sanity schema |
| `yarn seed` | Seed `blenderVersion`, `apiChange` and `testCase` from `sanity/seed/*.json` |
| `yarn eval [--dry-run] [--only N]` | Run baseline vs bpy-compass in headless Blender, write `evalRun` docs |

The eval harness needs one local Blender build per target version used by the test cases (`BLENDER_BIN_36`, `BLENDER_BIN_42`, `BLENDER_BIN_45`, `BLENDER_BIN_50`; portable zips from download.blender.org work). Each build is checked with `blender --version` before the run, so a test case targeting 4.2 can only execute in Blender 4.2. Blender does not run on Vercel; the site only displays stored results on `/eval`.

## 🗂️ Repository layout

```
app/          page.tsx (chat + version picker) · eval/ · about/ · studio/ · api/chat/route.ts
lib/          model.ts · prompt.ts · context-mcp.ts · sanity.ts · rate-limit.ts · env.ts
              eval-contract.ts (WATCH OUT / SOURCES checks) · eval-runs.ts (run selection for /eval)
tests/        node:test suites for the pure helpers (`yarn test`)
sanity/       schemaTypes/ (apiChange, blenderVersion, testCase, evalRun) · seed/*.json
scripts/      eval.ts · seed-api-changes.ts · load-env.ts
kb-sources/   stale/ tutorials uploaded as KB file sources + ATTRIBUTION.md
public/       screenshots used on the About page
```

## ⚠️ Limits

- Four target versions: 3.6, 4.2, 4.5 and 5.0.
- Twelve eval cases on one model (GLM 5.3 Flash). They show where the Knowledge Base helps this model, not how every model behaves; a stronger model may already know some of the 5.0 renames.
- The Knowledge Base is only as right as its sources. Case 8 needed a human-written Instruction to fix a wrong entry.
- Code outside the Knowledge Base is marked `# NOT in Knowledge Base:`, not verified. It can still be wrong.

## 🙏 Contributors

- [Rustam335](https://github.com/Rustam335): author.
- [kiky217](https://github.com/kiky217) (KY): independent code review before publication. Filed issues #1 to #13, covering the eval harness (exact Blender build per target, contract checks, run pairing, `--only`, temp files), the API route (message validation, model-config guard, rate limiter) and the grounding policy. Every issue was fixed and is referenced in the commits.

## License

MIT. The stale tutorials in `kb-sources/stale/` were written for this project; the official release notes are © Blender Foundation and are read as website sources, not redistributed.
