/**
 * Query and document embeddings through the AI SDK, so Sentry's Vercel AI integration records
 * each call as an embedding span with its token usage. Model is pinned in lib/model.ts.
 */
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { embed, embedMany } from "ai";
import { env } from "./env";
import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL } from "./model";

/** Characters sent per document; bge-m3 takes ~8k tokens, chunks are far smaller in practice. */
const MAX_EMBED_CHARS = 24_000;

export interface Embedded {
  embedding: number[];
  tokens: number;
}

function embeddingModel() {
  const openrouter = createOpenRouter({
    apiKey: env.openrouter.apiKey(),
    ...(process.env.OPENROUTER_BASE_URL ? { baseURL: process.env.OPENROUTER_BASE_URL } : {}),
  });
  return openrouter.textEmbeddingModel(EMBEDDING_MODEL);
}

function assertDimensions(embedding: number[]): void {
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `${EMBEDDING_MODEL} returned ${embedding.length} dimensions, but docs.embedding is vector(${EMBEDDING_DIMENSIONS}). Fix lib/model.ts and db/schema.sql together, then re-ingest.`,
    );
  }
}

export async function embedQuery(query: string): Promise<Embedded> {
  const { embedding, usage } = await embed({ model: embeddingModel(), value: query.slice(0, MAX_EMBED_CHARS) });
  assertDimensions(embedding);
  return { embedding, tokens: usage.tokens };
}

export async function embedDocuments(texts: string[]): Promise<{ embeddings: number[][]; tokens: number }> {
  const { embeddings, usage } = await embedMany({
    model: embeddingModel(),
    values: texts.map((text) => text.slice(0, MAX_EMBED_CHARS)),
  });
  embeddings.forEach(assertDimensions);
  return { embeddings, tokens: usage.tokens };
}
