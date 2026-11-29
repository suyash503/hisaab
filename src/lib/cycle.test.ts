import { describe, expect, it } from "vitest";
import {
  addDays,
  cycleFor,
  cycleLabel,
  dayLabel,
  daysBetween,
  daysLeft,
  hisaabDueDate,
  isISODate,
  shiftCycle,
  shortDate,
  todayIST,
} from "./cycle";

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

describe("hisaabDueDate", () => {
  it("is the next 28th whether the last hisaab was cleared on time, early or late", () => {
    expect(hisaabDueDate("2026-11-28")).toBe("2026-12-28"); // on time
    expect(hisaabDueDate("2026-11-27")).toBe("2026-12-28"); // a day early
    expect(hisaabDueDate("2026-12-02")).toBe("2026-12-28"); // 4 days late
    expect(hisaabDueDate("2026-12-20")).toBe("2026-12-28"); // cleared mid-month, due 8 days later
    expect(hisaabDueDate("2026-12-22")).toBe("2027-01-28"); // less than a week to go: skip to next
  });

  it("counts days between dates across months", () => {
    expect(daysBetween("2026-11-28", "2026-12-28")).toBe(30);
    expect(daysBetween("2026-12-30", "2026-12-28")).toBe(-2);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("formats short dates", () => {
    expect(shortDate("2026-11-28", "2026-11-29")).toBe("28 Nov");
    expect(shortDate("2027-01-02", "2026-11-29")).toBe("2 Jan 2027");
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
