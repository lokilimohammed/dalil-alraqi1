import { appointments, cases, settings, patients, devices, DEFAULT_SETTINGS, DEFAULT_ACCESS } from "@shared/schema";
import { randomBytes } from "node:crypto";
import type { Appointment, CaseRecord, InsertCase, PublicBooking, Settings, Patient, Device, SessionInput, SessionRecord, ProgressEntry, Checkin, Raqi } from "@shared/schema";
import { DEFAULT_PAYMENT } from "@shared/schema";
import { drizzle } from "drizzle-orm/libsql";
import { createClient, type InValue } from "@libsql/client";
import { eq, desc } from "drizzle-orm";

// قاعدة البيانات: Turso عند ضبط TURSO_DATABASE_URL (على Vercel)، وإلا ملف محلي data.db
const url = process.env.TURSO_DATABASE_URL || "file:" + (process.env.DB_PATH || "data.db");
export const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
export const db = drizzle(client);

import { SCHEMA_SQL } from "./schema-sql";
export { SCHEMA_SQL };
const ADD_COLUMNS: [string, string, string][] = [
  ["appointments", "patient_id", "INTEGER"], ["cases", "patient_code", "TEXT"],
  ["appointments", "payment", "TEXT NOT NULL DEFAULT ''"], ["appointments", "pay_ref", "TEXT NOT NULL DEFAULT ''"],
  ["appointments", "pay_note", "TEXT NOT NULL DEFAULT ''"], ["appointments", "receipt", "TEXT NOT NULL DEFAULT ''"],
  ["appointments", "price", "INTEGER"],
  ["patients", "notes", "TEXT NOT NULL DEFAULT ''"], ["patients", "reminders", "TEXT NOT NULL DEFAULT ''"],
  ["appointments", "raqi_id", "INTEGER NOT NULL DEFAULT 0"], ["patients", "raqi_id", "INTEGER NOT NULL DEFAULT 0"],
  ["cases", "raqi_id", "INTEGER NOT NULL DEFAULT 0"], ["devices", "raqi_id", "INTEGER NOT NULL DEFAULT 0"],
];

// تهيئة الجداول مرة واحدة لكل تشغيل (رحلتان فقط إلى قاعدة البيانات)
export async function initSchema(c = client) {
  // المسار السريع: رحلة واحدة للتحقق من أن كل الجداول والأعمدة موجودة
  const probe = async () => {
    const r = await c.execute(`SELECT 'appointments' t, name FROM pragma_table_info('appointments')
      UNION ALL SELECT 'cases', name FROM pragma_table_info('cases') UNION ALL SELECT 'patients', name FROM pragma_table_info('patients')
      UNION ALL SELECT 'devices', name FROM pragma_table_info('devices') UNION ALL SELECT 'sessions', name FROM pragma_table_info('sessions')
      UNION ALL SELECT 'progress', name FROM pragma_table_info('progress') UNION ALL SELECT 'checkins', name FROM pragma_table_info('checkins')
      UNION ALL SELECT 'settings', name FROM pragma_table_info('settings') UNION ALL SELECT 'raqis', name FROM pragma_table_info('raqis')`);
    return new Set(r.rows.map((x) => `${x.t}.${x.name}`));
  };
  let have = await probe();
  const complete = () => ["devices", "sessions", "progress", "checkins", "settings", "raqis"].every((t) => Array.from(have).some((k) => k.startsWith(t + "."))) && ADD_COLUMNS.every(([t, col]) => have.has(`${t}.${col}`)) && have.has("appointments.id");
  if (complete()) return;
  if (url.startsWith("file:")) await c.execute("PRAGMA journal_mode = WAL");
  await c.executeMultiple(SCHEMA_SQL);
  have = await probe();
  for (const [t, col, def] of ADD_COLUMNS) {
    if (!have.has(`${t}.${col}`)) { try { await c.execute(`ALTER TABLE ${t} ADD COLUMN ${col} ${def}`); } catch { /* موجود */ } }
  }
}
export const ready = initSchema();

const q = async (sql: string, args: InValue[] = []) => { await ready; return (await client.execute({ sql, args })).rows as any[]; };

// رمز من ٨ أحرف بدون الأحرف المتشابهة
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newCode() {
  const b = randomBytes(8);
  return Array.from(b, (x) => ALPHA[x % ALPHA.length]).join("");
}

