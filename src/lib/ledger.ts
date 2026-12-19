// Pure ledger maths: splitting an expense, net balances, and "who pays whom".
// No database or framework code here, so it is fully unit-tested.

export type MemberId = number;

export interface Share {
  memberId: MemberId;
  sharePaise: number;
}

/**
 * Splits an amount equally between participants, in paise.
 * When it doesn't divide evenly (₹100 / 3), the leftover paise go one each to the
 * participants in id order, so the shares always add back up to the exact amount.
 */
export function splitEqually(amountPaise: number, participants: MemberId[]): Share[] {
  const ids = [...new Set(participants)].sort((a, b) => a - b);
  if (ids.length === 0) throw new Error("An expense needs at least one person to split with");
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error("Amount must be positive paise");
  const base = Math.floor(amountPaise / ids.length);
  const leftover = amountPaise - base * ids.length;
  return ids.map((memberId, i) => ({ memberId, sharePaise: base + (i < leftover ? 1 : 0) }));
}

export interface LedgerExpense {
  paidBy: MemberId;
  amountPaise: number;
  shares: Share[];
}

export interface LedgerSettlement {
  fromMember: MemberId; // who handed over the money
  toMember: MemberId; // who received it
  amountPaise: number;
}

/**
 * Net position per member. Positive = the flat owes them money, negative = they owe.
 * Paying for an expense earns you its amount; your share of it costs you your share.
 * Paying someone back moves you towards zero.
 */
export function netBalances(
  memberIds: MemberId[],
  expenses: LedgerExpense[],
  settlements: LedgerSettlement[],
): Map<MemberId, number> {
  const totals = new Map<MemberId, MemberTotals>(memberIds.map((id) => [id, emptyTotals()]));
  const get = (id: MemberId) => {
    let t = totals.get(id);
    if (!t) totals.set(id, (t = emptyTotals()));
    return t;
  };
  for (const e of expenses) {
    get(e.paidBy).paidPaise += e.amountPaise;
    for (const s of e.shares) get(s.memberId).sharePaise += s.sharePaise;
  }
  for (const s of settlements) {
    get(s.fromMember).sentPaise += s.amountPaise;
    get(s.toMember).receivedPaise += s.amountPaise;
  }
  return netFromTotals(totals);
}

/** Lifetime totals for one member: what the database sums up with GROUP BY. */
export interface MemberTotals {
  paidPaise: number; // expenses they paid for
  sharePaise: number; // their shares of expenses
  sentPaise: number; // settlements they paid to others
  receivedPaise: number; // settlements others paid to them
}

export const emptyTotals = (): MemberTotals => ({ paidPaise: 0, sharePaise: 0, sentPaise: 0, receivedPaise: 0 });

export function netFromTotals(totals: Map<MemberId, MemberTotals>): Map<MemberId, number> {
  return new Map(
    [...totals].map(([id, t]) => [id, t.paidPaise - t.sharePaise + t.sentPaise - t.receivedPaise]),
  );
}

export interface Transfer {
  from: MemberId;
  to: MemberId;
  amountPaise: number;
}

/**
 * Turns net balances into the fewest payments that clear everything.
 * Greedy: the biggest debtor pays the biggest creditor, repeat. With n people this
 * needs at most n - 1 payments, so the flat of 3 never needs more than 2.
 */
export function simplifyDebts(net: Map<MemberId, number>): Transfer[] {
  const debtors = [...net].filter(([, v]) => v < 0).map(([id, v]) => ({ id, left: -v }));
  const creditors = [...net].filter(([, v]) => v > 0).map(([id, v]) => ({ id, left: v }));
  const byLeftThenId = (a: { id: number; left: number }, b: { id: number; left: number }) =>
    b.left - a.left || a.id - b.id;

  const transfers: Transfer[] = [];
  while (debtors.length && creditors.length) {
    debtors.sort(byLeftThenId);
    creditors.sort(byLeftThenId);
    const d = debtors[0];
    const c = creditors[0];
    const amount = Math.min(d.left, c.left);
    transfers.push({ from: d.id, to: c.id, amountPaise: amount });
    d.left -= amount;
    c.left -= amount;
    if (d.left === 0) debtors.shift();
    if (c.left === 0) creditors.shift();
  }
  return transfers;
}

/** "debtor owes creditor this much" before any netting, e.g. one share of one expense. */
export interface DirectDebt {
  debtor: MemberId;
  creditor: MemberId;
  amountPaise: number;
}

/** Every direct debt the ledger creates: each share owed to whoever paid, and each repayment. */
export function directDebts(expenses: LedgerExpense[], settlements: LedgerSettlement[]): DirectDebt[] {
  const out: DirectDebt[] = [];
  for (const e of expenses) {
    for (const s of e.shares) {
      if (s.memberId !== e.paidBy) out.push({ debtor: s.memberId, creditor: e.paidBy, amountPaise: s.sharePaise });
    }
  }
  // Handing someone money makes them owe it back, which cancels what you owed them.
  for (const s of settlements) out.push({ debtor: s.toMember, creditor: s.fromMember, amountPaise: s.amountPaise });
  return out;
}

