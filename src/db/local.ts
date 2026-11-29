import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { DB } from "./index";
import * as schema from "./schema";

export const LOCAL_DB_DIR = path.join(process.cwd(), ".data", "pglite");

/** Opens the local PGlite database and brings its schema up to date. */
export async function openLocalDb(dir: string = LOCAL_DB_DIR): Promise<DB> {
  mkdirSync(dir, { recursive: true }); // PGlite won't create missing parent folders
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  // Both drivers expose the same query builder, so the rest of the app treats them alike.
  return db as unknown as DB;
}
