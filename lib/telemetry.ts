/**
 * Sentry helpers shared by the web app and the eval harness. Sentry itself is initialised in
 * sentry.server.config.ts (Next.js) and scripts/sentry-init.ts (eval).
 */
import * as Sentry from "@sentry/nextjs";
import { DB_DRIVER } from "./db";
import { ROUTER } from "./model";

export const CHAT_FUNCTION_ID = "bpy-compass-chat";
export const EVAL_FUNCTION_ID = "bpy-compass-eval";
export const BASELINE_FUNCTION_ID = "bpy-compass-baseline";

/** Shared init options, so the app and the eval send the same shape of trace. */
export function sentryOptions(): Parameters<typeof Sentry.init>[0] {
  return {
    dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
    // Every request during the challenge window; eval volume is bounded by the harness.
    tracesSampleRate: 1,
    // Database spans are written by withDbSpan below, so the automatic Postgres integration is
    // dropped: it never fires in the bundled server on Vercel, and where it does fire (local
    // `next start`) every query would show up twice.
    integrations: (defaults) => [
      ...defaults.filter((integration) => integration.name !== "Postgres" && integration.name !== "VercelAI"),
      // Prompts and outputs are public Blender docs and bpy scripts: record them.
      Sentry.vercelAIIntegration({ recordInputs: true, recordOutputs: true }),
    ],
    initialScope: { tags: { router: ROUTER, "db.driver": DB_DRIVER } },
  };
}

/**
 * The AI SDK integration names an agent span `invoke_agent <functionId>` but leaves
 * `gen_ai.agent.name` empty, so Sentry's agent views list every run as "(no value)".
 * Call once after `Sentry.init`.
 */
export function nameAgentSpans(): void {
  Sentry.getClient()?.on("spanStart", (span) => {
    const data = Sentry.spanToJSON(span).attributes;
    const functionId = data["gen_ai.function_id"];
    if (data["gen_ai.operation.name"] === "invoke_agent" && typeof functionId === "string") {
      span.setAttribute("gen_ai.agent.name", functionId);
    }
  });
}

/** Link to a trace in the Sentry UI, or null when the org slug is not configured. */
export function traceUrl(traceId: string): string | null {
  const org = process.env.SENTRY_ORG;
  return org ? `https://${org}.sentry.io/explore/traces/trace/${traceId}/` : null;
}

/** Trace id of the active span, if any. */
export function activeTraceId(): string | null {
  return Sentry.getActiveSpan()?.spanContext().traceId ?? null;
}

/**
 * `db` span around one query, for both drivers. Written by hand so the web app, the eval
 * and Vercel all send the same span shape (see the note on `integrations` above).
 */
export async function withDbSpan<T>(statement: string, run: () => Promise<T>): Promise<T> {
  const sql = statement.replace(/\s+/g, " ").trim();
  return Sentry.startSpan(
    { name: sql, op: "db", attributes: { "db.system": "postgresql", "db.statement": sql, "db.driver": DB_DRIVER } },
    run,
  );
}
