/**
 * Idempotent migration: adds what newer code needs (Setting.pageHeadings, Booking start/end time,
 * CreatorRequest table) and moves stored business details to the Webond brand.
 * Run with: tsx scripts/migrate.ts
 */
import "dotenv/config";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost") ? false : { rejectUnauthorized: false },
  connectionTimeoutMillis: 10_000,
});

async function run() {
  const client = await pool.connect();
  try {
    await client.query(`
      ALTER TABLE "Setting"
      ADD COLUMN IF NOT EXISTS "pageHeadings" TEXT NOT NULL DEFAULT '{}'
    `);
    console.log("✓ migrate: pageHeadings column ready");
    await client.query(`ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "startTime" TEXT`);
    await client.query(`ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "endTime" TEXT`);
    await client.query(`CREATE INDEX IF NOT EXISTS "Booking_talentId_eventDate_idx" ON "Booking"("talentId", "eventDate")`);
    console.log("✓ migrate: booking time columns ready");

    await client.query(`
      CREATE TABLE IF NOT EXISTS "CreatorRequest" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "creatorName" TEXT NOT NULL,
        "links" TEXT,
        "purpose" TEXT NOT NULL,
        "budget" TEXT,
        "timeline" TEXT,
        "details" TEXT,
        "name" TEXT NOT NULL,
        "email" TEXT NOT NULL,
        "phone" TEXT,
        "company" TEXT,
        "status" TEXT NOT NULL DEFAULT 'new',
        "adminNote" TEXT,
        "notifiedAt" TIMESTAMP(3),
        "notifyError" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL
      )
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS "CreatorRequest_status_createdAt_idx" ON "CreatorRequest"("status", "createdAt")`);
    console.log("✓ migrate: creator requests table ready");

    // Rebrand: only touches values that still hold the old brand (or are empty), never custom edits.
    await client.query(`ALTER TABLE "Setting" ALTER COLUMN "name" SET DEFAULT 'Webond'`);
    await client.query(`UPDATE "Setting" SET "name" = 'Webond' WHERE "name" ILIKE 'bondiva'`);
    await client.query(`UPDATE "Setting" SET "email" = 'assist@webond.in' WHERE "email" = '' OR "email" ILIKE '%bondiva%'`);
    console.log("✓ migrate: business details on Webond");
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((e) => {
  console.error("migrate failed:", e.message);
  process.exit(1);
});
