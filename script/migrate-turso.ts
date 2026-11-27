// نقل البيانات من ملف data.db المحلي إلى قاعدة Turso
// الاستخدام: TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npx tsx script/migrate-turso.ts [data.db]
import Database from "better-sqlite3";
import { createClient } from "@libsql/client/web";
import { SCHEMA_SQL } from "../server/schema-sql";

const TABLES = ["settings", "devices", "patients", "appointments", "cases", "sessions", "progress", "checkins"];

async function main() {
  const src = new Database(process.argv[2] || "data.db", { readonly: true });
  const url = process.env.TURSO_DATABASE_URL, authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url) throw new Error("TURSO_DATABASE_URL مطلوب");
  const dst = createClient({ url, authToken });
  await dst.executeMultiple(SCHEMA_SQL);
  for (const t of TABLES) {
    const srcCols = (src.prepare(`PRAGMA table_info(${t})`).all() as { name: string }[]).map((c) => c.name);
    const have = new Set((await dst.execute(`SELECT name FROM pragma_table_info('${t}')`)).rows.map((r) => String(r.name)));
    // أعمدة أُضيفت لاحقاً في الملف المحلي
    for (const c of srcCols) if (!have.has(c)) {
      const info = (src.prepare(`PRAGMA table_info(${t})`).all() as any[]).find((x) => x.name === c);
      await dst.execute(`ALTER TABLE ${t} ADD COLUMN ${c} ${info.type}${info.notnull ? " NOT NULL" : ""}${info.dflt_value !== null ? " DEFAULT " + info.dflt_value : ""}`);
    }
    const rows = src.prepare(`SELECT * FROM ${t}`).all() as Record<string, any>[];
    const sql = `INSERT OR REPLACE INTO ${t} (${srcCols.join(",")}) VALUES (${srcCols.map(() => "?").join(",")})`;
    for (let i = 0; i < rows.length; i += 50) {
      await dst.batch(rows.slice(i, i + 50).map((r) => ({ sql, args: srcCols.map((c) => r[c] ?? null) })), "write");
    }
    const n = (await dst.execute(`SELECT COUNT(*) n FROM ${t}`)).rows[0].n;
    console.log(`${t}: نُقل ${rows.length} — في Turso الآن ${n}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
