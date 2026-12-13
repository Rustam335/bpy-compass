/**
 * Postgres access for the Knowledge Base (Neon, pooled connection string).
 *
 * Two drivers, one `query` surface:
 *  - default: plain `pg` over TCP 5432. Used on Vercel; Sentry auto-instruments it.
 *  - NEON_WEBSOCKET=1: `@neondatabase/serverless` over WebSocket on 443, for machines whose
 *    network resets port 5432 (the dev laptop). Same Neon database, same SQL.
 * Server-only. SQL for the KB lives in lib/kb.ts and scripts/ only.
 */
import { Pool as NeonPool } from "@neondatabase/serverless";
import { Pool as PgPool } from "pg";

/** Serverless instances each hold their own pool; keep it tiny to stay under Neon's connection limit. */
const MAX_CONNECTIONS = 2;
/**
 * Longer than the gap between two queries of one answer (a model call, up to ~30 s). At 10 s,
 * 71% of baseline queries had to reconnect (trace finding H9).
 */
const IDLE_TIMEOUT_MS = 120_000;
const CONNECT_TIMEOUT_MS = 10_000;

export type DbDriver = "pg" | "neon-websocket";
export const DB_DRIVER: DbDriver = process.env.NEON_WEBSOCKET === "1" ? "neon-websocket" : "pg";

export interface Db {
  query: <Row extends object = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ) => Promise<{ rows: Row[]; rowCount: number | null }>;
  end: () => Promise<void>;
}

interface QueryablePool {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[]; rowCount: number | null }>;
  end: () => Promise<void>;
}

let cachedPool: Db | null = null;

export function db(): Db {
  if (cachedPool) return cachedPool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Missing required env var: DATABASE_URL");
  const options = {
    connectionString,
    max: MAX_CONNECTIONS,
    idleTimeoutMillis: IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    keepAlive: true,
  };
  // Both pools share pg's query API; the union of their overloads is not callable, hence one signature.
  const pool: QueryablePool = DB_DRIVER === "neon-websocket" ? new NeonPool(options) : new PgPool(options);
  cachedPool = {
    query: async <Row extends object>(sql: string, params?: unknown[]) => {
      const result = await pool.query(sql, params);
      return { rows: result.rows as Row[], rowCount: result.rowCount };
    },
    end: () => pool.end(),
  };
  return cachedPool;
}

/** Scripts must call this before exiting, or the open pool keeps the process alive. */
export async function closeDb(): Promise<void> {
  if (!cachedPool) return;
  const pool = cachedPool;
  cachedPool = null;
  await pool.end();
}

/** pgvector literal for a parameterised query: `$1::vector`. */
export function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}
