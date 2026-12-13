import * as Sentry from "@sentry/nextjs";
import { nameAgentSpans, sentryOptions } from "./lib/telemetry";

Sentry.init(sentryOptions());
nameAgentSpans();