export class ConflictError extends Error {}
// الحالات التي لا تحجز الوقت
const FREE_SQL = "status NOT IN ('cancelled','rejected')";
const FREE = ["cancelled", "rejected"];
const J = (v: string) => { try { return JSON.parse(v); } catch { return []; } };
const rowToSession = (r: any): SessionRecord => ({
  id: r.id, patientId: r.patient_id, date: r.date, kind: r.kind, categories: J(r.categories), verses: J(r.verses), duas: J(r.duas),
  reactions: r.reactions, notes: r.notes, followUp: r.follow_up, score: r.score, createdAt: r.created_at,
});
const rowToAppt = (r: any): Appointment => ({
  id: r.id, patientName: r.patient_name, phone: r.phone, gender: r.gender, age: r.age, service: r.service, date: r.date,
  startMin: r.start_min, duration: r.duration, symptoms: r.symptoms, notes: r.notes, status: r.status, createdAt: r.created_at,
  patientId: r.patient_id, raqiId: r.raqi_id ?? 0, payment: r.payment, payRef: r.pay_ref, payNote: r.pay_note, receipt: r.receipt, price: r.price,
});
const rowToPatient = (r: any): Patient => ({
  id: r.id, code: r.code, name: r.name, phone: r.phone, visitorId: r.visitor_id, plan: r.plan, planAt: r.plan_at,
  createdAt: r.created_at, notes: r.notes, reminders: r.reminders, raqiId: r.raqi_id ?? 0,
});
// تداخل موعدين: يبدأ الأول قبل نهاية الثاني وينتهي بعد بدايته
const CLASH = (alias = "x") => `SELECT 1 FROM appointments ${alias} WHERE ${alias}.date = ? AND ${alias}.${FREE_SQL}
  AND ${alias}.start_min < ? AND ? < ${alias}.start_min + ${alias}.duration`;

export class DatabaseStorage {
  async getSettings(): Promise<Settings> {
    const [row] = await q("SELECT data FROM settings WHERE id = 1");
    if (!row) return { ...DEFAULT_SETTINGS };
    const d = JSON.parse(row.data);
    return { ...DEFAULT_SETTINGS, ...d, payment: { ...DEFAULT_PAYMENT, ...(d.payment ?? {}) }, access: { ...DEFAULT_ACCESS, ...(d.access ?? {}) } };
  }
  async saveSettings(s: Settings): Promise<Settings> {
    await q("INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data", [JSON.stringify(s)]);
    return s;
  }
  // سر توقيع جلسات الراقي: من متغير البيئة، وإلا يُولَّد مرة ويُحفظ في قاعدة البيانات
  private secretCache?: string;
  async sessionSecret(): Promise<string> {
    if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
    if (this.secretCache) return this.secretCache;
    await q("INSERT OR IGNORE INTO settings (id, data) VALUES (2, ?)", [randomBytes(32).toString("hex")]);
    const [row] = await q("SELECT data FROM settings WHERE id = 2");
    return (this.secretCache = row.data);
  }
  async activeBetween(from: string, to: string): Promise<Appointment[]> {
    return (await q(`SELECT * FROM appointments WHERE date >= ? AND date <= ? AND ${FREE_SQL} ORDER BY date, start_min`, [from, to])).map(rowToAppt);
  }
  async needsSetup() {
    const [row] = await q("SELECT data FROM settings WHERE id = 1");
    if (!row) return true;
    const d = JSON.parse(row.data);
    return !d.ownerSet && (d.pin ?? "1234") === "1234";
  }
  async listAppointments(scope?: number): Promise<Appointment[]> {
    const w = scope === undefined ? "" : "WHERE raqi_id = " + Number(scope);
    return (await q(`SELECT * FROM appointments ${w} ORDER BY date DESC, start_min ASC`)).map(rowToAppt);
  }
  async getAppointment(id: number): Promise<Appointment | undefined> {
    const [r] = await q("SELECT * FROM appointments WHERE id = ?", [id]);
    return r ? rowToAppt(r) : undefined;
  }
  // فحص التعارض والإدخال في جملة واحدة ذرّية → لا يمكن حجز وقتين متداخلين حتى مع طلبات متزامنة
  async createAppointment(b: PublicBooking, duration: number, patientId: number | null = null,
    pay: { status: string; payment: string; payRef: string; payNote: string; receipt: string; price: number | null } =
      { status: "booked", payment: "", payRef: "", payNote: "", receipt: "", price: null }, raqiId = 0): Promise<Appointment> {
    const end = b.startMin + duration;
    const rows = await q(`INSERT INTO appointments (patient_name, phone, gender, age, service, date, start_min, duration, symptoms, notes,
        status, created_at, patient_id, payment, pay_ref, pay_note, receipt, price, raqi_id)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (${CLASH()}) RETURNING *`, [
      b.patientName, b.phone, b.gender, b.age ?? null, b.service, b.date, b.startMin, duration, JSON.stringify(b.symptoms), b.notes ?? "",
      pay.status, new Date().toISOString(), patientId, pay.payment, pay.payRef, pay.payNote, pay.receipt, pay.price, raqiId,
      b.date, end, b.startMin,
    ]);
    if (!rows[0]) throw new ConflictError("هذا الوقت محجوز مسبقاً، اختر وقتاً آخر");
    return rowToAppt(rows[0]);
  }
  async setStatus(id: number, status: string, payment?: string): Promise<Appointment | undefined> {
    const a = await this.getAppointment(id);
    if (!a) return undefined;
    const set = payment !== undefined ? "status = ?, payment = ?" : "status = ?";
    const vals: InValue[] = payment !== undefined ? [status, payment] : [status];
    // إعادة تفعيل موعد مرفوض/ملغى: نتأكد ذرّياً أن وقته ما زال فارغاً
    if (FREE.includes(a.status) && !FREE.includes(status)) {
      const rows = await q(`UPDATE appointments SET ${set} WHERE id = ? AND NOT EXISTS (${CLASH()} AND x.id <> ?) RETURNING *`,
        [...vals, id, a.date, a.startMin + a.duration, a.startMin, id]);
      if (!rows[0]) throw new ConflictError("الوقت أصبح محجوزاً لموعد آخر");
      return rowToAppt(rows[0]);
    }
    const rows = await q(`UPDATE appointments SET ${set} WHERE id = ? RETURNING *`, [...vals, id]);
    return rows[0] ? rowToAppt(rows[0]) : undefined;
  }
  async deleteAppointment(id: number) { await q("DELETE FROM appointments WHERE id = ?", [id]); }
  async listCases(scope?: number): Promise<CaseRecord[]> {
    await ready;
    const r = await db.select().from(cases).orderBy(desc(cases.id)).all();
    return scope === undefined ? r : r.filter((c) => c.raqiId === scope);
  }
  async createCase(c: InsertCase, patientCode: string | null = null, raqiId = 0): Promise<CaseRecord> {
    await ready;
    return db.insert(cases).values({ ...c, patientCode, raqiId, createdAt: new Date().toISOString() }).returning().get();
  }

