import type { Instrumentation } from "next";
import { describeError, reportEvent } from "@clientfit/telemetry";

/**
 * Self-improvement loop: every server error (pages, route handlers, server actions,
 * proxy) is recorded in app_events so the scheduled agent can propose a fix.
 * We send the route file pattern (/coach/clients/[id]), never the real URL.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  await reportEvent(
    {
      source: "web",
      kind: "error",
      message: describeError(err),
      route: `${request.method} ${context.routePath || "unknown"} (${context.routeType})`,
      statusCode: 500,
      release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12),
    },
    {
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      publicKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    },
  );
};
