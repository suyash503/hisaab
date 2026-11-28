import { describe, expect, it } from "vitest";
import { formatINR, parseRupees, toRupeeInput } from "./money";

describe("parseRupees", () => {
  it("parses whole rupees, paise, commas and the ₹ sign", () => {
    expect(parseRupees("250")).toBe(25000);
    expect(parseRupees("1,250.5")).toBe(125050);
    expect(parseRupees("₹ 99.99")).toBe(9999);
    expect(parseRupees("0.01")).toBe(1);
  });

  it("rejects junk, zero, negatives, too many decimals and absurd amounts", () => {
    for (const bad of ["", "abc", "0", "-5", "1.234", "1e5", "10000001"]) {
      expect(parseRupees(bad), bad).toBeNull();
    }
  });
});

describe("formatINR", () => {
  it("uses Indian grouping and hides .00", () => {
    expect(formatINR(125000)).toBe("₹1,250");
    expect(formatINR(10000000)).toBe("₹1,00,000");
    expect(formatINR(125050)).toBe("₹1,250.50");
    expect(formatINR(-3333)).toBe("-₹33.33");
    expect(formatINR(0)).toBe("₹0");
  });

  it("round-trips through the edit input", () => {
    expect(toRupeeInput(125050)).toBe("1250.50");
    expect(parseRupees(toRupeeInput(125050))).toBe(125050);
    expect(toRupeeInput(25000)).toBe("250");
  });
});
