// Applies the SQL migrations in ./drizzle to the production database.
// Runs as the first step of `npm run build` (so on every Vercel deploy) before `next build`.
// Locally there's nothing to do: the PGlite database migrates itself when the app opens it.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Schema changes go over a direct connection when the host offers one (Neon sets
// DATABASE_URL_UNPOOLED); the app itself uses the pooled DATABASE_URL.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.log("DATABASE_URL not set: skipping (local PGlite migrates on startup).");
  process.exit(0);
}

const client = postgres(url, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  console.log("Migrations applied.");
} finally {
  await client.end();
}
