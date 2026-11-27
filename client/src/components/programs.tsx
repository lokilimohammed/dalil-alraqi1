import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, Copy, ExternalLink, Loader2, MessageCircle } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { CATEGORY_BY_ID, toArabicDigits } from "@/data/kb";
import { programsFor, type Program } from "@/data/programs";
import { buildMessage, patientUrl, videoFor, waLink } from "@/lib/ruqyah";
import type { Settings } from "@shared/schema";
import { cn } from "@/lib/utils";

/** أزرار اختيار البرنامج */
export function ProgramPicker({ catId, value, onChange }: { catId: string; value: string; onChange: (id: string) => void }) {
  const list = programsFor(catId);
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup">
      {list.map((p, i) => (
        <button key={p.id} type="button" role="radio" aria-checked={value === p.id} onClick={() => onChange(p.id)} data-testid={`program-${catId}-${p.id}`}
          className={cn("rounded-full border px-3 py-1.5 text-xs transition-colors", value === p.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50")}>
          <span className="ml-1 opacity-70">{toArabicDigits(i + 1)}.</span>{p.id === "own" ? "البرنامج الخاص" : p.name}
        </button>
      ))}
    </div>
  );
}

/** عرض برنامج بخطوات زمنية */
export function ProgramView({ p }: { p: Program }) {
  return (
    <div className="rounded-lg border border-border bg-background" data-testid="program-view">
      <div className="border-b border-border p-4">
        <h4 className="font-semibold">{p.name}</h4>
        <p className="mt-0.5 text-sm text-muted-foreground">{p.short}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span className="flex items-center gap-1 text-primary"><Clock className="h-3.5 w-3.5" />{p.duration}</span>
          <span className="text-muted-foreground">الأصل: {p.basis}{p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="mr-1 inline-flex items-center text-primary"><ExternalLink className="h-3 w-3" /></a>}</span>
        </div>
      </div>
      <ol className="divide-y divide-border">
        {p.steps.map((s) => (
          <li key={s.when} className="grid gap-1 p-4 sm:grid-cols-[130px_1fr] sm:gap-4">
            <div className="text-sm font-semibold text-primary">{s.when}</div>
            <ul className="space-y-1.5 text-sm leading-7">
              {s.items.map((it) => <li key={it} className="flex gap-2"><span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary/50" />{it}</li>)}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** معاينة رسالة واتساب بتنسيقها (عريض ومائل) */
export function WaPreview({ text }: { text: string }) {
  const html = useMemo(() => {
    const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return esc
      .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
      .replace(/(^|\s)_([^_\n]+)_/g, "$1<em>$2</em>")
      .replace(/(https?:\/\/\S+)/g, '<span class="text-[#027eb5] underline break-all">$1</span>');
  }, [text]);
  return (
    <div className="rounded-xl bg-[#e5ddd5] p-3 dark:bg-[#0b141a]">
      <div className="mr-auto max-w-[95%] whitespace-pre-wrap rounded-lg rounded-tr-none bg-[#dcf8c6] p-3 text-[13px] leading-6 text-[#111] shadow-sm dark:bg-[#005c4b] dark:text-[#e9edef] [&_em]:not-italic [&_em]:font-semibold"
        dir="rtl" data-testid="wa-preview" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

/** نافذة إرسال حالة من الدليل إلى المريض */
export function SendCaseDialog({ catId, initialProgram, onClose }: { catId: string; initialProgram: string; onClose: () => void }) {
  const { toast } = useToast();
  const { data: settings } = useQuery<Settings>({ queryKey: ["/api/raqi/settings"] });
  const c = CATEGORY_BY_ID[catId];
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pid, setPid] = useState(initialProgram);
  const [refs, setRefs] = useState(true);
  const [duas, setDuas] = useState(false);
  const [desc, setDesc] = useState(true);
  const [page, setPage] = useState(true);
  const [code, setCode] = useState<string | null>(null);
  const savePage = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/raqi/patients/plan", {
      code: code ?? undefined, name: name.trim() || "مريض", phone,
      plan: { categories: [catId], programs: { [catId]: pid }, videos: [{ label: c.videoLabel, url: videoFor(catId, settings?.videos ?? {}) }].filter((v) => v.url), note: "", includeDuas: true },
    })).json() as Promise<{ code: string }>,
    onSuccess: (r) => setCode(r.code),
  });
  const send = async () => {
    if (!phone) return;
    if (!page) { window.open(waLink(phone, cc, msg), "_blank", "noopener,noreferrer"); return; }
    const w = window.open("about:blank", "_blank");
    try {
      const r = await savePage.mutateAsync();
      const text = buildMessage({ ...opts, patientLink: { code: r.code, url: patientUrl(settings?.publicUrl ?? "", r.code) } });
      if (w) w.location.href = waLink(phone, cc, text); else window.open(waLink(phone, cc, text), "_blank", "noopener,noreferrer");
    } catch { w?.close(); toast({ title: "تعذّر إنشاء صفحة المريض", variant: "destructive" }); }
  };
  const opts = {
    patientName: name.trim(), categories: [catId], programs: { [catId]: pid }, includeVerseRefs: refs, includeDuas: duas, includeDesc: desc, includeGeneral: true,
    raqiName: settings?.raqiName ?? "", videos: settings?.videos ?? {}, generalVideo: settings?.generalVideo ?? "", extraNote: "",
  };
  const msg = useMemo(() => buildMessage({
    patientName: name.trim(), categories: [catId], programs: { [catId]: pid }, includeVerseRefs: refs, includeDuas: duas, includeDesc: desc, includeGeneral: true,
    raqiName: settings?.raqiName ?? "", videos: settings?.videos ?? {}, generalVideo: settings?.generalVideo ?? "", extraNote: "",
    patientLink: page ? { code: code ?? "········", url: code ? patientUrl(settings?.publicUrl ?? "", code) : "(يُضاف الرابط تلقائيًا عند الإرسال)" } : null,
  }), [name, catId, pid, refs, duas, desc, settings, page, code]);
  const cc = settings?.countryCode ?? "963";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto" dir="rtl">
        <DialogHeader><DialogTitle className="text-right">إرسال «{c.name}» عبر واتساب</DialogTitle></DialogHeader>
        <div className="grid gap-5 md:grid-cols-[1fr_1.1fr]">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1">
              <div><Label htmlFor="sd-name">اسم المريض</Label><Input id="sd-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1" data-testid="input-send-name" /></div>
              <div><Label htmlFor="sd-phone">رقم الواتساب</Label><Input id="sd-phone" dir="ltr" inputMode="tel" placeholder="09xxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 text-left" data-testid="input-send-phone" /></div>
            </div>
            <div>
              <Label>البرنامج العلاجي المرسل</Label>
              <div className="mt-2"><ProgramPicker catId={catId} value={pid} onChange={setPid} /></div>
            </div>
            <div className="space-y-2.5 rounded-lg bg-secondary/60 p-3">
              <label className="flex items-center justify-between gap-2 text-sm">وصف الحالة<Switch checked={desc} onCheckedChange={setDesc} /></label>
              <label className="flex items-center justify-between gap-2 text-sm">مواضع الآيات<Switch checked={refs} onCheckedChange={setRefs} /></label>
              <label className="flex items-center justify-between gap-2 text-sm">نصوص الأدعية<Switch checked={duas} onCheckedChange={setDuas} /></label>
              <label className="flex items-center justify-between gap-2 text-sm">إنشاء صفحة خاصة للمريض (البرنامج والرقية)<Switch checked={page} onCheckedChange={setPage} data-testid="switch-patient-page" /></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!phone || savePage.isPending} onClick={send} data-testid="button-send-case-wa">
                {savePage.isPending ? <Loader2 className="ml-1 h-4 w-4 animate-spin" /> : <MessageCircle className="ml-1 h-4 w-4" />}إرسال عبر واتساب
              </Button>
              <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(msg); toast({ title: "تم نسخ الرسالة" }); }} data-testid="button-copy-case"><Copy className="ml-1 h-4 w-4" />نسخ</Button>
            </div>
            {!phone && <p className="text-xs text-muted-foreground">أدخل رقم المريض لتفعيل الإرسال، أو انسخ الرسالة وألصقها في أي محادثة.</p>}
          </div>
          <div>
            <div className="mb-1.5 text-xs text-muted-foreground">معاينة الرسالة كما ستظهر في واتساب</div>
            <div className="max-h-[60vh] overflow-y-auto rounded-xl"><WaPreview text={msg} /></div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