/**
 * What each pair owes each other directly, one line per pair (A owes B ₹x).
 * Unlike simplifyDebts this never moves a debt to a third person, so you can see
 * exactly where you stand with each flatmate.
 *
 * Circles cancel: if A owes B, B owes C and C owes A, the smallest of the three
 * comes off all of them. Nobody's net balance changes, and because a payment from
 * "Settle" can follow the simplified route, this is what brings every pair back to
 * zero once the whole flat is square.
 */
export function pairwiseDebts(debts: DirectDebt[]): Transfer[] {
  // owed.get(a).get(b) = how much a owes b, netted against how much b owes a.
  const owed = new Map<MemberId, Map<MemberId, number>>();
  const add = (from: MemberId, to: MemberId, paise: number) => {
    if (!owed.has(from)) owed.set(from, new Map());
    const row = owed.get(from)!;
    row.set(to, (row.get(to) ?? 0) + paise);
  };
  for (const d of debts) {
    if (d.debtor === d.creditor || d.amountPaise === 0) continue;
    // Keep one direction per pair: store it under the lower id, signed.
    const [lo, hi, sign] = d.debtor < d.creditor ? [d.debtor, d.creditor, 1] : [d.creditor, d.debtor, -1];
    add(lo, hi, sign * d.amountPaise);
  }

  // Turn the signed pairs into a directed graph: an edge a→b means a owes b.
  const edges = new Map<MemberId, Map<MemberId, number>>();
  const setEdge = (from: MemberId, to: MemberId, paise: number) => {
    if (!edges.has(from)) edges.set(from, new Map());
    if (paise === 0) edges.get(from)!.delete(to);
    else edges.get(from)!.set(to, paise);
  };
  for (const [lo, row] of owed) {
    for (const [hi, signed] of row) {
      if (signed > 0) setEdge(lo, hi, signed);
      else if (signed < 0) setEdge(hi, lo, -signed);
    }
  }

  // Cancel circles until there are none. Each pass empties at least one edge, so it ends.
  const findCycle = (): MemberId[] | null => {
    const state = new Map<MemberId, "open" | "done">();
    const stack: MemberId[] = [];
    const visit = (node: MemberId): MemberId[] | null => {
      state.set(node, "open");
      stack.push(node);
      for (const next of [...(edges.get(node)?.keys() ?? [])].sort((a, b) => a - b)) {
        if (state.get(next) === "open") return stack.slice(stack.indexOf(next));
        if (!state.has(next)) {
          const found = visit(next);
          if (found) return found;
        }
      }
      stack.pop();
      state.set(node, "done");
      return null;
    };
    for (const node of [...edges.keys()].sort((a, b) => a - b)) {
      if (!state.has(node)) {
        const found = visit(node);
        if (found) return found;
      }
    }
    return null;
  };
  for (let cycle = findCycle(); cycle; cycle = findCycle()) {
    const hops = cycle.map((from, i) => [from, cycle[(i + 1) % cycle.length]] as const);
    const smallest = Math.min(...hops.map(([from, to]) => edges.get(from)!.get(to)!));
    for (const [from, to] of hops) setEdge(from, to, edges.get(from)!.get(to)! - smallest);
  }

  const transfers: Transfer[] = [];
  for (const [from, row] of edges) for (const [to, amountPaise] of row) transfers.push({ from, to, amountPaise });
  return transfers.sort((a, b) => Math.min(a.from, a.to) - Math.min(b.from, b.to) || Math.max(a.from, a.to) - Math.max(b.from, b.to));
}

/**
 * pairwiseDebts across several hisaabs: each one is worked out on its own, then
 * what's left of each is added up. A cleared hisaab leaves nothing behind (everyone
 * was square), so leftovers of how it was paid off never leak into the next one.
 */
export function pairwiseAcrossPeriods(debtsByPeriod: DirectDebt[][]): Transfer[] {
  const leftovers = debtsByPeriod.flatMap((debts) =>
    pairwiseDebts(debts).map((t) => ({ debtor: t.from, creditor: t.to, amountPaise: t.amountPaise })),
  );
  return pairwiseDebts(leftovers);
}

export interface SpendSummary {
  /** What this person paid out of pocket. */
  paidPaise: number;
  /** What this person actually consumed (their shares). */
  sharePaise: number;
}

/** Per-member totals for a set of expenses (e.g. one month's). */
export function spendByMember(memberIds: MemberId[], expenses: LedgerExpense[]): Map<MemberId, SpendSummary> {
  const out = new Map<MemberId, SpendSummary>(memberIds.map((id) => [id, { paidPaise: 0, sharePaise: 0 }]));
  const get = (id: MemberId) => {
    let s = out.get(id);
    if (!s) out.set(id, (s = { paidPaise: 0, sharePaise: 0 }));
    return s;
  };
  for (const e of expenses) {
    get(e.paidBy).paidPaise += e.amountPaise;
    for (const s of e.shares) get(s.memberId).sharePaise += s.sharePaise;
  }
  return out;
}
