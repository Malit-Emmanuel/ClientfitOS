import { describe, expect, it, vi } from "vitest";
import { describeError, fingerprint, reportEvent, routePattern, scrub, toRpcBody } from "./index";

describe("scrub", () => {
  it("removes emails, phone numbers, ids and tokens", () => {
    const out = scrub(
      "Failed for jane.doe@example.com phone +254 714 340 477 id 12345678 client 3f2b1c9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f auth Bearer abc.def-123",
    );
    expect(out).not.toMatch(/jane|example\.com|714|12345678|3f2b1c9e|abc\.def/);
    expect(out).toContain("[email]");
    expect(out).toContain("[number]");
    expect(out).toContain("[id]");
    expect(out).toContain("Bearer [token]");
  });

  it("removes JWTs and caps length", () => {
    expect(scrub("token eyJhbGciOi.eyJzdWIiOi.sig_part-1")).toBe("token [token]");
    expect(scrub("x".repeat(5000)).length).toBe(1000);
  });

  it("keeps ordinary error text", () => {
    expect(scrub("TypeError: Cannot read properties of undefined (reading 'sets')")).toBe(
      "TypeError: Cannot read properties of undefined (reading 'sets')",
    );
  });
});

describe("routePattern", () => {
  it("drops query strings and replaces ids", () => {
    expect(routePattern("/coach/clients/3f2b1c9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f/sessions?tab=2")).toBe("/coach/clients/[id]/sessions");
    expect(routePattern("/v1/items/42")).toBe("/v1/items/[id]");
  });
});

describe("fingerprint", () => {
  it("groups repeats that differ only in numbers", () => {
    const a = fingerprint({ source: "api", kind: "slow", route: "/v1/ai", message: "took 3001ms" });
    const b = fingerprint({ source: "api", kind: "slow", route: "/v1/ai", message: "took 4170ms" });
    const c = fingerprint({ source: "api", kind: "slow", route: "/v1/health", message: "took 3001ms" });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe("toRpcBody", () => {
  it("scrubs before sending", () => {
    const body = toRpcBody({ source: "web", kind: "error", message: "bad email a@b.co", route: "/coach/clients/12?x=1", durationMs: 12.6 });
    expect(body.p_message).toBe("bad email [email]");
    expect(body.p_route).toBe("/coach/clients/[id]");
    expect(body.p_duration_ms).toBe(13);
  });
});

describe("reportEvent", () => {
  it("posts to the RPC with the public key", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true });
    const ok = await reportEvent(
      { source: "api", kind: "error", message: "boom" },
      { supabaseUrl: "https://x.supabase.co/", publicKey: "pk", fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    expect(ok).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://x.supabase.co/rest/v1/rpc/log_app_event");
    expect(init.headers.apikey).toBe("pk");
    expect(init.headers.Authorization).toBe("Bearer pk");
  });

  it("uses the user's token when given, and never throws", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("offline"));
    const ok = await reportEvent(
      { source: "web", kind: "feedback", message: "hi" },
      { supabaseUrl: "https://x.supabase.co", publicKey: "pk", accessToken: "user-jwt", fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    expect(ok).toBe(false);
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe("Bearer user-jwt");
  });

  it("does nothing when settings are missing", async () => {
    expect(await reportEvent({ source: "api", kind: "error", message: "x" }, { supabaseUrl: undefined, publicKey: "pk" })).toBe(false);
  });
});

describe("describeError", () => {
  it("includes the digest when React gives one", () => {
    const e = Object.assign(new Error("hidden"), { digest: "123" });
    expect(describeError(e)).toBe("Error: hidden (digest 123)");
    expect(describeError("plain")).toBe("plain");
  });
});

describe("routePattern repeated ids", () => {
  it("replaces every id, not every other one", () => {
    const id = "3f2b1c9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
    for (let i = 0; i < 3; i++) expect(routePattern(`/a/${id}/b/${id}`)).toBe("/a/[id]/b/[id]");
  });
});
