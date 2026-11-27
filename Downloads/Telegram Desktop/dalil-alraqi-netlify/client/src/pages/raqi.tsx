import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  BookOpen, CalendarCheck, CalendarPlus, Check, ClipboardList, Copy, Lock, MessageCircle,
  Save, Settings as SettingsIcon, Stethoscope, Trash2, X, PlayCircle, RotateCcw, ChevronLeft, ChevronRight,
  LogOut, Link2, Smartphone, UserRound, Loader2, FolderOpen, Receipt, CalendarClock, ImageUp, NotebookPen, Download, Upload, Leaf, Moon, UserCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient, setRaqiToken } from "@/lib/queryClient";
import { patchSession, useSession } from "@/lib/session";
import { RemedyCard, RX_NOTE } from "@/components/premium";
import { REMEDY_LIST, CASE_REMEDIES } from "@/data/premium";
import { DreamsTool, OwnerAdmin, RemediesLibrary } from "@/pages/raqi-extra";
import { Disclaimer, DuaCard, SlotPicker, SymptomPicker, VerseSetView } from "@/components/shared";
import { ProgramPicker, ProgramView, WaPreview, SendCaseDialog } from "@/components/programs";
import { programsFor } from "@/data/programs";
import {
  CATEGORIES, CATEGORY_BY_ID, GENERAL_PROGRAM, GROUPS, SYMPTOM_BY_ID, diagnose, assess, toArabicDigits, type GroupId,
} from "@/data/kb";
import {
  SERVICE_NAMES, buildMessage, patientUrl, fmtDate, fmtTime, symptomTexts, videoFor, waLink, ymd, DAY_NAMES, type PublicConfig,
} from "@/lib/ruqyah";
import type { Appointment, CaseRecord, Settings, Plan } from "@shared/schema";
import { cn } from "@/lib/utils";
import { Files, ManualBooking, SessionDialog, StatusBadge, errText } from "@/pages/raqi-files";
import { DiagnosisMethod, HabashiLibrary, HabashiSets, habashiFor, METHOD, METHOD_SOURCES, type Intake } from "@/components/habashi";

type Patient = { name: string; phone: string; symptoms: string[]; appointmentId: number | null; notes?: string; patientCode?: string | null; cats?: string[] };
type Appt = Appointment & { patientCode?: string | null };

function logout(forget: boolean) {
  apiRequest("POST", "/api/raqi/logout", { forget }).catch(() => {});
  setRaqiToken("");
  queryClient.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/raqi") });
  patchSession({ raqi: false, token: null });
  window.location.hash = "#/";
}

export default function Panel() {
  const [tab, setTab] = useState("appointments");
  const [patient, setPatient] = useState<Patient>({ name: "", phone: "", symptoms: [], appointmentId: null });
  const [wsKey, setWsKey] = useState(0);
  const [fileCode, setFileCode] = useState<string | null>(null);
  const { data: sess } = useSession();
  const owner = sess?.role !== "raqi";
  const openFile = (code: string) => { setFileCode(code); setTab("files"); window.scrollTo({ top: 0 }); };
  const openCase = (p: Patient) => { setPatient(p); setWsKey((k) => k + 1); setTab("diagnose"); window.scrollTo({ top: 0 }); };
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="no-print mb-6 flex h-auto w-full flex-wrap justify-start gap-1 bg-secondary p-1">
          <TabsTrigger value="appointments" data-testid="tab-appointments"><CalendarCheck className="ml-1.5 h-4 w-4" />المواعيد</TabsTrigger>
          <TabsTrigger value="files" data-testid="tab-files"><FolderOpen className="ml-1.5 h-4 w-4" />الملفات</TabsTrigger>
          <TabsTrigger value="diagnose" data-testid="tab-diagnose"><Stethoscope className="ml-1.5 h-4 w-4" />التشخيص والعلاج</TabsTrigger>
          <TabsTrigger value="cases" data-testid="tab-cases"><ClipboardList className="ml-1.5 h-4 w-4" />سجل الحالات</TabsTrigger>
          <TabsTrigger value="library" data-testid="tab-library"><BookOpen className="ml-1.5 h-4 w-4" />دليل الحالات</TabsTrigger>
          <TabsTrigger value="remedies" data-testid="tab-remedies"><Leaf className="ml-1.5 h-4 w-4" />الوصفات</TabsTrigger>
          <TabsTrigger value="dreams" data-testid="tab-dreams"><Moon className="ml-1.5 h-4 w-4" />المنامات</TabsTrigger>
          {owner && <TabsTrigger value="admin" data-testid="tab-admin"><UserCog className="ml-1.5 h-4 w-4" />الرقاة والصلاحيات</TabsTrigger>}
          {owner && <TabsTrigger value="settings" data-testid="tab-settings"><SettingsIcon className="ml-1.5 h-4 w-4" />الإعدادات</TabsTrigger>}
        </TabsList>
        <div className="no-print -mt-3 mb-5 flex justify-end">
          {sess?.name && <span className="ml-3 self-center text-xs text-muted-foreground" data-testid="text-who">{owner ? "المالك" : "راقٍ"}: {sess.name}</span>}
          <Button size="sm" variant="ghost" onClick={() => logout(false)} data-testid="button-logout"><LogOut className="ml-1 h-4 w-4" />خروج مؤقت</Button>
        </div>
        <TabsContent value="appointments"><Appointments onOpen={openCase} onFile={openFile} /></TabsContent>
        <TabsContent value="files"><Files openCode={fileCode} onOpened={() => setFileCode(null)} onDiagnose={(p) => openCase({ name: p.name, phone: p.phone, symptoms: [], appointmentId: null, patientCode: p.code })} /></TabsContent>
        <TabsContent value="diagnose" forceMount className="data-[state=inactive]:hidden"><Workspace key={wsKey} initial={patient} onReset={() => openCase({ name: "", phone: "", symptoms: [], appointmentId: null })} /></TabsContent>
        <TabsContent value="cases"><Cases onOpen={openCase} /></TabsContent>
        <TabsContent value="library"><Library /></TabsContent>
        <TabsContent value="remedies"><RemediesLibrary /></TabsContent>
        <TabsContent value="dreams"><DreamsTool onOpenCats={(cats) => openCase({ name: "", phone: "", symptoms: [], appointmentId: null, cats })} /></TabsContent>
        {owner && <TabsContent value="admin"><OwnerAdmin /></TabsContent>}
        {owner && <TabsContent value="settings"><SettingsForm /></TabsContent>}
      </Tabs>
    </div>
  );
}

/* ———————————————— المواعيد ———————————————— */
const PAY_TXT: Record<string, string> = { claimed: "يقول إنه دفع", exempt: "لم يدفع مسبقاً", verified: "مدفوع", waived: "معفى من الدفع" };
const invalidateBook = () => {
  queryClient.invalidateQueries({ queryKey: ["/api/raqi/appointments"] });
  queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/public/booked") || String(q.queryKey[0]).startsWith("/api/raqi/patients") });
};