  // ——— المرضى ———
  async createPatient(name: string, phone: string, visitorId: string | null, raqiId = 0): Promise<Patient> {
    for (let i = 0; i < 5; i++) {
      try {
        const [r] = await q("INSERT INTO patients (code, name, phone, visitor_id, created_at, raqi_id) VALUES (?,?,?,?,?,?) RETURNING *",
          [newCode(), name, phone, visitorId, new Date().toISOString(), raqiId]);
        return rowToPatient(r);
      } catch { /* تكرار نادر للرمز */ }
    }
    throw new Error("تعذر إنشاء رمز المريض");
  }
  async getPatient(id: number) { const [r] = await q("SELECT * FROM patients WHERE id = ?", [id]); return r ? rowToPatient(r) : undefined; }
  async patientByCode(code: string) { const [r] = await q("SELECT * FROM patients WHERE code = ?", [code]); return r ? rowToPatient(r) : undefined; }
  async patientByVisitor(v: string) { const [r] = await q("SELECT * FROM patients WHERE visitor_id = ? ORDER BY id DESC LIMIT 1", [v]); return r ? rowToPatient(r) : undefined; }
  async updatePatient(id: number, data: Partial<Pick<Patient, "name" | "phone" | "visitorId" | "plan" | "planAt" | "notes" | "reminders">>) {
    await ready;
    if (!Object.keys(data).length) return this.getPatient(id);
    return db.update(patients).set(data).where(eq(patients.id, id)).returning().get();
  }
  async appointmentsOfPatient(id: number): Promise<Appointment[]> {
    return (await q("SELECT * FROM appointments WHERE patient_id = ? ORDER BY date DESC, start_min ASC", [id])).map(rowToAppt);
  }
  async patientCodes(): Promise<Record<number, string>> {
    return Object.fromEntries((await q("SELECT id, code FROM patients")).map((r) => [r.id, r.code]));
  }
  async listPatients(scope?: number): Promise<Patient[]> { return (await q(`SELECT * FROM patients ${scope === undefined ? "" : "WHERE raqi_id = " + Number(scope)} ORDER BY id DESC`)).map(rowToPatient); }

