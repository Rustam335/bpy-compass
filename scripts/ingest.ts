/**
 * Ingest `kb/**\/*.md` into Neon: chunk, embed, upsert by path. Idempotent.
 *
 *   yarn kb:ingest             apply db/schema.sql, embed, upsert, drop rows whose file is gone
 *   yarn kb:ingest --dry-run   chunk only: print rows and token totals, no embedding, no database
 */
import "./load-env";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { closeDb, db, toVectorLiteral } from "../lib/db";
import { embedDocuments } from "../lib/embeddings";
import { chunkKbFile, type KbChunk } from "../lib/kb-markdown";
import { EMBEDDING_MODEL } from "../lib/model";

const KB_DIR = "kb";
const SCHEMA_FILE = "db/schema.sql";
/** Generated and hand-written files that are not Knowledge Base documents. */
const SKIPPED_FILES = new Set(["outline.md", "README.md"]);
const EMBED_BATCH_SIZE = 16;

const UPSERT_SQL = `
insert into docs (path, version, topic, title, content, tokens, embedding)
values ($1, $2, $3, $4, $5, $6, $7::vector)
on conflict (path) do update set
  version = excluded.version, topic = excluded.topic, title = excluded.title,
  content = excluded.content, tokens = excluded.tokens, embedding = excluded.embedding`;

async function kbFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return kbFiles(full);
      return entry.name.endsWith(".md") && !SKIPPED_FILES.has(entry.name) ? [full] : [];
    }),
  );
  return nested.flat().sort();
}

async function loadChunks(): Promise<KbChunk[]> {
  const files = await kbFiles(KB_DIR);
  const perFile = await Promise.all(
    files.map(async (file) => {
      const relPath = path.relative(KB_DIR, file).split(path.sep).join("/");
      try {
        return chunkKbFile(relPath, await readFile(file, "utf8"));
      } catch (err) {
        throw new Error(`${file}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }),
  );
  return perFile.flat();
}

function batches<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

function printSummary(chunks: KbChunk[]): void {
  const byVersion = new Map<string, { rows: number; tokens: number }>();
  for (const chunk of chunks) {
    const prev = byVersion.get(chunk.version) ?? { rows: 0, tokens: 0 };
    byVersion.set(chunk.version, { rows: prev.rows + 1, tokens: prev.tokens + chunk.tokens });
  }
  for (const [version, stats] of byVersion) console.log(`  ${version.padEnd(6)} ${String(stats.rows).padStart(3)} rows  ~${stats.tokens} tokens`);
  const total = chunks.reduce((sum, chunk) => sum + chunk.tokens, 0);
  const largest = [...chunks].sort((a, b) => b.tokens - a.tokens)[0];
  console.log(`rows=${chunks.length} tokens~${total} largest=${largest?.path} (~${largest?.tokens})`);
}

async function ingest(chunks: KbChunk[]): Promise<number> {
  const pool = db();
  await pool.query(await readFile(SCHEMA_FILE, "utf8"));

  let embeddingTokens = 0;
  for (const batch of batches(chunks, EMBED_BATCH_SIZE)) {
    const { embeddings, tokens } = await embedDocuments(batch.map((chunk) => `${chunk.title}\n\n${chunk.content}`));
    embeddingTokens += tokens;
    for (const [i, chunk] of batch.entries()) {
      await pool.query(UPSERT_SQL, [chunk.path, chunk.version, chunk.topic, chunk.title, chunk.content, chunk.tokens, toVectorLiteral(embeddings[i])]);
    }
    console.log(`  upserted ${batch.length} (${batch[0].path} …)`);
  }

  const removed = await pool.query("delete from docs where not (path = any($1::text[]))", [chunks.map((chunk) => chunk.path)]);
  const count = await pool.query<{ rows: string; tokens: string }>("select count(*) as rows, coalesce(sum(tokens), 0) as tokens from docs");
  console.log(`docs: ${count.rows[0].rows} rows, ~${count.rows[0].tokens} tokens · removed ${removed.rowCount ?? 0} stale rows`);
  return embeddingTokens;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const chunks = await loadChunks();
  if (chunks.length === 0) throw new Error("No documents under kb/. Run `yarn kb:fetch` first.");
  printSummary(chunks);
  if (dryRun) return;

  try {
    const embeddingTokens = await ingest(chunks);
    console.log(`embedding model=${EMBEDDING_MODEL} tokens=${embeddingTokens}`);
  } finally {
    await closeDb();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
