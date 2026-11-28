// Fills the LOCAL database with a believable couple of months, for screenshots and trying the app.
// Usage: stop `npm run dev`, then `npm run seed:demo`. It wipes ./.data first.
// Refuses to run when DATABASE_URL is set, so it can never touch the real flat's data.
import { rmSync } from "node:fs";
import { expenses, expenseShares, members, settlements } from "../src/db/schema";
import { LOCAL_DB_DIR, openLocalDb } from "../src/db/local";
import { cycleFor, parseISODate, todayIST, toISODate } from "../src/lib/cycle";
import { splitEqually } from "../src/lib/ledger";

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

for (const [rupees, category, item, paidBy, split, spentOn] of rows) {
  const amountPaise = Math.round(rupees * 100);
  const [e] = await db
    .insert(expenses)
    .values({ amountPaise, category, item, paidBy, spentOn, createdBy: paidBy, updatedBy: paidBy })
    .returning();
  await db.insert(expenseShares).values(splitEqually(amountPaise, split).map((s) => ({ ...s, expenseId: e.id })));
}

// Last month Kabir paid the least, so on hisaab day (the 28th) he squared up with both.
await db.insert(settlements).values([
  { fromMember: k.id, toMember: a.id, amountPaise: 1_000_00, settledOn: day(0), createdBy: k.id, updatedBy: k.id },
  { fromMember: k.id, toMember: r.id, amountPaise: 450_00, settledOn: day(0), createdBy: k.id, updatedBy: k.id },
]);

console.log(`Seeded ${rows.length} expenses and 2 payments for Aman, Rohan and Kabir.`);
process.exit(0);
