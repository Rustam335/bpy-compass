import * as Sentry from "@sentry/nextjs";

export async function register(): Promise<void> {
  // Node runtime only: the Knowledge Base uses pg, which does not run on the edge runtime.
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
}

export const onRequestError = Sentry.captureRequestError;
