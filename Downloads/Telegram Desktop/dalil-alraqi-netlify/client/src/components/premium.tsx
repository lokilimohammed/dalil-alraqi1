import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Leaf, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SymptomPicker } from "@/components/shared";
import { diagnose, toArabicDigits } from "@/data/kb";
import type { Remedy } from "@/data/premium";
import { cn } from "@/lib/utils";

/** بطاقة وصفة علاجية: مكوّنات وتحضير وخطوات وتحذيرات */
export function RemedyCard({ r, selected, onToggle, action, defaultOpen = false }: {
  r: Remedy; selected?: boolean; onToggle?: () => void; action?: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn("rounded-xl border bg-card", selected ? "border-primary bg-primary/[0.04]" : "border-border")} data-testid={`remedy-${r.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 p-4">
        <button type="button" className="min-w-0 flex-1 text-right" onClick={() => setOpen(!open)} aria-expanded={open}>
          <div className="flex flex-wrap items-center gap-2">
            <Leaf className="h-4 w-4 text-primary" /><h4 className="font-semibold">{r.name}</h4>
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">{r.kind}</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{r.short}</p>
          <p className="mt-1 text-xs text-muted-foreground">المدة: {r.duration} · {open ? "إخفاء التفاصيل" : "عرض التفاصيل"}</p>
        </button>
        <div className="flex gap-1.5">
          {onToggle && <Button size="sm" variant={selected ? "default" : "outline"} onClick={onToggle} data-testid={`button-remedy-${r.id}`}>{selected && <Check className="ml-1 h-4 w-4" />}{selected ? "ضمن برنامج المريض" : "أضف لبرنامج المريض"}</Button>}
          {action}
        </div>
      </div>
      {open && (
        <div className="space-y-3 border-t border-border p-4 text-sm leading-7">
          <p className="text-xs text-muted-foreground">الأصل: {r.basis}</p>
          <div>
            <div className="mb-1 font-semibold">المكوّنات</div>
            <ul className="list-inside list-disc">{r.ingredients.map((i) => <li key={i.item}>{i.item} — {i.qty}</li>)}</ul>
          </div>
          <div>
            <div className="mb-1 font-semibold">التحضير</div>
            <ol className="list-inside list-decimal">{r.prep.map((x) => <li key={x}>{x}</li>)}</ol>
          </div>
          <div>
            <div className="mb-1 font-semibold">الاستعمال اليومي</div>
            {r.steps.map((st) => <div key={st.when} className="mb-1"><span className="font-medium text-primary">{st.when}: </span>{st.items.join(" ")}</div>)}
          </div>
          <div className="rounded-lg border border-destructive/30 bg-destructive/[0.05] p-3">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-destructive"><AlertTriangle className="h-4 w-4" />تحذيرات</div>
            <ul className="list-inside list-disc">{r.cautions.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </div>
      )}
    </div>
  );
}

export const RX_NOTE = "الوصفات اجتهادات الرقاة وتجاربهم، وليست علاجاً طبياً. استشر الطبيب عند الحمل أو الأمراض المزمنة أو الأدوية الدائمة أو الأطفال.";

type PubDream = { id: string; text: string; note?: string; means: string[] };
type PubGroup = { id: string; title: string; intro: string; items: PubDream[] };

/** دليل المنامات للعامة (يُجلب من الخادم إن سمح المالك) */
export function PublicDreams() {
  const { data, isLoading, error } = useQuery<{ rules: { title: string; items: string[] }; source: string; groups: PubGroup[] }>({ queryKey: ["/api/public/dreams"] });
  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <Locked what="دليل المنامات" />;
  return (
    <div className="space-y-4">
      <Rules rules={data.rules} />
      {data.groups.map((g) => (
        <section key={g.id} className="rounded-xl border border-card-border bg-card p-4">
          <h3 className="font-semibold">{g.title}</h3><p className="mb-2 text-xs text-muted-foreground">{g.intro}</p>
          <ul className="space-y-2">
            {g.items.map((d) => (
              <li key={d.id} className="rounded-lg bg-secondary/50 p-3 text-sm leading-7">
                {d.text}
                {d.means.length > 0 && <div className="mt-1 text-xs text-primary">قد يدل على: {d.means.join("، ")}</div>}
                {d.note && <div className="text-xs text-muted-foreground">{d.note}</div>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-muted-foreground">{data.source}</p>
    </div>
  );
}

export function Rules({ rules }: { rules: { title: string; items: string[] } }) {
  return (
    <section className="rounded-xl border border-[hsl(var(--gold)/0.4)] bg-[hsl(var(--gold)/0.06)] p-4">
      <h3 className="mb-2 flex items-center gap-2 font-semibold"><Moon className="h-4 w-4 text-gold" />{rules.title}</h3>
      <ol className="list-inside list-decimal space-y-1 text-sm leading-7">{rules.items.map((x) => <li key={x}>{x}</li>)}</ol>
    </section>
  );
}

export function Locked({ what }: { what: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm leading-7 text-muted-foreground" data-testid="locked">
      {what} غير متاح للعامة. يقدّمه الراقي لمرضاه ضمن برنامجه، تواصل معه عبر صفحة الحجز.
    </div>
  );
}

type Desc = { id: string; name: string; desc: string; signs: string[] };
/** توصيف تقريبي لأقرب حالة (وصف فقط، دون برنامج أو وصفات) */
export function DescribeCard({ symptoms, hint }: { symptoms: string[]; hint?: boolean }) {
  const top = useMemo(() => diagnose(symptoms).filter((s) => s.level !== "ضعيف").slice(0, 2).map((s) => s.id), [symptoms]);
  const key = top.join(",");
  const { data, isLoading, error } = useQuery<Desc[]>({ queryKey: [`/api/public/describe?ids=${key}`], enabled: top.length > 0 });
  if (symptoms.length === 0) return hint ? <p className="text-sm text-muted-foreground">اختر الأعراض التي تعاني منها ليظهر التوصيف الأقرب.</p> : null;
  if (top.length === 0) return <p className="text-sm text-muted-foreground">الأعراض المختارة عامة ولا تكفي لتوصيف، أضف أعراضاً أخرى أو احجز موعداً.</p>;
  if (isLoading) return <Skeleton className="h-32" />;
  if (error || !data) return null;
  return (
    <div className="space-y-3" data-testid="describe-result">
      {data.map((c) => (
        <div key={c.id} className="rounded-xl border border-primary/30 bg-primary/[0.04] p-4">
          <h4 className="font-semibold">{c.name}</h4>
          <p className="mt-1 text-sm leading-7">{c.desc}</p>
          {c.signs.length > 0 && <ul className="mt-2 list-inside list-disc text-sm text-muted-foreground">{c.signs.map((x) => <li key={x}>{x}</li>)}</ul>}
        </div>
      ))}
      <p className="text-xs leading-6 text-muted-foreground">هذا توصيف عام يقترب من حالتك ولا يُعدّ تشخيصاً. البرنامج العلاجي والوصفات يضعها الراقي بعد المقابلة وهي من الخدمات الخاصة.</p>
    </div>
  );
}

export function DescribePage() {
  const [sy, setSy] = useState<string[]>([]);
  return (
    <div className="space-y-5">
      <p className="text-sm leading-7 text-muted-foreground">اختر الأعراض التي تلاحظها، وسيظهر لك وصف عام لأقرب حالة. للتشخيص والعلاج احجز موعداً عند الراقي.</p>
      <SymptomPicker value={sy} onChange={setSy} compact />
      <section><h3 className="mb-2 font-semibold">الحالة الأقرب <span className="text-xs font-normal text-muted-foreground">({toArabicDigits(sy.length)} عرض)</span></h3><DescribeCard symptoms={sy} hint /></section>
    </div>
  );
}

export function PublicRemedies() {
  const { data, isLoading, error } = useQuery<{ remedies: Remedy[]; caseRemedies: Record<string, string[]>; caseNames: Record<string, string> }>({ queryKey: ["/api/public/remedies"] });
  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <Locked what="الوصفات العلاجية" />;
  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-secondary p-3 text-xs leading-6">{RX_NOTE}</p>
      {data.remedies.map((r) => <RemedyCard key={r.id} r={r} />)}
    </div>
  );
}
