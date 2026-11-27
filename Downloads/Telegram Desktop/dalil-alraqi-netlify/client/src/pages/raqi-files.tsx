import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CalendarPlus, ChevronRight, Copy, FilePlus2, Loader2, MessageCircle, Pencil, Plus, Save, Search, Stethoscope, Trash2, UserRound, CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { SlotPicker } from "@/components/shared";
import { Bars, ScoreLine } from "@/components/charts";
import { DiagnosisMethod, HABASHI_SETS, habashiFor, intakeText, type Intake } from "@/components/habashi";
import { CATEGORIES, CATEGORY_BY_ID, DUAS, VERSES, toArabicDigits } from "@/data/kb";
import { SERVICE_NAMES, fmtDate, fmtTime, patientUrl, waLink, ymd, type PublicConfig } from "@/lib/ruqyah";
import { adherence, planTasks, streak } from "@/lib/track";
import type { Appointment, Checkin, Plan, ProgressEntry, SessionRecord, Settings } from "@shared/schema";
import { cn } from "@/lib/utils";

export const errText = (e: Error) => {
  const m = e.message.replace(/^\d+:\s*/, "");
  try { return JSON.parse(m).message as string; } catch { return m; }
};
const invalidateAppts = () => {
  queryClient.invalidateQueries({ queryKey: ["/api/raqi/appointments"] });
  queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/public/booked") || String(q.queryKey[0]).startsWith("/api/raqi/patients") });
};

type Row = { code: string; name: string; phone: string; createdAt: string; hasPlan: boolean; sessions: number; lastSession: string; followUp: string; appointments: number; next: { date: string; startMin: number; status: string } | null };
type FileData = { code: string; name: string; phone: string; notes: string; createdAt: string; plan: Plan | null; planAt: string | null; appointments: (Appointment & { hasReceipt: boolean })[]; sessions: SessionRecord[]; progress: ProgressEntry[]; checkins: Checkin[] };

export const SESSION_KINDS = ["جلسة كشف وتشخيص", "رقية عامة", "رقية عين وحسد", "رقية سحر", "رقية مس", "حجامة", "جلسة متابعة"];
export const REACTIONS = ["لا تأثر ظاهر", "تثاؤب ودموع", "تجشؤ", "غثيان أو قيء", "صداع", "تنميل الأطراف", "حرارة", "برودة", "ثقل أو ضيق تنفس", "ألم البطن", "ألم الظهر", "حركات لا إرادية", "تغير الصوت", "بكاء", "نعاس شديد"];
const addDays = (d: string, n: number) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return ymd(x); };
const STATUS: Record<string, [string, string]> = {
  pending: ["بانتظار الموافقة", "bg-[hsl(var(--gold)/0.15)] text-[hsl(var(--gold))]"], booked: ["مؤكد", "bg-primary/10 text-primary"],
  done: ["تمت", "bg-secondary"], cancelled: ["ملغى", "bg-destructive/10 text-destructive"], rejected: ["مرفوض", "bg-destructive/10 text-destructive"],
};
export const StatusBadge = ({ s }: { s: string }) => <span className={cn("rounded-full px-2 py-0.5 text-[11px]", STATUS[s]?.[1])}>{STATUS[s]?.[0] ?? s}</span>;

