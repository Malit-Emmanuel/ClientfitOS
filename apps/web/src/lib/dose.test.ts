import { describe, expect, it } from "vitest";
import { parseDose } from "./dose";

const v = (f: Parameters<typeof parseDose>[0], s: string) => {
  const r = parseDose(f, s);
  return r.ok ? r.value : "bad";
};

describe("parseDose", () => {
  it("accepts empty as no value", () => expect(v("sets", " ")).toBe(null));
  it("reads plain numbers and commas", () => {
    expect(v("sets", "3")).toBe(3);
    expect(v("loadKg", "62,5")).toBe(62.5);
  });
  it("reads units", () => {
    expect(v("restS", "60s")).toBe(60);
    expect(v("restS", "1:30")).toBe(90);
    expect(v("restS", "2 min")).toBe(120);
    expect(v("distanceM", "2km")).toBe(2000);
    expect(v("distanceM", "400 m")).toBe(400);
    expect(v("loadKg", "60kg")).toBe(60);
    expect(v("durationMin", "10 min")).toBe(10);
    expect(v("durationMin", "30s")).toBe(0.5);
    expect(v("sets", "3 sets")).toBe(3);
  });
  it("rejects out of range or unreadable values", () => {
    expect(v("sets", "2.5")).toBe("bad");
    expect(v("sets", "25")).toBe("bad");
    expect(v("restS", "20 min")).toBe("bad");
    expect(v("loadKg", "heavy")).toBe("bad");
    expect(v("distanceM", "0")).toBe("bad");
  });
});
