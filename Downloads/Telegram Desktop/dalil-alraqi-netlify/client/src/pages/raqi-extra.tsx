import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Plus, Stethoscope, Trash2, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { CATEGORIES, CATEGORY_BY_ID, toArabicDigits } from "@/data/kb";
import { CASE_REMEDIES, REMEDY_LIST, premiumQuery } from "@/data/premium";
import { RemedyCard, RX_NOTE, Rules } from "@/components/premium";
import type { Settings } from "@shared/schema";
import { cn } from "@/lib/utils";

const errText = (e: Error) => { const m = e.message.replace(/^\d+:\s*/, ""); try { return JSON.parse(m).message as string; } catch { return m; } };

/** مكتبة الوصفات العلاجية الجاهزة بحسب الحالة */
export function RemediesLibrary() {
  const [cat, setCat] = useState("");
  const list = cat ? (CASE_REMEDIES[cat] ?? []).map((id) => REMEDY_LIST.find((r) => r.id === id)!).filter(Boolean) : REMEDY_LIST;
  return (
    <div className="space-y-4" data-testid="remedies-library">
      <div>
        <h2 className="text-lg font-bold">الوصفات العلاجية الجاهزة</h2>
        <p className="text-sm text-muted-foreground">لكل حالة وصفات من الأعشاب والأغذية النبوية. أرسلها للمريض من تبويب «التشخيص والعلاج ثم الوصفات» بضغطة زر.</p>
      </div>
      <p className="rounded-lg bg-secondary p-3 text-xs leading-6">{RX_NOTE}</p>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setCat("")} className={cn("rounded-full border px-3 py-1.5 text-xs", !cat ? "border-primary bg-primary text-primary-foreground" : "border-border")}>كل الوصفات</button>
        {CATEGORIES.map((c) => <button key={c.id} type="button" onClick={() => setCat(c.id)} className={cn("rounded-full border px-3 py-1.5 text-xs", cat === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/40")}>{c.name}</button>)}
      </div>
      <div className="space-y-3">{list.map((r) => <RemedyCard key={r.id} r={r} />)}</div>
    </div>
  );
}

/** دليل المنامات للراقي: يحدّد ما ذكره المريض فتظهر الحالات الأقرب */
export function DreamsTool({ onOpenCats }: { onOpenCats: (cats: string[]) => void }) {
  const { data } = useQuery(premiumQuery);
  const [on, setOn] = useState<string[]>([]);
  const tally = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const g of data?.dreams ?? []) for (const d of g.items) if (on.includes(d.id)) for (const k of d.kinds) if (CATEGORY_BY_ID[k]) acc[k] = (acc[k] ?? 0) + 1;
    return Object.entries(acc).sort((a, b) => b[1] - a[1]);
  }, [on, data]);
  if (!data?.dreams) return null;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]" data-testid="dreams-tool">
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">المنامات ودلالتها</h2>
          <p className="text-sm text-muted-foreground">حدّد المنامات التي يذكرها المريض لتظهر الحالات التي تدل عليها عند الرقاة. هي قرائن تُضم لباقي الأعراض.</p>
        </div>
        {data.dreamRules && <Rules rules={data.dreamRules} />}
        {data.dreams.map((g) => (
          <section key={g.id} className="rounded-xl border border-card-border bg-card p-4">
            <h3 className="font-semibold">{g.title}</h3><p className="mb-2 text-xs text-muted-foreground">{g.intro}</p>
            <ul className="space-y-1.5">
              {g.items.map((d) => {
                const sel = on.includes(d.id);
                return (
                  <li key={d.id}>
                    <button type="button" onClick={() => setOn((x) => (sel ? x.filter((i) => i !== d.id) : [...x, d.id]))} data-testid={`dream-${d.id}`}
                      className={cn("w-full rounded-lg border p-3 text-right text-sm leading-7", sel ? "border-primary bg-primary/[0.06]" : "border-border hover:border-primary/40")}>
                      {d.text}
                      <div className="text-xs text-primary">{d.kinds.map((k) => CATEGORY_BY_ID[k]?.name ?? (k === "general" ? "رؤيا صالحة" : "")).filter(Boolean).join("، ")}</div>
                      {d.note && <div className="text-xs text-muted-foreground">{d.note}</div>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="text-xs text-muted-foreground">{data.dreamSources}</p>
      </div>
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-xl border border-card-border bg-card p-4">
          <h3 className="font-semibold">الحالات التي تدل عليها المنامات</h3>
          {tally.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">حدّد منامات المريض لتظهر النتيجة</p> : (
            <>
              <ul className="mt-3 space-y-1.5" data-testid="dream-tally">
                {tally.map(([id, n]) => <li key={id} className="flex items-center justify-between rounded-md bg-secondary/60 px-3 py-2 text-sm"><span>{CATEGORY_BY_ID[id].name}</span><span className="text-xs text-muted-foreground">{toArabicDigits(n)} منام</span></li>)}
              </ul>
              <Button className="mt-3 w-full" onClick={() => onOpenCats(tally.slice(0, 3).map(([id]) => id))} data-testid="button-dreams-diagnose"><Stethoscope className="ml-1 h-4 w-4" />فتح التشخيص بالحالات الأعلى</Button>
              <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => setOn([])}>مسح التحديد</Button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

const ACCESS: [keyof Settings["access"], string, string][] = [
  ["library", "المكتبة المجانية", "رقى شرعية وأدعية ونصائح عامة"],
  ["describe", "التوصيف التقريبي للحالة", "وصف عام لأقرب حالة دون برنامج ولا وصفات"],
  ["dreams", "دليل المنامات للعامة", "إن أغلقته بقي للرقاة فقط"],
  ["remedies", "الوصفات العلاجية للعامة", "إن أغلقته بقيت مدفوعة، يرسلها الراقي لمريضه"],
];

/** المالك: صلاحيات العامة وإدارة الرقاة */
export function OwnerAdmin() {
  const { toast } = useToast();
  const { data: cfg } = useQuery<Settings>({ queryKey: ["/api/raqi/settings"] });
  const { data: raqis } = useQuery<{ id: number; name: string; active: boolean; patients: number }[]>({ queryKey: ["/api/raqi/raqis"], staleTime: 0 });
  const [name, setName] = useState(""), [pin, setPin] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["/api/raqi/raqis"] });
  const saveAccess = useMutation({
    mutationFn: async (access: Settings["access"]) => (await apiRequest("PUT", "/api/raqi/settings", { ...cfg, access })).json(),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/raqi/settings"] }); queryClient.invalidateQueries({ queryKey: ["/api/public/config"] }); toast({ title: "تم حفظ الصلاحيات" }); },
    onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  const add = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/raqi/raqis", { name, pin })).json(),
    onSuccess: () => { setName(""); setPin(""); refresh(); toast({ title: "تمت إضافة الراقي" }); },
    onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  const patch = useMutation({
    mutationFn: async ({ id, ...b }: { id: number; name?: string; pin?: string; active?: boolean }) => apiRequest("PATCH", `/api/raqi/raqis/${id}`, b),
    onSuccess: refresh, onError: (e: Error) => toast({ title: errText(e), variant: "destructive" }),
  });
  const del = useMutation({ mutationFn: async (id: number) => apiRequest("DELETE", `/api/raqi/raqis/${id}`), onSuccess: refresh });
  return (
    <div className="space-y-6" data-testid="owner-admin">
      <section className="rounded-xl border border-card-border bg-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold"><UserCog className="h-5 w-5 text-primary" />ما يراه العامة</h2>
        <p className="mb-3 text-sm text-muted-foreground">أنت وحدك تحدد ما هو مفتوح للعامة. الوصفات والبرامج الخاصة بحالة المريض لا تظهر إلا لمن أرسلها له الراقي.</p>
        <div className="space-y-2">
          {ACCESS.map(([k, t, d]) => (
            <label key={k} className="flex items-center justify-between gap-3 rounded-lg bg-secondary/60 p-3 text-sm">
              <span><span className="font-medium">{t}</span><span className="block text-xs text-muted-foreground">{d}</span></span>
              <Switch checked={!!cfg?.access?.[k]} disabled={!cfg || saveAccess.isPending} onCheckedChange={(v) => cfg && saveAccess.mutate({ ...cfg.access, [k]: v })} data-testid={`switch-access-${k}`} />
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-card-border bg-card p-5">
        <h2 className="text-lg font-bold">الرقاة</h2>
        <p className="mb-3 text-sm text-muted-foreground">لكل راقٍ رمزه السري الخاص. يرى الراقي مرضاه وحالاته فقط، ولا يدخل الإعدادات ولا الدفع ولا النسخ الاحتياطي. رمزك أنت يُغيَّر من الإعدادات.</p>
        <form className="grid gap-2 sm:grid-cols-[1fr_160px_auto]" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
          <div><Label htmlFor="rn">اسم الراقي</Label><Input id="rn" value={name} onChange={(e) => setName(e.target.value)} className="mt-1" data-testid="input-raqi-name" /></div>
          <div><Label htmlFor="rp">رمزه السري</Label><Input id="rp" dir="ltr" value={pin} onChange={(e) => setPin(e.target.value)} className="mt-1 text-center" data-testid="input-raqi-pin" /></div>
          <Button type="submit" className="self-end" disabled={add.isPending || name.trim().length < 2 || pin.length < 4} data-testid="button-add-raqi">{add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="ml-1 h-4 w-4" />إضافة</>}</Button>
        </form>
        <ul className="mt-4 space-y-2">
          {(raqis ?? []).length === 0 && <li className="text-sm text-muted-foreground">لا يوجد رقاة آخرون بعد.</li>}
          {(raqis ?? []).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3" data-testid={`raqi-row-${r.id}`}>
              <div><span className="font-medium">{r.name}</span><span className="mr-2 text-xs text-muted-foreground">{toArabicDigits(r.patients)} مريض · {r.active ? "فعّال" : "موقوف"}</span></div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" onClick={() => { const n = prompt("الاسم الجديد", r.name); if (n && n.trim().length >= 2) patch.mutate({ id: r.id, name: n.trim() }); }}>تعديل الاسم</Button>
                <Button size="sm" variant="outline" onClick={() => { const p = prompt("الرمز السري الجديد (٤ خانات فأكثر)"); if (p && p.length >= 4) patch.mutate({ id: r.id, pin: p }); }}>تغيير الرمز</Button>
                <Button size="sm" variant="outline" onClick={() => patch.mutate({ id: r.id, active: !r.active })}>{r.active ? "إيقاف" : "تفعيل"}</Button>
                <Button size="icon" variant="ghost" title="حذف" onClick={() => confirm("حذف الراقي؟ تنتقل ملفاته إليك.") && del.mutate(r.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
