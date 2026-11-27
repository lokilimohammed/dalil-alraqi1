import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const appointments = sqliteTable("appointments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  patientName: text("patient_name").notNull(),
  phone: text("phone").notNull(),
  gender: text("gender").notNull().default("male"),
  age: integer("age"),
  service: text("service").notNull(), // ruqyah | hijama
  date: text("date").notNull(), // YYYY-MM-DD
  startMin: integer("start_min").notNull(),
  duration: integer("duration").notNull(),
  symptoms: text("symptoms").notNull().default("[]"),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("booked"), // pending | booked | done | cancelled | rejected
  createdAt: text("created_at").notNull(),
  patientId: integer("patient_id"),
  // الدفع المسبق عبر شام كاش: "" | claimed | exempt | verified | waived
  payment: text("payment").notNull().default(""),
  payRef: text("pay_ref").notNull().default(""),
  payNote: text("pay_note").notNull().default(""),
  receipt: text("receipt").notNull().default(""),
  price: integer("price"),
  raqiId: integer("raqi_id").notNull().default(0),
});

// صفحة المريض الخاصة: يصل إليها برمز فريد، وتحمل خطته العلاجية
export const patients = sqliteTable("patients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  visitorId: text("visitor_id"),
  plan: text("plan").notNull().default(""),
  planAt: text("plan_at"),
  createdAt: text("created_at").notNull(),
  notes: text("notes").notNull().default(""), // ملاحظات الراقي العامة على الملف (خاصة)
  reminders: text("reminders").notNull().default(""), // JSON: تذكيرات المريض
  raqiId: integer("raqi_id").notNull().default(0), // 0 = المالك
});

// أجهزة الراقي الموثوقة (تدخل اللوحة مباشرة دون رمز)
export const devices = sqliteTable("devices", {
  visitorId: text("visitor_id").primaryKey(),
  label: text("label").notNull().default(""),
  createdAt: text("created_at").notNull(),
  raqiId: integer("raqi_id").notNull().default(0),
});

// الرقاة الآخرون: لكل راقٍ رمز سري خاص به (المالك له رمزه في الإعدادات)
export const raqis = sqliteTable("raqis", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  pinHash: text("pin_hash").notNull(),
  active: integer("active").notNull().default(1),
  createdAt: text("created_at").notNull(),
});

export const cases = sqliteTable("cases", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  appointmentId: integer("appointment_id"),
  patientName: text("patient_name").notNull(),
  phone: text("phone").notNull().default(""),
  symptoms: text("symptoms").notNull().default("[]"),
  categories: text("categories").notNull().default("[]"),
  message: text("message").notNull().default(""),
  createdAt: text("created_at").notNull(),
  patientCode: text("patient_code"),
  raqiId: integer("raqi_id").notNull().default(0),
});

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  data: text("data").notNull(),
});

export const publicBookingSchema = z.object({
  patientName: z.string().trim().min(2, "اكتب الاسم الكامل").max(80),
  phone: z.string().trim().min(6, "رقم الهاتف غير صحيح").max(25),
  gender: z.enum(["male", "female"]),
  age: z.number().int().min(1).max(120).nullable().optional(),
  service: z.enum(["ruqyah", "hijama"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMin: z.number().int().min(0).max(24 * 60),
  symptoms: z.array(z.string()).min(1, "اختر عرضاً واحداً على الأقل"),
  notes: z.string().max(1000).optional().default(""),
  pay: z.object({
    mode: z.enum(["paid", "exempt"]),
    ref: z.string().max(60).optional().default(""),
    reason: z.string().max(300).optional().default(""),
    receipt: z.string().max(600_000).optional().default(""),
  }).optional(),
});
export type PublicBooking = z.infer<typeof publicBookingSchema>;

export const insertCaseSchema = createInsertSchema(cases).omit({ id: true, createdAt: true, patientCode: true, raqiId: true });

/** الخطة المحفوظة في صفحة المريض */
export const planSchema = z.object({
  categories: z.array(z.string()).max(10),
  programs: z.record(z.string(), z.string()),
  videos: z.array(z.object({ label: z.string(), url: z.string() })).max(10),
  note: z.string().max(2000).default(""),
  includeDuas: z.boolean().default(true),
  remedies: z.array(z.string().max(20)).max(12).default([]),
});
export type Plan = z.infer<typeof planSchema>;
export type Patient = typeof patients.$inferSelect;
export type Device = typeof devices.$inferSelect;
export type Raqi = typeof raqis.$inferSelect;
export type InsertCase = z.infer<typeof insertCaseSchema>;

export type Appointment = typeof appointments.$inferSelect;
export type CaseRecord = typeof cases.$inferSelect;

/* ——— جلسات الرقية والمتابعة ——— */
export const sessionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.string().trim().min(1).max(80),
  categories: z.array(z.string()).max(10).default([]),
  verses: z.array(z.string()).max(40).default([]),
  duas: z.array(z.string()).max(40).default([]),
  reactions: z.string().max(2000).default(""),
  notes: z.string().max(4000).default(""),
  followUp: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""),
  score: z.number().int().min(0).max(10).nullable().default(null),
});
export type SessionInput = z.infer<typeof sessionSchema>;
export type SessionRecord = SessionInput & { id: number; patientId: number; createdAt: string };