  // ——— جلسات الرقية ———
  async addSession(patientId: number, s: SessionInput): Promise<SessionRecord> {
    const [r] = await q(`INSERT INTO sessions (patient_id,date,kind,categories,verses,duas,reactions,notes,follow_up,score,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING *`, [patientId, s.date, s.kind, JSON.stringify(s.categories), JSON.stringify(s.verses),
      JSON.stringify(s.duas), s.reactions, s.notes, s.followUp, s.score ?? null, new Date().toISOString()]);
    return rowToSession(r);
  }
  async updateSession(id: number, s: SessionInput) {
    const [r] = await q(`UPDATE sessions SET date=?,kind=?,categories=?,verses=?,duas=?,reactions=?,notes=?,follow_up=?,score=? WHERE id=? RETURNING *`,
      [s.date, s.kind, JSON.stringify(s.categories), JSON.stringify(s.verses), JSON.stringify(s.duas), s.reactions, s.notes, s.followUp, s.score ?? null, id]);
    return r ? rowToSession(r) : undefined;
  }
  async getSession(id: number) { const [r] = await q("SELECT * FROM sessions WHERE id=?", [id]); return r ? rowToSession(r) : undefined; }
  async deleteSession(id: number) { await q("DELETE FROM sessions WHERE id=?", [id]); }
  async sessionsOf(patientId: number): Promise<SessionRecord[]> {
    return (await q("SELECT * FROM sessions WHERE patient_id=? ORDER BY date DESC, id DESC", [patientId])).map(rowToSession);
  }
  async sessionStats(): Promise<Record<number, { count: number; last: string; followUp: string }>> {
    const rows = await q(`SELECT patient_id p, COUNT(*) c, MAX(date) last,
      (SELECT follow_up FROM sessions s2 WHERE s2.patient_id=s.patient_id ORDER BY date DESC, id DESC LIMIT 1) fu
      FROM sessions s GROUP BY patient_id`);
    return Object.fromEntries(rows.map((r) => [r.p, { count: Number(r.c), last: r.last, followUp: r.fu || "" }]));
  }
  async followUps(from: string, scope?: number) {
    return await q(`SELECT s.id, s.patient_id, s.follow_up, s.kind, p.name, p.phone, p.code FROM sessions s JOIN patients p ON p.id=s.patient_id
      WHERE ${scope === undefined ? "1=1" : "p.raqi_id = " + Number(scope)} AND s.follow_up >= ? AND s.id = (SELECT id FROM sessions x WHERE x.patient_id=s.patient_id ORDER BY date DESC, id DESC LIMIT 1)
      ORDER BY s.follow_up`, [from]) as { id: number; patient_id: number; follow_up: string; kind: string; name: string; phone: string; code: string }[];
  }

  // ——— متابعة المريض لنفسه ———
  async setProgress(patientId: number, e: ProgressEntry) {
    await q("INSERT OR REPLACE INTO progress (patient_id,date,score,changes,note) VALUES (?,?,?,?,?)", [patientId, e.date, e.score, JSON.stringify(e.changes), e.note]);
  }
  async progressOf(patientId: number, limit = 120): Promise<ProgressEntry[]> {
    return (await q("SELECT * FROM progress WHERE patient_id=? ORDER BY date DESC LIMIT ?", [patientId, limit]))
      .map((r) => ({ date: r.date, score: r.score, changes: J(r.changes), note: r.note })).reverse();
  }
  async setCheckin(patientId: number, c: Checkin) {
    await q("INSERT OR REPLACE INTO checkins (patient_id,date,tasks,total) VALUES (?,?,?,?)", [patientId, c.date, JSON.stringify(c.tasks), c.total]);
  }
  async checkinsOf(patientId: number, limit = 120): Promise<Checkin[]> {
    return (await q("SELECT * FROM checkins WHERE patient_id=? ORDER BY date DESC LIMIT ?", [patientId, limit]))
      .map((r) => ({ date: r.date, tasks: J(r.tasks), total: r.total })).reverse();
  }

