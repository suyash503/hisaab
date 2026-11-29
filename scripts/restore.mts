// Restores a Hisaab backup (the JSON from Settings > Backup, or a daily backup file)
// into an EMPTY database, keeping every id so history and links line up exactly.
//
//   Into a fresh production database:  DATABASE_URL=postgres://... npm run restore -- backup.json
//   Into a local folder (to inspect):  npm run restore -- backup.json --local .data/restored
//
// It refuses to run if the target already has flatmates, so it can never overwrite live data.
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { DB } from "../src/db/index";
import { openLocalDb } from "../src/db/local";
import * as schema from "../src/db/schema";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--") && !args[args.indexOf(a) - 1]?.startsWith("--local"));
const localIndex = args.indexOf("--local");
const localDir = localIndex >= 0 ? args[localIndex + 1] : undefined;
if (!file) {
  console.error("Usage: npm run restore -- <backup.json> [--local <folder>]");
  process.exit(1);
}

type Row = Record<string, unknown>;
const backup = JSON.parse(readFileSync(file, "utf8")) as Record<string, Row[] | unknown>;
// Accept both the app's download (expenseShares) and any snake_case variant.
const table = (...keys: string[]) => (keys.map((k) => backup[k]).find(Array.isArray) ?? []) as Row[];
const data = {
  members: table("members"),
  periods: table("periods"),
  expenses: table("expenses"),
  expenseShares: table("expenseShares", "expense_shares"),
  settlements: table("settlements"),
};

// JSON turns timestamps into strings; Drizzle wants Date objects for timestamp columns.
const TIMESTAMPS = ["createdAt", "updatedAt", "startedAt", "closedAt", "deletedAt"];
const revive = (rows: Row[]) =>
  rows.map((r) =>
    Object.fromEntries(
      Object.entries(r).map(([k, v]) => [k, TIMESTAMPS.includes(k) && typeof v === "string" ? new Date(v) : v]),
    ),
  );

let db: DB;
let close = async () => {};
if (localDir) {
  db = await openLocalDb(localDir);
} else {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) {
    console.error("Set DATABASE_URL (or pass --local <folder>).");
    process.exit(1);
  }
  const client = postgres(url, { max: 1, onnotice: () => {} });
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  close = () => client.end();
}

const existing = await db.select({ id: schema.members.id }).from(schema.members).limit(1);
if (existing.length > 0) {
  console.error("Target database already has flatmates. Restore only into an empty database.");
  await close();
  process.exit(1);
}

await db.transaction(async (tx) => {
  // A fresh database opens its first hisaab on first use; drop any auto-created empty one.
  await tx.delete(schema.periods);
  const insert = async (t: Parameters<typeof tx.insert>[0], rows: Row[]) => {
    if (rows.length) await tx.insert(t).values(revive(rows) as never);
  };
  await insert(schema.members, data.members);
  await insert(schema.periods, data.periods);
  await insert(schema.expenses, data.expenses);
  await insert(schema.expenseShares, data.expenseShares);
  await insert(schema.settlements, data.settlements);
  // Move the id counters past the restored rows so new entries don't collide.
  for (const t of ["members", "periods", "expenses", "settlements"]) {
    await tx.execute(
      sql.raw(`SELECT setval(pg_get_serial_sequence('"${t}"', 'id'), GREATEST((SELECT max(id) FROM "${t}"), 1))`),
    );
  }
});

console.log(
  `Restored ${data.members.length} flatmates, ${data.periods.length} hisaabs, ${data.expenses.length} expenses, ` +
    `${data.expenseShares.length} shares and ${data.settlements.length} payments.`,
);
await close();
process.exit(0);
