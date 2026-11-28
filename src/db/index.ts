import "server-only";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type DB = PostgresJsDatabase<typeof schema>;

// One connection per server instance. In dev, Next reloads modules on every edit,
// so the instance is parked on globalThis instead of reopening the database each time.
const globalForDb = globalThis as unknown as { hisaabDb?: Promise<DB> };

/**
 * DATABASE_URL set (production, e.g. Neon) → regular Postgres over the network.
 * Not set (local dev) → PGlite: a real Postgres compiled to WebAssembly that keeps
 * its files in ./.data, so the app runs with zero setup.
 */
async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    // prepare: false keeps it compatible with poolers like Neon's PgBouncer
    const client = postgres(url, { prepare: false, max: 1 });
    return drizzlePostgres(client, { schema });
  }
  if (process.env.VERCEL) {
    // Vercel's disk is read-only and wiped between requests: a local database would silently lose data.
    throw new Error("DATABASE_URL is not set. Add a Postgres database (e.g. Neon) in the Vercel project settings.");
  }
  const { openLocalDb } = await import("./local");
  return openLocalDb();
}

export function getDb(): Promise<DB> {
  globalForDb.hisaabDb ??= connect().catch((err) => {
    globalForDb.hisaabDb = undefined; // don't cache a failed connection; retry on the next request
    throw err;
  });
  return globalForDb.hisaabDb;
}
