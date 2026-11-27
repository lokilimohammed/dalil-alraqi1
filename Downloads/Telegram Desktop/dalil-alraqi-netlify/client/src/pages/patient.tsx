import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  BookOpen, CalendarCheck, CalendarPlus, ExternalLink, HandHeart, KeyRound, ListChecks, MessageCircle, PlayCircle, Youtube,
  Sun, TrendingUp, BellRing, Check, Award, Download, Clock3, Loader2,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Bars, ScoreLine } from "@/components/charts";
import { HabashiSets, habashiFor } from "@/components/habashi";
import { CHANGE_CHIPS, achievements, adherence, icsFor, planTasks, streak } from "@/lib/track";
import type { Checkin, ProgressEntry, Reminder } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DuaCard, VerseSetView } from "@/components/shared";
import { ProgramView } from "@/components/programs";
import { CATEGORY_BY_ID, GENERAL_PROGRAM, toArabicDigits } from "@/data/kb";
import { programById } from "@/data/programs";
import { SERVICE_NAMES, fmtDate, fmtTime, waLink, ymd, ytEmbed, type PublicConfig } from "@/lib/ruqyah";
import { patchSession, useSession } from "@/lib/session";
import { RemedyCard } from "@/components/premium";
import { REMEDY_BY_ID, fillPremium, type PremiumData } from "@/data/premium";
import type { Plan } from "@shared/schema";
import { cn } from "@/lib/utils";

type PatientData = {
  code: string; name: string; plan: Plan | null; planAt: string | null;
  appointments: { id: number; date: string; startMin: number; duration: number; service: "ruqyah" | "hijama"; status: string; payment: string }[];
  reminders: Reminder[]; sessions: { id: number; date: string; kind: string; followUp: string }[];
  progress: ProgressEntry[]; checkins: Checkin[]; premium?: PremiumData | null;
};
const APPT_TXT: Record<string, [string, string]> = {
  pending: ["بانتظار موافقة الراقي", "text-gold"], booked: ["مؤكد", "text-primary"], done: ["تمت", "text-muted-foreground"],
  cancelled: ["ملغى", "text-destructive"], rejected: ["لم يُقبل", "text-destructive"],
};

const clean = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

export default function PatientPage({ code }: { code: string }) {
  const { data: s, isLoading } = useSession();
  const [, navigate] = useLocation();
  useEffect(() => { if (!code && s?.patientCode) navigate(`/p/${s.patientCode}`, { replace: true }); }, [code, s?.patientCode, navigate]);
  if (!code) return isLoading || s?.patientCode ? <Loading /> : <CodeEntry />;
  return <Portal code={clean(code)} />;
}

function Loading() {
  return <div className="mx-auto max-w-3xl space-y-3 px-4 py-8"><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;
}

function CodeEntry({ error }: { error?: string }) {
  const [v, setV] = useState("");
  const [, navigate] = useLocation();
  return (
    <div className="mx-auto max-w-sm px-4 py-14">
      <div className="rounded-2xl border border-card-border bg-card p-6 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><KeyRound className="h-6 w-6" /></div>
        <h1 className="mt-4 text-lg font-bold">صفحتي العلاجية</h1>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">أدخل الرمز المرسل إليك من الراقي عبر واتساب، أو الظاهر لك بعد الحجز.</p>
        <form className="mt-5 space-y-3" onSubmit={(e) => { e.preventDefault(); if (v.length === 8) navigate(`/p/${v}`); }}>
          <Input autoFocus dir="ltr" value={v} onChange={(e) => setV(clean(e.target.value))} placeholder="XXXXXXXX" maxLength={8}
            className="h-12 text-center font-mono text-xl tracking-[0.3em]" data-testid="input-patient-code" aria-invalid={!!error} />
          {error && <p className="text-sm text-destructive" data-testid="text-code-error">{error}</p>}
          <Button type="submit" className="h-11 w-full text-base" disabled={v.length !== 8} data-testid="button-open-page">فتح صفحتي</Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted-foreground">ليس لديك رمز؟ <Link href="/" className="font-medium text-primary hover:underline">احجز موعدك الأول</Link></p>
      </div>
    </div>
  );
}

