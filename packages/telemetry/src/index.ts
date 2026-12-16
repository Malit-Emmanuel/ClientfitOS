/**
 * App telemetry for the self-improvement loop.
 *
 * Everything sent from here lands in public.app_events through the log_app_event
 * function. A scheduled agent reads those rows and proposes fixes as pull requests.
 *
 * Rules:
 * - Never send client records. Send route patterns (/coach/clients/[id]), not real URLs.
 * - Messages are scrubbed of emails, phone numbers, long digit runs and tokens.
 * - Reporting must never break the app: every failure here is swallowed.
 */

export type EventSource = "web" | "api";
export type EventKind = "error" | "slow" | "feedback";

export interface AppEvent {
  source: EventSource;
  kind: EventKind;
  message: string;
  route?: string;
  statusCode?: number;
  durationMs?: number;
  release?: string;
}

export interface ReporterConfig {
  supabaseUrl: string | undefined;
  /** The public (anon / publishable) key. Never a secret key. */
  publicKey: string | undefined;
  /** A signed-in user's access token. Needed for feedback; optional otherwise. */
  accessToken?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const BEARER = /\b(bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const JWT = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const UUID_SOURCE = "\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\b";
const UUID = new RegExp(UUID_SOURCE, "gi");
// Non-global copy for .test(): a global regex keeps state between calls.
const IS_UUID = new RegExp(`^${UUID_SOURCE}$`, "i");
// Kenyan and international phone numbers, ID numbers and other long digit runs.
const PHONE_OR_ID = /\+?\d[\d\s-]{6,}\d/g;

/** Remove personal data and secrets from a message before it leaves the app. */
export function scrub(text: string, maxLength = 1000): string {
  return text
    .replace(JWT, "[token]")
    .replace(BEARER, "$1[token]")
    .replace(EMAIL, "[email]")
    .replace(UUID, "[id]")
    .replace(PHONE_OR_ID, "[number]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/** Replace ids and query strings in a path so it names the page, not the record. */
export function routePattern(path: string): string {
  const noQuery = path.split(/[?#]/)[0] ?? "";
  return noQuery
    .split("/")
    .map((part) => (IS_UUID.test(part) || /^\d+$/.test(part) ? "[id]" : part))
    .join("/")
    .slice(0, 200);
}

/**
 * A short, stable id for "the same problem", so repeats group together.
 * Numbers are dropped so "timeout after 3001ms" and "after 3050ms" match.
 */
export function fingerprint(event: Pick<AppEvent, "source" | "kind" | "route" | "message">): string {
  const basis = [event.source, event.kind, event.route ?? "", event.message.replace(/\d+/g, "#").slice(0, 200)].join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < basis.length; i++) {
    h ^= basis.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** The JSON body for the log_app_event RPC. Exported for tests. */
export function toRpcBody(event: AppEvent) {
  const message = scrub(event.message);
  const route = event.route ? routePattern(event.route) : null;
  return {
    p_source: event.source,
    p_kind: event.kind,
    p_message: message,
    p_route: route,
    p_fingerprint: fingerprint({ ...event, message, route: route ?? undefined }),
    p_status_code: event.statusCode ?? null,
    p_duration_ms: event.durationMs == null ? null : Math.round(event.durationMs),
    p_release: event.release ? event.release.slice(0, 40) : null,
  };
}

/** Send one event. Returns true when it was stored. Never throws. */
export async function reportEvent(event: AppEvent, config: ReporterConfig): Promise<boolean> {
  const { supabaseUrl, publicKey } = config;
  if (!supabaseUrl || !publicKey) return false;
  const doFetch = config.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs ?? 3000);
  try {
    const res = await doFetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/log_app_event`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: publicKey,
        Authorization: `Bearer ${config.accessToken ?? publicKey}`,
      },
      body: JSON.stringify(toRpcBody(event)),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Turn any thrown value into a short message: "TypeError: x is undefined". */
export function describeError(err: unknown): string {
  if (err instanceof Error) {
    const digest = (err as Error & { digest?: string }).digest;
    return `${err.name}: ${err.message}${digest ? ` (digest ${digest})` : ""}`;
  }
  return String(err);
}
