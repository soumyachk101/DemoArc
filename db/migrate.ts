/**
 * [INPUT]: Reads DATABASE_URL and checked-in SQL from db/migrations.
 * [OUTPUT]: Applies pending migrations and stores their checksums in schema_migrations.
 * [POS]: Serializes schema changes across operators and commits SQL with its history.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Pool } from "pg";

async function migrate(connectionString: string) {
  const directory = new URL("./migrations/", import.meta.url);
  const names = (await readdir(directory)).filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name)).sort();
  const migrations = await Promise.all(names.map(async (name) => {
    const sql = await readFile(new URL(name, directory), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    return { name, sql, checksum };
  }));

  const pool = new Pool({ connectionString, connectionTimeoutMillis: 3_000 });
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(1432227150, 1)");
      await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        checksum text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);
      const { rows: applied } = await client.query<{ name: string; checksum: string }>(
        "SELECT name, checksum FROM schema_migrations ORDER BY name COLLATE \"C\"",
      );
      for (const [index, previous] of applied.entries()) {
        const migration = migrations[index];
        if (!migration || migration.name !== previous.name || migration.checksum !== previous.checksum) {
          console.error("Migration history differs from the checked-in SQL.");
          throw new Error("Migration history mismatch");
        }
      }

      const pending = migrations.slice(applied.length);
      for (const migration of pending) {
        await client.query(migration.sql);
        await client.query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [
          migration.name,
          migration.checksum,
        ]);
      }
      await client.query("COMMIT");
      console.info(pending.length ? `Applied ${pending.map(({ name }) => name).join(", ")}.` : "Schema is current.");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Set DATABASE_URL to the database to migrate.");
  process.exitCode = 1;
} else {
  try {
    await migrate(connectionString);
  } catch {
    console.error("Database migration failed.");
    process.exitCode = 1;
  }
}
