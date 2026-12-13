/**
 * Sentry for the eval harness. Import right after ./load-env and before anything that imports
 * `ai`, so the env is loaded and the AI SDK telemetry channel has a subscriber from the start.
 */
import * as Sentry from "@sentry/nextjs";
import { nameAgentSpans, sentryOptions } from "../lib/telemetry";

export const TRACING_ENABLED = Boolean(process.env.SENTRY_DSN);

if (TRACING_ENABLED) {
  Sentry.init({ ...sentryOptions(), environment: "eval" });
  nameAgentSpans();
}