function Appointments({ onOpen, onFile }: { onOpen: (p: Patient) => void; onFile: (code: string) => void }) {
  const { toast } = useToast();
  const { data: list, isLoading } = useQuery<Appt[]>({ queryKey: ["/api/raqi/appointments"], refetchInterval: 30000, staleTime: 0 });
  const { data: cfg } = useQuery<Settings>({ queryKey: ["/api/raqi/settings"] });
  const { data: fus } = useQuery<{ sessionId: number; date: string; kind: string; name: string; phone: string; code: string }[]>({ queryKey: ["/api/raqi/followups"], staleTime: 0 });
  const [filter, setFilter] = useState<"upcoming" | "today" | "all">("upcoming");
  const [manual, setManual] = useState<{ name: string; phone: string; code?: string; date?: string } | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const today = ymd(new Date());
  const cc = cfg?.countryCode ?? "963";

  const status = useMutation({
    mutationFn: async ({ id, s, payment }: { id: number; s: string; payment?: string }) => (await apiRequest("PATCH", `/api/raqi/appointments/${id}`, { status: s, payment })).json(),
    onSuccess: invalidateBook,
    onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  const del = useMutation({ mutationFn: async (id: number) => apiRequest("DELETE", `/api/raqi/appointments/${id}`), onSuccess: invalidateBook });
  const showReceipt = async (id: number) => {
    const r = await (await apiRequest("GET", `/api/raqi/appointments/${id}/receipt`)).json();
    setReceipt(r.receipt || "");
  };

  const pending = (list ?? []).filter((a) => a.status === "pending").sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin);
  const rows = useMemo(() => {
    const l = (list ?? []).filter((a) => a.status !== "pending");
    const f = filter === "today" ? l.filter((a) => a.date === today) : filter === "upcoming" ? l.filter((a) => a.date >= today && a.status === "booked") : l;
    return f.sort((a, b) => (filter === "all" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || a.startMin - b.startMin);
  }, [list, filter, today]);
  const todayCount = (list ?? []).filter((a) => a.date === today && a.status === "booked").length;
  const upcoming = (list ?? []).filter((a) => a.date >= today && a.status === "booked").length;
  const fuSoon = (fus ?? []).filter((f) => f.date <= ymd(new Date(Date.now() + 7 * 864e5)));
  const when = (a: Appt) => `يوم ${fmtDate(a.date)} الساعة ${fmtTime(a.startMin)}`;
  const raqi = cfg?.raqiName ?? "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">المواعيد</h2>
          <p className="text-sm text-muted-foreground">اليوم: {toArabicDigits(todayCount)} موعد · القادمة: {toArabicDigits(upcoming)}{pending.length ? ` · بانتظار الموافقة: ${toArabicDigits(pending.length)}` : ""}</p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setManual({ name: "", phone: "" })} data-testid="button-manual-booking"><CalendarPlus className="ml-1 h-4 w-4" />حجز يدوي</Button>
      </div>

      {pending.length > 0 && (
        <section className="rounded-2xl border border-[hsl(var(--gold)/0.45)] bg-[hsl(var(--gold)/0.06)] p-4" data-testid="section-pending">
          <h3 className="mb-3 flex items-center gap-2 font-semibold"><Receipt className="h-4 w-4 text-gold" />طلبات بانتظار الموافقة</h3>
          <ul className="space-y-2">
            {pending.map((a) => {
              const okMsg = `السلام عليكم ${a.patientName}، تم تأكيد حجزكم لـ${SERVICE_NAMES[a.service]} ${when(a)}. يُرجى الحضور على وضوء وإحضار قنينة ماء وزيت زيتون.\n— ${raqi}`;
              const noMsg = `السلام عليكم ${a.patientName}، نعتذر عن تأكيد حجزكم ${when(a)}${a.payment === "claimed" ? " لعدم وصول الدفعة" : ""}. يمكنكم التواصل معنا لترتيب موعد آخر.\n— ${raqi}`;
              return (
                <li key={a.id} className="rounded-xl border border-card-border bg-card p-4" data-testid={`pending-${a.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{a.patientName}</span><span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{SERVICE_NAMES[a.service]}</span><span className="text-xs text-muted-foreground">{fmtDate(a.date)} · {fmtTime(a.startMin)}</span></div>
                      <div className="mt-1.5 text-sm">
                        <span className={cn("font-medium", a.payment === "claimed" ? "text-primary" : "text-gold")}>{PAY_TXT[a.payment] ?? "—"}</span>
                        {a.price ? <span className="text-muted-foreground"> · المبلغ {toArabicDigits(a.price)} {cfg?.payment.currency}</span> : null}
                        {a.payRef && <span className="text-muted-foreground"> · رقم العملية <span className="font-mono" dir="ltr">{a.payRef}</span></span>}
                      </div>
                      {a.payNote && <p className="mt-1 text-sm text-muted-foreground">السبب: {a.payNote}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(a as Appt & { hasReceipt?: boolean }).hasReceipt && <Button size="sm" variant="outline" onClick={() => showReceipt(a.id)} data-testid={`button-receipt-${a.id}`}><ImageUp className="ml-1 h-4 w-4" />الإيصال</Button>}
                      <Button size="sm" onClick={() => status.mutate({ id: a.id, s: "booked", payment: a.payment === "claimed" ? "verified" : "waived" }, { onSuccess: () => window.open(waLink(a.phone, cc, okMsg), "_blank", "noopener,noreferrer") })} data-testid={`button-approve-${a.id}`}><Check className="ml-1 h-4 w-4" />تأكيد{a.payment === "exempt" ? " وإعفاء" : ""}</Button>
                      <Button size="sm" variant="outline" onClick={() => status.mutate({ id: a.id, s: "rejected" }, { onSuccess: () => window.open(waLink(a.phone, cc, noMsg), "_blank", "noopener,noreferrer") })} data-testid={`button-reject-${a.id}`}><X className="ml-1 h-4 w-4" />رفض</Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">الوقت محجوز مؤقتاً للطلب حتى تؤكده أو ترفضه. عند الضغط تُفتح رسالة واتساب جاهزة للمريض.</p>
        </section>
      )}

      {fuSoon.length > 0 && (
        <section className="rounded-2xl border border-card-border bg-card p-4" data-testid="section-followups">
          <h3 className="mb-2 flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4 text-gold" />المتابعات المستحقة هذا الأسبوع</h3>
          <ul className="divide-y divide-border">
            {fuSoon.map((f) => (
              <li key={f.sessionId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span><span className="font-medium">{f.name}</span> <span className={cn("text-xs", f.date < today ? "text-destructive" : "text-muted-foreground")}>{f.date < today ? "متأخرة · " : ""}{fmtDate(f.date)} · بعد {f.kind}</span></span>
                <span className="flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => onFile(f.code)}>الملف</Button>
                  <Button size="sm" variant="outline" onClick={() => setManual({ name: f.name, phone: f.phone, code: f.code, date: f.date })}><CalendarPlus className="ml-1 h-4 w-4" />حجز</Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {(["upcoming", "today", "all"] as const).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)} data-testid={`filter-${f}`}>{f === "upcoming" ? "القادمة" : f === "today" ? "اليوم" : "الكل"}</Button>
        ))}
      </div>

      {isLoading ? <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div> : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">لا توجد مواعيد في هذا العرض. شارك صفحة «حجز موعد» مع المرضى ليحجزوا بأنفسهم.</div>
      ) : (
        <ul className="space-y-2">
          {rows.map((a) => {
            const sy: string[] = JSON.parse(a.symptoms || "[]");
            const top = diagnose(sy).slice(0, 2);
            const reminder = `السلام عليكم ${a.patientName}، نذكّركم بموعد ${SERVICE_NAMES[a.service]} ${when(a)}. يُرجى الحضور على وضوء وإحضار قنينة ماء وزيت زيتون.\n— ${raqi}`;
            return (
              <li key={a.id} data-testid={`row-appointment-${a.id}`} className={cn("card-soft grid gap-3 rounded-xl border border-card-border bg-card p-4 md:grid-cols-[130px_1fr_auto] md:items-center", ["cancelled", "rejected"].includes(a.status) && "opacity-60")}>
                <div>
                  <div className="font-semibold">{fmtTime(a.startMin)}</div>
                  <div className="text-xs text-muted-foreground">{fmtDate(a.date)}</div>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold" data-testid={`text-patient-${a.id}`}>{a.patientName}</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{SERVICE_NAMES[a.service]}</span>
                    {a.status !== "booked" && <StatusBadge s={a.status} />}
                    {a.payment && PAY_TXT[a.payment] && <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">{PAY_TXT[a.payment]}</span>}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground" dir="ltr" style={{ textAlign: "right" }}>{a.phone}{a.age ? ` · ${a.age}` : ""}</div>
                  {sy.length > 0 && <div className="mt-1.5 text-xs text-muted-foreground">{toArabicDigits(sy.length)} عرض · المرجّح: {top.map((t) => CATEGORY_BY_ID[t.id]?.name).join("، ")}</div>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" onClick={() => onOpen({ name: a.patientName, phone: a.phone, symptoms: sy, appointmentId: a.id, notes: a.notes, patientCode: a.patientCode })} data-testid={`button-open-${a.id}`}><Stethoscope className="ml-1 h-4 w-4" />التشخيص</Button>
                  {a.patientCode && <Button size="sm" variant="outline" onClick={() => onFile(a.patientCode!)} data-testid={`button-file-${a.id}`}><FolderOpen className="ml-1 h-4 w-4" />الملف</Button>}
                  <Button size="sm" variant="outline" asChild><a href={waLink(a.phone, cc, reminder)} target="_blank" rel="noopener noreferrer" data-testid={`button-remind-${a.id}`}><MessageCircle className="ml-1 h-4 w-4" />تذكير</a></Button>
                  {a.status === "booked" && <Button size="icon" variant="ghost" title="تمت الجلسة" onClick={() => status.mutate({ id: a.id, s: "done" })} data-testid={`button-done-${a.id}`}><Check className="h-4 w-4" /></Button>}
                  {a.status === "booked" && <Button size="icon" variant="ghost" title="إلغاء الموعد" onClick={() => status.mutate({ id: a.id, s: "cancelled" })} data-testid={`button-cancel-${a.id}`}><X className="h-4 w-4" /></Button>}
                  {a.status !== "booked" && <Button size="icon" variant="ghost" title="حذف" onClick={() => confirm("حذف الموعد نهائياً؟") && del.mutate(a.id)} data-testid={`button-delete-${a.id}`}><Trash2 className="h-4 w-4" /></Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {manual && cfg && <ManualBooking cfg={cfg} prefill={manual.name ? manual : undefined} onClose={() => setManual(null)} />}
      <Dialog open={receipt !== null} onOpenChange={(o) => !o && setReceipt(null)}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader><DialogTitle>إيصال الدفع</DialogTitle></DialogHeader>
          {receipt ? <img src={receipt} alt="إيصال الدفع" className="max-h-[70vh] w-full rounded-lg object-contain" /> : <p className="text-sm text-muted-foreground">لا يوجد إيصال</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ———————————————— التشخيص ———————————————— */
function Workspace({ initial, onReset }: { initial: Patient; onReset: () => void }) {
  const { toast } = useToast();
  const { data: settings } = useQuery<Settings>({ queryKey: ["/api/raqi/settings"] });
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [symptoms, setSymptoms] = useState<string[]>(initial.symptoms);
  const scores = useMemo(() => diagnose(symptoms), [symptoms]);
  const quality = useMemo(() => assess(symptoms), [symptoms]);
  const [selected, setSelected] = useState<string[]>(initial.cats ?? []);
  const [touched, setTouched] = useState(!!initial.cats?.length);
  const [remedySel, setRemedySel] = useState<string[]>([]);
  const { data: sess } = useSession();
  const raqiName = sess?.name || settings?.raqiName || "";
  const [includeRefs, setIncludeRefs] = useState(true);
  const [includeDuas, setIncludeDuas] = useState(true);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [msgEdited, setMsgEdited] = useState(false);
  const [progSel, setProgSel] = useState<Record<string, string>>({});
  const [code, setCode] = useState<string | null>(initial.patientCode ?? null);
  const [intake, setIntake] = useState<Intake>({});
  const [showMethod, setShowMethod] = useState(false);
  const [logSession, setLogSession] = useState(false);

  // auto-select strongest directions until the raqi changes the selection manually
  useEffect(() => {
    if (touched) return;
    const strong = scores.filter((s) => s.level === "قوي").slice(0, 3).map((s) => s.id);
    setSelected(strong.length ? strong : scores.slice(0, 1).map((s) => s.id));
  }, [scores, touched]);

  const generated = useMemo(() => buildMessage({
    patientName: name, categories: selected, programs: progSel, includeVerseRefs: includeRefs, includeDuas,
    raqiName, remedies: remedySel, videos: settings?.videos ?? {}, generalVideo: settings?.generalVideo ?? "", extraNote: note,
    patientLink: code ? { code, url: patientUrl(settings?.publicUrl ?? "", code) } : null,
  }), [name, selected, progSel, includeRefs, includeDuas, settings, note, code, remedySel, raqiName]);
  useEffect(() => { if (!msgEdited) setMessage(generated); }, [generated, msgEdited]);

  const cats = selected.map((id) => CATEGORY_BY_ID[id]).filter(Boolean);
  const verseKeys = ["general", ...Array.from(new Set(cats.flatMap((c) => c.verseSets)))];
  const duaIds = Array.from(new Set(cats.flatMap((c) => c.duas)));

  const saveCase = useMutation({
    mutationFn: async (pc?: string | null) => (await apiRequest("POST", "/api/raqi/cases", {
      appointmentId: initial.appointmentId, patientName: name || "بدون اسم", phone, symptoms: JSON.stringify(symptoms), categories: JSON.stringify(selected), message,
      patientCode: pc ?? code,
    })).json(),
    onSuccess: () => { toast({ title: "تم حفظ الحالة في السجل" }); queryClient.invalidateQueries({ queryKey: ["/api/raqi/cases"] }); },
  });

  // حفظ الخطة في صفحة المريض الخاصة (ينشئ الصفحة إن لم تكن موجودة)
  const plan = (): Plan => ({
    categories: selected,
    programs: Object.fromEntries(selected.map((id) => [id, progSel[id] ?? "own"])),
    videos: selected.map((id) => ({ label: CATEGORY_BY_ID[id]?.videoLabel ?? "", url: videoFor(id, settings?.videos ?? {}) })).filter((v) => v.url),
    note, includeDuas, remedies: remedySel,
  });
  const savePage = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/raqi/patients/plan", {
      appointmentId: initial.appointmentId ?? undefined, code: code ?? undefined, name: name.trim() || "مريض", phone, plan: plan(),
    })).json() as Promise<{ code: string }>,
    onSuccess: (r) => { setCode(r.code); queryClient.invalidateQueries({ queryKey: ["/api/raqi/appointments"] }); },
    onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  const pageUrl = code ? patientUrl(settings?.publicUrl ?? "", code) : "";

  // إرسال: نحفظ الصفحة أولًا ثم نفتح واتساب برسالة فيها الرابط
  const sendWa = async () => {
    if (!phone) return;
    const w = window.open("about:blank", "_blank");
    try {
      const r = await savePage.mutateAsync();
      const link = { code: r.code, url: patientUrl(settings?.publicUrl ?? "", r.code) };
      const text = !msgEdited
        ? buildMessage({
            patientName: name, categories: selected, programs: progSel, includeVerseRefs: includeRefs, includeDuas,
            raqiName, remedies: remedySel, videos: settings?.videos ?? {}, generalVideo: settings?.generalVideo ?? "", extraNote: note, patientLink: link,
          })
        : message.includes(r.code) ? message : `صفحتك الخاصة: ${link.url}\nرمز الدخول: *${r.code}*\n\n${message}`;
      const url = waLink(phone, cc, text);
      if (w) w.location.href = url; else window.open(url, "_blank", "noopener,noreferrer");
      saveCase.mutate(r.code);
    } catch { w?.close(); }
  };

  const toggleCat = (id: string) => { setTouched(true); setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])); };
  const cc = settings?.countryCode ?? "963";

  return (
    <div className="space-y-8">
      <section className="no-print">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">التشخيص وتحديد اتجاه العلاج</h2>
            <p className="text-sm text-muted-foreground">حدّد الأعراض الظاهرة على المريض، وستظهر الحالات المرجّحة مرتبة بحسب قوة الدلالة.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onReset} data-testid="button-new-case"><RotateCcw className="ml-1 h-4 w-4" />حالة جديدة</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="pname">اسم المريض</Label><Input id="pname" value={name} onChange={(e) => setName(e.target.value)} className="mt-1" data-testid="input-patient-name" /></div>
          <div><Label htmlFor="pphone">رقم الواتساب</Label><Input id="pphone" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 text-left" data-testid="input-patient-phone" /></div>
        </div>
        {initial.notes && <p className="mt-3 rounded-md bg-secondary px-3 py-2 text-sm"><span className="font-medium">ملاحظات المريض: </span>{initial.notes}</p>}
        <div className="mt-4">
          <button type="button" onClick={() => setShowMethod(!showMethod)} className="flex w-full items-center justify-between rounded-xl border border-[hsl(var(--gold)/0.4)] bg-[hsl(var(--gold)/0.06)] px-4 py-3 text-right text-sm" data-testid="button-toggle-method">
            <span className="flex items-center gap-2 font-medium"><NotebookPen className="h-4 w-4 text-gold" />منهج التشخيص والمقابلة (الشيخ خالد الحبشي)</span>
            <span className="text-xs text-muted-foreground">{showMethod ? "إخفاء" : "عرض الخطوات والأسئلة"}</span>
          </button>
          {showMethod && <div className="mt-3"><DiagnosisMethod intake={intake} onIntake={setIntake} /></div>}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="no-print rounded-xl border border-card-border bg-card p-5">
          <h3 className="mb-4 font-semibold">الأعراض <span className="text-sm font-normal text-muted-foreground">({toArabicDigits(symptoms.length)} محدد)</span></h3>
          <SymptomPicker value={symptoms} onChange={setSymptoms} showNotes />
        </section>
        <aside className="no-print lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-xl border border-card-border bg-card p-5">
            <h3 className="font-semibold">الحالات المرجّحة</h3>
            <p className="mb-3 text-xs text-muted-foreground">اختر الاتجاه الذي ستعالج عليه (يمكن اختيار أكثر من حالة)</p>
            {scores.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">ابدأ بتحديد الأعراض لتظهر النتائج</p>
            ) : (
              <ul className="space-y-2" data-testid="list-scores">
                {scores.slice(0, 8).map((s) => {
                  const c = CATEGORY_BY_ID[s.id];
                  const on = selected.includes(s.id);
                  return (
                    <li key={s.id}>
                      <button type="button" onClick={() => toggleCat(s.id)} data-testid={`score-${s.id}`}
                        className={cn("w-full rounded-md border p-2.5 text-right transition-colors", on ? "border-primary bg-primary/[0.06]" : "border-border hover:border-primary/40")}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-sm font-medium">
                            <span className={cn("flex h-4 w-4 items-center justify-center rounded-[4px] border", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{on && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                            {c.name}
                          </span>
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px]", s.level === "قوي" ? "bg-primary text-primary-foreground" : s.level === "متوسط" ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground")}>{s.level}</span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${s.pct}%` }} /></div>
                        <div className="mt-1 text-[11px] text-muted-foreground">{toArabicDigits(s.matched.length)} عرض مطابق · {GROUPS[c.group].name}</div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {symptoms.length > 0 && (
              <div className={cn("mt-4 rounded-xl border p-3 text-xs leading-6", quality.quality === "ضعيفة" ? "border-destructive/30 bg-destructive/[0.05]" : quality.quality === "محدودة" ? "border-[hsl(var(--gold)/0.5)] bg-[hsl(var(--gold)/0.08)]" : "border-primary/30 bg-primary/[0.05]")} data-testid="panel-assess">
                <div className="mb-1 flex items-center justify-between font-semibold"><span>تقييم الدلالة</span><span>القرائن {quality.quality} · {toArabicDigits(quality.specific)} مميزة</span></div>
                {quality.notes.length ? <ul className="list-disc space-y-1 pr-4">{quality.notes.map((n) => <li key={n}>{n}</li>)}</ul> : <p>القرائن متعددة ومميزة، والترجيح معتبر مع بقاء المتابعة أثناء الرقية.</p>}
              </div>
            )}
            <div className="mt-4"><Disclaimer /></div>
          </div>
        </aside>
      </div>

      {cats.length > 0 && (
        <section className="rounded-xl border border-card-border bg-card p-5 sm:p-7" data-testid="section-plan">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">خطة العلاج{name ? ` — ${name}` : ""}</h2>
              <p className="text-sm text-muted-foreground">{cats.map((c) => c.name).join(" + ")}</p>
            </div>
            <div className="no-print flex gap-2">
              <Button variant="outline" size="sm" disabled={savePage.isPending} onClick={async () => { if (!code) { try { await savePage.mutateAsync(); } catch { return; } } setLogSession(true); }} data-testid="button-log-session"><NotebookPen className="ml-1 h-4 w-4" />تسجيل جلسة</Button>
              <Button variant="outline" size="sm" onClick={() => saveCase.mutate(undefined)} disabled={saveCase.isPending} data-testid="button-save-case"><Save className="ml-1 h-4 w-4" />حفظ في السجل</Button>
              <Button size="sm" onClick={() => savePage.mutate(undefined, { onSuccess: () => toast({ title: "تم تحديث صفحة المريض" }) })} disabled={savePage.isPending} data-testid="button-save-page">
                {savePage.isPending ? <Loader2 className="ml-1 h-4 w-4 animate-spin" /> : <UserRound className="ml-1 h-4 w-4" />}{code ? "تحديث صفحة المريض" : "إنشاء صفحة المريض"}
              </Button>
            </div>
          </div>
          {code && (
            <div className="no-print mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/[0.05] px-3 py-2 text-sm" data-testid="patient-page-bar">
              <Link2 className="h-4 w-4 text-primary" />
              <span>صفحة المريض جاهزة · الرمز</span>
              <span className="rounded bg-background px-2 py-0.5 font-mono font-semibold" dir="ltr" data-testid="text-patient-code">{code}</span>
              <button className="text-primary underline-offset-2 hover:underline" onClick={() => { navigator.clipboard?.writeText(pageUrl); toast({ title: "تم نسخ رابط صفحة المريض" }); }} data-testid="button-copy-page">نسخ الرابط</button>
              <a className="text-primary underline-offset-2 hover:underline" href={"#/p/" + code} target="_blank" rel="noopener noreferrer">معاينة</a>
            </div>
          )}
          <Tabs defaultValue="desc">
            <TabsList className="no-print flex h-auto flex-wrap justify-start gap-1 bg-secondary p-1">
              <TabsTrigger value="desc" data-testid="plan-tab-desc">وصف الحالة</TabsTrigger>
              <TabsTrigger value="verses" data-testid="plan-tab-verses">الآيات</TabsTrigger>
              <TabsTrigger value="duas" data-testid="plan-tab-duas">الأدعية</TabsTrigger>
              <TabsTrigger value="program" data-testid="plan-tab-program">البرامج العلاجية</TabsTrigger>
              <TabsTrigger value="rx" data-testid="plan-tab-rx">الوصفات العلاجية</TabsTrigger>
              <TabsTrigger value="whatsapp" data-testid="plan-tab-whatsapp">إرسال واتساب</TabsTrigger>
            </TabsList>

            <TabsContent value="desc" className="mt-5 space-y-4">
              {cats.map((c) => {
                const s = scores.find((x) => x.id === c.id);
                return (
                  <div key={c.id} className="rounded-lg border border-border p-4">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{c.name}</h3>{s && <span className="text-xs text-muted-foreground">ترجيح {s.level}</span>}</div>
                    <p className="mt-2 text-sm leading-7">{c.desc}</p>
                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 text-xs font-semibold text-muted-foreground">أبرز علاماتها في كتب الرقية</div>
                        <ul className="list-inside list-disc space-y-0.5 text-sm">{c.signs.map((x) => <li key={x}>{x}</li>)}</ul>
                      </div>
                      {s && (
                        <div>
                          <div className="mb-1 text-xs font-semibold text-muted-foreground">ما ظهر منها على المريض</div>
                          <ul className="list-inside list-disc space-y-0.5 text-sm text-primary">{s.matched.map((m) => <li key={m}>{SYMPTOM_BY_ID[m].text}</li>)}</ul>
                        </div>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">مدة العلاج المقترحة: {c.duration}</p>
                  </div>
                );
              })}
            </TabsContent>

            <TabsContent value="verses" className="mt-5 space-y-4">
              <p className="text-sm text-muted-foreground">تُقرأ الرقية الأساسية أولاً، ثم آيات الحالة. يُستحب النفث بعد كل مقطع، وتكرار الآيات التي يظهر تأثر المريض عند سماعها.</p>
              {verseKeys.map((k, i) => <VerseSetView key={k} setKey={k} defaultOpen={i !== 0} />)}
              <div className="pt-2">
                <h3 className="mb-1 font-semibold">رقى الشيخ خالد الحبشي المقترحة لهذه الحالة</h3>
                <p className="mb-3 text-xs text-muted-foreground">يبدأ بالرقية العامة ثم آيات الحالة، وينوّع بينها ويكرر ما يتأثر به المريض.</p>
                <HabashiSets ids={habashiFor(selected)} />
              </div>
              <p className="text-xs text-muted-foreground">نص المصحف بالرسم العثماني من مصحف المدينة عبر <a className="underline" href="https://alquran.cloud/api" target="_blank" rel="noopener noreferrer">AlQuran Cloud</a>. آيات الحالات الخاصة (المأكول، المدفون، المعلّق…) من اجتهادات الرقاة وتجاربهم.</p>
            </TabsContent>

            <TabsContent value="duas" className="mt-5 grid gap-3 md:grid-cols-2">
              {duaIds.map((id) => <DuaCard key={id} id={id} />)}
            </TabsContent>

            <TabsContent value="program" className="mt-5 space-y-6">
              {cats.map((c) => (
                <div key={c.id} className="space-y-2.5" data-testid={`plan-program-${c.id}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-semibold">{c.name}</h3><span className="text-xs text-muted-foreground">اختر البرنامج الذي سيُرسل للمريض</span></div>
                  <ProgramPicker catId={c.id} value={progSel[c.id] ?? "own"} onChange={(v) => { setProgSel((m) => ({ ...m, [c.id]: v })); setMsgEdited(false); }} />
                  {(() => { const pr = programsFor(c.id).find((x) => x.id === (progSel[c.id] ?? "own")); return pr ? <ProgramView p={pr} /> : null; })()}
                </div>
              ))}
              <div className="rounded-lg border border-border p-4">
                <h3 className="mb-2 text-sm font-semibold">وصايا عامة لكل الحالات</h3>
                <ol className="list-inside list-decimal space-y-1 text-sm leading-7">{GENERAL_PROGRAM.map((g) => <li key={g}>{g}</li>)}</ol>
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-semibold">فيديوهات الرقية المرفقة</div>
                {cats.map((c) => {
                  const url = videoFor(c.id, settings?.videos ?? {});
                  return url ? <a key={c.id} href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary underline-offset-2 hover:underline"><PlayCircle className="h-4 w-4" />{c.videoLabel}</a> : null;
                })}
              </div>
            </TabsContent>

            <TabsContent value="rx" className="mt-5 space-y-5" data-testid="plan-rx">
              <p className="rounded-lg bg-secondary p-3 text-xs leading-6">{RX_NOTE} اختر ما يناسب المريض، وتُضاف خطواتها إلى قائمة مهامه اليومية ليضع علامة صح على ما أنجزه، وتتابع أنت التزامه من ملفه.</p>
              {cats.map((c) => {
                const ids = CASE_REMEDIES[c.id] ?? [];
                return (
                  <div key={c.id} className="space-y-2.5">
                    <h3 className="font-semibold">{c.name}</h3>
                    {ids.map((id) => REMEDY_LIST.find((r) => r.id === id)).filter(Boolean).map((r) => (
                      <RemedyCard key={r!.id} r={r!} selected={remedySel.includes(r!.id)} onToggle={() => { setRemedySel((x) => (x.includes(r!.id) ? x.filter((i) => i !== r!.id) : [...x, r!.id])); setMsgEdited(false); }} />
                    ))}
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/[0.05] p-3">
                <span className="text-sm">{toArabicDigits(remedySel.length)} وصفة مختارة</span>
                <Button disabled={!phone || !remedySel.length || savePage.isPending} onClick={sendWa} data-testid="button-send-rx">
                  {savePage.isPending ? <Loader2 className="ml-1 h-4 w-4 animate-spin" /> : <MessageCircle className="ml-1 h-4 w-4" />}إرسال الوصفات للمريض
                </Button>
                <Button variant="outline" disabled={!remedySel.length || savePage.isPending} onClick={() => savePage.mutate(undefined, { onSuccess: () => toast({ title: "حُفظت الوصفات في صفحة المريض" }) })} data-testid="button-save-rx">حفظ في صفحة المريض دون إرسال</Button>
                {!phone && <span className="text-xs text-destructive">أدخل رقم واتساب المريض للإرسال.</span>}
              </div>
            </TabsContent>

            <TabsContent value="whatsapp" className="mt-5 space-y-4">
              <div className="flex flex-wrap gap-5">
                <label className="flex items-center gap-2 text-sm"><Switch checked={includeRefs} onCheckedChange={(v) => { setIncludeRefs(v); setMsgEdited(false); }} data-testid="switch-refs" />إرفاق مواضع الآيات</label>
                <label className="flex items-center gap-2 text-sm"><Switch checked={includeDuas} onCheckedChange={(v) => { setIncludeDuas(v); setMsgEdited(false); }} data-testid="switch-duas" />إرفاق نصوص الأدعية</label>
              </div>
              <div>
                <Label htmlFor="note">ملاحظة خاصة للمريض (اختياري)</Label>
                <Textarea id="note" rows={2} value={note} onChange={(e) => { setNote(e.target.value); setMsgEdited(false); }} className="mt-1" data-testid="input-note" />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <Label htmlFor="msg">نص الرسالة (قابل للتعديل)</Label>
                  {msgEdited && <button className="text-xs text-primary" onClick={() => setMsgEdited(false)}>إعادة توليد الرسالة</button>}
                </div>
                <Textarea id="msg" dir="rtl" rows={14} value={message} onChange={(e) => { setMessage(e.target.value); setMsgEdited(true); }} className="text-right font-sans text-sm leading-7" data-testid="input-message" />
                <p className="mt-1 text-xs text-muted-foreground">{toArabicDigits(message.length)} حرف</p>
              </div>
              <div>
                <div className="mb-1 text-sm font-medium">المعاينة في واتساب</div>
                <div className="max-h-[420px] overflow-y-auto rounded-xl"><WaPreview text={message} /></div>
              </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button disabled={!phone || savePage.isPending} onClick={sendWa} data-testid="button-send-wa">
                  {savePage.isPending ? <Loader2 className="ml-1 h-4 w-4 animate-spin" /> : <MessageCircle className="ml-1 h-4 w-4" />}إرسال عبر واتساب
                </Button>
                <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(message); toast({ title: "تم نسخ الرسالة" }); }} data-testid="button-copy"><Copy className="ml-1 h-4 w-4" />نسخ النص</Button>
              </div>
              {!phone && <p className="text-xs text-destructive">أدخل رقم واتساب المريض في الأعلى لتفعيل الإرسال.</p>}
              <p className="text-xs text-muted-foreground">عند الإرسال تُحفظ الخطة في صفحة المريض الخاصة، ويُضاف رابطها ورمزها إلى الرسالة ليفتح البرنامج ويستمع للرقية من التطبيق.</p>
            </TabsContent>
          </Tabs>
        </section>
      )}
      {logSession && code && <SessionDialog code={code} session={null} defaults={{ categories: selected, intake }} onClose={() => setLogSession(false)} />}
    </div>
  );
}

/* ———————————————— السجل ———————————————— */
function Cases({ onOpen }: { onOpen: (p: Patient) => void }) {
  const { data, isLoading } = useQuery<CaseRecord[]>({ queryKey: ["/api/raqi/cases"], staleTime: 0 });
  const { data: settings } = useQuery<Settings>({ queryKey: ["/api/raqi/settings"] });
  const del = useMutation({ mutationFn: async (id: number) => apiRequest("DELETE", `/api/raqi/cases/${id}`), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/raqi/cases"] }) });
  if (isLoading) return <Skeleton className="h-40" />;
  if (!data?.length) return <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">لا توجد حالات محفوظة بعد. احفظ الحالة من شاشة التشخيص أو عند إرسال الواتساب.</div>;
  return (
    <ul className="space-y-2">
      {data.map((c) => {
        const cats: string[] = JSON.parse(c.categories || "[]");
        const sy: string[] = JSON.parse(c.symptoms || "[]");
        return (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-card-border bg-card p-4" data-testid={`row-case-${c.id}`}>
            <div className="min-w-0">
              <div className="font-semibold">{c.patientName}</div>
              <div className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("ar-SY", { dateStyle: "medium", timeStyle: "short" }).format(new Date(c.createdAt))} · {cats.map((x) => CATEGORY_BY_ID[x]?.name).join("، ")}</div>
              <div className="mt-1 text-xs text-muted-foreground">{symptomTexts(sy).slice(0, 3).join("، ")}{sy.length > 3 ? "…" : ""}</div>
            </div>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => onOpen({ name: c.patientName, phone: c.phone, symptoms: sy, appointmentId: c.appointmentId })}>فتح</Button>
              {c.phone && <Button size="sm" variant="outline" asChild><a href={waLink(c.phone, settings?.countryCode ?? "963", c.message)} target="_blank" rel="noopener noreferrer"><MessageCircle className="ml-1 h-4 w-4" />إعادة إرسال</a></Button>}
              <Button size="icon" variant="ghost" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ———————————————— دليل الحالات ———————————————— */
function Library() {
  const [active, setActive] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<GroupId | "all">("all");
  const groups = Object.keys(GROUPS) as GroupId[];
  const q = query.trim();
  const filtered = CATEGORIES.filter((c) => (group === "all" || c.group === group) && (!q || c.name.includes(q) || c.desc.includes(q) || c.signs.some((s) => s.includes(q))));

  const [section, setSection] = useState<"cases" | "habashi" | "method">("cases");
  if (active) return <CaseGuide id={active} onBack={() => { setActive(null); window.scrollTo({ top: 0 }); }} />;
  const sw = (
    <div className="flex flex-wrap gap-1.5 rounded-xl bg-secondary p-1">
      {([["cases", "الحالات والبرامج"], ["habashi", "رقى الشيخ خالد الحبشي"], ["method", "منهج التشخيص"]] as const).map(([k, l]) => (
        <button key={k} onClick={() => setSection(k)} data-testid={`lib-section-${k}`} className={cn("rounded-lg px-3 py-1.5 text-sm transition-colors", section === k ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground")}>{l}</button>
      ))}
    </div>
  );
  if (section === "habashi") return <div className="space-y-5">{sw}<HabashiLibrary /></div>;
  if (section === "method") return (
    <div className="space-y-5">{sw}
      <DiagnosisMethod />
      <div className="rounded-xl border border-card-border bg-card p-5 text-sm leading-7">
        <h3 className="mb-2 font-semibold">قواعد يؤكد عليها الشيخ في التوصيف</h3>
        <ul className="list-disc space-y-1 pr-5">
          <li>لا يُجزم بنوع الإصابة من عرض واحد أو منام أو ردة فعل واحدة؛ القرائن تُجمع وتُوزن.</li>
          <li>كثير من الأعراض مشتركة بين العين والسحر والمس والأمراض العضوية والنفسية، فلا يُغني الراقي عن الطبيب.</li>
          <li>لا يُتهم أحد بالعين أو السحر بلا بيّنة، ولا يُخبر المريض بما يفرّق بينه وبين أهله.</li>
          <li>يُعاد التقييم بعد كل جلسة، ويُغيَّر البرنامج إن لم يظهر أثر بعد مدة كافية.</li>
        </ul>
      </div>
      <p className="text-xs text-muted-foreground">خطوات المنهج: {toArabicDigits(METHOD.length)} · المصادر: {METHOD_SOURCES.map((m) => m.t).join("، ")}</p>
    </div>
  );

  return (
    <div className="space-y-5">
      {sw}
      <div>
        <h2 className="text-lg font-bold">دليل الحالات</h2>
        <p className="text-sm text-muted-foreground">{toArabicDigits(CATEGORIES.length)} حالة مصنفة، لكل حالة علاماتها وآياتها وأدعيتها وأكثر من برنامج علاجي، مع إرسالها للمريض مرتبة عبر واتساب.</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input placeholder="ابحث باسم الحالة أو عرض…" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:max-w-xs" data-testid="input-lib-search" />
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant={group === "all" ? "default" : "outline"} onClick={() => setGroup("all")}>الكل</Button>
          {groups.map((g) => <Button key={g} size="sm" variant={group === g ? "default" : "outline"} onClick={() => setGroup(g)} data-testid={`lib-group-${g}`}>{GROUPS[g].name}</Button>)}
        </div>
      </div>
      {groups.filter((g) => group === "all" || g === group).map((g) => {
        const items = filtered.filter((c) => c.group === g);
        if (!items.length) return null;
        return (
          <section key={g}>
            <div className="mb-2 flex items-baseline gap-2"><h3 className="font-semibold">{GROUPS[g].name}</h3><span className="text-xs text-muted-foreground">{GROUPS[g].hint} · {toArabicDigits(items.length)}</span></div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((c) => (
                <button key={c.id} onClick={() => { setActive(c.id); window.scrollTo({ top: 0 }); }} data-testid={`lib-${c.id}`}
                  className="group flex flex-col rounded-lg border border-card-border bg-card p-4 text-right transition-colors hover:border-primary/50">
                  <span className="flex items-center justify-between gap-2"><span className="font-semibold">{c.name}</span><ChevronLeft className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5" /></span>
                  <span className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{c.desc}</span>
                  <span className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">{toArabicDigits(programsFor(c.id).length)} برامج</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5">{toArabicDigits(c.signs.length)} علامات</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5">{c.duration}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {!filtered.length && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">لا توجد حالة مطابقة للبحث</p>}
      <p className="text-xs leading-6 text-muted-foreground">مراجع التصنيف: «الصارم البتار في التصدي للسحرة الأشرار» و«وقاية الإنسان من الجن والشيطان» لوحيد عبد السلام بالي، و«فتح الحق المبين» لعبد الله الطيار، و«الرقية الشرعية من الكتاب والسنة» لسعيد بن وهف القحطاني، وفتاوى ابن باز وإسلام ويب والإسلام سؤال وجواب، مع تجارب الرقاة المعاصرين.</p>
    </div>
  );
}

function CaseGuide({ id, onBack }: { id: string; onBack: () => void }) {
  const c = CATEGORY_BY_ID[id];
  const progs = programsFor(id);
  const [pid, setPid] = useState(progs[0].id);
  const [tab, setTab] = useState("programs");
  const [send, setSend] = useState(false);
  const p = progs.find((x) => x.id === pid) ?? progs[0];
  const weighted = Object.values(SYMPTOM_BY_ID).filter((s) => (s.w[id] ?? 0) > 0).sort((a, b) => (b.w[id] ?? 0) - (a.w[id] ?? 0));
  return (
    <div className="space-y-5" data-testid={`case-guide-${id}`}>
      <Button variant="ghost" size="sm" onClick={onBack} data-testid="button-lib-back"><ChevronRight className="ml-1 h-4 w-4" />كل الحالات</Button>
      <header className="rounded-xl border border-card-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">{GROUPS[c.group].name}</div>
            <h2 className="text-xl font-bold">{c.name}</h2>
          </div>
          <Button onClick={() => setSend(true)} data-testid="button-lib-send"><MessageCircle className="ml-1 h-4 w-4" />إرسال للمريض</Button>
        </div>
        <p className="mt-3 text-sm leading-7">{c.desc}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-primary">المدة المقترحة: {c.duration}</span>
          <a href={c.video} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 hover:underline"><PlayCircle className="h-3.5 w-3.5" />{c.videoLabel}</a>
        </div>
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-secondary p-1">
          <TabsTrigger value="programs" data-testid="lib-tab-programs">البرامج العلاجية ({toArabicDigits(progs.length)})</TabsTrigger>
          <TabsTrigger value="signs" data-testid="lib-tab-signs">العلامات والأعراض</TabsTrigger>
          <TabsTrigger value="verses" data-testid="lib-tab-verses">الآيات</TabsTrigger>
          <TabsTrigger value="duas" data-testid="lib-tab-duas">الأدعية</TabsTrigger>
        </TabsList>

        <TabsContent value="programs" className="mt-4 space-y-3">
          <p className="text-sm text-muted-foreground">اختر البرنامج المناسب لحال المريض، ويمكن إرساله مباشرة بزر الإرسال.</p>
          <ProgramPicker catId={id} value={pid} onChange={setPid} />
          <ProgramView p={p} />
          <div className="flex justify-end"><Button variant="outline" onClick={() => setSend(true)} data-testid="button-lib-send-program"><MessageCircle className="ml-1 h-4 w-4" />إرسال هذا البرنامج</Button></div>
        </TabsContent>

        <TabsContent value="signs" className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="mb-2 text-sm font-semibold">العلامات المشهورة في كتب الرقية</h3>
            <ul className="space-y-1.5 text-sm leading-6">{c.signs.map((s) => <li key={s} className="flex gap-2"><Check className="mt-1 h-3.5 w-3.5 shrink-0 text-primary" />{s}</li>)}</ul>
          </div>
          {c.reactions && (
            <div className="rounded-lg border border-border bg-card p-4">
              <h3 className="mb-2 text-sm font-semibold">ما يظهر عادة أثناء الرقية</h3>
              <ul className="space-y-1.5 text-sm leading-6">{c.reactions.map((s) => <li key={s} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/50" />{s}</li>)}</ul>
            </div>
          )}
          <div className={cn("rounded-lg border border-border bg-card p-4", !c.reactions && "md:col-span-1")}>
            <h3 className="mb-2 text-sm font-semibold">الأعراض الدالة عليها في التشخيص <span className="font-normal text-muted-foreground">(القوة)</span></h3>
            <ul className="space-y-1.5 text-sm">{weighted.map((s) => <li key={s.id} className="flex justify-between gap-3"><span>{s.text}</span><span className="shrink-0 gold tracking-tighter">{"●".repeat(s.w[id] ?? 0)}</span></li>)}</ul>
          </div>
        </TabsContent>

        <TabsContent value="verses" className="mt-4 space-y-3">
          {["general", ...c.verseSets].map((k, i) => <VerseSetView key={k} setKey={k} defaultOpen={i !== 0} />)}
        </TabsContent>

        <TabsContent value="duas" className="mt-4 grid gap-3 md:grid-cols-2">
          {c.duas.map((d) => <DuaCard key={d} id={d} />)}
        </TabsContent>
      </Tabs>
      {send && <SendCaseDialog catId={id} initialProgram={pid} onClose={() => setSend(false)} />}
    </div>
  );
}

/* ———————————————— الإعدادات ———————————————— */
function SettingsForm() {
  const { toast } = useToast();
  const { data } = useQuery<Settings>({ queryKey: ["/api/raqi/settings"] });
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => { if (data) setS(data); }, [data]);
  const save = useMutation({
    mutationFn: async (v: Settings) => (await apiRequest("PUT", "/api/raqi/settings", v)).json(),
    onSuccess: (v: Settings) => {
      queryClient.setQueryData(["/api/raqi/settings"], v);
      queryClient.invalidateQueries({ queryKey: ["/api/public/config"] });
      toast({ title: "تم حفظ الإعدادات" });
    },
    onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  if (!s) return <Skeleton className="h-96" />;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  const num = (v: string) => Number(v.replace(/\D/g, "") || 0);
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-card-border bg-card p-5">
        <h3 className="mb-4 font-semibold">بيانات الراقي</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div><Label>الاسم الظاهر للمرضى</Label><Input value={s.raqiName} onChange={(e) => set("raqiName", e.target.value)} className="mt-1" data-testid="input-raqi-name" /></div>
          <div><Label>رقم واتساب الراقي</Label><Input dir="ltr" value={s.raqiPhone} onChange={(e) => set("raqiPhone", e.target.value)} className="mt-1 text-left" data-testid="input-raqi-phone" /></div>
          <div><Label>رمز الدولة الافتراضي</Label><Input dir="ltr" value={s.countryCode} onChange={(e) => set("countryCode", e.target.value.replace(/\D/g, ""))} className="mt-1 text-left" /></div>
          <div><Label>رمز دخول اللوحة</Label><Input dir="ltr" value={s.pin} onChange={(e) => set("pin", e.target.value)} className="mt-1 text-left" data-testid="input-settings-pin" /></div>
        </div>
      </section>
      <section className="rounded-xl border border-card-border bg-card p-5">
        <h3 className="mb-4 font-semibold">أوقات العمل والمواعيد</h3>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {DAY_NAMES.map((d, i) => (
            <Button key={d} size="sm" variant={s.workDays.includes(i) ? "default" : "outline"} onClick={() => set("workDays", s.workDays.includes(i) ? s.workDays.filter((x) => x !== i) : [...s.workDays, i])} data-testid={`day-toggle-${i}`}>{d}</Button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div><Label>من الساعة</Label><Input inputMode="numeric" value={s.startHour} onChange={(e) => set("startHour", num(e.target.value))} className="mt-1" /></div>
          <div><Label>إلى الساعة</Label><Input inputMode="numeric" value={s.endHour} onChange={(e) => set("endHour", num(e.target.value))} className="mt-1" /></div>
          <div><Label>الفاصل بين البدايات (د)</Label><Input inputMode="numeric" value={s.slotStep} onChange={(e) => set("slotStep", num(e.target.value))} className="mt-1" /></div>
          <div><Label>مدة الرقية (د)</Label><Input inputMode="numeric" value={s.durations.ruqyah} onChange={(e) => set("durations", { ...s.durations, ruqyah: num(e.target.value) })} className="mt-1" /></div>
          <div><Label>مدة الحجامة (د)</Label><Input inputMode="numeric" value={s.durations.hijama} onChange={(e) => set("durations", { ...s.durations, hijama: num(e.target.value) })} className="mt-1" /></div>
          <div><Label>أيام الحجز المتاحة</Label><Input inputMode="numeric" value={s.bookingDaysAhead} onChange={(e) => set("bookingDaysAhead", num(e.target.value))} className="mt-1" /></div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">يمنع النظام أي تداخل: لا يمكن حجز وقت يتقاطع مع جلسة أخرى، مع مراعاة اختلاف مدة الرقية عن الحجامة.</p>
      </section>
      <section className="rounded-xl border border-card-border bg-card p-5">
        <h3 className="font-semibold">روابط فيديوهات الرقية لكل حالة</h3>
        <p className="mb-4 text-xs text-muted-foreground">الروابط الافتراضية تفتح بحثاً داخل قناة الغريب الموصلي عن الحالة. ضع رابط الفيديو الذي تعتمده لكل حالة ليُرسل للمريض مباشرة.</p>
        <div className="mb-3"><Label>رابط عام (يُرسل إن لم يوجد رابط خاص)</Label><Input dir="ltr" value={s.generalVideo} onChange={(e) => set("generalVideo", e.target.value)} className="mt-1 text-left" /></div>
        <div className="grid gap-3 md:grid-cols-2">
          {CATEGORIES.map((c) => (
            <div key={c.id}>
              <Label className="text-xs">{c.name}</Label>
              <Input dir="ltr" placeholder={c.video} value={s.videos[c.id] ?? ""} onChange={(e) => set("videos", { ...s.videos, [c.id]: e.target.value })} className="mt-1 text-left text-xs" data-testid={`input-video-${c.id}`} />
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-xl border border-card-border bg-card p-5">
        <h3 className="font-semibold">رابط التطبيق للمرضى</h3>
        <p className="mb-3 text-xs text-muted-foreground">يُبنى عليه رابط صفحة كل مريض في رسائل واتساب.</p>
        <Input dir="ltr" value={s.publicUrl} onChange={(e) => set("publicUrl", e.target.value)} className="text-left text-xs" data-testid="input-public-url" />
      </section>
      <PaymentSection v={s.payment} onChange={(p) => set("payment", p)} />
      <Devices />
      <Backup />
      <div className="flex justify-end"><Button onClick={() => save.mutate(s)} disabled={save.isPending} data-testid="button-save-settings"><Save className="ml-1 h-4 w-4" />حفظ الإعدادات</Button></div>
    </div>
  );
}

/* ———————————————— الدفع عبر شام كاش ———————————————— */
export async function shrinkImage(file: File, max = 900, quality = 0.82): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
    const r = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    let q = quality, out = c.toDataURL("image/jpeg", q);
    while (out.length > 400_000 && q > 0.4) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

function PaymentSection({ v, onChange }: { v: Settings["payment"]; onChange: (p: Settings["payment"]) => void }) {
  const { toast } = useToast();
  const set = <K extends keyof Settings["payment"]>(k: K, x: Settings["payment"][K]) => onChange({ ...v, [k]: x });
  const num = (x: string) => Number(x.replace(/\D/g, "") || 0);
  return (
    <section className="rounded-xl border border-card-border bg-card p-5" data-testid="section-payment">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">الدفع المسبق عبر شام كاش</h3>
          <p className="text-xs text-muted-foreground">عند التفعيل لا يُقبل الحجز حتى يدفع المريض وتؤكد الدفعة، أو يذكر سبب عدم الدفع فتوافق عليه.</p>
        </div>
        <label className="flex items-center gap-2 text-sm"><Switch checked={v.enabled} onCheckedChange={(x) => set("enabled", x)} data-testid="switch-payment" />تفعيل الدفع المسبق</label>
      </div>
      <div className="grid gap-5 md:grid-cols-[200px_1fr]">
        <div>
          <Label>باركود الحساب</Label>
          <label className="mt-1 flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-border bg-background text-xs text-muted-foreground hover:border-primary/50" data-testid="upload-qr">
            {v.qr ? <img src={v.qr} alt="باركود شام كاش" className="h-full w-full object-contain p-2" /> : <><ImageUp className="h-6 w-6" />ارفع صورة الباركود</>}
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              try { set("qr", await shrinkImage(f, 700, 0.9)); } catch { toast({ title: "تعذر قراءة الصورة", variant: "destructive" }); }
            }} />
          </label>
          {v.qr && <button className="mt-1 text-xs text-destructive" onClick={() => set("qr", "")}>إزالة الباركود</button>}
        </div>
        <div className="grid content-start gap-3 sm:grid-cols-2">
          <div><Label>سعر جلسة الرقية</Label><Input inputMode="numeric" value={v.prices.ruqyah || ""} onChange={(e) => set("prices", { ...v.prices, ruqyah: num(e.target.value) })} className="mt-1" data-testid="input-price-ruqyah" /></div>
          <div><Label>سعر جلسة الحجامة</Label><Input inputMode="numeric" value={v.prices.hijama || ""} onChange={(e) => set("prices", { ...v.prices, hijama: num(e.target.value) })} className="mt-1" data-testid="input-price-hijama" /></div>
          <div><Label>العملة</Label><Input value={v.currency} onChange={(e) => set("currency", e.target.value)} className="mt-1" /></div>
          <div><Label>اسم صاحب الحساب</Label><Input value={v.accountName} onChange={(e) => set("accountName", e.target.value)} className="mt-1" /></div>
          <div className="sm:col-span-2"><Label>رقم الحساب أو المحفظة في شام كاش</Label><Input dir="ltr" value={v.accountId} onChange={(e) => set("accountId", e.target.value)} className="mt-1 text-left font-mono" data-testid="input-account-id" /></div>
          <div className="sm:col-span-2"><Label>تعليمات للمريض</Label><Textarea rows={2} value={v.instructions} onChange={(e) => set("instructions", e.target.value)} className="mt-1" /></div>
        </div>
      </div>
    </section>
  );
}

/* ———————————————— الأجهزة الموثوقة ———————————————— */
/* ———————————————— النسخ الاحتياطي ———————————————— */
const TABLE_NAMES: Record<string, string> = { patients: "ملفات المرضى", appointments: "المواعيد", sessions: "الجلسات", progress: "تقييمات المرضى", checkins: "سجل الالتزام", cases: "الحالات المحفوظة" };
function Backup() {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ name: string; data: any } | null>(null);
  const download = async () => {
    setBusy(true);
    try {
      const text = await (await apiRequest("GET", "/api/raqi/backup")).text();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      a.download = `dalil-alraqi-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { toast({ title: errText(e as Error), variant: "destructive" }); }
    setBusy(false);
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data?.app !== "dalil-alraqi" || !data.tables) throw new Error();
      setPending({ name: f.name, data });
    } catch { toast({ title: "الملف ليس نسخة احتياطية من دليل الراقي", variant: "destructive" }); }
  };
  const restore = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await apiRequest("POST", "/api/raqi/restore", pending.data);
      toast({ title: "تمت الاستعادة", description: "ادخل الآن برمزك السري المحفوظ في النسخة" });
      setTimeout(() => location.reload(), 1200);
    } catch (e) { toast({ title: errText(e as Error), variant: "destructive" }); setBusy(false); }
  };
  return (
    <section className="rounded-xl border border-card-border bg-card p-5" data-testid="section-backup">
      <h3 className="font-semibold">النسخ الاحتياطي</h3>
      <p className="mb-4 text-xs text-muted-foreground">نزّل نسخة من كل البيانات (المرضى والمواعيد والجلسات والإعدادات) واحفظها في مكان آمن. الاستعادة تستبدل البيانات الحالية بمحتوى النسخة، وتفيد عند نقل التطبيق إلى استضافة جديدة.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={download} disabled={busy} data-testid="button-backup-download"><Download className="ml-1 h-4 w-4" />تنزيل نسخة احتياطية</Button>
        <label className="inline-flex">
          <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} data-testid="input-backup-file" />
          <span className="inline-flex h-9 cursor-pointer items-center rounded-md border border-border px-4 text-sm font-medium hover:bg-muted"><Upload className="ml-1 h-4 w-4" />استعادة من ملف</span>
        </label>
      </div>
      <Dialog open={!!pending} onOpenChange={(o) => !o && !busy && setPending(null)}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader><DialogTitle>استعادة النسخة الاحتياطية</DialogTitle></DialogHeader>
          {pending && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">ستُستبدل كل البيانات الحالية بمحتوى هذه النسخة{pending.data.exportedAt ? ` (بتاريخ ${fmtDate(String(pending.data.exportedAt).slice(0, 10))})` : ""}:</p>
              <ul className="grid grid-cols-2 gap-2">
                {Object.entries(TABLE_NAMES).map(([k, n]) => (
                  <li key={k} className="rounded-lg bg-muted px-3 py-2"><span className="block text-xs text-muted-foreground">{n}</span><span className="font-semibold">{toArabicDigits(pending.data.tables[k]?.length ?? 0)}</span></li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">بعد الاستعادة يصبح رمز الدخول هو الرمز المحفوظ في النسخة.</p>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="ghost" onClick={() => setPending(null)} disabled={busy}>إلغاء</Button>
                <Button onClick={restore} disabled={busy} data-testid="button-backup-restore">{busy && <Loader2 className="ml-1 h-4 w-4 animate-spin" />}استعادة البيانات</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Devices() {
  const { data } = useQuery<{ key: string; label: string; createdAt: string; current: boolean }[]>({ queryKey: ["/api/raqi/devices"], staleTime: 0 });
  const del = useMutation({
    mutationFn: async (key: string) => apiRequest("DELETE", `/api/raqi/devices/${key}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/raqi/devices"] }),
  });
  return (
    <section className="rounded-xl border border-card-border bg-card p-5" data-testid="section-devices">
      <h3 className="font-semibold">الأجهزة الموثوقة</h3>
      <p className="mb-3 text-xs text-muted-foreground">هذه الأجهزة تدخل لوحة الراقي مباشرة دون رمز، ولا يرى أي جهاز آخر زر اللوحة. احذف أي جهاز لا تعرفه.</p>
      {!data?.length ? <p className="text-sm text-muted-foreground">لا توجد أجهزة موثوقة. فعّل «تذكّر هذا الجهاز» عند الدخول.</p> : (
        <ul className="divide-y divide-border">
          {data.map((d) => (
            <li key={d.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-muted-foreground" />{d.label}{d.current && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">هذا الجهاز</span>}
                <span className="text-xs text-muted-foreground">منذ {fmtDate(d.createdAt.slice(0, 10))}</span></span>
              <Button size="sm" variant="ghost" onClick={() => (d.current ? logout(true) : del.mutate(d.key))} data-testid={`button-remove-device-${d.key}`}><Trash2 className="ml-1 h-4 w-4" />إزالة</Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
