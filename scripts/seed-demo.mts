// Fills the LOCAL database with a believable couple of months, for screenshots and trying the app.
// Usage: stop `npm run dev`, then `npm run seed:demo`. It wipes ./.data first.
// Refuses to run when DATABASE_URL is set, so it can never touch the real flat's data.
import { rmSync } from "node:fs";
import { expenses, expenseShares, members, periods, settlements } from "../src/db/schema";
import { LOCAL_DB_DIR, openLocalDb } from "../src/db/local";
import { cycleFor, parseISODate, todayIST, toISODate } from "../src/lib/cycle";
import { netBalances, simplifyDebts, splitEqually, type LedgerExpense } from "../src/lib/ledger";

if (process.env.DATABASE_URL) {
  console.error("DATABASE_URL is set. The demo seed only runs against the local PGlite database.");
  process.exit(1);
}

rmSync(LOCAL_DB_DIR, { recursive: true, force: true });
const db = await openLocalDb();

const [a, r, k] = await db
  .insert(members)
  .values([
    { name: "Aman", position: 0 },
    { name: "Rohan", position: 1 },
    { name: "Kabir", position: 2 },
  ])
  .returning();

const today = todayIST();
const start = parseISODate(cycleFor(today).start);
/** n days after the start of the current month (negative = last month), never in the future. */
const day = (n: number) => {
  const d = toISODate(start.year, start.month, start.day + n);
  return d > today ? today : d;
};

const rows: [number, string, string, number, number[], string][] = [
  // [rupees, category, item, paidBy, split, date]
  [1840, "groceries", "Monthly ration: atta, rice, dal, oil", a.id, [a.id, r.id, k.id], day(-26)],
  [2400, "bills", "Electricity bill", r.id, [a.id, r.id, k.id], day(-20)],
  [450, "maintenance", "Plumber for kitchen sink", k.id, [a.id, r.id, k.id], day(-12)],
  [999, "bills", "Wifi recharge (Airtel)", a.id, [a.id, r.id, k.id], day(-5)],
  [1260, "groceries", "Monthly ration: atta, rice, sugar, tea", k.id, [a.id, r.id, k.id], day(0)],
  [96, "groceries", "Milk & bread", a.id, [a.id, r.id, k.id], day(0)],
  [640, "food", "Domino's: 2 medium pizzas", r.id, [a.id, r.id], day(0)],
  [349, "household", "Vim bar, Harpic, garbage bags", a.id, [a.id, r.id, k.id], day(0)],
  [212.5, "groceries", "Eggs, onions, tomatoes", r.id, [a.id, r.id, k.id], day(1)],
  [180, "food", "Chai & samosa run", k.id, [r.id, k.id], day(1)],
];

// Last month's hisaab was cleared on the 28th; this month's is still open.
// (The migration already opened an empty first hisaab; replace it with these two.)
await db.delete(periods);
const at = (d: string) => new Date(`${d}T09:00:00+05:30`);
const [lastMonth] = await db.insert(periods).values({ startedAt: at(day(-28)), closedAt: at(day(0)), closedBy: k.id }).returning();
const [thisMonth] = await db.insert(periods).values({ startedAt: at(day(0)) }).returning();

const lastMonthLedger: LedgerExpense[] = [];
for (const [rupees, category, item, paidBy, split, spentOn] of rows) {
  const amountPaise = Math.round(rupees * 100);
  const periodId = spentOn < day(0) ? lastMonth.id : thisMonth.id;
  const shares = splitEqually(amountPaise, split);
  const [e] = await db
    .insert(expenses)
    .values({ amountPaise, category, item, paidBy, spentOn, periodId, createdBy: paidBy, updatedBy: paidBy })
    .returning();
  await db.insert(expenseShares).values(shares.map((s) => ({ ...s, expenseId: e.id })));
  if (periodId === lastMonth.id) lastMonthLedger.push({ paidBy, amountPaise, shares });
}

// Clearing last month's hisaab recorded exactly who paid whom.
const transfers = simplifyDebts(netBalances([a.id, r.id, k.id], lastMonthLedger, []));
await db.insert(settlements).values(
  transfers.map((t) => ({
    fromMember: t.from,
    toMember: t.to,
    amountPaise: t.amountPaise,
    settledOn: day(0),
    periodId: lastMonth.id,
    createdBy: k.id,
    updatedBy: k.id,
  })),
);

console.log(`Seeded ${rows.length} expenses, ${transfers.length} payments and 2 hisaabs (1 cleared, 1 open).`);
process.exit(0);
