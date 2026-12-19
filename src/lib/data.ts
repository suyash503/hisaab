import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { getDb, type DB } from "@/db";
import { expenses, expenseShares, members, periods, settlements, type Period } from "@/db/schema";
import type { ISODate } from "./cycle";
import {
  emptyTotals,
  netFromTotals,
  pairwiseAcrossPeriods,
  type DirectDebt,
  type MemberId,
  type MemberTotals,
  type Share,
  type Transfer,
} from "./ledger";

export async function getMembers() {
  const db = await getDb();
  return db.select().from(members).orderBy(asc(members.position), asc(members.id));
}

// ---------- hisaab periods ----------

/**
 * The hisaab currently running. There is always exactly one: if none exists yet
 * (brand-new flat) it is opened here. The partial unique index on periods makes a
 * race between two phones harmless: the loser's insert is ignored.
 */
export async function getOpenPeriod(): Promise<Period> {
  const db = await getDb();
  const find = () => db.select().from(periods).where(isNull(periods.closedAt)).limit(1);
  const [open] = await find();
  if (open) return open;
  await db.insert(periods).values({}).onConflictDoNothing();
  const [created] = await find();
  return created;
}

/** Every hisaab, newest first. */
export async function getPeriods(): Promise<Period[]> {
  const db = await getDb();
  return db.select().from(periods).orderBy(desc(periods.id));
}

// ---------- balances ----------

/**
 * Lifetime net balance per member, summed in the database rather than by loading
 * every row. Deleted entries don't count. Lifetime (not per hisaab) on purpose:
 * anything not paid back simply carries over.
 */
export async function getNetBalances(
  memberIds: MemberId[],
  /** Pass a transaction to read balances inside it (e.g. while clearing a hisaab). */
  executor?: Pick<DB, "select">,
): Promise<Map<MemberId, number>> {
  const db = executor ?? (await getDb());
  const total = (col: Parameters<typeof sql>[1]) => sql<number>`coalesce(sum(${col}), 0)`.mapWith(Number);
  const liveExpense = isNull(expenses.deletedAt);
  const liveSettlement = isNull(settlements.deletedAt);

  const [paid, shares, sent, received] = await Promise.all([
    db
      .select({ id: expenses.paidBy, paise: total(expenses.amountPaise) })
      .from(expenses)
      .where(liveExpense)
      .groupBy(expenses.paidBy),
    db
      .select({ id: expenseShares.memberId, paise: total(expenseShares.sharePaise) })
      .from(expenseShares)
      .innerJoin(expenses, eq(expenses.id, expenseShares.expenseId))
      .where(liveExpense)
      .groupBy(expenseShares.memberId),
    db
      .select({ id: settlements.fromMember, paise: total(settlements.amountPaise) })
      .from(settlements)
      .where(liveSettlement)
      .groupBy(settlements.fromMember),
    db
      .select({ id: settlements.toMember, paise: total(settlements.amountPaise) })
      .from(settlements)
      .where(liveSettlement)
      .groupBy(settlements.toMember),
  ]);

  const totals = new Map<MemberId, MemberTotals>(memberIds.map((id) => [id, emptyTotals()]));
  const fill = (rows: { id: number; paise: number }[], key: keyof MemberTotals) => {
    for (const r of rows) {
      const t = totals.get(r.id) ?? emptyTotals();
      t[key] += r.paise;
      totals.set(r.id, t);
    }
  };
  fill(paid, "paidPaise");
  fill(shares, "sharePaise");
  fill(sent, "sentPaise");
  fill(received, "receivedPaise");
  return netFromTotals(totals);
}

// ---------- entries ----------

/**
 * What each pair of flatmates owes each other directly. Worked out per hisaab and
 * then added up, so a cleared hisaab leaves nothing behind (see pairwiseAcrossPeriods).
 */
