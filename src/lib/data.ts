import "server-only";
import { asc, between, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { expenses, expenseShares, members, settlements } from "@/db/schema";
import type { ISODate } from "./cycle";
import { emptyTotals, netFromTotals, type MemberId, type MemberTotals, type Share } from "./ledger";

export async function getMembers() {
  const db = await getDb();
  return db.select().from(members).orderBy(asc(members.position), asc(members.id));
}

/**
 * Lifetime net balance per member, summed in the database rather than by loading
 * every row, so it stays fast no matter how many years of hisaab pile up.
 */
export async function getNetBalances(memberIds: MemberId[]): Promise<Map<MemberId, number>> {
  const db = await getDb();
  const total = (col: Parameters<typeof sql>[1]) => sql<number>`coalesce(sum(${col}), 0)`.mapWith(Number);

  const [paid, shares, sent, received] = await Promise.all([
    db.select({ id: expenses.paidBy, paise: total(expenses.amountPaise) }).from(expenses).groupBy(expenses.paidBy),
    db
      .select({ id: expenseShares.memberId, paise: total(expenseShares.sharePaise) })
      .from(expenseShares)
      .groupBy(expenseShares.memberId),
    db
      .select({ id: settlements.fromMember, paise: total(settlements.amountPaise) })
      .from(settlements)
      .groupBy(settlements.fromMember),
    db
      .select({ id: settlements.toMember, paise: total(settlements.amountPaise) })
      .from(settlements)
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

/** Every expense dated within [from, to], newest first. */
export async function getExpensesBetween(from: ISODate, to: ISODate): Promise<ExpenseRow[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(expenses)
    .where(between(expenses.spentOn, from, to))
    .orderBy(desc(expenses.spentOn), desc(expenses.id));
  return attachShares(rows);
}

export async function getExpense(id: number): Promise<ExpenseRow | null> {
  const db = await getDb();
  const rows = await db.select().from(expenses).where(eq(expenses.id, id));
  const [row] = await attachShares(rows);
  return row ?? null;
}

export async function getSettlementsBetween(from: ISODate, to: ISODate) {
  const db = await getDb();
  return db
    .select()
    .from(settlements)
    .where(between(settlements.settledOn, from, to))
    .orderBy(desc(settlements.settledOn), desc(settlements.id));
}

export async function getSettlement(id: number) {
  const db = await getDb();
  const [row] = await db.select().from(settlements).where(eq(settlements.id, id));
  return row ?? null;
}

/** The oldest date anything was recorded on, so History knows how far back to go. */
export async function getEarliestDate(): Promise<ISODate | null> {
  const db = await getDb();
  const [e] = await db.select({ d: sql<string | null>`min(${expenses.spentOn})::text` }).from(expenses);
  const [s] = await db.select({ d: sql<string | null>`min(${settlements.settledOn})::text` }).from(settlements);
  const dates = [e?.d, s?.d].filter((d): d is string => Boolean(d));
  return dates.length ? dates.sort()[0] : null;
}