export const progressSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  score: z.number().int().min(0).max(10),
  changes: z.array(z.string().max(60)).max(20).default([]),
  note: z.string().max(1000).default(""),
});
export type ProgressEntry = z.infer<typeof progressSchema>;
export const checkinSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tasks: z.array(z.string().max(60)).max(80),
  total: z.number().int().min(0).max(80),
});
export type Checkin = z.infer<typeof checkinSchema>;
export const remindersSchema = z.array(z.object({ task: z.string().max(40), label: z.string().max(80), time: z.string().regex(/^\d{2}:\d{2}$/), on: z.boolean() })).max(20);
export type Reminder = z.infer<typeof remindersSchema>[number];

export type PaymentSettings = {
  enabled: boolean;
  prices: { ruqyah: number; hijama: number };
  currency: string;
  qr: string; // صورة الباركود (data URL)
  accountName: string;
  accountId: string;
  instructions: string;
};
export const DEFAULT_PAYMENT: PaymentSettings = {
  enabled: false, prices: { ruqyah: 0, hijama: 0 }, currency: "ل.س", qr: "", accountName: "", accountId: "",
  instructions: "امسح الباركود من تطبيق شام كاش وحوّل قيمة الجلسة، ثم اكتب رقم العملية.",
};

export type Access = { library: boolean; describe: boolean; dreams: boolean; remedies: boolean };
export const DEFAULT_ACCESS: Access = { library: true, describe: true, dreams: false, remedies: false };

export type Settings = {
  ownerSet?: boolean;
  access: Access;
  raqiName: string;
  raqiPhone: string;
  countryCode: string;
  pin: string;
  workDays: number[]; // 0=Sunday ... 6=Saturday
  startHour: number;
  endHour: number;
  slotStep: number;
  durations: { ruqyah: number; hijama: number };
  bookingDaysAhead: number;
  videos: Record<string, string>;
  generalVideo: string;
  publicUrl: string;
  payment: PaymentSettings;
};

export const DEFAULT_SETTINGS: Settings = {
  raqiName: "الراقي الشرعي",
  raqiPhone: "",
  countryCode: "963",
  pin: "1234",
  workDays: [6, 0, 1, 2, 3, 4],
  startHour: 10,
  endHour: 20,
  slotStep: 30,
  durations: { ruqyah: 60, hijama: 30 },
  bookingDaysAhead: 21,
  videos: {},
  generalVideo: "https://www.youtube.com/channel/UC_spC3-gxDJ5ree1-OTkkdw",
  publicUrl: "https://www.perplexity.ai/computer/a/dlyl-lrqy-TdiS_HTQSDKCoyjA1OIBJg",
  payment: DEFAULT_PAYMENT,
  access: DEFAULT_ACCESS,
};

export const settingsSchema = z.object({
  access: z.object({ library: z.boolean(), describe: z.boolean(), dreams: z.boolean(), remedies: z.boolean() }).default(DEFAULT_ACCESS),
  raqiName: z.string().max(80),
  raqiPhone: z.string().max(25),
  countryCode: z.string().regex(/^\d{1,4}$/),
  pin: z.string().min(4).max(12),
  workDays: z.array(z.number().int().min(0).max(6)),
  startHour: z.number().int().min(0).max(23),
  endHour: z.number().int().min(1).max(24),
  slotStep: z.number().int().min(10).max(120),
  durations: z.object({ ruqyah: z.number().int().min(10).max(240), hijama: z.number().int().min(10).max(240) }),
  bookingDaysAhead: z.number().int().min(1).max(90),
  videos: z.record(z.string(), z.string()),
  generalVideo: z.string(),
  publicUrl: z.string().max(300),
  payment: z.object({
    enabled: z.boolean(),
    prices: z.object({ ruqyah: z.number().int().min(0).max(100_000_000), hijama: z.number().int().min(0).max(100_000_000) }),
    currency: z.string().max(20),
    qr: z.string().max(1_500_000),
    accountName: z.string().max(100),
    accountId: z.string().max(100),
    instructions: z.string().max(600),
  }),
});
