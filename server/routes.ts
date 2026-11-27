import type { Express, Request, Response, NextFunction } from "express";
import { storage, ConflictError } from "./storage";
import { z } from "zod";
import { createHmac, timingSafeEqual } from "node:crypto";
import { publicBookingSchema, settingsSchema, insertCaseSchema, planSchema, sessionSchema, progressSchema, checkinSchema, remindersSchema } from "@shared/schema";
import type { Patient } from "@shared/schema";

// ——— جلسات الراقي ———
// الجهاز الموثوق (معرّف الزائر محفوظ في الخادم) يدخل مباشرة،
// وغيره يحتاج رمزًا مؤقتًا يصدر بعد إدخال الرمز السري.
const SESSION_MS = 12 * 60 * 60 * 1000;
const revoked = new Set<string>();
const visitor = (req: Request) => (req.header("x-visitor-id") || "").slice(0, 200) || null;

// رمز موقّع (لا يُحفظ في الذاكرة) حتى يعمل على الخوادم السحابية التي تُعاد تشغيلها؛
// يدخل فيه الرمز السري، فتغييره يُبطل كل الجلسات القديمة
const sign = (secret: string, pin: string, exp: number) => createHmac("sha256", secret).update(`${exp}.${pin}`).digest("hex");
async function newSession() {
  const exp = Date.now() + SESSION_MS;
  return `${exp}.${sign(await storage.sessionSecret(), (await storage.getSettings()).pin, exp)}`;
}
async function validToken(t: string | undefined) {
  if (!t || revoked.has(t)) return false;
  const [e, mac] = t.split(".");
  const exp = Number(e);
  if (!exp || exp < Date.now() || !mac) return false;
  const good = sign(await storage.sessionSecret(), (await storage.getSettings()).pin, exp);
  return mac.length === good.length && timingSafeEqual(Buffer.from(mac), Buffer.from(good));
}
async function isRaqi(req: Request) {
  const v = visitor(req);
  return (await validToken(req.header("x-raqi-token"))) || (!!v && (await storage.isTrusted(v)));
}
async function requirePin(req: Request, res: Response, next: NextFunction) {
  if (!(await isRaqi(req))) return res.status(401).json({ message: "انتهت الجلسة، أدخل الرمز السري" });
  next();
}

// ——— حدّ المحاولات ———
const attempts = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter((t) => now - t < windowMs);
  attempts.set(key, list);
  return list.length >= max;
}
function fail(key: string) { (attempts.get(key) || attempts.set(key, []).get(key)!).push(Date.now()); }
const clientKey = (req: Request) => visitor(req) || req.ip || "anon";