export async function getPairwiseDebts(): Promise<Transfer[]> {
  const db = await getDb();
  const total = (col: Parameters<typeof sql>[1]) => sql<number>`coalesce(sum(${col}), 0)`.mapWith(Number);
  const [shares, paidBack] = await Promise.all([
    // Each share of an expense is owed to whoever paid for it.
    db
      .select({
        periodId: expenses.periodId,
        debtor: expenseShares.memberId,
        creditor: expenses.paidBy,
        paise: total(expenseShares.sharePaise),
      })
      .from(expenseShares)
      .innerJoin(expenses, eq(expenses.id, expenseShares.expenseId))
      .where(and(isNull(expenses.deletedAt), ne(expenseShares.memberId, expenses.paidBy)))
      .groupBy(expenses.periodId, expenseShares.memberId, expenses.paidBy),
    // Money handed over makes the receiver owe it back.
    db
      .select({
        periodId: settlements.periodId,
        debtor: settlements.toMember,
        creditor: settlements.fromMember,
        paise: total(settlements.amountPaise),
      })
      .from(settlements)
      .where(isNull(settlements.deletedAt))
      .groupBy(settlements.periodId, settlements.toMember, settlements.fromMember),
  ]);
  const byPeriod = new Map<number, DirectDebt[]>();
  for (const r of [...shares, ...paidBack]) {
    const list = byPeriod.get(r.periodId) ?? [];
    list.push({ debtor: r.debtor, creditor: r.creditor, amountPaise: r.paise });
    byPeriod.set(r.periodId, list);
  }
  return pairwiseAcrossPeriods([...byPeriod.values()]);
}

export interface ExpenseRow {
  id: number;
  amountPaise: number;
  category: string;
  item: string;
  paidBy: MemberId;
  spentOn: ISODate;
  createdBy: MemberId | null;
  updatedBy: MemberId | null;
  createdAt: Date;
  updatedAt: Date;
  periodId: number;
  deletedAt: Date | null;
  deletedBy: MemberId | null;
  shares: Share[];
}

async function attachShares(rows: Omit<ExpenseRow, "shares">[]): Promise<ExpenseRow[]> {
  if (rows.length === 0) return [];
  const db = await getDb();
  const shareRows = await db
    .select()
    .from(expenseShares)
    .where(
      inArray(
        expenseShares.expenseId,
        rows.map((r) => r.id),
      ),
    );
  const byExpense = new Map<number, Share[]>();
  for (const s of shareRows) {
    const list = byExpense.get(s.expenseId) ?? [];
    list.push({ memberId: s.memberId, sharePaise: s.sharePaise });
    byExpense.set(s.expenseId, list);
  }
  return rows.map((r) => ({ ...r, shares: byExpense.get(r.id) ?? [] }));
}

/** Every (not deleted) expense in a hisaab, newest first. */
export async function getExpensesInPeriod(periodId: number): Promise<ExpenseRow[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.periodId, periodId), isNull(expenses.deletedAt)))
    .orderBy(desc(expenses.spentOn), desc(expenses.id));
  return attachShares(rows);
}

export async function getSettlementsInPeriod(periodId: number) {
  const db = await getDb();
  return db
    .select()
    .from(settlements)
    .where(and(eq(settlements.periodId, periodId), isNull(settlements.deletedAt)))
    .orderBy(desc(settlements.settledOn), desc(settlements.id));
}

/** One expense, or null if it doesn't exist or was deleted. */
export async function getExpense(id: number): Promise<ExpenseRow | null> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, id), isNull(expenses.deletedAt)));
  const [row] = await attachShares(rows);
  return row ?? null;
}

export async function getSettlement(id: number) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(settlements)
    .where(and(eq(settlements.id, id), isNull(settlements.deletedAt)));
  return row ?? null;
}

/** Recently deleted entries, newest deletion first, so they can be restored. */
export async function getDeleted(limit = 30) {
  const db = await getDb();
  const [deletedExpenses, deletedSettlements] = await Promise.all([
    db
      .select()
      .from(expenses)
      .where(isNotNull(expenses.deletedAt))
      .orderBy(desc(expenses.deletedAt))
      .limit(limit),
    db
      .select()
      .from(settlements)
      .where(isNotNull(settlements.deletedAt))
      .orderBy(desc(settlements.deletedAt))
      .limit(limit),
  ]);
  return { expenses: deletedExpenses, settlements: deletedSettlements };
}

/** Everything in the database, deleted rows included: the backup download. */
export async function getEverything() {
  const db = await getDb();
  const [m, p, e, sh, s] = await Promise.all([
    db.select().from(members).orderBy(asc(members.id)),
    db.select().from(periods).orderBy(asc(periods.id)),
    db.select().from(expenses).orderBy(asc(expenses.id)),
    db.select().from(expenseShares).orderBy(asc(expenseShares.expenseId), asc(expenseShares.memberId)),
    db.select().from(settlements).orderBy(asc(settlements.id)),
  ]);
  return { members: m, periods: p, expenses: e, expenseShares: sh, settlements: s };
}