/* ———————— قائمة الملفات ———————— */
export function Files({ openCode, onOpened, onDiagnose }: { openCode?: string | null; onOpened?: () => void; onDiagnose: (p: { name: string; phone: string; code: string }) => void }) {
  const { toast } = useToast();
  const { data, isLoading } = useQuery<Row[]>({ queryKey: ["/api/raqi/patients"], staleTime: 0 });
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [nn, setNn] = useState({ name: "", phone: "", notes: "" });
  const cur = openCode ?? sel;
  const create = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/raqi/patients", nn)).json() as Promise<{ code: string }>,
    onSuccess: (r) => { setAdding(false); setNn({ name: "", phone: "", notes: "" }); queryClient.invalidateQueries({ queryKey: ["/api/raqi/patients"] }); setSel(r.code); },
    onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  const rows = useMemo(() => {
    const s = q.trim();
    return (data ?? []).filter((r) => !s || r.name.includes(s) || r.phone.includes(s) || r.code.includes(s.toUpperCase()));
  }, [data, q]);
  if (cur) return <FileView code={cur} onBack={() => { setSel(null); onOpened?.(); }} onDiagnose={onDiagnose} />;
  const today = ymd(new Date());
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">ملفات المرضى</h2>
          <p className="text-sm text-muted-foreground">{toArabicDigits(data?.length ?? 0)} ملف · لكل مريض سجل جلساته ومتابعته والتزامه اليومي</p>
        </div>
        <Button size="sm" onClick={() => setAdding(true)} data-testid="button-new-file"><FilePlus2 className="ml-1 h-4 w-4" />ملف جديد</Button>
      </div>
      <div className="relative sm:max-w-sm">
        <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="ابحث بالاسم أو الهاتف أو الرمز" value={q} onChange={(e) => setQ(e.target.value)} className="pr-9" data-testid="input-files-search" />
      </div>
      {isLoading ? <Skeleton className="h-40" /> : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">لا توجد ملفات بعد. يُنشأ الملف تلقائياً عند حجز المريض، أو أنشئه يدوياً.</div>
      ) : (
        <ul className="grid gap-2.5 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.code}>
              <button onClick={() => setSel(r.code)} className="card-soft flex w-full items-start gap-3 rounded-xl border border-card-border bg-card p-4 text-right transition-colors hover:border-primary/40" data-testid={`file-${r.code}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">{r.name.trim().charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2"><span className="font-semibold">{r.name}</span><span className="font-mono text-[11px] text-muted-foreground" dir="ltr">{r.code}</span></span>
                  <span className="mt-1 block text-xs text-muted-foreground">{toArabicDigits(r.sessions)} جلسة{r.lastSession ? ` · آخرها ${fmtDate(r.lastSession)}` : ""}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                    {r.followUp && <span className={cn("rounded-full px-2 py-0.5", r.followUp < today ? "bg-destructive/10 text-destructive" : "bg-[hsl(var(--gold)/0.15)] text-[hsl(var(--gold))]")}>متابعة {fmtDate(r.followUp)}</span>}
                    {r.next && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">موعد {fmtDate(r.next.date)} {fmtTime(r.next.startMin)}</span>}
                    {r.hasPlan && <span className="rounded-full bg-secondary px-2 py-0.5">له خطة علاج</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader><DialogTitle>ملف مريض جديد</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>الاسم</Label><Input value={nn.name} onChange={(e) => setNn({ ...nn, name: e.target.value })} className="mt-1" data-testid="input-file-name" /></div>
            <div><Label>رقم الواتساب</Label><Input dir="ltr" value={nn.phone} onChange={(e) => setNn({ ...nn, phone: e.target.value })} className="mt-1 text-left" data-testid="input-file-phone" /></div>
            <div><Label>ملاحظات أولية</Label><Textarea rows={3} value={nn.notes} onChange={(e) => setNn({ ...nn, notes: e.target.value })} className="mt-1" /></div>
            <div className="flex justify-end"><Button disabled={nn.name.trim().length < 2 || create.isPending} onClick={() => create.mutate()} data-testid="button-create-file">إنشاء الملف</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ———————— ملف المريض ———————— */
function FileView({ code, onBack, onDiagnose }: { code: string; onBack: () => void; onDiagnose: (p: { name: string; phone: string; code: string }) => void }) {
  const { toast } = useToast();
  const { data: f, isLoading } = useQuery<FileData>({ queryKey: ["/api/raqi/patients", code], queryFn: async () => (await apiRequest("GET", `/api/raqi/patients/${code}`)).json(), staleTime: 0 });
  const { data: cfg } = useQuery<Settings>({ queryKey: ["/api/raqi/settings"] });
  const [edit, setEdit] = useState<{ name: string; phone: string; notes: string } | null>(null);
  const [sess, setSess] = useState<SessionRecord | "new" | null>(null);
  const [book, setBook] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: async (v: { name: string; phone: string; notes: string }) => apiRequest("PATCH", `/api/raqi/patients/${code}`, v),
    onSuccess: () => { setEdit(null); queryClient.invalidateQueries({ queryKey: ["/api/raqi/patients"] }); toast({ title: "تم حفظ الملف" }); },
    onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  const delS = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/raqi/sessions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/raqi/patients"] }),
  });
  if (isLoading || !f) return <Skeleton className="h-96" />;
  const cc = cfg?.countryCode ?? "963";
  const url = patientUrl(cfg?.publicUrl ?? "", f.code);
  const a7 = adherence(f.checkins, 7), a30 = adherence(f.checkins, 30), st = streak(f.checkins);
  const tasks = planTasks(f.plan);
  const lastFu = f.sessions[0]?.followUp;
  const lastScore = f.progress[f.progress.length - 1];
  const fuMsg = lastFu ? `السلام عليكم ${f.name}، نذكّركم بموعد المتابعة يوم ${fmtDate(lastFu)} إن شاء الله. استمروا على البرنامج العلاجي، وسجّلوا حالكم يومياً في صفحتكم:\n${url}\nرمز الدخول: *${f.code}*\n— ${cfg?.raqiName ?? ""}` : "";
  return (
    <div className="space-y-5" data-testid={`file-view-${code}`}>
      <Button variant="ghost" size="sm" onClick={onBack} data-testid="button-files-back"><ChevronRight className="ml-1 h-4 w-4" />كل الملفات</Button>
      <header className="hero-emerald rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs opacity-80">ملف مريض · منذ {fmtDate(f.createdAt.slice(0, 10))}</div>
            <h2 className="text-xl font-bold" data-testid="text-file-name">{f.name}</h2>
            <div className="mt-1 text-sm opacity-90" dir="ltr" style={{ textAlign: "right" }}>{f.phone || "—"}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSess("new")} data-testid="button-add-session"><Plus className="ml-1 h-4 w-4" />تسجيل جلسة</Button>
            <Button size="sm" variant="secondary" onClick={() => onDiagnose({ name: f.name, phone: f.phone, code: f.code })} data-testid="button-file-diagnose"><Stethoscope className="ml-1 h-4 w-4" />التشخيص والخطة</Button>
            <Button size="sm" variant="secondary" onClick={() => setBook(lastFu || "")} data-testid="button-book-followup"><CalendarPlus className="ml-1 h-4 w-4" />حجز موعد</Button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md bg-white/15 px-2 py-1 font-mono" dir="ltr">{f.code}</span>
          <button className="rounded-md bg-white/15 px-2 py-1 hover:bg-white/25" onClick={() => { navigator.clipboard?.writeText(url); toast({ title: "تم نسخ رابط صفحة المريض" }); }}><Copy className="ml-1 inline h-3.5 w-3.5" />نسخ رابط صفحته</button>
          {fuMsg && f.phone && <a className="rounded-md bg-white/15 px-2 py-1 hover:bg-white/25" href={waLink(f.phone, cc, fuMsg)} target="_blank" rel="noopener noreferrer" data-testid="button-wa-followup"><MessageCircle className="ml-1 inline h-3.5 w-3.5" />تذكير بالمتابعة</a>}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["الجلسات", toArabicDigits(f.sessions.length)],
          ["الالتزام ٧ أيام", `${toArabicDigits(a7.avg)}٪`],
          ["الالتزام ٣٠ يوماً", `${toArabicDigits(a30.avg)}٪`],
          ["آخر تقييم للحال", lastScore ? `${toArabicDigits(lastScore.score)}/١٠` : "—"],
        ].map(([k, v]) => <div key={k} className="card-soft rounded-xl border border-card-border bg-card p-3"><div className="text-xs text-muted-foreground">{k}</div><div className="mt-1 text-xl font-bold">{v}</div></div>)}
      </div>

      {tasks.length > 0 && f.checkins.length > 0 && (
        <section className="rounded-xl border border-card-border bg-card p-4" data-testid="step-adherence">
          <h3 className="mb-1 font-semibold">التزام المريض بالخطوات</h3>
          <p className="mb-3 text-xs text-muted-foreground">عدد الأيام التي وضع فيها علامة صح على كل خطوة خلال آخر ١٤ يوماً.</p>
          <ul className="space-y-1.5">
            {tasks.map((t) => {
              const n = f.checkins.filter((c) => c.tasks.includes(t.id)).slice(-14).length;
              return (
                <li key={t.id} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{t.label}</span>
                  <span className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round((n / 14) * 100)}%` }} /></span>
                  <span className="w-12 shrink-0 text-left text-xs text-muted-foreground">{toArabicDigits(n)}/١٤</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <section className="space-y-3">
          <div className="flex items-center justify-between"><h3 className="font-semibold">سجل الجلسات</h3>{lastFu && <span className="text-xs text-muted-foreground">المتابعة القادمة: <span className="text-gold font-medium">{fmtDate(lastFu)}</span></span>}</div>
          {f.sessions.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">لا توجد جلسات مسجلة. سجّل أول جلسة بعد الرقية.</p> : (
            <ol className="relative space-y-3 border-r-2 border-[hsl(var(--gold)/0.4)] pr-4">
              {f.sessions.map((s) => (
                <li key={s.id} className="relative rounded-xl border border-card-border bg-card p-4" data-testid={`session-${s.id}`}>
                  <span className="absolute -right-[23px] top-5 h-3 w-3 rounded-full border-2 border-background bg-[hsl(var(--gold))]" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{s.kind}</span><span className="text-xs text-muted-foreground">{fmtDate(s.date)}</span>{s.score !== null && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">تقييم الراقي {toArabicDigits(s.score)}/١٠</span>}</div>
                    <div className="flex gap-1"><Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setSess(s)} aria-label="تعديل"><Pencil className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => confirm("حذف هذه الجلسة؟") && delS.mutate(s.id)} aria-label="حذف"><Trash2 className="h-3.5 w-3.5" /></Button></div>
                  </div>
                  {s.categories.length > 0 && <div className="mt-1.5 text-xs">{s.categories.map((c) => CATEGORY_BY_ID[c]?.name).filter(Boolean).join(" · ")}</div>}
                  {s.verses.length > 0 && <div className="mt-1.5 text-xs text-muted-foreground"><span className="font-medium text-foreground">الآيات: </span>{s.verses.map(setName).join("، ")}</div>}
                  {s.duas.length > 0 && <div className="mt-1 text-xs text-muted-foreground"><span className="font-medium text-foreground">الأدعية: </span>{s.duas.map((d) => DUAS[d]?.title ?? d).join("، ")}</div>}
                  {s.reactions && <div className="mt-1 text-xs"><span className="font-medium">ما ظهر أثناء القراءة: </span>{s.reactions}</div>}
                  {s.notes && <p className="mt-2 whitespace-pre-line rounded-md bg-secondary px-3 py-2 text-xs leading-6">{s.notes}</p>}
                  {s.followUp && <div className="mt-2 text-xs text-gold">المتابعة: {fmtDate(s.followUp)}</div>}
                </li>
              ))}
            </ol>
          )}
          <h3 className="pt-2 font-semibold">المواعيد</h3>
          {f.appointments.length === 0 ? <p className="text-sm text-muted-foreground">لا مواعيد</p> : (
            <ul className="divide-y divide-border rounded-xl border border-card-border bg-card">
              {f.appointments.slice().sort((a, b) => b.date.localeCompare(a.date)).map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"><span>{fmtDate(a.date)} · {fmtTime(a.startMin)} · {SERVICE_NAMES[a.service]}</span><StatusBadge s={a.status} /></li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-4">
          <div className="card-soft rounded-xl border border-card-border bg-card p-4">
            <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">تطور الحالة بحسب المريض</h3><span className="text-[11px] text-muted-foreground">الخطوط الذهبية: الجلسات</span></div>
            <ScoreLine points={f.progress} sessions={f.sessions.map((s) => s.date)} />
            {f.progress.length > 0 && (
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
                {f.progress.slice().reverse().slice(0, 8).map((p) => <li key={p.date} className="flex gap-2"><span className="shrink-0 text-muted-foreground">{fmtDate(p.date)}</span><span className="font-medium">{toArabicDigits(p.score)}/١٠</span><span className="text-muted-foreground">{[...p.changes, p.note].filter(Boolean).join("، ")}</span></li>)}
              </ul>
            )}
          </div>
          <div className="card-soft rounded-xl border border-card-border bg-card p-4">
            <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">الالتزام اليومي (٣٠ يوماً)</h3><span className="text-[11px] text-muted-foreground">{toArabicDigits(a30.active)} يوم · متتالية {toArabicDigits(st)}</span></div>
            <Bars series={a30.series} />
            <p className="mt-2 text-[11px] text-muted-foreground">{toArabicDigits(tasks.length)} مهمة يومية من خطته</p>
          </div>
          <div className="card-soft rounded-xl border border-card-border bg-card p-4">
            <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">ملاحظات الراقي (خاصة)</h3>{!edit && <Button size="sm" variant="ghost" onClick={() => setEdit({ name: f.name, phone: f.phone, notes: f.notes })} data-testid="button-edit-file"><Pencil className="ml-1 h-3.5 w-3.5" />تعديل</Button>}</div>
            {edit ? (
              <div className="space-y-2">
                <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                <Input dir="ltr" className="text-left" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
                <Textarea rows={5} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} data-testid="input-file-notes" />
                <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setEdit(null)}>إلغاء</Button><Button size="sm" onClick={() => save.mutate(edit)} data-testid="button-save-file"><Save className="ml-1 h-3.5 w-3.5" />حفظ</Button></div>
              </div>
            ) : <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{f.notes || "لا ملاحظات"}</p>}
          </div>
          {f.plan && (
            <div className="card-soft rounded-xl border border-card-border bg-card p-4 text-sm">
              <h3 className="mb-1 font-semibold">الخطة الحالية</h3>
              <p className="text-muted-foreground">{f.plan.categories.map((c) => CATEGORY_BY_ID[c]?.name).join(" + ")}</p>
            </div>
          )}
        </aside>
      </div>
      {sess && <SessionDialog code={code} session={sess === "new" ? null : sess} defaults={{ categories: f.plan?.categories ?? [] }} onClose={() => setSess(null)} />}
      {book !== null && cfg && <ManualBooking cfg={cfg} prefill={{ name: f.name, phone: f.phone, code: f.code, date: book }} onClose={() => setBook(null)} />}
    </div>
  );
}

