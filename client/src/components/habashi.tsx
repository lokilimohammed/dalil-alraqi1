import { useEffect, useState } from "react";
import { Loader2, ExternalLink, Check } from "lucide-react";
import { VerseSetCard } from "@/components/shared";
import { cn } from "@/lib/utils";

type HSet = { title: string; url: string; blocks: { ref: string; surah: number; surahName: string; from: number; to: number; ayahs: { n: number; t: string }[] }[] };
type HData = Record<string, HSet>;

// تحميل كسول: ملف آيات الحبشي كبير فلا يدخل الحزمة الرئيسية
let cache: Promise<HData> | null = null;
export const loadHabashi = () => (cache ??= import("@/data/habashi-verses.json").then((m) => (m.default ?? m) as unknown as HData));

export function useHabashi() {
  const [d, setD] = useState<HData | null>(null);
  useEffect(() => { let on = true; loadHabashi().then((x) => on && setD(x)); return () => { on = false; }; }, []);
  return d;
}

export const HABASHI_SETS: { id: string; name: string; use: string }[] = [
  { id: "h_general", name: "الرقية العامة", use: "بداية كل جلسة، وللكشف قبل تحديد الحالة" },
  { id: "h_ayn", name: "آيات العين والحسد", use: "للمعيون والمحسود وما يتبعها من أمراض" },
  { id: "h_sihr", name: "آيات السحر", use: "لأنواع السحر جميعها، مع الدعاء بإبطال النوع" },
  { id: "h_jinn", name: "آيات الجن والمس", use: "للمس والصرع والمس العاشق" },
  { id: "h_harq", name: "آيات الحرق", use: "تُقرأ بتركيز مع النفث على موضع الألم، وعلى الماء والزيت والعسل" },
  { id: "h_adhab", name: "آيات العذاب", use: "للعارض المعاند حين تثبت الأعراض" },
  { id: "h_shifa", name: "آيات الشفاء", use: "للأمراض العضوية والنفسية، وبعد كل رقية" },
  { id: "h_zawaj", name: "آيات الزواج والمحبة", use: "لتعطيل الزواج والتفريق والربط ونفور الزوجين" },
  { id: "h_ilm", name: "آيات العلم والحكمة", use: "لتعطيل الدراسة والنسيان وعين الامتحانات" },
  { id: "h_khalq", name: "آيات الخلق والإنجاب", use: "لتأخر الحمل والإسقاط وأعراض الرحم" },
];

const MAP: Record<string, string[]> = {
  ayn: ["h_ayn", "h_shifa"], atfal: ["h_ayn"], mass: ["h_jinn", "h_harq", "h_adhab"], ishq: ["h_jinn", "h_harq", "h_zawaj"],
  waswas: ["h_jinn", "h_harq"], junun: ["h_jinn", "h_sihr", "h_adhab"], hawatif: ["h_sihr", "h_jinn"],
  zawaj: ["h_zawaj", "h_sihr"], tafriq: ["h_zawaj", "h_sihr"], mahabba: ["h_zawaj", "h_sihr"], rabt: ["h_zawaj", "h_sihr"],
  injab: ["h_khalq", "h_sihr"], marad: ["h_shifa", "h_sihr"], nazif: ["h_khalq", "h_sihr"], khumul: ["h_sihr", "h_ilm"],
};
// آيات الحبشي المقترحة لحالات المريض (تُضاف الرقية العامة أولاً دائماً)
export function habashiFor(cats: string[]): string[] {
  const out = ["h_general"];
  for (const c of cats) for (const k of MAP[c] ?? ["h_sihr"]) if (!out.includes(k)) out.push(k);
  return out;
}

export function HabashiSets({ ids, openFirst = false }: { ids: string[]; openFirst?: boolean }) {
  const d = useHabashi();
  if (!d) return <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />جارٍ تحميل رقى الشيخ خالد الحبشي…</div>;
  return <div className="space-y-3">{ids.filter((k) => d[k]).map((k, i) => <VerseSetCard key={k} id={k} set={d[k]} defaultOpen={openFirst && i === 0} />)}</div>;
}

