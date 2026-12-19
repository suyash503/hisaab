import { describe, expect, it } from "vitest";
import { directDebts, netBalances, pairwiseAcrossPeriods, pairwiseDebts, simplifyDebts, spendByMember, splitEqually } from "./ledger";

const A = 1, B = 2, C = 3;

describe("splitEqually", () => {
  it("splits evenly when it divides", () => {
    expect(splitEqually(30000, [A, B, C])).toEqual([
      { memberId: A, sharePaise: 10000 },
      { memberId: B, sharePaise: 10000 },
      { memberId: C, sharePaise: 10000 },
    ]);
  });

  it("hands leftover paise out one each so the total is exact (₹100 / 3)", () => {
    const shares = splitEqually(10000, [C, A, B]);
    expect(shares.map((s) => s.sharePaise)).toEqual([3334, 3333, 3333]);
    expect(shares.reduce((t, s) => t + s.sharePaise, 0)).toBe(10000);
  });

  it("splits between two people", () => {
    expect(splitEqually(501, [B, C])).toEqual([
      { memberId: B, sharePaise: 251 },
      { memberId: C, sharePaise: 250 },
    ]);
  });

  it("ignores duplicate participants", () => {
    expect(splitEqually(1000, [A, A, B])).toHaveLength(2);
  });

  it("rejects empty splits and bad amounts", () => {
    expect(() => splitEqually(1000, [])).toThrow();
    expect(() => splitEqually(0, [A])).toThrow();
    expect(() => splitEqually(10.5, [A])).toThrow();
  });
});

describe("netBalances", () => {
  it("credits the payer and debits each share", () => {
    const net = netBalances([A, B, C], [{ paidBy: A, amountPaise: 30000, shares: splitEqually(30000, [A, B, C]) }], []);
    expect(Object.fromEntries(net)).toEqual({ [A]: 20000, [B]: -10000, [C]: -10000 });
  });

  it("always sums to zero", () => {
    const expenses = [
      { paidBy: A, amountPaise: 10000, shares: splitEqually(10000, [A, B, C]) },
      { paidBy: B, amountPaise: 777, shares: splitEqually(777, [B, C]) },
      { paidBy: C, amountPaise: 45099, shares: splitEqually(45099, [A, C]) },
    ];
    const net = netBalances([A, B, C], expenses, [{ fromMember: B, toMember: A, amountPaise: 500 }]);
    expect([...net.values()].reduce((t, v) => t + v, 0)).toBe(0);
  });

  it("a settlement moves both people towards zero", () => {
    const expenses = [{ paidBy: A, amountPaise: 20000, shares: splitEqually(20000, [A, B]) }];
    const before = netBalances([A, B, C], expenses, []);
    expect(before.get(B)).toBe(-10000);
    const after = netBalances([A, B, C], expenses, [{ fromMember: B, toMember: A, amountPaise: 10000 }]);
    expect(Object.fromEntries(after)).toEqual({ [A]: 0, [B]: 0, [C]: 0 });
  });

  it("an expense paid for others (payer not in the split) is a straight loan", () => {
    const net = netBalances([A, B, C], [{ paidBy: A, amountPaise: 6000, shares: splitEqually(6000, [B, C]) }], []);
    expect(Object.fromEntries(net)).toEqual({ [A]: 6000, [B]: -3000, [C]: -3000 });
  });
});

describe("simplifyDebts", () => {
  it("returns nothing when everyone is even", () => {
    expect(simplifyDebts(new Map([[A, 0], [B, 0], [C, 0]]))).toEqual([]);
  });

  it("collapses a chain A→B→C into one payment", () => {
    // A owes B ₹200, B owes C ₹200 → A pays C ₹200
    const net = netBalances([A, B, C], [], [
      { fromMember: B, toMember: A, amountPaise: 20000 }, // B lent A ₹200
      { fromMember: C, toMember: B, amountPaise: 20000 }, // C lent B ₹200
    ]);
    expect(simplifyDebts(net)).toEqual([{ from: A, to: C, amountPaise: 20000 }]);
  });

  it("never needs more than n - 1 payments and clears every balance", () => {
    const net = new Map([[A, 12345], [B, -10000], [C, -2345]]);
    const transfers = simplifyDebts(net);
    expect(transfers.length).toBeLessThanOrEqual(2);
    const after = new Map(net);
    for (const t of transfers) {
      after.set(t.from, after.get(t.from)! + t.amountPaise);
      after.set(t.to, after.get(t.to)! - t.amountPaise);
    }
    expect([...after.values()].every((v) => v === 0)).toBe(true);
  });
});

