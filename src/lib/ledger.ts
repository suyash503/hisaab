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
