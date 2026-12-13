import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Files read with node:fs at request time; keep them in the serverless bundles.
  outputFileTracingIncludes: {
    "/api/chat": ["./kb/outline.json", "./kb/stale-links.json"],
    "/eval": ["./eval/cases/*.json", "./eval/asserts/*.py", "./eval/results/*.json"],
  },
};

// Source maps upload only when SENTRY_AUTH_TOKEN is set (CI / Vercel); local builds skip it.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
});
