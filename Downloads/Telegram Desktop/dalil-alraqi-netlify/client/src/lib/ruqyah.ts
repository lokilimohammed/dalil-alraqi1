import { REMEDY_BY_ID } from "@/data/premium";
import { CATEGORY_BY_ID, DUAS, GENERAL_PROGRAM, VERSES, symLabel, toArabicDigits } from "@/data/kb";
import { programById, programText } from "@/data/programs";

export type PublicConfig = {
  access?: { library: boolean; describe: boolean; dreams: boolean; remedies: boolean };
  raqiName: string;
  raqiPhone: string;
  countryCode: string;
  workDays: number[];
  startHour: number;
  endHour: number;
  slotStep: number;
  durations: { ruqyah: number; hijama: number };
  payment?: { enabled: boolean; prices: { ruqyah: number; hijama: number }; currency: string };
  bookingDaysAhead: number;
};
export type Booked = { date: string; startMin: number; duration: number };

export const SERVICE_NAMES: Record<string, string> = { ruqyah: "جلسة رقية شرعية", hijama: "جلسة حجامة" };
export const DAY_NAMES = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: string) => new Date(s + "T12:00:00");

export function fmtTime(min: number) {
  const h = Math.floor(min / 60), m = min % 60;
  const period = h < 12 ? "ص" : "م";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${toArabicDigits(h12)}:${toArabicDigits(pad(m))} ${period}`;
}

export function fmtDate(s: string) {
  const d = parseYmd(s);
  return new Intl.DateTimeFormat("ar-SY-u-nu-arab", { weekday: "long", day: "numeric", month: "long" }).format(d);
}

export function hijri(s: string) {
  try {
    const d = parseYmd(s);
    const parts = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "long" }).formatToParts(d);
    const day = Number(parts.find((p) => p.type === "day")?.value ?? 0);
    const label = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long" }).format(d);
    return { day, label };
  } catch {
    return { day: 0, label: "" };
  }
}
export const isSunnahHijamaDay = (s: string) => [17, 19, 21].includes(hijri(s).day);

export function upcomingDays(cfg: PublicConfig) {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < cfg.bookingDaysAhead; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
    if (cfg.workDays.includes(d.getDay())) out.push(ymd(d));
  }
  return out;
}

export type Slot = { start: number; status: "free" | "booked" | "past" };
export function buildSlots(cfg: PublicConfig, date: string, service: "ruqyah" | "hijama", booked: Booked[]): Slot[] {
  const dur = cfg.durations[service];
  const day = booked.filter((b) => b.date === date);
  const now = new Date();
  const isToday = date === ymd(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const slots: Slot[] = [];
  for (let t = cfg.startHour * 60; t + dur <= cfg.endHour * 60; t += cfg.slotStep) {
    const clash = day.some((b) => t < b.startMin + b.duration && b.startMin < t + dur);
    slots.push({ start: t, status: isToday && t <= nowMin + 15 ? "past" : clash ? "booked" : "free" });
  }
  return slots;
}

export function normalizePhone(raw: string, cc: string) {
  let d = (raw || "").replace(/[^\d+]/g, "");
  d = d.replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
  if (d.startsWith("+")) return d.slice(1);
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("0")) return cc + d.slice(1);
  if (d.length <= 10 && !d.startsWith(cc)) return cc + d;
  return d;
}
export const waLink = (phone: string, cc: string, text: string) =>
  `https://wa.me/${normalizePhone(phone, cc)}?text=${encodeURIComponent(text)}`;

export function videoFor(id: string, overrides: Record<string, string>) {
  return overrides[id]?.trim() || CATEGORY_BY_ID[id]?.video || "";
}

export type PlanOptions = {
  patientName: string;
  categories: string[];
  /** البرنامج المختار لكل حالة (معرّف البرنامج) */
  programs?: Record<string, string>;
  includeVerseRefs: boolean;
  includeDuas: boolean;
  includeDesc?: boolean;
  includeGeneral?: boolean;
  raqiName: string;
  videos: Record<string, string>;
  generalVideo: string;
  extraNote: string;
  remedies?: string[];
  patientLink?: { url: string; code: string } | null;
};

/** رابط صفحة المريض الخاصة */
export function patientUrl(base: string, code: string) {
  const b = (base || (typeof window !== "undefined" ? window.location.href : "")).split("#")[0];
  return `${b}#/p/${code}`;
}

/** يحوّل رابط يوتيوب إلى رابط تضمين، أو يعيد null إن كان رابط قناة/بحث */
export function ytEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    let id = "";
    if (u.hostname.includes("youtu.be")) id = u.pathname.slice(1);
    else if (u.pathname === "/watch") id = u.searchParams.get("v") || "";
    else if (u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/embed/") || u.pathname.startsWith("/live/")) id = u.pathname.split("/")[2] || "";
    if (/^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
    const list = u.searchParams.get("list");
    if (list) return `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`;
  } catch { /* رابط غير صالح */ }
  return null;
}

const SEP = "━━━━━━━━━━━━";

export function buildMessage(o: PlanOptions) {
  const cats = o.categories.map((c) => CATEGORY_BY_ID[c]).filter(Boolean);
  const L: string[] = [];
  L.push("بسم الله الرحمن الرحيم");
  L.push(`السلام عليكم ورحمة الله${o.patientName ? " يا " + o.patientName : ""}`);
  L.push("");
  if (o.patientLink) {
    L.push("*صفحتك الخاصة* (البرنامج العلاجي والرقية للاستماع):");
    L.push(o.patientLink.url);
    L.push(`رمز الدخول: *${o.patientLink.code}*`);
    L.push(SEP);
  }
  if (cats.length) {
    L.push("*الحالة:* " + cats.map((c) => c.name).join(" + "));
    if (o.includeDesc !== false) cats.forEach((c) => L.push(c.desc));
    L.push(SEP);
  }
  // البرامج المختارة
  const seenProg = new Set<string>();
  cats.forEach((c, idx) => {
    const pid = o.programs?.[c.id] ?? "own";
    const key = pid === "own" ? "own:" + c.id : pid;
    if (seenProg.has(key)) return;
    seenProg.add(key);
    const p = programById(c.id, pid);
    if (!p) return;
    L.push(`*البرنامج العلاجي${cats.length > 1 ? " (" + toArabicDigits(idx + 1) + ")" : ""}:*`);
    L.push(...programText(p));
    L.push("");
  });
  if (o.includeGeneral !== false) {
    L.push("*وصايا عامة:*");
    GENERAL_PROGRAM.slice(0, 4).forEach((it, i) => L.push(`${toArabicDigits(i + 1)}. ${it}`));
    L.push(SEP);
  }
  if (o.includeVerseRefs) {
    L.push("*الآيات التي تُقرأ على الماء والزيت:*");
    const keys = ["general", ...Array.from(new Set(cats.flatMap((c) => c.verseSets)))];
    for (const k of keys) {
      const set = VERSES[k];
      if (!set) continue;
      L.push(`▪ ${set.title}: ` + set.blocks.map((b) => `${b.surahName} (${toArabicDigits(b.from === b.to ? b.from : b.from + "–" + b.to)})`).join("، "));
    }
    L.push("");
  }
  if (o.includeDuas) {
    L.push("*الأدعية:*");
    const ids = Array.from(new Set(cats.flatMap((c) => c.duas)));
    for (const id of ids) {
      const d = DUAS[id];
      if (d) L.push(`▪ ${d.text}\n   (${d.count ?? ""} — ${d.source})`);
    }
    L.push("");
  }
  const vids = cats.map((c) => ({ label: c.videoLabel, url: videoFor(c.id, o.videos) })).filter((v) => v.url);
  if (vids.length || o.generalVideo) {
    L.push("*الرقية المرفقة للاستماع اليومي:*");
    vids.forEach((v) => L.push(`▶ ${v.label}\n${v.url}`));
    if (!vids.length && o.generalVideo) L.push(o.generalVideo);
    L.push("");
  }
  const rx = (o.remedies ?? []).map((id) => REMEDY_BY_ID[id]).filter(Boolean);
  if (rx.length) {
    L.push("*الوصفات العلاجية:*");
    rx.forEach((r) => {
      L.push(`▪ *${r.name}* (${r.duration})`);
      r.steps.forEach((st) => L.push(`   - ${st.when}: ${st.items.join(" ")}`));
      if (r.cautions[0]) L.push(`   تنبيه: ${r.cautions[0]}`);
    });
    L.push("ضع علامة صح على كل خطوة تنجزها من صفحتك الخاصة.");
    L.push("");
  }
  if (o.extraNote.trim()) {
    L.push("*ملاحظة من الراقي:*");
    L.push(o.extraNote.trim());
    L.push("");
  }
  L.push(SEP);
  L.push("نسأل الله لك الشفاء العاجل، والشفاء بيد الله وحده.");
  if (o.raqiName) L.push(`— ${o.raqiName}`);
  return L.join("\n").replace(/\n{3,}/g, "\n\n");
}

export const symptomTexts = (ids: string[]) => ids.map(symLabel).filter(Boolean);
