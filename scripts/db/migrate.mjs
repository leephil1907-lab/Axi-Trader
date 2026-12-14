/**
 * Apply prisma/migrations with plain SQL.
 *
 * `prisma migrate deploy` is not usable against a network-restricted runtime
 * (its engine binary is fetched from binaries.prisma.sh at install time) and it
 * cannot run inside a Vercel build either. This applies the same migration files
 * in order, records them in the standard `_prisma_migrations` table, and is
 * idempotent: an already-applied migration is skipped, never re-run.
 *
 *   node scripts/db/migrate.mjs            # apply everything pending
 *   node scripts/db/migrate.mjs --status   # list applied/pending, change nothing
 *
 * Every migration in this repo is written idempotently (CREATE TABLE IF NOT
 * EXISTS, ADD COLUMN IF NOT EXISTS, guarded DO blocks) because the baseline was
 * ever applied by hand. That property is what makes a retry safe; keep it.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MIGRATIONS = path.join(ROOT, "prisma/migrations");

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("Neither DIRECT_URL nor DATABASE_URL is set. Nothing to do.");
  process.exit(1);
}

// pg is required lazily so `--help` works without dependencies installed.
const { default: pg } = await import("pg");

const statusOnly = process.argv.includes("--status");

const dirs = fs
  .readdirSync(MIGRATIONS)
  .filter((name) => fs.statSync(path.join(MIGRATIONS, name)).isDirectory())
  .sort();

const client = new pg.Client({ connectionString: url, ssl: /supabase|neon|render|amazonaws/i.test(url) ? { rejectUnauthorized: false } : undefined });

console.log(`Connecting to ${url.replace(/:[^:@/]+@/, ":***@").replace(/\?.*$/, "")}`);
await client.connect();

// The migrations table is created here rather than by the CLI, because the CLI
// never ran in this project. Prisma's own layout is reproduced so that a future
// `prisma migrate deploy` adopts this history instead of starting over.
await client.query(`
  CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id"                  VARCHAR(36) PRIMARY KEY NOT NULL,
    "checksum"            VARCHAR(64) NOT NULL,
    "finished_at"         TIMESTAMPTZ,
    "migration_name"      VARCHAR(255) NOT NULL,
    "logs"                TEXT,
    "rolled_back_at"      TIMESTAMPTZ,
    "started_at"          TIMESTAMPTZ NOT NULL DEFAULT now(),
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0
  )
`);

const applied = new Map(
  (
    await client.query(
      `SELECT migration_name, checksum FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
    )
  ).rows.map((row) => [row.migration_name, row.checksum]),
);

let ran = 0;
let skipped = 0;
let failed = 0;

for (const name of dirs) {
  const file = path.join(MIGRATIONS, name, "migration.sql");
  const sql = fs.readFileSync(file, "utf8");
  const checksum = crypto.createHash("sha256").update(sql).digest("hex");

  if (applied.has(name)) {
    const same = applied.get(name) === checksum;
    console.log(`  ${same ? "=" : "~"} ${name}${same ? "" : "  (checksum differs from recorded — file edited after apply)"}`);
    skipped++;
    continue;
  }

  if (statusOnly) {
    console.log(`  > ${name}  (pending)`);
    continue;
  }

  process.stdout.write(`  + ${name} ... `);
  try {
    // One transaction per migration: a half-applied file would leave the schema
    // in a state no later migration was written against.
    await client.query("BEGIN");
    await client.query(sql);
    await client.query(
      `INSERT INTO "_prisma_migrations" ("id","checksum","finished_at","migration_name","applied_steps_count")
       VALUES ($1,$2,now(),$3,1)`,
      [crypto.randomUUID(), checksum, name],
    );
    await client.query("COMMIT");
    console.log("ok");
    ran++;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.log("FAILED");
    console.error(`\n${error.message}\n`);
    failed++;
    break;
  }
}

if (statusOnly) {
  console.log(`\n${applied.size} applied, ${dirs.length - applied.size} pending`);
} else {
  console.log(`\n${ran} applied, ${skipped} already present, ${failed} failed`);
}

await client.end();
process.exit(failed > 0 ? 1 : 0);