function Portal({ code }: { code: string }) {
  const { data, isLoading, error } = useQuery<PatientData>({ queryKey: ["/api/public/patient", code], staleTime: 30000, refetchOnWindowFocus: true });
  const { data: cfg } = useQuery<PublicConfig>({ queryKey: ["/api/public/config"] });
  if (data?.premium) fillPremium(data.premium);
  useEffect(() => { if (data) patchSession({ patientCode: data.code }); }, [data]);

  if (isLoading) return <Loading />;
  if (error || !data) {
    const m = String((error as Error)?.message ?? "");
    return <CodeEntry error={m.startsWith("429") ? "محاولات كثيرة، حاول بعد دقائق" : "الرمز غير صحيح، تأكد منه وأعد المحاولة"} />;
  }

  const today = ymd(new Date());
  const next = data.appointments.filter((a) => ["booked", "pending"].includes(a.status) && a.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)[0];
  const plan = data.plan;
  const fu = data.sessions[0]?.followUp;

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6" data-testid="patient-portal">
      <section className="card-soft overflow-hidden rounded-2xl border border-card-border bg-card">
        <div className="hero-emerald px-5 py-5">
          <div className="text-sm opacity-85">السلام عليكم ورحمة الله</div>
          <h1 className="mt-0.5 text-xl font-bold" data-testid="text-patient-name">{data.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs opacity-90">
            <span>رمز صفحتك:</span>
            <span className="rounded bg-white/15 px-2 py-0.5 font-mono font-semibold tracking-wider" dir="ltr">{data.code}</span>
            <span className="opacity-80">احتفظ به لتفتح صفحتك من أي جهاز</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          {next ? (
            <div className="flex items-center gap-3" data-testid="next-appointment">
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-full", next.status === "pending" ? "bg-[hsl(var(--gold)/0.15)] text-gold" : "bg-accent text-accent-foreground")}>{next.status === "pending" ? <Clock3 className="h-5 w-5" /> : <CalendarCheck className="h-5 w-5" />}</div>
              <div>
                <div className="text-xs text-muted-foreground">موعدك القادم · {SERVICE_NAMES[next.service]} · <span className={APPT_TXT[next.status]?.[1]} data-testid="text-next-status">{APPT_TXT[next.status]?.[0]}</span></div>
                <div className="font-semibold">{fmtDate(next.date)} — {fmtTime(next.startMin)}</div>
              </div>
            </div>
          ) : fu && fu >= today ? <div className="text-sm"><span className="text-muted-foreground">موعد المتابعة المقترح: </span><span className="font-semibold text-gold">{fmtDate(fu)}</span></div> : <div className="text-sm text-muted-foreground">لا يوجد موعد قادم</div>}
          <div className="flex gap-2">
            <Button asChild size="sm"><Link href="/" data-testid="button-book-again"><CalendarPlus className="ml-1 h-4 w-4" />حجز موعد</Link></Button>
            {cfg?.raqiPhone && (
              <Button asChild size="sm" variant="outline">
                <a href={waLink(cfg.raqiPhone, cfg.countryCode, `السلام عليكم، أنا ${data.name} (رمزي ${data.code})`)} target="_blank" rel="noopener noreferrer"><MessageCircle className="ml-1 h-4 w-4" />راسل الراقي</a>
              </Button>
            )}
          </div>
        </div>
      </section>

      <ReminderWatcher reminders={data.reminders} />

      <Tabs defaultValue={plan ? "today" : "plan"}>
        <TabsList className="grid h-auto w-full grid-cols-4 gap-1 rounded-xl bg-secondary p-1">
          <TabsTrigger value="today" className="flex-col gap-0.5 py-2 text-xs sm:flex-row sm:text-sm" data-testid="ptab-today"><Sun className="h-4 w-4" />اليوم</TabsTrigger>
          <TabsTrigger value="plan" className="flex-col gap-0.5 py-2 text-xs sm:flex-row sm:text-sm" data-testid="ptab-plan"><ListChecks className="h-4 w-4" />برنامجي</TabsTrigger>
          <TabsTrigger value="progress" className="flex-col gap-0.5 py-2 text-xs sm:flex-row sm:text-sm" data-testid="ptab-progress"><TrendingUp className="h-4 w-4" />تقدّمي</TabsTrigger>
          <TabsTrigger value="remind" className="flex-col gap-0.5 py-2 text-xs sm:flex-row sm:text-sm" data-testid="ptab-remind"><BellRing className="h-4 w-4" />التذكيرات</TabsTrigger>
        </TabsList>
        <TabsContent value="today" className="mt-4"><Today data={data} /></TabsContent>
        <TabsContent value="plan" className="mt-4">{plan ? <PlanView plan={plan} planAt={data.planAt} /> : <NoPlan />}</TabsContent>
        <TabsContent value="progress" className="mt-4"><Progress data={data} /></TabsContent>
        <TabsContent value="remind" className="mt-4"><Reminders data={data} /></TabsContent>
      </Tabs>

      {data.appointments.length > 0 && (
        <section className="rounded-2xl border border-card-border bg-card p-5">
          <h2 className="mb-3 font-semibold">مواعيدك</h2>
          <ul className="divide-y divide-border text-sm">
            {data.appointments.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 py-2">
                <span>{fmtDate(a.date)} · {fmtTime(a.startMin)}</span>
                <span className="flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-secondary px-2 py-0.5">{SERVICE_NAMES[a.service]}</span>
                  <span className={APPT_TXT[a.status]?.[1]}>{APPT_TXT[a.status]?.[0] ?? a.status}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const refresh = (code: string) => queryClient.invalidateQueries({ queryKey: ["/api/public/patient", code] });

/* ———— اليوم: قائمة المهام وتقييم الحال ———— */
function Today({ data }: { data: PatientData }) {
  const { toast } = useToast();
  const today = ymd(new Date());
  const tasks = useMemo(() => planTasks(data.plan), [data.plan]);
  const saved = data.checkins.find((c) => c.date === today);
  const [doneT, setDoneT] = useState<string[]>(saved?.tasks ?? []);
  useEffect(() => { setDoneT(saved?.tasks ?? []); }, [saved?.tasks?.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  const prog = data.progress.find((p) => p.date === today);
  const [score, setScore] = useState<number>(prog?.score ?? 5);
  const [changes, setChanges] = useState<string[]>(prog?.changes ?? []);
  const [note, setNote] = useState(prog?.note ?? "");
  const check = useMutation({
    mutationFn: async (t: string[]) => apiRequest("POST", `/api/public/patient/${data.code}/checkin`, { date: today, tasks: t, total: tasks.length }),
    onSuccess: () => refresh(data.code),
    onError: () => toast({ title: "تعذّر الحفظ، تحقق من الاتصال", variant: "destructive" }),
  });
  const rate = useMutation({
    mutationFn: async () => apiRequest("POST", `/api/public/patient/${data.code}/progress`, { date: today, score, changes, note: note.trim() }),
    onSuccess: () => { refresh(data.code); toast({ title: "تم تسجيل حالك اليوم" }); },
    onError: () => toast({ title: "تعذّر الحفظ", variant: "destructive" }),
  });
  const toggle = (id: string) => { const n = doneT.includes(id) ? doneT.filter((x) => x !== id) : [...doneT, id]; setDoneT(n); check.mutate(n); };
  const pct = tasks.length ? Math.round((doneT.length / tasks.length) * 100) : 0;
  const st = streak(data.checkins);
  const scoreTxt = score <= 2 ? "متعب جداً" : score <= 4 ? "متعب" : score <= 6 ? "متوسط" : score <= 8 ? "جيد" : "ممتاز";
  return (
    <div className="space-y-4" data-testid="patient-today">
      <section className="card-soft rounded-2xl border border-card-border bg-card p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><h2 className="font-semibold">مهام اليوم</h2><p className="text-xs text-muted-foreground">{fmtDate(today)}{st > 1 ? ` · ${toArabicDigits(st)} أيام متتالية` : ""}</p></div>
          <div className="relative h-14 w-14" aria-label={`الإنجاز ${pct}%`}>
            <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" stroke="hsl(var(--muted))" strokeWidth="3" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="hsl(var(--primary))" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} /></svg>
            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold" data-testid="text-today-pct">{toArabicDigits(pct)}٪</span>
          </div>
        </div>
        <ul className="space-y-1.5">
          {tasks.map((t) => {
            const on = doneT.includes(t.id);
            return (
              <li key={t.id}>
                <button type="button" onClick={() => toggle(t.id)} data-testid={`task-${t.id}`} className={cn("flex w-full items-start gap-3 rounded-xl border p-3 text-right transition-colors", on ? "border-primary/40 bg-primary/[0.06]" : "border-border hover:border-primary/30")}>
                  <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                  <span className="min-w-0"><span className={cn("block text-sm font-medium", on && "text-muted-foreground line-through decoration-primary/40")}>{t.label}</span>{t.hint && <span className="line-clamp-1 text-xs text-muted-foreground">{t.hint}</span>}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {!data.plan && <p className="mt-3 text-xs text-muted-foreground">ستُضاف مهام برنامجك العلاجي هنا بعد أن يضع الراقي خطتك.</p>}
      </section>

      <section className="card-soft rounded-2xl border border-card-border bg-card p-5" data-testid="section-rate">
        <h2 className="font-semibold">كيف حالك اليوم؟</h2>
        <p className="text-xs text-muted-foreground">يساعد الراقي على متابعة تطور حالتك بين الجلسات.</p>
        <div className="mt-4 flex items-center gap-3">
          <span className="text-xs text-muted-foreground">متعب</span>
          <input type="range" min={0} max={10} value={score} onChange={(e) => setScore(Number(e.target.value))} className="flex-1 accent-[hsl(var(--primary))]" data-testid="input-score" aria-label="تقييم الحال" />
          <span className="text-xs text-muted-foreground">ممتاز</span>
        </div>
        <div className="mt-1 text-center text-sm"><span className="text-lg font-bold">{toArabicDigits(score)}</span>/١٠ · {scoreTxt}</div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {CHANGE_CHIPS.map((c) => <button type="button" key={c} onClick={() => setChanges((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))} className={cn("rounded-full border px-3 py-1 text-xs", changes.includes(c) ? "border-primary bg-primary text-primary-foreground" : "border-border")}>{c}</button>)}
        </div>
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظة للراقي (اختياري)" className="mt-3" data-testid="input-progress-note" />
        <div className="mt-3 flex justify-end"><Button onClick={() => rate.mutate()} disabled={rate.isPending} data-testid="button-save-progress">{rate.isPending && <Loader2 className="ml-1 h-4 w-4 animate-spin" />}{prog ? "تحديث تقييم اليوم" : "تسجيل حالي اليوم"}</Button></div>
      </section>
    </div>
  );
}

/* ———— تقدّمي: الإحصائيات والإنجازات ———— */
function Progress({ data }: { data: PatientData }) {
  const a7 = adherence(data.checkins, 7), a30 = adherence(data.checkins, 30);
  const st = streak(data.checkins);
  const ach = achievements(data.checkins, data.progress);
  const last = data.progress.slice(-7);
  const avgScore = last.length ? Math.round((last.reduce((x, y) => x + y.score, 0) / last.length) * 10) / 10 : null;
  return (
    <div className="space-y-4" data-testid="patient-progress">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["الالتزام هذا الأسبوع", `${toArabicDigits(a7.avg)}٪`],
          ["الالتزام هذا الشهر", `${toArabicDigits(a30.avg)}٪`],
          ["أيام متتالية", toArabicDigits(st)],
          ["متوسط حالك (٧ تقييمات)", avgScore === null ? "—" : `${toArabicDigits(avgScore)}/١٠`],
        ].map(([k, v]) => <div key={k} className="card-soft rounded-xl border border-card-border bg-card p-3"><div className="text-[11px] text-muted-foreground">{k}</div><div className="mt-1 text-xl font-bold">{v}</div></div>)}
      </div>
      <section className="card-soft rounded-2xl border border-card-border bg-card p-5">
        <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">الإنجاز اليومي</h3><span className="text-xs text-muted-foreground">آخر ٣٠ يوماً · {toArabicDigits(a30.active)} يوم التزام</span></div>
        <Bars series={a30.series} height={72} />
        <div className="mt-4 mb-2 text-sm font-semibold">آخر ٧ أيام</div>
        <Bars series={a7.series} height={44} />
      </section>
      <section className="card-soft rounded-2xl border border-card-border bg-card p-5">
        <h3 className="mb-2 text-sm font-semibold">تطور حالك</h3>
        <ScoreLine points={data.progress} sessions={data.sessions.map((s) => s.date)} />
        {data.sessions.length > 0 && <p className="mt-2 text-xs text-muted-foreground">الخطوط الذهبية مواعيد جلساتك: {data.sessions.slice(0, 5).map((s) => fmtDate(s.date)).join("، ")}</p>}
      </section>
      <section className="card-soft rounded-2xl border border-card-border bg-card p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Award className="h-4 w-4 text-gold" />محطات الالتزام</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {ach.map((x) => (
            <li key={x.id} className={cn("flex items-center gap-3 rounded-xl border p-3", x.ok ? "border-[hsl(var(--gold)/0.5)] bg-[hsl(var(--gold)/0.07)]" : "border-dashed border-border opacity-60")} data-testid={`ach-${x.id}`}>
              <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", x.ok ? "bg-[hsl(var(--gold))] text-white" : "bg-muted text-muted-foreground")}>{x.ok ? <Check className="h-4 w-4" /> : <Award className="h-4 w-4" />}</span>
              <span><span className="block text-sm font-medium">{x.label}</span><span className="text-xs text-muted-foreground">{x.desc}</span></span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">الشفاء من الله، والمداومة على القليل خير من الكثير المنقطع.</p>
      </section>
    </div>
  );
}

/* ———— التذكيرات ———— */
const DEFAULT_TIMES: Record<string, string> = { am: "07:00", pm: "17:30", listen: "21:00", quran: "20:00" };
function Reminders({ data }: { data: PatientData }) {
  const { toast } = useToast();
  const tasks = useMemo(() => planTasks(data.plan), [data.plan]);
  const init = (): Reminder[] => tasks.map((t) => data.reminders.find((r) => r.task === t.id) ?? { task: t.id, label: t.label, time: DEFAULT_TIMES[t.id] ?? "09:00", on: false });
  const [list, setList] = useState<Reminder[]>(init);
  const [perm, setPerm] = useState(typeof Notification !== "undefined" ? Notification.permission : "denied");
  const save = useMutation({
    mutationFn: async (v: Reminder[]) => apiRequest("PUT", `/api/public/patient/${data.code}/reminders`, v),
    onSuccess: () => { refresh(data.code); toast({ title: "تم حفظ التذكيرات" }); },
    onError: () => toast({ title: "تعذّر الحفظ", variant: "destructive" }),
  });
  const upd = (i: number, p: Partial<Reminder>) => setList((l) => l.map((r, k) => (k === i ? { ...r, ...p } : r)));
  const download = () => {
    const blob = new Blob([icsFor(list, "برنامج الرقية الشرعية")], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "tadhkirat-ruqyah.ics"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <section className="card-soft space-y-4 rounded-2xl border border-card-border bg-card p-5" data-testid="patient-reminders">
      <div>
        <h2 className="font-semibold">تذكيرات يومية</h2>
        <p className="text-xs leading-6 text-muted-foreground">اختر المهام ووقت التذكير. أضفها إلى تقويم هاتفك لتصلك حتى والتطبيق مغلق، أو فعّل التنبيه ليظهر أثناء فتح الصفحة.</p>
      </div>
      <ul className="space-y-2">
        {list.map((r, i) => (
          <li key={r.task} className="flex items-center gap-3 rounded-xl border border-border p-3">
            <button type="button" onClick={() => upd(i, { on: !r.on })} className={cn("flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors", r.on ? "bg-primary" : "bg-muted")} role="switch" aria-checked={r.on} data-testid={`rem-on-${r.task}`}>
              <span className={cn("h-5 w-5 rounded-full bg-white shadow transition-transform", r.on ? "-translate-x-5" : "translate-x-0")} />
            </button>
            <span className="min-w-0 flex-1 text-sm">{r.label}</span>
            <input type="time" value={r.time} onChange={(e) => upd(i, { time: e.target.value })} className="rounded-md border border-input bg-background px-2 py-1 text-sm" dir="ltr" data-testid={`rem-time-${r.task}`} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save.mutate(list)} disabled={save.isPending} data-testid="button-save-reminders">حفظ التذكيرات</Button>
        <Button variant="outline" onClick={download} disabled={!list.some((r) => r.on)} data-testid="button-ics"><Download className="ml-1 h-4 w-4" />إضافة إلى تقويم الهاتف</Button>
        {perm !== "granted" && typeof Notification !== "undefined" && (
          <Button variant="ghost" onClick={async () => setPerm(await Notification.requestPermission())} data-testid="button-notify"><BellRing className="ml-1 h-4 w-4" />تفعيل التنبيه في المتصفح</Button>
        )}
      </div>
    </section>
  );
}

/** يُظهر تنبيهاً أثناء فتح الصفحة عند حلول وقت أي تذكير */
function ReminderWatcher({ reminders }: { reminders: Reminder[] }) {
  const [due, setDue] = useState<string | null>(null);
  useEffect(() => {
    const fired = new Set<string>();
    const tick = () => {
      const d = new Date(); const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      for (const r of reminders) {
        const key = ymd(d) + r.task;
        if (r.on && r.time === hm && !fired.has(key)) {
          fired.add(key); setDue(r.label);
          try { if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("تذكير", { body: r.label }); } catch { /* ignore */ }
        }
      }
    };
    tick(); const t = setInterval(tick, 20000);
    return () => clearInterval(t);
  }, [reminders]);
  if (!due) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[hsl(var(--gold)/0.5)] bg-[hsl(var(--gold)/0.1)] px-4 py-3 text-sm" role="status" data-testid="banner-reminder">
      <span className="flex items-center gap-2"><BellRing className="h-4 w-4 text-gold" />حان وقت: <span className="font-semibold">{due}</span></span>
      <button className="text-xs text-muted-foreground" onClick={() => setDue(null)}>إغلاق</button>
    </div>
  );
}

function NoPlan() {
  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/[0.04] p-5 text-sm leading-7" data-testid="no-plan">
        <div className="font-semibold">برنامجك العلاجي قيد الإعداد</div>
        سيضيف الراقي برنامجك والرقية المناسبة لحالتك هنا بعد الجلسة، وتصلك رسالة على واتساب. إلى ذلك الحين حافظ على الأذكار وهذه الوصايا:
        <ol className="mt-3 list-inside list-decimal space-y-1">{GENERAL_PROGRAM.slice(0, 6).map((g) => <li key={g}>{g}</li>)}</ol>
      </div>
      <VerseSetView setKey="general" defaultOpen={false} />
    </section>
  );
}

function PlanView({ plan, planAt }: { plan: Plan; planAt: string | null }) {
  const cats = plan.categories.map((id) => CATEGORY_BY_ID[id]).filter(Boolean);
  const programs = useMemo(() => {
    const seen = new Set<string>();
    return cats.flatMap((c) => {
      const pid = plan.programs[c.id] ?? "own";
      const key = pid === "own" ? "own:" + c.id : pid;
      if (seen.has(key)) return [];
      seen.add(key);
      const p = programById(c.id, pid);
      return p ? [{ cat: c, p }] : [];
    });
  }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps
  const verseKeys = ["general", ...Array.from(new Set(cats.flatMap((c) => c.verseSets)))];
  const duaIds = Array.from(new Set(cats.flatMap((c) => c.duas)));
  const hasVideos = plan.videos.length > 0;

  return (
    <section className="space-y-4" data-testid="patient-plan">
      <div className="rounded-2xl border border-card-border bg-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">برنامجك العلاجي</h2>
          {planAt && <span className="text-xs text-muted-foreground">آخر تحديث {fmtDate(planAt.slice(0, 10))}</span>}
        </div>
        {cats.length > 0 && <p className="mt-1 text-sm text-muted-foreground">{cats.map((c) => c.name).join(" + ")}</p>}
        {plan.note.trim() && (
          <div className="mt-3 rounded-lg bg-accent/70 px-4 py-3 text-sm leading-7 text-accent-foreground" data-testid="raqi-note">
            <span className="font-semibold">وصية الراقي: </span>{plan.note}
          </div>
        )}
      </div>

      <Tabs defaultValue={hasVideos ? "listen" : "program"}>
        <TabsList className="grid h-auto w-full grid-cols-4 gap-1 rounded-xl bg-secondary p-1">
          <TabsTrigger value="listen" className="flex-col gap-0.5 py-2 text-xs sm:flex-row sm:text-sm" data-testid="ptab-listen"><PlayCircle className="h-4 w-4" />الرقية</TabsTrigger>
          <TabsTrigger value="program" className="flex-col gap-0.5 py-2 text-xs sm:flex-row sm:text-sm" data-testid="ptab-program"><ListChecks className="h-4 w-4" />البرنامج</TabsTrigger>
          <TabsTrigger value="verses" className="flex-col gap-0.5 py-2 text-xs sm:flex-row sm:text-sm" data-testid="ptab-verses"><BookOpen className="h-4 w-4" />الآيات</TabsTrigger>
          <TabsTrigger value="duas" className="flex-col gap-0.5 py-2 text-xs sm:flex-row sm:text-sm" data-testid="ptab-duas"><HandHeart className="h-4 w-4" />الأدعية</TabsTrigger>
        </TabsList>

        <TabsContent value="listen" className="mt-4">
          {hasVideos ? <Player videos={plan.videos} /> : <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">لم يُرفق الراقي مقطعًا بعد. اقرأ الآيات من تبويب «الآيات».</p>}
        </TabsContent>

        <TabsContent value="program" className="mt-4 space-y-4">
          {programs.map(({ cat, p }) => (
            <div key={p.id + cat.id} className="space-y-1.5">
              {programs.length > 1 && <div className="text-xs font-semibold text-muted-foreground">{cat.name}</div>}
              <ProgramView p={p} />
            </div>
          ))}
          {(plan.remedies ?? []).length > 0 && (
            <div className="space-y-2" data-testid="patient-remedies">
              <h3 className="text-sm font-semibold">الوصفات العلاجية من الراقي</h3>
              <p className="text-xs text-muted-foreground">خطواتها في تبويب «اليوم» لتضع علامة صح على ما أنجزته.</p>
              {(plan.remedies ?? []).map((id) => REMEDY_BY_ID[id]).filter(Boolean).map((r) => <RemedyCard key={r.id} r={r} />)}
            </div>
          )}
          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="mb-2 text-sm font-semibold">وصايا عامة</h3>
            <ol className="list-inside list-decimal space-y-1 text-sm leading-7">{GENERAL_PROGRAM.map((g) => <li key={g}>{g}</li>)}</ol>
          </div>
        </TabsContent>

        <TabsContent value="verses" className="mt-4 space-y-4">
          <p className="text-sm text-muted-foreground">تُقرأ على الماء وزيت الزيتون، أو يقرؤها المريض على نفسه مع النفث في الكفين ومسح الجسد.</p>
          {verseKeys.map((k, i) => <VerseSetView key={k} setKey={k} defaultOpen={i === 0} />)}
          <div className="pt-2">
            <h3 className="mb-2 text-sm font-semibold">رقى الشيخ خالد الحبشي لحالتك</h3>
            <HabashiSets ids={habashiFor(plan.categories)} />
          </div>
        </TabsContent>

        <TabsContent value="duas" className="mt-4 grid gap-3 md:grid-cols-2">
          {plan.includeDuas && duaIds.length ? duaIds.map((id) => <DuaCard key={id} id={id} />) : <p className="text-sm text-muted-foreground">لا توجد أدعية مضافة.</p>}
        </TabsContent>
      </Tabs>
    </section>
  );
}

/** مشغّل الرقية من يوتيوب داخل التطبيق، مع رابط بديل دائمًا */
function Player({ videos }: { videos: Plan["videos"] }) {
  const [i, setI] = useState(0);
  const v = videos[Math.min(i, videos.length - 1)];
  const embed = ytEmbed(v.url);
  return (
    <div className="space-y-3" data-testid="player">
      <div className="overflow-hidden rounded-2xl border border-card-border bg-card shadow-sm">
        {embed ? (
          <div className="relative aspect-video w-full bg-black">
            <iframe key={embed} src={embed} title={v.label} className="absolute inset-0 h-full w-full" loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen data-testid="yt-frame" />
          </div>
        ) : (
          <a href={v.url} target="_blank" rel="noopener noreferrer" className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-primary/90 to-primary text-primary-foreground" data-testid="yt-open">
            <Youtube className="h-14 w-14" />
            <span className="px-6 text-center text-sm">اضغط لفتح الرقية في يوتيوب</span>
          </a>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="text-sm font-medium">{v.label}</div>
          <a href={v.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline" data-testid="yt-link"><ExternalLink className="h-3.5 w-3.5" />فتح في يوتيوب</a>
        </div>
      </div>
      {videos.length > 1 && (
        <ul className="space-y-1.5">
          {videos.map((x, k) => (
            <li key={x.url + k}>
              <button type="button" onClick={() => setI(k)} className={cn("flex w-full items-center gap-3 rounded-xl border p-3 text-right text-sm", k === i ? "border-primary bg-primary/[0.06]" : "border-border bg-card hover:border-primary/40")}>
                <PlayCircle className={cn("h-5 w-5 shrink-0", k === i ? "text-primary" : "text-muted-foreground")} />
                <span className="flex-1">{x.label}</span>
                <span className="text-xs text-muted-foreground">{toArabicDigits(k + 1)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">استمع للرقية يوميًا بنية الشفاء، ويُفضَّل أن تكون على وضوء.</p>
    </div>
  );
}