const VERSE_TITLES: Record<string, string> = Object.fromEntries([...Object.entries(VERSES).map(([k, v]) => [k, v.title]), ...HABASHI_SETS.map((h) => [h.id, `${h.name} (الحبشي)`])]);
const setName = (k: string) => VERSE_TITLES[k] ?? k;

/* ———————— نموذج الجلسة ———————— */
export function SessionDialog({ code, session, defaults, onClose }: { code: string; session: SessionRecord | null; defaults?: { categories?: string[]; intake?: Intake }; onClose: () => void }) {
  const { toast } = useToast();
  const init = session ?? null;
  const [date, setDate] = useState(init?.date ?? ymd(new Date()));
  const [kind, setKind] = useState(init?.kind ?? SESSION_KINDS[1]);
  const [cats, setCats] = useState<string[]>(init?.categories ?? defaults?.categories ?? []);
  const [verses, setVerses] = useState<string[]>(init?.verses ?? (defaults?.categories?.length ? habashiFor(defaults.categories) : ["general"]));
  const [duas, setDuas] = useState<string[]>(init?.duas ?? []);
  const [reac, setReac] = useState<string[]>(init?.reactions ? init.reactions.split("، ").filter((x) => REACTIONS.includes(x)) : []);
  const [reacTxt, setReacTxt] = useState(init?.reactions ? init.reactions.split("، ").filter((x) => !REACTIONS.includes(x)).join("، ") : "");
  const [notes, setNotes] = useState(init?.notes ?? "");
  const [fu, setFu] = useState(init?.followUp ?? "");
  const [score, setScore] = useState<number | null>(init?.score ?? null);
  const [intake, setIntake] = useState<Intake>(defaults?.intake ?? {});
  const [showMethod, setShowMethod] = useState(false);
  const tog = (arr: string[], set: (v: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const m = useMutation({
    mutationFn: async () => {
      const it = intakeText(intake);
      const body = { date, kind, categories: cats, verses, duas, reactions: [...reac, reacTxt.trim()].filter(Boolean).join("، "), notes: [it, notes.trim()].filter(Boolean).join("\n\n").slice(0, 4000), followUp: fu, score };
      return session ? apiRequest("PUT", `/api/raqi/sessions/${session.id}`, body) : apiRequest("POST", `/api/raqi/patients/${code}/sessions`, body);
    },
    onSuccess: () => { toast({ title: "تم حفظ الجلسة" }); queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/raqi/patients") || q.queryKey[0] === "/api/raqi/followups" }); onClose(); },
    onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  const chip = (on: boolean) => cn("rounded-full border px-3 py-1 text-xs transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/40");
  const allVerseKeys = [...HABASHI_SETS.map((h) => h.id), ...Object.keys(VERSES)];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle>{session ? "تعديل الجلسة" : "تسجيل جلسة رقية"}</DialogTitle></DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <div><Label>تاريخ الجلسة</Label><Input type="date" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1" data-testid="input-session-date" /></div>
            <div><Label>نوع الجلسة</Label><div className="mt-1.5 flex flex-wrap gap-1.5">{SESSION_KINDS.map((k) => <button type="button" key={k} className={chip(kind === k)} onClick={() => setKind(k)} data-testid={`kind-${k}`}>{k}</button>)}</div></div>
          </div>
          {!session && (
            <div>
              <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setShowMethod(!showMethod)} data-testid="button-toggle-intake">{showMethod ? "إخفاء" : "إضافة"} أسئلة المقابلة (منهج الحبشي)</button>
              {showMethod && <div className="mt-2"><DiagnosisMethod intake={intake} onIntake={setIntake} /></div>}
            </div>
          )}
          <div><Label>الحالات التي عولجت</Label><div className="mt-1.5 flex flex-wrap gap-1.5">{CATEGORIES.map((c) => <button type="button" key={c.id} className={chip(cats.includes(c.id))} onClick={() => tog(cats, setCats, c.id)}>{c.name}</button>)}</div></div>
          <div>
            <div className="flex items-center justify-between"><Label>الآيات المقروءة</Label>{cats.length > 0 && <button type="button" className="text-xs text-primary hover:underline" onClick={() => setVerses(habashiFor(cats))}>اقتراح رقى الحبشي للحالة</button>}</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">{allVerseKeys.map((k) => <button type="button" key={k} className={chip(verses.includes(k))} onClick={() => tog(verses, setVerses, k)} data-testid={`verse-${k}`}>{setName(k)}</button>)}</div>
          </div>
          <div><Label>الأدعية</Label><div className="mt-1.5 flex flex-wrap gap-1.5">{Object.values(DUAS).map((d) => <button type="button" key={d.id} className={chip(duas.includes(d.id))} onClick={() => tog(duas, setDuas, d.id)}>{d.title}</button>)}</div></div>
          <div>
            <Label>ما ظهر على المريض أثناء القراءة</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">{REACTIONS.map((r) => <button type="button" key={r} className={chip(reac.includes(r))} onClick={() => tog(reac, setReac, r)}>{r}</button>)}</div>
            <Input value={reacTxt} onChange={(e) => setReacTxt(e.target.value)} placeholder="تفاصيل أخرى: مكان الألم، الآيات التي اشتد عندها…" className="mt-2" />
          </div>
          <div><Label>ملاحظات الراقي (لا يراها المريض)</Label><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1" data-testid="input-session-notes" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>موعد المتابعة</Label>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Input type="date" dir="ltr" value={fu} onChange={(e) => setFu(e.target.value)} className="w-40" data-testid="input-session-followup" />
                {[3, 7, 14, 21].map((n) => <button type="button" key={n} className={chip(fu === addDays(date, n))} onClick={() => setFu(addDays(date, n))}>بعد {toArabicDigits(n)}</button>)}
                {fu && <button type="button" className="text-xs text-muted-foreground" onClick={() => setFu("")}>بدون</button>}
              </div>
            </div>
            <div>
              <Label>تقييم الراقي لشدة الحالة: {score === null ? "—" : `${toArabicDigits(score)}/١٠`}</Label>
              <input type="range" min={0} max={10} value={score ?? 5} onChange={(e) => setScore(Number(e.target.value))} className="mt-3 w-full accent-[hsl(var(--primary))]" data-testid="input-session-score" />
              <div className="flex justify-between text-[10px] text-muted-foreground"><span>خفيفة</span><span>شديدة</span></div>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="ghost" onClick={onClose}>إلغاء</Button>
            <Button onClick={() => m.mutate()} disabled={m.isPending || !kind} data-testid="button-save-session">{m.isPending ? <Loader2 className="ml-1 h-4 w-4 animate-spin" /> : <Save className="ml-1 h-4 w-4" />}حفظ الجلسة</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ———————— حجز يدوي (يرتبط بملف المريض إن وُجد) ———————— */
export function ManualBooking({ cfg, prefill, onClose }: { cfg: Settings; prefill?: { name: string; phone: string; code?: string; date?: string }; onClose: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState(prefill?.name ?? "");
  const [phone, setPhone] = useState(prefill?.phone ?? "");
  const [service, setService] = useState<"ruqyah" | "hijama">("ruqyah");
  const [date, setDate] = useState(prefill?.date ?? "");
  const [start, setStart] = useState<number | null>(null);
  const pc: PublicConfig = cfg;
  const m = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/raqi/appointments", { patientName: name, phone, gender: "male", service, date, startMin: start, symptoms: [], notes: "", patientCode: prefill?.code })).json(),
    onSuccess: () => { toast({ title: "تم الحجز" }); invalidateAppts(); onClose(); },
    onError: (e: Error) => { toast({ title: errText(e), variant: "destructive" }); setStart(null); invalidateAppts(); },
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto" dir="rtl">
        <DialogHeader><DialogTitle>{prefill?.code ? `حجز موعد لـ ${prefill.name}` : "حجز يدوي"}</DialogTitle></DialogHeader>
        {prefill?.date && <p className="flex items-center gap-1.5 text-xs text-gold"><CalendarClock className="h-4 w-4" />موعد المتابعة المقترح: {fmtDate(prefill.date)}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label>الاسم</Label><Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" data-testid="input-manual-name" disabled={!!prefill?.code} /></div>
          <div><Label>الهاتف</Label><Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 text-left" data-testid="input-manual-phone" /></div>
        </div>
        <div className="flex gap-2">
          {(["ruqyah", "hijama"] as const).map((s) => <Button key={s} size="sm" variant={service === s ? "default" : "outline"} onClick={() => { setService(s); setStart(null); }}>{SERVICE_NAMES[s]}</Button>)}
        </div>
        <SlotPicker cfg={pc} service={service} date={date} start={start} onDate={setDate} onStart={setStart} />
        <div className="flex justify-end"><Button disabled={name.trim().length < 2 || phone.length < 6 || !date || start === null || m.isPending} onClick={() => m.mutate()} data-testid="button-manual-confirm">تأكيد الحجز</Button></div>
      </DialogContent>
    </Dialog>
  );
}

export { UserRound };
