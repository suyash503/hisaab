import { describe, expect, it } from "vitest";
import { monogram } from "./monogram";

describe("monogram", () => {
  it("uses one letter when initials differ", () => {
    expect(monogram("Aman", ["Rohan", "Kabir"])).toBe("A");
  });

  it("tells apart three names starting with S", () => {
    const names = ["Suyash", "Shiva", "Shahzad"];
    const marks = names.map((n) => monogram(n, names.filter((o) => o !== n)));
    expect(marks).toEqual(["Su", "Shi", "Sha"]);
    expect(new Set(marks).size).toBe(3);
  });

  it("ignores case and stops at 3 letters", () => {
    expect(monogram("shiv", ["Shivam"])).toBe("Shi");
  });
});
