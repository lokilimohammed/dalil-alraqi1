import { DescribeCard } from "@/components/premium";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, Leaf, MessageCircle, Sparkles, UserRound, ChevronLeft, Clock3, Copy, ImageUp, Wallet } from "lucide-react";
import { Link } from "wouter";
import { patchSession, useSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { SlotPicker, SymptomPicker } from "@/components/shared";
import { SERVICE_NAMES, fmtDate, fmtTime, symptomTexts, waLink, type PublicConfig } from "@/lib/ruqyah";
import { toArabicDigits } from "@/data/kb";
import { cn } from "@/lib/utils";

type Key = "info" | "sym" | "time" | "pay" | "confirm";
const LABELS: Record<Key, string> = { info: "بياناتك", sym: "الأعراض", time: "الموعد", pay: "الدفع", confirm: "التأكيد" };
const REASONS = ["لا يتوفر المبلغ حالياً", "لا أملك حساب شام كاش", "سأدفع عند الحضور", "ظرف خاص"];
type PayInfo = { enabled: boolean; prices: { ruqyah: number; hijama: number }; currency: string; qr: string; accountName: string; accountId: string; instructions: string };

async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
    const r = Math.min(1, 1000 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    let q = 0.8, out = c.toDataURL("image/jpeg", q);
    while (out.length > 300_000 && q > 0.35) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

export default function Booking() {
  const { toast } = useToast();
  const { data: cfg, isLoading, isError, refetch, isFetching } = useQuery<PublicConfig>({ queryKey: ["/api/public/config"], retry: 2, retryDelay: 800 });
  const { data: sess } = useSession();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [age, setAge] = useState("");
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [service, setService] = useState<"ruqyah" | "hijama">("ruqyah");
  const [date, setDate] = useState("");
  const [start, setStart] = useState<number | null>(null);
  const [done, setDone] = useState<null | { date: string; startMin: number; service: string; code: string; status: string }>(null);
  const [payMode, setPayMode] = useState<"paid" | "exempt" | null>(null);
  const [payRef, setPayRef] = useState("");
  const [receipt, setReceipt] = useState("");
  const [reason, setReason] = useState("");
  const payOn = !!cfg?.payment?.enabled;
  const { data: pay } = useQuery<PayInfo>({ queryKey: ["/api/public/payment"], enabled: payOn, staleTime: 60_000 });
  const keys: Key[] = payOn ? ["info", "sym", "time", "pay", "confirm"] : ["info", "sym", "time", "confirm"];
  const k = keys[Math.min(step, keys.length - 1)];
  const last = keys.length - 1;
  const price = cfg?.payment?.prices?.[service] ?? 0;

  const book = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/public/appointments", {
        patientName: name.trim(), phone: phone.trim(), gender, age: age ? Number(age) : null,
        service, date, startMin: start, symptoms, notes,
        ...(payOn && payMode ? { pay: { mode: payMode, ref: payRef.trim(), reason: reason.trim(), receipt } } : {}),
      });
      return res.json();
    },
    onSuccess: (r) => {
      setDone(r);
      if (r.code) patchSession({ patientCode: r.code });
      queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/public/patient") });
      queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/public/booked") });
    },
    onError: (e: Error) => {
      const msg = e.message.replace(/^\d+:\s*/, "");
      let text = msg;
      try { text = JSON.parse(msg).message; } catch {}
      toast({ title: "تعذّر الحجز", description: text, variant: "destructive" });
      setStart(null);
      queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/public/booked") });
    },
  });

  const canNext =
    k === "info" ? name.trim().length >= 2 && phone.replace(/\D/g, "").length >= 6 :
    k === "sym" ? symptoms.length > 0 :
    k === "time" ? !!date && start !== null :
    k === "pay" ? (payMode === "paid" ? !!payRef.trim() || !!receipt : payMode === "exempt" ? reason.trim().length >= 3 : false) : true;

  if (isError && !cfg)
    return (
      <div className="mx-auto max-w-md px-4 py-14 text-center" data-testid="booking-error">
        <h2 className="text-lg font-bold">تعذّر تحميل صفحة الحجز</h2>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">لم يصل التطبيق إلى الخادم. تأكد من اتصال الإنترنت ثم أعد المحاولة. إن استمرت المشكلة فاطلب من مالك الموقع التأكد من تشغيل الخادم وقاعدة البيانات.</p>
        <Button className="mt-4" onClick={() => refetch()} disabled={isFetching} data-testid="button-retry">{isFetching ? "جارٍ المحاولة…" : "إعادة المحاولة"}</Button>
      </div>
    );
  if (isLoading || !cfg) return <div className="mx-auto max-w-3xl space-y-4 p-6"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64" /></div>;

  if (done) {
    const isPending = done.status === "pending";
    const msg = `السلام عليكم، ${isPending ? "أرسلت طلب حجز" : "تم حجز"} ${SERVICE_NAMES[done.service]} باسم ${name} يوم ${fmtDate(done.date)} الساعة ${fmtTime(done.startMin)}.\nرقم الهاتف: ${phone}\nالأعراض: ${symptomTexts(symptoms).join("، ")}${isPending ? (payMode === "paid" ? `\nالدفع: حوّلت عبر شام كاش${payRef ? `، رقم العملية ${payRef}` : ""}` : `\nلم أدفع مسبقاً: ${reason}`) : ""}\nرمز صفحتي: ${done.code}`;
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        {isPending ? <Clock3 className="mx-auto h-14 w-14 text-gold" /> : <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />}
        <h2 className="mt-4 text-xl font-bold" data-testid="text-booking-done">{isPending ? "تم إرسال طلب الحجز" : "تم تأكيد حجزك"}</h2>
        {isPending && <p className="mx-auto mt-2 max-w-sm rounded-xl bg-[hsl(var(--gold)/0.1)] px-4 py-2 text-sm leading-6" data-testid="text-pending">الحجز بانتظار موافقة الراقي{payMode === "paid" ? " بعد التحقق من الدفعة" : ""}. الوقت محجوز لك مؤقتاً، وستصلك رسالة التأكيد عبر واتساب، ويمكنك متابعة حالته من صفحتك.</p>}
        <p className="mt-2 text-muted-foreground">{SERVICE_NAMES[done.service]} — {fmtDate(done.date)} الساعة {fmtTime(done.startMin)}</p>
        <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-primary/30 bg-primary/[0.05] p-4" data-testid="card-patient-code">
          <div className="text-sm text-muted-foreground">رمز صفحتك العلاجية</div>
          <div className="mt-1 font-mono text-2xl font-bold tracking-[0.25em] text-primary" dir="ltr" data-testid="text-booking-code">{done.code}</div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">سيضع الراقي برنامجك والرقية للاستماع في صفحتك بعد الجلسة. احتفظ بالرمز لتفتحها من أي جهاز.</p>
          <Button asChild className="mt-3 w-full"><Link href={`/p/${done.code}`} data-testid="button-my-page"><UserRound className="ml-1 h-4 w-4" />افتح صفحتي</Link></Button>
        </div>
        {cfg.access?.describe && symptoms.length > 0 && (
          <div className="mx-auto mt-6 max-w-lg text-right" data-testid="booking-describe">
            <h3 className="mb-2 font-semibold">توصيف يقترب من حالتك</h3>
            <DescribeCard symptoms={symptoms} />
          </div>
        )}
        <p className="mt-4 text-sm leading-relaxed">احرص على الحضور على وضوء قبل الموعد بعشر دقائق، وأحضر معك قنينة ماء وزيت زيتون ليُقرأ عليهما.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {cfg.raqiPhone && (
            <Button asChild data-testid="button-wa-raqi">
              <a href={waLink(cfg.raqiPhone, cfg.countryCode, msg)} target="_blank" rel="noopener noreferrer"><MessageCircle className="ml-1 h-4 w-4" /> أرسل تأكيد الحجز للراقي عبر واتساب</a>
            </Button>
          )}
          <Button variant="outline" onClick={() => { setDone(null); setStep(0); setPayMode(null); setPayRef(""); setReceipt(""); setReason(""); setName(""); setPhone(""); setSymptoms([]); setNotes(""); setDate(""); setStart(null); }} data-testid="button-new-booking">حجز جديد</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {sess?.patientCode && k === "info" && (
        <Link href={`/p/${sess.patientCode}`} className="lift mb-5 flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/[0.05] p-4" data-testid="banner-my-page">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground"><UserRound className="h-5 w-5" /></span>
          <span className="flex-1"><span className="block font-semibold">صفحتي العلاجية</span><span className="text-xs text-muted-foreground">برنامجك والرقية للاستماع ومواعيدك</span></span>
          <ChevronLeft className="h-5 w-5 text-primary" />
        </Link>
      )}
      <div className="mb-6">
        <h1 className="text-xl font-bold">حجز موعد لدى {cfg.raqiName}</h1>
        <p className="mt-1 text-sm text-muted-foreground">جلسة رقية شرعية أو حجامة. اكتب اسمك واختر الأعراض التي تشعر بها ثم اختر الوقت المناسب من الأوقات المتاحة.</p>
      </div>

      <ol className={cn("mb-6 grid gap-2", keys.length === 5 ? "grid-cols-5" : "grid-cols-4")} aria-label="مراحل الحجز">
        {keys.map((x) => LABELS[x]).map((s, i) => (
          <li key={s} className="flex flex-col gap-1.5">
            <span className={cn("h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-muted")} />
            <span className={cn("text-xs", i === step ? "font-semibold text-foreground" : "text-muted-foreground")}>{toArabicDigits(i + 1)}. {s}</span>
          </li>
        ))}
      </ol>

      <div className="rounded-xl border border-card-border bg-card p-5 sm:p-7">
        {k === "info" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="name">الاسم الكامل *</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: محمد أحمد" className="mt-1.5" data-testid="input-name" />
            </div>
            <div>
              <Label htmlFor="phone">رقم الواتساب *</Label>
              <Input id="phone" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xxxxxxxx" className="mt-1.5 text-left" data-testid="input-phone" />
            </div>
            <div>
              <Label htmlFor="age">العمر</Label>
              <Input id="age" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} className="mt-1.5" data-testid="input-age" />
            </div>
            <div className="sm:col-span-2">
              <Label>الجنس</Label>
              <div className="mt-1.5 flex gap-2">
                {(["male", "female"] as const).map((g) => (
                  <Button key={g} type="button" variant={gender === g ? "default" : "outline"} onClick={() => setGender(g)} data-testid={`button-gender-${g}`}>{g === "male" ? "ذكر" : "أنثى"}</Button>
                ))}
              </div>
            </div>
          </div>
        )}

        {k === "sym" && (
          <div>
            <div className="mb-4 flex items-start gap-2 text-sm text-muted-foreground"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> اختر كل ما تشعر به من الأعراض، فهذا يساعد الراقي على الاستعداد لحالتك قبل الجلسة.</div>
            <SymptomPicker value={symptoms} onChange={setSymptoms} />
            <div className="mt-6">
              <Label htmlFor="notes">أعراض أخرى أو ملاحظات (اختياري)</Label>
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1.5" rows={3} data-testid="input-notes" />
            </div>
          </div>
        )}

        {k === "time" && (
          <div className="space-y-6">
            <div>
              <div className="mb-2 text-sm font-semibold">نوع الجلسة</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {(["ruqyah", "hijama"] as const).map((s) => (
                  <button key={s} type="button" data-testid={`button-service-${s}`} onClick={() => { setService(s); setStart(null); }}
                    className={cn("flex items-center gap-3 rounded-md border p-3 text-right", service === s ? "border-primary bg-primary/[0.07]" : "border-border hover:border-primary/40")}>
                    <Leaf className={cn("h-5 w-5", service === s ? "text-primary" : "text-muted-foreground")} />
                    <span>
                      <span className="block font-medium">{SERVICE_NAMES[s]}</span>
                      <span className="text-xs text-muted-foreground">المدة {toArabicDigits(cfg.durations[s])} دقيقة</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <SlotPicker cfg={cfg} service={service} date={date} start={start} onDate={setDate} onStart={setStart} />
          </div>
        )}

        {k === "pay" && (
          <div className="space-y-5" data-testid="step-pay">
            <div className="flex items-start gap-3 rounded-xl bg-primary/[0.05] p-4">
              <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="text-sm leading-7">
                <div className="font-semibold">قيمة {SERVICE_NAMES[service]}: {price ? `${toArabicDigits(price)} ${cfg.payment?.currency ?? ""}` : "يحددها الراقي"}</div>
                <div className="text-muted-foreground">{pay?.instructions || "يُدفع سعر الجلسة مسبقاً عبر شام كاش لتأكيد الحجز."}</div>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
              <div className="rounded-2xl border border-card-border bg-white p-3">
                {pay?.qr ? <img src={pay.qr} alt="باركود شام كاش" className="aspect-square w-full object-contain" data-testid="img-qr" /> : <div className="flex aspect-square items-center justify-center text-center text-xs text-neutral-500">{pay ? "لم يُضف الباركود بعد" : "جارٍ التحميل…"}</div>}
              </div>
              <div className="space-y-2 text-sm">
                {pay?.accountName && <div><span className="text-muted-foreground">صاحب الحساب: </span><span className="font-medium">{pay.accountName}</span></div>}
                {pay?.accountId && (
                  <div className="flex flex-wrap items-center gap-2"><span className="text-muted-foreground">رقم الحساب:</span><span className="rounded bg-secondary px-2 py-0.5 font-mono" dir="ltr">{pay.accountId}</span>
                    <button className="text-xs text-primary hover:underline" onClick={() => { navigator.clipboard?.writeText(pay.accountId); toast({ title: "تم نسخ رقم الحساب" }); }} data-testid="button-copy-account"><Copy className="ml-0.5 inline h-3.5 w-3.5" />نسخ</button></div>
                )}
                <div className="grid gap-2 pt-2 sm:grid-cols-2">
                  {([["paid", "دفعت المبلغ"], ["exempt", "لا أستطيع الدفع مسبقاً"]] as const).map(([m, l]) => (
                    <button key={m} type="button" onClick={() => setPayMode(m)} data-testid={`pay-${m}`} className={cn("rounded-xl border p-3 text-right font-medium transition-colors", payMode === m ? "border-primary bg-primary/[0.07]" : "border-border hover:border-primary/40")}>{l}</button>
                  ))}
                </div>
              </div>
            </div>
            {payMode === "paid" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div><Label htmlFor="ref">رقم عملية التحويل</Label><Input id="ref" dir="ltr" value={payRef} onChange={(e) => setPayRef(e.target.value)} className="mt-1.5 text-left font-mono" data-testid="input-pay-ref" /></div>
                <div>
                  <Label>صورة الإيصال (اختياري)</Label>
                  <label className="mt-1.5 flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed border-input px-3 text-sm text-muted-foreground hover:border-primary/50" data-testid="upload-receipt">
                    <ImageUp className="h-4 w-4" />{receipt ? "تم إرفاق الإيصال" : "اختر صورة"}
                    <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { setReceipt(await shrink(f)); } catch { toast({ title: "تعذرت قراءة الصورة", variant: "destructive" }); } } }} />
                  </label>
                </div>
              </div>
            )}
            {payMode === "exempt" && (
              <div>
                <Label>اذكر السبب ليوافق الراقي على حجزك</Label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">{REASONS.map((r) => <button key={r} type="button" onClick={() => setReason(r)} className={cn("rounded-full border px-3 py-1 text-xs", reason === r ? "border-primary bg-primary text-primary-foreground" : "border-border")}>{r}</button>)}</div>
                <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="أو اكتب السبب" className="mt-2" data-testid="input-pay-reason" />
              </div>
            )}
            <p className="text-xs text-muted-foreground">لا يُقبل الحجز نهائياً حتى يتحقق الراقي من الدفعة أو يوافق على سبب عدم الدفع، ويبقى الوقت محجوزاً لك إلى حين ذلك.</p>
          </div>
        )}

        {k === "confirm" && (
          <div className="space-y-4 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div><dt className="text-muted-foreground">الاسم</dt><dd className="font-medium" data-testid="text-confirm-name">{name}</dd></div>
              <div><dt className="text-muted-foreground">الهاتف</dt><dd className="font-medium" dir="ltr" style={{ textAlign: "right" }}>{phone}</dd></div>
              <div><dt className="text-muted-foreground">الجلسة</dt><dd className="font-medium">{SERVICE_NAMES[service]}</dd></div>
              <div><dt className="text-muted-foreground">الموعد</dt><dd className="font-medium">{fmtDate(date)} — {start !== null && fmtTime(start)}</dd></div>
            </dl>
            <div>
              <div className="mb-1.5 text-muted-foreground">الأعراض ({toArabicDigits(symptoms.length)})</div>
              <ul className="flex flex-wrap gap-1.5">{symptomTexts(symptoms).map((t) => <li key={t} className="rounded-full bg-secondary px-2.5 py-1 text-xs">{t}</li>)}</ul>
            </div>
            {payOn && <div><span className="text-muted-foreground">الدفع: </span><span className="font-medium">{payMode === "paid" ? `دفعت عبر شام كاش${payRef ? ` (${payRef})` : ""}` : `بدون دفع مسبق — ${reason}`}</span></div>}
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-5">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)} data-testid="button-prev"><ArrowRight className="ml-1 h-4 w-4" /> السابق</Button>
          {step < last ? (
            <Button disabled={!canNext} onClick={() => setStep(step + 1)} data-testid="button-next">
              التالي <ArrowLeft className="mr-1 h-4 w-4" />
            </Button>
          ) : (
            <Button disabled={book.isPending} onClick={() => book.mutate()} data-testid="button-confirm">{book.isPending ? "جارٍ الحجز…" : payOn ? "إرسال طلب الحجز" : "تأكيد الحجز"}</Button>
          )}
        </div>
        {!canNext && step < last && (
          <p className="mt-2 text-left text-xs text-muted-foreground">
            {k === "info" ? "اكتب الاسم ورقم الهاتف للمتابعة" : k === "sym" ? "اختر عرضاً واحداً على الأقل" : k === "time" ? "اختر اليوم والوقت" : payMode === "paid" ? "اكتب رقم العملية أو أرفق الإيصال" : payMode === "exempt" ? "اذكر السبب" : "اختر إحدى طريقتي الدفع"}
          </p>
        )}
      </div>
    </div>
  );
}
