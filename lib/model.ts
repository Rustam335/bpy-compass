/**
 * Single source of truth for the LLM configuration.
 * Displayed on /eval and quoted in the DEV post. Do not scatter these constants.
 *
 * Rules (PROJECT_BRIEF §8):
 *  - exact model ID only (no `openrouter/auto`, `:free`, `~...latest`)
 *  - provider pinned, fallbacks off
 *  - baseline and bpy-compass share model, provider and temperature
 */

import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { env } from "./env";

const FORBIDDEN_MODEL_PATTERNS = [
  /^openrouter\/auto$/,
  /^openrouter\/free$/,
  /:free$/,
  /^~/,
  /latest$/,
];

export const MODEL_ID: string = process.env.OPENROUTER_MODEL ?? "z-ai/glm-5.3-flash";
export const PROVIDER: string = process.env.OPENROUTER_PROVIDER ?? "";
export const TEMPERATURE = 0;

/**
 * Embedding model for the Knowledge Base (open-weight, via OpenRouter). Pinned: changing it means
 * re-ingesting, and never between a baseline and an "after" eval run (Sentry brief §4).
 */
export const EMBEDDING_MODEL: string = process.env.EMBEDDING_MODEL ?? "baai/bge-m3";
/** Must match `vector(n)` in db/schema.sql. */
export const EMBEDDING_DIMENSIONS = 1024;

/** Max tool-loop steps for one answer (cost guard). */
export const MAX_STEPS = 5;
/** Max output tokens per answer (cost guard). Reasoning tokens count against this budget. */
export const MAX_OUTPUT_TOKENS = 4096;
/** Cap on reasoning tokens so the answer text always has room (the pinned provider cannot disable reasoning). */
export const REASONING_MAX_TOKENS = 2048;
/** Stale mode is pure recall; a small cap keeps it fast. */
export const STALE_REASONING_MAX_TOKENS = 512;

/**
 * Which gateway answered. Recorded eval runs must be "openrouter" (direct, pinned provider);
 * a base-URL override is a dev router whose fallbacks make the reported model untrustworthy.
 */
export type Router = "openrouter" | "9router";
export const ROUTER: Router = process.env.OPENROUTER_BASE_URL ? "9router" : "openrouter";

/**
 * USD per million tokens, used to derive cost from token counts. Source: OpenRouter's public
 * endpoint list (GET /api/v1/models/z-ai/glm-5.3-flash/endpoints and /api/v1/embeddings/models),
 * read 2026-12-11: the list price most providers of this model share, Z.AI included.
 * `cachedInput` is Z.AI's `input_cache_read` price: the provider caches prompt prefixes on its own,
 * so input tokens it served from cache are billed at that rate.
 * Update together with OPENROUTER_PROVIDER.
 */
export const PRICE_USD_PER_MTOK = { input: 0.15, cachedInput: 0.03, output: 0.5, embedding: 0.01 } as const;

/** `input` is the whole prompt; `cachedInput` is the part of it the provider read from its cache. */
export function costUsd(tokens: { input: number; cachedInput: number; output: number; embedding: number }): number {
  const usd =
    ((tokens.input - tokens.cachedInput) * PRICE_USD_PER_MTOK.input +
      tokens.cachedInput * PRICE_USD_PER_MTOK.cachedInput +
      tokens.output * PRICE_USD_PER_MTOK.output +
      tokens.embedding * PRICE_USD_PER_MTOK.embedding) /
    1_000_000;
  return Math.round(usd * 1e8) / 1e8;
}

export type Contender = "baseline" | "bpy-compass";

export function assertValidModelConfig(): void {
  if (FORBIDDEN_MODEL_PATTERNS.some((re) => re.test(MODEL_ID))) {
    throw new Error(
      `OPENROUTER_MODEL "${MODEL_ID}" is not an exact model ID. See PROJECT_BRIEF §8.`,
    );
  }
  if (!PROVIDER) {
    throw new Error(
      "OPENROUTER_PROVIDER is empty. Pin one provider so eval results are reproducible.",
    );
  }
}

/** OpenRouter provider-routing block: pin to one provider, no fallbacks. */
export function openRouterRouting() {
  return {
    provider: {
      order: [PROVIDER],
      allow_fallbacks: false,
    },
  };
}

/**
 * The one way to build the chat model, shared by /api/chat and scripts/eval.ts, so production
 * and eval run under the same model-routing contract (issue #9). Throws on an invalid config.
 */
export function createChatModel(opts: { reasoningMaxTokens?: number } = {}) {
  assertValidModelConfig();
  const openrouter = createOpenRouter({
    apiKey: env.openrouter.apiKey(),
    ...(process.env.OPENROUTER_BASE_URL ? { baseURL: process.env.OPENROUTER_BASE_URL } : {}),
  });
  // The pinned provider cannot disable reasoning, so callers cap it instead. Without a cap GLM
  // once spent the whole output budget thinking and returned no text (finishReason "length").
  const extra = opts.reasoningMaxTokens ? { reasoning: { max_tokens: opts.reasoningMaxTokens } } : {};
  return openrouter.chat(MODEL_ID, { ...openRouterRouting(), ...extra });
}
