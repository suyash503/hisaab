import { describe, expect, it } from "vitest";
import { cycleFor, cycleLabel, dayLabel, daysLeft, isISODate, shiftCycle, todayIST } from "./cycle";

describe("cycleFor", () => {
  it("the 28th starts a new cycle", () => {
    expect(cycleFor("2026-11-28")).toEqual({ start: "2026-11-28", end: "2026-12-27" });
  });

  it("the 27th still belongs to the cycle that started last month", () => {
    expect(cycleFor("2026-11-27")).toEqual({ start: "2026-10-28", end: "2026-11-27" });
  });

  it("early in the month belongs to last month's cycle", () => {
    expect(cycleFor("2026-12-01")).toEqual({ start: "2026-11-28", end: "2026-12-27" });
  });

  it("crosses the new year", () => {
    expect(cycleFor("2027-01-10")).toEqual({ start: "2026-12-28", end: "2027-01-27" });
    expect(cycleFor("2026-12-30")).toEqual({ start: "2026-12-28", end: "2027-01-27" });
  });

  it("handles February (the 28th always exists)", () => {
    expect(cycleFor("2027-02-28")).toEqual({ start: "2027-02-28", end: "2027-03-27" });
    expect(cycleFor("2028-02-29")).toEqual({ start: "2028-02-28", end: "2028-03-27" });
    expect(cycleFor("2027-03-01")).toEqual({ start: "2027-02-28", end: "2027-03-27" });
  });

  it("rejects malformed and impossible dates", () => {
    expect(() => cycleFor("2026-13-01")).toThrow();
    expect(() => cycleFor("2027-02-29")).toThrow();
    expect(isISODate("2026-11-28")).toBe(true);
    expect(isISODate("28/11/2026")).toBe(false);
  });
});

describe("shiftCycle", () => {
  it("moves back and forward across years", () => {
    const c = cycleFor("2026-12-30");
    expect(shiftCycle(c, -1)).toEqual({ start: "2026-11-28", end: "2026-12-27" });
    expect(shiftCycle(c, 1)).toEqual({ start: "2027-01-28", end: "2027-02-27" });
    expect(shiftCycle(c, -12).start).toBe("2025-12-28");
  });
});

describe("todayIST", () => {
  it("uses India's date even when UTC is still on the previous day", () => {
    // 20:00 UTC on 27 Nov = 01:30 IST on 28 Nov → the new cycle has started in India
    expect(todayIST(new Date("2026-11-27T20:00:00Z"))).toBe("2026-11-28");
    expect(todayIST(new Date("2026-11-27T18:00:00Z"))).toBe("2026-11-27");
  });
});

describe("labels", () => {
  it("formats a cycle, adding years only when needed", () => {
    expect(cycleLabel(cycleFor("2026-11-29"), "2026-11-29")).toBe("28 Nov – 27 Dec");
    expect(cycleLabel(cycleFor("2026-12-29"), "2026-12-29")).toBe("28 Dec 2026 – 27 Jan 2027");
  });

  it("names today and yesterday", () => {
    expect(dayLabel("2026-11-29", "2026-11-29")).toBe("Today");
    expect(dayLabel("2026-11-28", "2026-11-29")).toBe("Yesterday");
    expect(dayLabel("2026-11-20", "2026-11-29")).toBe("Fri, 20 Nov");
  });

  it("counts days left including today", () => {
    expect(daysLeft(cycleFor("2026-12-27"), "2026-12-27")).toBe(1);
    expect(daysLeft(cycleFor("2026-11-28"), "2026-11-28")).toBe(30);
  });
});
