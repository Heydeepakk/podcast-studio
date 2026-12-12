/**
 * Adds the starter articles in content/blog/*.md to the database (published).
 * Existing posts with the same slug are left alone, so admin edits are never lost.
 * Run with: npx tsx scripts/seed-blog.ts          (add --force to overwrite them)
 */
import "dotenv/config";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { readingMinutes } from "../src/lib/blog";

const force = process.argv.includes("--force");
const dir = join(process.cwd(), "content/blog");

function parse(file: string) {
  const raw = readFileSync(join(dir, file), "utf8");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, content: m[2].trim() };
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost") ? false : { rejectUnauthorized: false },
  connectionTimeoutMillis: 10_000,
});

async function run() {
  const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
  for (const [i, file] of files.entries()) {
    const { meta, content } = parse(file);
    // Stagger publish times by a minute so the order is stable.
    const publishedAt = new Date(Date.now() - i * 60_000);
    const values = [
      randomUUID(), meta.slug, meta.title, meta.excerpt, content, meta.category ?? "Guides", meta.tags ?? "", meta.author ?? "",
      meta.seoTitle || null, meta.seoDescription || null, meta.focusKeyword || null, readingMinutes(content), meta.featured === "true", publishedAt,
    ];
    const res = await pool.query(
      `INSERT INTO "Post" ("id","slug","title","excerpt","content","category","tags","author","seoTitle","seoDescription","focusKeyword","readMinutes","featured","published","publishedAt","createdAt","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,true,$14,NOW(),NOW())
       ON CONFLICT ("slug") DO ${force
         ? `UPDATE SET "title"=EXCLUDED."title","excerpt"=EXCLUDED."excerpt","content"=EXCLUDED."content","category"=EXCLUDED."category","tags"=EXCLUDED."tags","author"=EXCLUDED."author","seoTitle"=EXCLUDED."seoTitle","seoDescription"=EXCLUDED."seoDescription","focusKeyword"=EXCLUDED."focusKeyword","readMinutes"=EXCLUDED."readMinutes","featured"=EXCLUDED."featured","updatedAt"=NOW()`
         : "NOTHING"}`,
      values,
    );
    console.log(`${res.rowCount ? "✓" : "•"} ${meta.slug}${res.rowCount ? "" : " (already exists, skipped)"}`);
  }
}

run()
  .catch((e) => {
    console.error("✗ seed-blog failed:", e.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