describe("pairwiseDebts", () => {
  const pair = (expenses: Parameters<typeof directDebts>[0], settlements: Parameters<typeof directDebts>[1] = []) =>
    pairwiseDebts(directDebts(expenses, settlements));

  it("shows a debt between two people that simplifying would hide", () => {
    // B paid ₹300 and C paid ₹900, both split three ways.
    // A owes B ₹100 and C ₹300; B owes C ₹300 but C owes B ₹100, so B owes C ₹200.
    const expenses = [
      { paidBy: B, amountPaise: 30000, shares: splitEqually(30000, [A, B, C]) },
      { paidBy: C, amountPaise: 90000, shares: splitEqually(90000, [A, B, C]) },
    ];
    expect(pair(expenses)).toEqual([
      { from: A, to: B, amountPaise: 10000 },
      { from: A, to: C, amountPaise: 30000 },
      { from: B, to: C, amountPaise: 20000 },
    ]);
    // Simplified, A and B never pay each other: the A–B debt is routed through C.
    expect(simplifyDebts(netBalances([A, B, C], expenses, []))).toEqual([
      { from: A, to: C, amountPaise: 40000 },
      { from: B, to: C, amountPaise: 10000 },
    ]);
  });

  it("agrees with everyone's net balance", () => {
    const expenses = [
      { paidBy: A, amountPaise: 12345, shares: splitEqually(12345, [A, B, C]) },
      { paidBy: B, amountPaise: 6000, shares: splitEqually(6000, [B, C]) },
      { paidBy: C, amountPaise: 999, shares: splitEqually(999, [A, C]) },
    ];
    const settlements = [{ fromMember: B, toMember: A, amountPaise: 2000 }];
    const net = netBalances([A, B, C], expenses, settlements);
    const fromPairs = new Map([[A, 0], [B, 0], [C, 0]]);
    for (const t of pair(expenses, settlements)) {
      fromPairs.set(t.to, fromPairs.get(t.to)! + t.amountPaise);
      fromPairs.set(t.from, fromPairs.get(t.from)! - t.amountPaise);
    }
    expect(fromPairs).toEqual(net);
  });

  it("cancels a circle of debts", () => {
    // A owes B ₹100, B owes C ₹100, C owes A ₹100: nobody owes anything.
    const expenses = [
      { paidBy: B, amountPaise: 10000, shares: [{ memberId: A, sharePaise: 10000 }] },
      { paidBy: C, amountPaise: 10000, shares: [{ memberId: B, sharePaise: 10000 }] },
      { paidBy: A, amountPaise: 10000, shares: [{ memberId: C, sharePaise: 10000 }] },
    ];
    expect(pair(expenses)).toEqual([]);
  });

  it("is all zero once the simplified payments are made", () => {
    const expenses = [
      { paidBy: B, amountPaise: 30000, shares: splitEqually(30000, [A, B, C]) },
      { paidBy: C, amountPaise: 90000, shares: splitEqually(90000, [A, B, C]) },
    ];
    const paidBack = simplifyDebts(netBalances([A, B, C], expenses, [])).map((t) => ({
      fromMember: t.from,
      toMember: t.to,
      amountPaise: t.amountPaise,
    }));
    expect(pair(expenses, paidBack)).toEqual([]);
  });

  it("lets a repayment between two people clear just that pair", () => {
    const expenses = [{ paidBy: A, amountPaise: 30000, shares: splitEqually(30000, [A, B, C]) }];
    expect(pair(expenses, [{ fromMember: B, toMember: A, amountPaise: 10000 }])).toEqual([
      { from: C, to: A, amountPaise: 10000 },
    ]);
  });
});

describe("pairwiseAcrossPeriods", () => {
  it("ignores how an earlier, cleared hisaab was paid off", () => {
    // Hisaab 1: A paid ₹300 and C paid ₹900, split three ways, then cleared the
    // simplified way (B and C each pay A or C, never along the original pairs).
    const first = [
      { paidBy: A, amountPaise: 30000, shares: splitEqually(30000, [A, B, C]) },
      { paidBy: C, amountPaise: 90000, shares: splitEqually(90000, [A, B, C]) },
    ];
    const cleared = simplifyDebts(netBalances([A, B, C], first, [])).map((t) => ({
      fromMember: t.from,
      toMember: t.to,
      amountPaise: t.amountPaise,
    }));
    // Hisaab 2: B paid ₹600 for A and B.
    const second = [{ paidBy: B, amountPaise: 60000, shares: splitEqually(60000, [A, B]) }];

    expect(pairwiseAcrossPeriods([directDebts(first, cleared), directDebts(second, [])])).toEqual([
      { from: A, to: B, amountPaise: 30000 },
    ]);
  });
});

describe("spendByMember", () => {
  it("separates what you paid from what you consumed", () => {
    const summary = spendByMember([A, B, C], [
      { paidBy: A, amountPaise: 30000, shares: splitEqually(30000, [A, B, C]) },
      { paidBy: B, amountPaise: 5000, shares: splitEqually(5000, [B, C]) },
    ]);
    expect(summary.get(A)).toEqual({ paidPaise: 30000, sharePaise: 10000 });
    expect(summary.get(B)).toEqual({ paidPaise: 5000, sharePaise: 12500 });
    expect(summary.get(C)).toEqual({ paidPaise: 0, sharePaise: 12500 });
  });
});