function samePin(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function patientView(p: Patient) {
  let plan = null;
  try { plan = p.plan ? JSON.parse(p.plan) : null; } catch { plan = null; }
  let reminders = [];
  try { reminders = p.reminders ? JSON.parse(p.reminders) : []; } catch { reminders = []; }
  const [appts, sess, progress, checkins] = await Promise.all([
    storage.appointmentsOfPatient(p.id), storage.sessionsOf(p.id), storage.progressOf(p.id), storage.checkinsOf(p.id),
  ]);
  return {
    code: p.code, name: p.name, plan, planAt: p.planAt, reminders,
    appointments: appts.map((a) => ({
      id: a.id, date: a.date, startMin: a.startMin, duration: a.duration, service: a.service, status: a.status, payment: a.payment,
    })),
    // للمريض: تاريخ الجلسات ونوعها وموعد المتابعة فقط — ملاحظات الراقي خاصة به
    sessions: sess.map((x) => ({ id: x.id, date: x.date, kind: x.kind, followUp: x.followUp })),
    progress, checkins,
  };
}
const noReceipt = <T extends { receipt: string }>(a: T) => { const { receipt, ...r } = a; return { ...r, hasReceipt: !!receipt }; };

async function publicConfig() {
  const s = await storage.getSettings();
  return {
    raqiName: s.raqiName, raqiPhone: s.raqiPhone, countryCode: s.countryCode, workDays: s.workDays,
    startHour: s.startHour, endHour: s.endHour, slotStep: s.slotStep, durations: s.durations,
    bookingDaysAhead: s.bookingDaysAhead,
    payment: { enabled: s.payment.enabled, prices: s.payment.prices, currency: s.payment.currency },
  };
}

export async function registerRoutes(app: Express): Promise<void> {
  app.get("/api/public/config", async (_req, res) => { res.set("Cache-Control", "public, s-maxage=20, stale-while-revalidate=120"); res.json(await publicConfig()); });
  // بيانات الدفع (الباركود) منفصلة لأنها صورة كبيرة
  app.get("/api/public/payment", async (_req, res) => {
    const { enabled, prices, currency, qr, accountName, accountId, instructions } = (await storage.getSettings()).payment;
    res.json({ enabled, prices, currency, qr, accountName, accountId, instructions });
  });

  // booked intervals only — no patient data exposed
  app.get("/api/public/booked", async (req, res) => {
    const from = String(req.query.from ?? ""), to = String(req.query.to ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return res.status(400).json({ message: "bad range" });
    res.json((await storage.activeBetween(from, to)).map((a) => ({ date: a.date, startMin: a.startMin, duration: a.duration })));
  });

  const makeBook = (strict: boolean) => async (req: Request, res: Response) => {
    const parsed = (strict ? publicBookingSchema : publicBookingSchema.extend({ symptoms: z.array(z.string()), patientCode: z.string().max(12).optional() })).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" });
    const b = parsed.data;
    const s = await storage.getSettings();
    const duration = s.durations[b.service];
    const day = new Date(b.date + "T12:00:00").getDay();
    if (!s.workDays.includes(day)) return res.status(400).json({ message: "هذا اليوم ليس من أيام العمل" });
    if (b.startMin < s.startHour * 60 || b.startMin + duration > s.endHour * 60)
      return res.status(400).json({ message: "الوقت خارج ساعات العمل" });
    try {
      // المريض: نعيد استخدام سجلّه إن حجز من الجهاز نفسه، وإلا ننشئ له صفحة جديدة
      const v = strict ? visitor(req) : null;
      const pc = !strict ? String((b as { patientCode?: string }).patientCode ?? "").toUpperCase() : "";
      let p = v ? await storage.patientByVisitor(v) : pc ? await storage.patientByCode(pc) : undefined;
      if (p && !pc) p = await storage.updatePatient(p.id, { name: b.patientName, phone: b.phone });
      else p = await storage.createPatient(b.patientName, b.phone, v);
      // الدفع المسبق: الحجز يبقى «بانتظار الموافقة» ويحجز الوقت حتى يؤكده الراقي أو يرفضه
      const pay = s.payment;
      let st = { status: "booked", payment: "", payRef: "", payNote: "", receipt: "", price: null as number | null };
      if (strict && pay.enabled) {
        if (!b.pay) return res.status(400).json({ message: "أكمل خطوة الدفع أو اذكر سبب عدم الدفع" });
        if (b.pay.mode === "paid" && !b.pay.ref.trim() && !b.pay.receipt) return res.status(400).json({ message: "اكتب رقم عملية التحويل أو أرفق صورة الإيصال" });
        if (b.pay.mode === "exempt" && b.pay.reason.trim().length < 3) return res.status(400).json({ message: "اذكر سبب عدم الدفع المسبق" });
        if (b.pay.receipt && !/^data:image\/(png|jpe?g|webp);base64,/.test(b.pay.receipt)) return res.status(400).json({ message: "صورة الإيصال غير صالحة" });
        st = { status: "pending", payment: b.pay.mode === "paid" ? "claimed" : "exempt", payRef: b.pay.ref.trim(), payNote: b.pay.reason.trim(), receipt: b.pay.receipt, price: pay.prices[b.service] || null };
      }
      const a = await storage.createAppointment(b, duration, p!.id, st);
      res.status(201).json({ id: a.id, date: a.date, startMin: a.startMin, duration: a.duration, service: a.service, code: p!.code, status: a.status });
    } catch (e) {
      if (e instanceof ConflictError) return res.status(409).json({ message: e.message });
      throw e;
    }
  };
  app.post("/api/public/appointments", makeBook(true));

  // جلسة الزائر: هل هو الراقي على جهاز موثوق؟ وهل له صفحة مريض؟
  app.get("/api/public/session", async (req, res) => {
    const v = visitor(req);
    const [trusted, p] = await Promise.all([v ? storage.isTrusted(v) : false, v ? storage.patientByVisitor(v) : undefined]);
    res.json({ raqi: trusted, token: trusted ? await newSession() : null, patientCode: p?.code ?? null });
  });

  // صفحة المريض برمزه — ويُربط الجهاز بها ليتعرّف عليه لاحقًا
  app.get("/api/public/patient/:code", async (req, res) => {
    const key = "p:" + clientKey(req);
    if (limited(key, 20, 10 * 60 * 1000)) return res.status(429).json({ message: "محاولات كثيرة، حاول بعد دقائق" });
    const code = String(req.params.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const p = code.length === 8 ? await storage.patientByCode(code) : undefined;
    if (!p) { fail(key); return res.status(404).json({ message: "الرمز غير صحيح" }); }
    const v = visitor(req);
    if (v && p.visitorId !== v && !await storage.isTrusted(v)) await storage.updatePatient(p.id, { visitorId: v });
    res.json(await patientView(p));
  });

  // كتابات المريض في صفحته: الرمز نفسه هو مفتاح الوصول
  const byCode = async (req: Request, res: Response) => {
    const key = "p:" + clientKey(req);
    if (limited(key, 20, 10 * 60 * 1000)) { res.status(429).json({ message: "محاولات كثيرة، حاول بعد دقائق" }); return null; }
    const code = String(req.params.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const p = code.length === 8 ? await storage.patientByCode(code) : undefined;
    if (!p) { fail(key); res.status(404).json({ message: "الرمز غير صحيح" }); return null; }
    return p;
  };
  app.post("/api/public/patient/:code/checkin", async (req, res) => {
    const p = await byCode(req, res); if (!p) return;
    const c = checkinSchema.safeParse(req.body);
    if (!c.success) return res.status(400).json({ message: "بيانات غير صحيحة" });
    await storage.setCheckin(p.id, c.data);
    res.json({ ok: true });
  });
  app.post("/api/public/patient/:code/progress", async (req, res) => {
    const p = await byCode(req, res); if (!p) return;
    const c = progressSchema.safeParse(req.body);
    if (!c.success) return res.status(400).json({ message: "بيانات غير صحيحة" });
    await storage.setProgress(p.id, c.data);
    res.json({ ok: true });
  });
  app.put("/api/public/patient/:code/reminders", async (req, res) => {
    const p = await byCode(req, res); if (!p) return;
    const c = remindersSchema.safeParse(req.body);
    if (!c.success) return res.status(400).json({ message: "بيانات غير صحيحة" });
    await storage.updatePatient(p.id, { reminders: JSON.stringify(c.data) });
    res.json({ ok: true });
  });

  // ——— raqi ———
  app.post("/api/raqi/login", async (req, res) => {
    const key = "l:" + clientKey(req);
    if (limited(key, 5, 10 * 60 * 1000)) return res.status(429).json({ message: "محاولات خاطئة كثيرة، انتظر عشر دقائق" });
    const pin = String(req.body?.pin ?? "");
    if (!samePin(pin, (await storage.getSettings()).pin)) { fail(key); return res.status(401).json({ message: "الرمز السري غير صحيح" }); }
    const v = visitor(req);
    if (req.body?.remember && v) await storage.trust(v, String(req.body?.label ?? "").slice(0, 80) || "جهاز");
    res.json({ token: await newSession(), trusted: !!(req.body?.remember && v) });
  });
  app.post("/api/raqi/logout", async (req, res) => {
    const t = req.header("x-raqi-token");
    if (t) revoked.add(t);
    const v = visitor(req);
    if (v && req.body?.forget) await storage.untrust(v);
    res.json({ ok: true });
  });
  app.get("/api/raqi/devices", requirePin, async (req, res) => {
    const v = visitor(req);
    res.json((await storage.listDevices()).map((d, i) => ({ id: i, key: d.visitorId.slice(-6), label: d.label, createdAt: d.createdAt, current: d.visitorId === v, _v: d.visitorId })).map(({ _v, ...d }) => d));
  });
  app.delete("/api/raqi/devices/:key", requirePin, async (req, res) => {
    const d = (await storage.listDevices()).find((x) => x.visitorId.slice(-6) === req.params.key);
    if (d) await storage.untrust(d.visitorId);
    res.json({ ok: true });
  });

  // حفظ الخطة في صفحة المريض — يعيد الرمز لإرساله
  app.post("/api/raqi/patients/plan", requirePin, async (req, res) => {
    const body = z.object({
      appointmentId: z.number().int().optional(),
      code: z.string().optional(),
      name: z.string().trim().min(1).max(120),
      phone: z.string().max(40).default(""),
      plan: planSchema,
    }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ message: body.error.issues[0]?.message ?? "بيانات غير صحيحة" });
    const { appointmentId, code, name, phone, plan } = body.data;
    let p: Patient | undefined;
    if (code) p = await storage.patientByCode(code);
    if (!p && appointmentId) {
      const a = await storage.getAppointment(appointmentId);
      if (a?.patientId) p = await storage.getPatient(a.patientId);
    }
    if (!p) p = await storage.createPatient(name, phone, null);
    p = await storage.updatePatient(p.id, { plan: JSON.stringify(plan), planAt: new Date().toISOString(), ...(phone ? { phone } : {}) });
    res.json({ code: p!.code });
  });
  app.get("/api/raqi/settings", requirePin, async (_req, res) => res.json(await storage.getSettings()));
  app.put("/api/raqi/settings", requirePin, async (req, res) => {
    const p = settingsSchema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: p.error.issues[0]?.message ?? "إعدادات غير صحيحة" });
    if (p.data.endHour <= p.data.startHour) return res.status(400).json({ message: "ساعة النهاية يجب أن تكون بعد ساعة البداية" });
    res.json(await storage.saveSettings(p.data));
  });
  app.get("/api/raqi/appointments", requirePin, async (_req, res) => {
    const codes = await storage.patientCodes();
    res.json((await storage.listAppointments()).map((a) => ({ ...noReceipt(a), patientCode: a.patientId ? codes[a.patientId] ?? null : null })));
  });
  app.get("/api/raqi/appointments/:id/receipt", requirePin, async (req, res) => {
    const a = await storage.getAppointment(Number(req.params.id));
    res.json({ receipt: a?.receipt ?? "" });
  });
  app.post("/api/raqi/appointments", requirePin, makeBook(false));
  app.patch("/api/raqi/appointments/:id", requirePin, async (req, res) => {
    const status = String(req.body?.status ?? "");
    if (!["pending", "booked", "done", "cancelled", "rejected"].includes(status)) return res.status(400).json({ message: "حالة غير صحيحة" });
    const payment = req.body?.payment;
    if (payment !== undefined && !["", "claimed", "exempt", "verified", "waived"].includes(payment)) return res.status(400).json({ message: "حالة دفع غير صحيحة" });
    try {
      const a = await storage.setStatus(Number(req.params.id), status, payment);
      if (!a) return res.status(404).json({ message: "غير موجود" });
      res.json(noReceipt(a));
    } catch (e) {
      if (e instanceof ConflictError) return res.status(409).json({ message: e.message });
      throw e;
    }
  });
  app.delete("/api/raqi/appointments/:id", requirePin, async (req, res) => {
    await storage.deleteAppointment(Number(req.params.id));
    res.json({ ok: true });
  });
  // ——— ملفات المرضى والجلسات ———
  app.get("/api/raqi/patients", requirePin, async (_req, res) => {
    const stats = await storage.sessionStats();
    const appts = await storage.listAppointments();
    const today = new Date().toISOString().slice(0, 10);
    res.json((await storage.listPatients()).map((p) => {
      const mine = appts.filter((a) => a.patientId === p.id);
      const next = mine.filter((a) => a.date >= today && ["booked", "pending"].includes(a.status)).sort((a, b) => (a.date + a.startMin).localeCompare(b.date + b.startMin))[0];
      return {
        code: p.code, name: p.name, phone: p.phone, createdAt: p.createdAt, hasPlan: !!p.plan,
        sessions: stats[p.id]?.count ?? 0, lastSession: stats[p.id]?.last ?? "", followUp: stats[p.id]?.followUp ?? "",
        appointments: mine.length, next: next ? { date: next.date, startMin: next.startMin, status: next.status } : null,
      };
    }));
  });
  app.post("/api/raqi/patients", requirePin, async (req, res) => {
    const b = z.object({ name: z.string().trim().min(2).max(120), phone: z.string().max(40).default(""), notes: z.string().max(4000).default("") }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ message: "اكتب اسم المريض" });
    const p = await storage.createPatient(b.data.name, b.data.phone, null);
    if (b.data.notes) await storage.updatePatient(p.id, { notes: b.data.notes });
    res.status(201).json({ code: p.code });
  });
  const fileOf = async (code: string | string[]) => await storage.patientByCode(String(code).toUpperCase());
  app.get("/api/raqi/patients/:code", requirePin, async (req, res) => {
    const p = await fileOf(req.params.code);
    if (!p) return res.status(404).json({ message: "الملف غير موجود" });
    let plan = null;
    try { plan = p.plan ? JSON.parse(p.plan) : null; } catch { plan = null; }
    res.json({
      code: p.code, name: p.name, phone: p.phone, notes: p.notes, createdAt: p.createdAt, plan, planAt: p.planAt,
      appointments: (await storage.appointmentsOfPatient(p.id)).map(noReceipt),
      sessions: await storage.sessionsOf(p.id), progress: await storage.progressOf(p.id), checkins: await storage.checkinsOf(p.id),
    });
  });
  app.patch("/api/raqi/patients/:code", requirePin, async (req, res) => {
    const p = await fileOf(req.params.code);
    if (!p) return res.status(404).json({ message: "الملف غير موجود" });
    const b = z.object({ name: z.string().trim().min(1).max(120).optional(), phone: z.string().max(40).optional(), notes: z.string().max(4000).optional() }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ message: "بيانات غير صحيحة" });
    await storage.updatePatient(p.id, b.data);
    res.json({ ok: true });
  });
  app.post("/api/raqi/patients/:code/sessions", requirePin, async (req, res) => {
    const p = await fileOf(req.params.code);
    if (!p) return res.status(404).json({ message: "الملف غير موجود" });
    const b = sessionSchema.safeParse(req.body);
    if (!b.success) return res.status(400).json({ message: b.error.issues[0]?.message ?? "بيانات غير صحيحة" });
    res.status(201).json(await storage.addSession(p.id, b.data));
  });
  app.put("/api/raqi/sessions/:id", requirePin, async (req, res) => {
    const b = sessionSchema.safeParse(req.body);
    if (!b.success) return res.status(400).json({ message: b.error.issues[0]?.message ?? "بيانات غير صحيحة" });
    res.json(await storage.updateSession(Number(req.params.id), b.data));
  });
  app.delete("/api/raqi/sessions/:id", requirePin, async (req, res) => { await storage.deleteSession(Number(req.params.id)); res.json({ ok: true }); });
  app.get("/api/raqi/followups", requirePin, async (_req, res) => {
    const from = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    res.json((await storage.followUps(from)).map((r) => ({ sessionId: r.id, date: r.follow_up, kind: r.kind, name: r.name, phone: r.phone, code: r.code })));
  });

  // ——— النسخ الاحتياطي ———
  app.get("/api/raqi/backup", requirePin, async (_req, res) => {
    res.setHeader("Content-Disposition", `attachment; filename="dalil-alraqi-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json(await storage.exportAll());
  });
  app.post("/api/raqi/restore", requirePin, async (req, res) => {
    const b = req.body;
    if (!b || b.app !== "dalil-alraqi" || typeof b.tables !== "object" || !b.tables) return res.status(400).json({ message: "الملف ليس نسخة احتياطية من دليل الراقي" });
    const counts = await storage.importAll(b.tables);
    res.json({ ok: true, counts });
  });

  app.get("/api/raqi/cases", requirePin, async (_req, res) => res.json(await storage.listCases()));
  app.post("/api/raqi/cases", requirePin, async (req, res) => {
    const p = insertCaseSchema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: "بيانات غير صحيحة" });
    const pc = typeof req.body?.patientCode === "string" ? req.body.patientCode : null;
    res.status(201).json(await storage.createCase(p.data, pc));
  });
  app.delete("/api/raqi/cases/:id", requirePin, async (req, res) => {
    await storage.deleteCase(Number(req.params.id));
    res.json({ ok: true });
  });

}