  // ——— أجهزة الراقي ———
  async isTrusted(v: string) { return (await q("SELECT 1 FROM devices WHERE visitor_id = ?", [v])).length > 0; }
  async trustedRaqi(v: string): Promise<number | null> { const [r] = await q("SELECT raqi_id FROM devices WHERE visitor_id = ?", [v]); return r ? Number(r.raqi_id) : null; }
  async trust(v: string, label: string, raqiId = 0) {
    await q("INSERT OR REPLACE INTO devices (visitor_id, label, created_at, raqi_id) VALUES (?,?,?,?)", [v, label, new Date().toISOString(), raqiId]);
  }
  // ——— الرقاة ———
  async listRaqis(): Promise<Raqi[]> { return (await q("SELECT * FROM raqis ORDER BY id")).map((r) => ({ id: r.id, name: r.name, pinHash: r.pin_hash, active: r.active, createdAt: r.created_at })); }
  async getRaqi(id: number): Promise<Raqi | undefined> { return (await this.listRaqis()).find((r) => r.id === id); }
  async addRaqi(name: string, pinHash: string) { const [r] = await q("INSERT INTO raqis (name, pin_hash, active, created_at) VALUES (?,?,1,?) RETURNING id", [name, pinHash, new Date().toISOString()]); return Number(r.id); }
  async updateRaqi(id: number, d: { name?: string; pinHash?: string; active?: number }) {
    if (d.name !== undefined) await q("UPDATE raqis SET name=? WHERE id=?", [d.name, id]);
    if (d.pinHash !== undefined) await q("UPDATE raqis SET pin_hash=? WHERE id=?", [d.pinHash, id]);
    if (d.active !== undefined) await q("UPDATE raqis SET active=? WHERE id=?", [d.active, id]);
    if (d.active === 0) await q("DELETE FROM devices WHERE raqi_id=?", [id]);
  }
  async deleteRaqi(id: number) {
    await q("DELETE FROM raqis WHERE id=?", [id]); await q("DELETE FROM devices WHERE raqi_id=?", [id]);
    await q("UPDATE patients SET raqi_id=0 WHERE raqi_id=?", [id]); await q("UPDATE cases SET raqi_id=0 WHERE raqi_id=?", [id]); await q("UPDATE appointments SET raqi_id=0 WHERE raqi_id=?", [id]);
  }
  async untrust(v: string) { await q("DELETE FROM devices WHERE visitor_id = ?", [v]); }
  async listDevices(): Promise<Device[]> {
    return (await q("SELECT * FROM devices ORDER BY created_at DESC")).map((r) => ({ visitorId: r.visitor_id, label: r.label, createdAt: r.created_at, raqiId: r.raqi_id ?? 0 }));
  }
  async deleteCase(id: number) { await q("DELETE FROM cases WHERE id = ?", [id]); }

  // ——— النسخ الاحتياطي والاستعادة ———
  async exportAll() {
    const tables: Record<string, any[]> = {};
    for (const t of BACKUP_TABLES) {
      tables[t] = (await q(`SELECT * FROM ${t}`)).map((r) => ({ ...r }));
    }
    tables.settings = tables.settings.filter((r) => r.id === 1); // سر الجلسات لا يُنقل
    return { app: "dalil-alraqi", version: 1, exportedAt: new Date().toISOString(), tables };
  }
  // تستبدل كل البيانات بمحتوى النسخة في معاملة واحدة: إما أن تنجح كلها أو لا يتغير شيء
  async importAll(tables: Record<string, Record<string, unknown>[]>) {
    await ready;
    const stmts: { sql: string; args: InValue[] }[] = [];
    const counts: Record<string, number> = {};
    for (const t of BACKUP_TABLES) {
      const rows = tables[t];
      if (!Array.isArray(rows)) continue;
      const cols = new Set((await client.execute(`SELECT name FROM pragma_table_info('${t}')`)).rows.map((r) => String(r.name)));
      stmts.push({ sql: t === "settings" ? "DELETE FROM settings WHERE id = 1" : `DELETE FROM ${t}`, args: [] });
      for (const r of rows) {
        if (t === "settings" && r.id !== 1) continue;
        const keys = Object.keys(r).filter((k) => cols.has(k));
        if (!keys.length) continue;
        stmts.push({ sql: `INSERT OR REPLACE INTO ${t} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`,
          args: keys.map((k) => { const v = r[k]; return v === undefined ? null : typeof v === "object" && v !== null ? JSON.stringify(v) : (v as InValue); }) });
      }
      counts[t] = rows.length;
    }
    await client.batch(stmts, "write");
    return counts;
  }
}

export const BACKUP_TABLES = ["settings", "raqis", "devices", "patients", "appointments", "cases", "sessions", "progress", "checkins"];

export const storage = new DatabaseStorage();
