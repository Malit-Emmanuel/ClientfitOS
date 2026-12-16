import { describe, expect, it } from "vitest";
import { routeOf, type Request } from "./telemetry";

describe("routeOf", () => {
  it("uses the matched route pattern, not the real URL", () => {
    const req = { method: "POST", baseUrl: "/v1/ai", route: { path: "/ask/:clientId" }, path: "/ask/3f2b" } as unknown as Request;
    expect(routeOf(req)).toBe("POST /v1/ai/ask/:clientId");
  });
  it("falls back to the path when no route matched", () => {
    expect(routeOf({ method: "GET", path: "/nope" } as unknown as Request)).toBe("GET /nope");
  });
});
