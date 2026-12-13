/**
 * The agent's Knowledge Base tools, as plain AI SDK tools (no MCP). Shared by /api/chat and
 * scripts/eval.ts so production and eval call the Knowledge Base the same way.
 */
import { tool } from "ai";
import { z } from "zod";
import { MAX_READ_PATHS, readDocs, searchDocs, type KbDeps, type ReadResult, type SearchHit } from "./kb";

export const SEARCH_TOOL = "search_docs";
export const READ_TOOL = "read_docs";

export interface KbToolOptions {
  /** Blender version of this answer. The search filter is bound to it, not to what the model passes. */
  targetVersion: string;
  /** Called once per `search_docs` call with the tokens the query embedding cost. */
  onEmbeddingTokens?: (tokens: number) => void;
  /** Test seam; defaults to Postgres + the pinned embedding model. */
  deps?: KbDeps;
}

export function createKbTools(opts: KbToolOptions) {
  return {
    [SEARCH_TOOL]: tool({
      description:
        `Semantic search over the Knowledge Base, limited to release notes that apply to Blender ${opts.targetVersion} (that release and older). Returns the best-matching document paths with title, version and score. Follow up with read_docs to get the content.`,
      inputSchema: z.object({
        query: z.string().min(1).describe("What to look for, e.g. 'boolean modifier solver enum'."),
      }),
      execute: async ({ query }): Promise<SearchHit[]> => {
        const { hits, embeddingTokens } = await searchDocs({ query, version: opts.targetVersion }, opts.deps);
        opts.onEmbeddingTokens?.(embeddingTokens);
        return hits;
      },
    }),
    [READ_TOOL]: tool({
      description: `Read Knowledge Base documents by path (max ${MAX_READ_PATHS}). Paths come from the outline or from search_docs.`,
      inputSchema: z.object({
        paths: z.array(z.string()).min(1).max(MAX_READ_PATHS).describe("Document paths, copied verbatim."),
      }),
      execute: async ({ paths }): Promise<ReadResult[]> => readDocs(paths, opts.deps, { targetVersion: opts.targetVersion }),
    }),
  };
}

interface StepLike {
  toolCalls: { toolName: string; input: unknown }[];
  toolResults: { toolName: string; output: unknown }[];
  /** AI SDK step content; a tool whose execute() threw appears here as a `tool-error` part. */
  content?: { type: string }[];
}

export interface ToolUsage {
  toolCalls: number;
  /** Tool calls whose execute() threw (database or embedding failure), not "not found". */
  toolErrors: number;
  searchCalls: number;
  /** Every path passed to read_docs, duplicates included. */
  pathsRead: string[];
  /** Paths read_docs answered with `error: "not found"`. */
  pathsNotFound: string[];
  /** Versions of the hits each search returned, one array per search call. */
  searchHitVersions: string[][];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Summarise what the agent did with its tools across all steps of one answer. */
export function toolUsageOf(steps: StepLike[]): ToolUsage {
  const calls = steps.flatMap((step) => step.toolCalls);
  const results = steps.flatMap((step) => step.toolResults);
  const pathsRead = calls
    .filter((call) => call.toolName === READ_TOOL)
    .flatMap((call) => {
      const paths = isRecord(call.input) ? call.input.paths : undefined;
      // Trimmed like readDocs trims, so these compare equal to the paths in its output.
      return Array.isArray(paths) ? paths.filter((p): p is string => typeof p === "string").map((p) => p.trim()) : [];
    });
  const readOutputs = results
    .filter((result) => result.toolName === READ_TOOL)
    .flatMap((result) => (Array.isArray(result.output) ? result.output.filter(isRecord) : []));
  const searchOutputs = results
    .filter((result) => result.toolName === SEARCH_TOOL)
    .map((result) => (Array.isArray(result.output) ? result.output.filter(isRecord) : []));
  return {
    toolCalls: calls.length,
    toolErrors: steps.flatMap((step) => step.content ?? []).filter((part) => part.type === "tool-error").length,
    searchCalls: calls.filter((call) => call.toolName === SEARCH_TOOL).length,
    pathsRead,
    pathsNotFound: readOutputs.filter((doc) => doc.error === "not found").map((doc) => String(doc.path)),
    searchHitVersions: searchOutputs.map((hits) => hits.map((hit) => String(hit.version))),
  };
}
