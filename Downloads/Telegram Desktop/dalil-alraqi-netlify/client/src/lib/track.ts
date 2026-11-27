import type { Checkin, Plan, ProgressEntry } from "@shared/schema";
import { programById } from "@/data/programs";
import { CATEGORY_BY_ID } from "@/data/kb";
import { REMEDY_BY_ID } from "@/data/premium";
import { ymd } from "@/lib/ruqyah";

export type Task = { id: string; label: string; hint?: string };

/** مهام اليوم المشتقة من خطة المريض */
export function planTasks(plan: Plan | null | undefined): Task[] {
  const t: Task[] = [
    { id: "am", label: "أذكار الصباح" },
    { id: "pm", label: "أذكار المساء" },
    { id: "listen", label: "الاستماع للرقية", hint: "ساعة على الأقل بنية الشفاء" },
    { id: "quran", label: "قراءة البقرة أو ورد من القرآن" },
  ];
  if (!plan) return t;
  for (const c of plan.categories ?? []) {
    const p = programById(c, plan.programs?.[c] ?? "own");
    if (!p) continue;
    p.steps.slice(0, 6).forEach((s, i) => {
      const id = `${p.id}:${i}`.slice(0, 40);
      if (!t.some((x) => x.id === id)) t.push({ id, label: s.when, hint: `${CATEGORY_BY_ID[c]?.name ?? ""} — ${s.items[0] ?? ""}` });
    });
  }
  for (const rid of plan.remedies ?? []) {
    const r = REMEDY_BY_ID[rid];
    if (!r) continue;
    r.steps.forEach((st, i) => t.push({ id: `rx:${r.id}:${i}`.slice(0, 60), label: `${r.name} — ${st.when}`, hint: st.items[0] }));
  }
  return t.slice(0, 80);
}

const back = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };

export function adherence(checkins: Checkin[], days: number) {
  const m = new Map(checkins.map((c) => [c.date, c]));
  let sum = 0, active = 0;
  const series: { date: string; pct: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = back(i), c = m.get(d);
    const pct = c && c.total ? Math.round((c.tasks.length / c.total) * 100) : 0;
    if (c && c.tasks.length) active++;
    sum += pct; series.push({ date: d, pct });
  }
  return { avg: Math.round(sum / days), active, series };
}

export function streak(checkins: Checkin[]) {
  const set = new Set(checkins.filter((c) => c.tasks.length > 0).map((c) => c.date));
  let n = 0, i = set.has(back(0)) ? 0 : 1;
  while (set.has(back(i))) { n++; i++; }
  return n;
}

export function achievements(checkins: Checkin[], progress: ProgressEntry[]) {
  const days = checkins.filter((c) => c.tasks.length > 0).length;
  const full = checkins.filter((c) => c.total > 0 && c.tasks.length >= c.total).length;
  const s = streak(checkins);
  return [
    { id: "first", label: "البداية", desc: "أول يوم التزام", ok: days >= 1 },
    { id: "s3", label: "ثلاثة أيام متتالية", desc: "الاستمرار أهم من الكثرة", ok: s >= 3 },
    { id: "s7", label: "أسبوع متصل", desc: "سبعة أيام دون انقطاع", ok: s >= 7 },
    { id: "d14", label: "أربعة عشر يوماً", desc: "مجموع أيام الالتزام", ok: days >= 14 },
    { id: "d30", label: "ثلاثون يوماً", desc: "مجموع أيام الالتزام", ok: days >= 30 },
    { id: "full", label: "يوم كامل", desc: "أنجزت كل مهام اليوم", ok: full >= 1 },
    { id: "rate", label: "أول تقييم", desc: "سجلت حالتك لأول مرة", ok: progress.length >= 1 },
  ];
}

export const CHANGE_CHIPS = ["نوم أفضل", "ضيق أقل", "صداع أقل", "تنميل أقل", "كوابيس أقل", "تحسن المزاج", "خفة في الصلاة", "اشتدت الأعراض", "ألم في موضع جديد", "قيء أو تقلب في البطن"];

/** ملف تقويم ICS بتذكير يومي لكل مهمة */
export function icsFor(rem: { label: string; time: string; on: boolean }[], title: string) {
  const now = new Date();
  const d = ymd(now).replace(/-/g, "");
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ev = rem.filter((r) => r.on).map((r, i) => [
    "BEGIN:VEVENT", `UID:ruqyah-${d}-${i}-${r.time.replace(":", "")}@daleel`, `DTSTAMP:${stamp}`,
    `DTSTART:${d}T${r.time.replace(":", "")}00`, "DURATION:PT15M", "RRULE:FREQ=DAILY",
    `SUMMARY:${r.label}`, `DESCRIPTION:${title}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${r.label}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT",
  ].join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//daleel-raqi//AR", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].join("\r\n");
}