/** مكتبة رقى الحبشي كاملة، مع تصنيف كل مجموعة ومتى تُستعمل */
export function HabashiLibrary() {
  const [sel, setSel] = useState("h_general");
  const cur = HABASHI_SETS.find((x) => x.id === sel)!;
  return (
    <div className="space-y-4" data-testid="habashi-library">
      <div className="rounded-xl border border-card-border bg-card p-5">
        <h3 className="font-semibold">رقى الشيخ خالد الحبشي</h3>
        <p className="mt-1 text-sm leading-7 text-muted-foreground">
          المجموعات العشر من مكتبة الآيات على موقعه الرسمي، بنص المصحف العثماني. يوصي الشيخ بالبدء بالرقية العامة، ثم اختيار الآيات بحسب الشكوى والتنويع بينها، وتكرار ما يتأثر به المريض.
        </p>
        <a href="https://www.alroqya.com/ayat/" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"><ExternalLink className="h-3.5 w-3.5" />مكتبة الآيات — alroqya.com</a>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {HABASHI_SETS.map((h) => (
          <button key={h.id} onClick={() => setSel(h.id)} data-testid={`habashi-${h.id}`}
            className={cn("rounded-lg border p-3 text-right text-sm transition-colors", sel === h.id ? "border-primary bg-primary/[0.07]" : "border-border bg-card hover:border-primary/40")}>
            <div className="font-semibold">{h.name}</div>
            <div className="mt-0.5 line-clamp-2 text-[11px] leading-5 text-muted-foreground">{h.use}</div>
          </button>
        ))}
      </div>
      <p className="text-sm"><span className="font-medium text-gold">متى تُقرأ: </span>{cur.use}</p>
      <HabashiSets key={sel} ids={[sel]} openFirst />
    </div>
  );
}

/* ———————— منهج التشخيص والتوصيف عند الشيخ خالد الحبشي ———————— */
export const METHOD: { id: string; title: string; points: string[]; ask?: string[] }[] = [
  { id: "m1", title: "١. الاستماع للشكوى", points: ["لماذا جاء إلى الراقي؟ وماذا قال الأطباء؟", "تُفصَّل الشكوى نقطة نقطة، ولا يُكتفى بالعناوين العامة."], ask: ["العمر والحالة الاجتماعية والعمل", "المحافظة على الصلاة والأذكار", "هل يلبس تمائم أو حروزاً أو زار ساحراً؟"] },
  { id: "m2", title: "٢. تفاصيل الأعراض", points: ["متى تأتي: في اليقظة أم النوم؟ في الصلاة؟ في العمل أم البيت؟", "هل تخفّ عند السفر وتعود عند الرجوع؟ هل ترتبط بمكان أو شخص معين؟", "متى بدأت، وبعد أي حدث: زواج، خطبة، نجاح، ولادة، شراء بيت، زيارة، أكل عند أحد؟"] },
  { id: "m3", title: "٣. المنامات", points: ["من يظهر فيها؟ وهل تتكرر؟ (قطط، كلاب، عقارب، أفاعٍ، نساء متغطيات، أقارب ينظرون بحقد).", "المنامات قرينة تُستأنس بها، وليست دليلاً يُبنى عليه."] },
  { id: "m4", title: "٤. الأطباء والأدوية", points: ["أسماء الأدوية ومدة استعمالها وجرعاتها، ونتائج الفحوص.", "لا يُطلب ترك الدواء؛ الرقية والطب يجتمعان."] },
  { id: "m5", title: "٥. العلاجات السابقة", points: ["ما الرقى والوصفات التي جرّبها؟ وما أثرها؟", "حتى لا يُكرَّر ما لم ينفع، ويُعرف ما تأثر به."] },
  { id: "m6", title: "٦. الكشف بالرقية", points: ["يبدأ بالرقية العامة، أو بآيات العين أو السحر بحسب الشكوى، وينوّع بين المجموعات.", "يراقب الحركات والتنفس والصوت وتغير الوجه وحركة الأطراف.", "يسأل المريض بعد القراءة: ماذا شعرت؟ (صداع، ظهر، معدة، عورة، أذن، تنميل، حرارة).", "لا يوحي للمريض بتفسير، ولا يعتمد على علامة واحدة."] },
  { id: "m7", title: "٧. الاستعانة بالمواد", points: ["النفث، والماء والزيت المقروء، والمسك والروائح القوية، والأعشاب كالفيجل والحلتيت، والرقية المسجّلة، أو مكبر الصوت على موضع الألم.", "ردود الفعل قرائن لا براهين، والقيء وحده لا يعني سحراً."] },
];

export const METHOD_SOURCES = [
  { t: "الشيخ خالد الحبشي: طريقة التشخيص (يوتيوب)", u: "https://www.youtube.com/watch?v=17p-QfddKEM" },
  { t: "كيف يشخّص الراقي الحالة", u: "https://www.youtube.com/watch?v=pjCYv-XjO7M" },
  { t: "علامات الكشف أثناء الرقية", u: "https://www.youtube.com/watch?v=Ds4ICqp7w0A" },
  { t: "أسئلة الراقي للمريض", u: "https://www.youtube.com/watch?v=pN_CIdb0oxc" },
  { t: "كيف تختار الآيات المناسبة — alroqya.com", u: "https://www.alroqya.com/rodod/2648/" },
];

export type Intake = Record<string, string>;
export const INTAKE_FIELDS: { k: string; label: string; ph: string }[] = [
  { k: "complaint", label: "الشكوى الأساسية", ph: "لماذا جاء؟ تفاصيل كل عرض" },
  { k: "onset", label: "متى بدأت وبعد أي حدث", ph: "بعد الزواج، بعد زيارة، منذ سنتين…" },
  { k: "pattern", label: "متى تشتد وأين", ph: "في البيت، في الصلاة، عند شخص معين، تخف بالسفر…" },
  { k: "dreams", label: "المنامات المتكررة", ph: "قطط، أفاعٍ، سقوط…" },
  { k: "medical", label: "الأطباء والأدوية", ph: "التشخيص الطبي، الأدوية والجرعات" },
  { k: "previous", label: "العلاجات السابقة وأثرها", ph: "رقى، وصفات، تحسن أو لا" },
  { k: "background", label: "العمر والحال والتدين", ph: "متزوج، يعمل، يحافظ على الصلاة، تمائم…" },
];

export function DiagnosisMethod({ intake, onIntake }: { intake?: Intake; onIntake?: (v: Intake) => void }) {
  const [open, setOpen] = useState<string>("m1");
  const [done, setDone] = useState<string[]>([]);
  return (
    <div className="rounded-xl border border-card-border bg-card p-5" data-testid="panel-method">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">منهج التشخيص والتوصيف <span className="text-sm font-normal text-gold">— الشيخ خالد الحبشي</span></h3>
        <span className="text-xs text-muted-foreground">{done.length}/{METHOD.length} خطوات</span>
      </div>
      <ol className="space-y-1.5">
        {METHOD.map((m) => {
          const on = open === m.id, ok = done.includes(m.id);
          return (
            <li key={m.id} className={cn("rounded-lg border", on ? "border-primary/40 bg-primary/[0.04]" : "border-border")}>
              <div className="flex items-center gap-2 px-3 py-2">
                <button type="button" aria-label="تمت" onClick={() => setDone((d) => (ok ? d.filter((x) => x !== m.id) : [...d, m.id]))}
                  className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", ok ? "border-primary bg-primary text-primary-foreground" : "border-input")} data-testid={`method-done-${m.id}`}>
                  {ok && <Check className="h-3 w-3" strokeWidth={3} />}
                </button>
                <button type="button" className="flex-1 text-right text-sm font-medium" onClick={() => setOpen(on ? "" : m.id)} data-testid={`method-${m.id}`}>{m.title}</button>
              </div>
              {on && (
                <div className="space-y-2 px-4 pb-3 text-sm leading-7">
                  <ul className="list-disc space-y-0.5 pr-4">{m.points.map((p) => <li key={p}>{p}</li>)}</ul>
                  {m.ask && <div className="text-xs text-muted-foreground">يسأل أيضاً: {m.ask.join(" · ")}</div>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {onIntake && (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {INTAKE_FIELDS.map((f) => (
            <label key={f.k} className={cn("block text-xs", f.k === "complaint" && "sm:col-span-2")}>
              <span className="font-medium">{f.label}</span>
              <textarea rows={f.k === "complaint" ? 2 : 1} placeholder={f.ph} value={intake?.[f.k] ?? ""} onChange={(e) => onIntake({ ...(intake ?? {}), [f.k]: e.target.value })}
                className="mt-1 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" data-testid={`intake-${f.k}`} />
            </label>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {METHOD_SOURCES.map((s) => <a key={s.u} href={s.u} target="_blank" rel="noopener noreferrer" className="hover:underline">{s.t}</a>)}
      </div>
    </div>
  );
}

/** نص المقابلة لإضافته إلى ملاحظات الجلسة */
export const intakeText = (i?: Intake) => INTAKE_FIELDS.filter((f) => i?.[f.k]?.trim()).map((f) => `${f.label}: ${i![f.k].trim()}`).join("\n");
