import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, CalendarDays, Clock, Moon } from "lucide-react";
import { SYMPTOMS, SYMPTOM_GROUPS, type SymptomGroup, VERSES, DUAS, toArabicDigits, parseSym, encodeSym, SEV_NAMES, type SymDetail } from "@/data/kb";
import { buildSlots, fmtDate, fmtTime, hijri, isSunnahHijamaDay, upcomingDays, type Booked, type PublicConfig } from "@/lib/ruqyah";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function SymptomPicker({ value, onChange, compact, showNotes }: { value: string[]; onChange: (v: string[]) => void; compact?: boolean; showNotes?: boolean }) {
  const groups = Object.keys(SYMPTOM_GROUPS) as SymptomGroup[];
  const map = useMemo(() => new Map(value.map((v) => [parseSym(v).id, v])), [value]);
  const toggle = (id: string) => onChange(map.has(id) ? value.filter((v) => parseSym(v).id !== id) : [...value, id]);
  const update = (id: string, patch: Partial<SymDetail>) =>
    onChange(value.map((v) => { const d = parseSym(v); return d.id === id ? encodeSym({ ...d, ...patch }) : v; }));
  return (
    <div className="space-y-6">
      {groups.map((g) => {
        const items = SYMPTOMS.filter((s) => s.group === g);
        const count = items.filter((s) => map.has(s.id)).length;
        return (
          <section key={g}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">{SYMPTOM_GROUPS[g]}</h3>
              {count > 0 && <span className="text-xs font-medium text-primary">{toArabicDigits(count)} محدد</span>}
            </div>
            <div className={cn("grid items-start gap-2", compact ? "sm:grid-cols-2 xl:grid-cols-3" : "sm:grid-cols-2")}>
              {items.map((s) => {
                const raw = map.get(s.id);
                const on = !!raw;
                const d = raw ? parseSym(raw) : null;
                return (
                  <div key={s.id} className={cn("rounded-xl border transition-colors", on ? "border-primary/60 bg-primary/[0.05]" : "border-border bg-card hover:border-primary/40")}>
                    <button type="button" data-testid={`symptom-${s.id}`} onClick={() => toggle(s.id)} aria-pressed={on}
                      className="flex w-full items-start gap-2.5 px-3 py-2.5 text-right text-sm leading-relaxed">
                      <span className={cn("mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border", on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background")}>
                        {on && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{s.text}</span>
                      {s.gen && <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground" title="عرض عام كثير الأسباب">عام</span>}
                    </button>
                    {d && (
                      <div className="space-y-2 border-t border-primary/15 px-3 pb-3 pt-2" data-testid={`symptom-detail-${s.id}`}>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="ml-1 text-[11px] text-muted-foreground">الشدة</span>
                          {([1, 2, 3] as const).map((v) => (
                            <button key={v} type="button" onClick={() => update(s.id, { sev: v })} data-testid={`sev-${s.id}-${v}`}
                              className={cn("rounded-full border px-2 py-0.5 text-[11px]", d.sev === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background")}>{SEV_NAMES[v]}</button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {([["r", "يشتد عند سماع الرقية"], ["n", "الفحوص الطبية سليمة"], ["m", "له سبب طبي معروف"]] as const).map(([k, label]) => (
                            <button key={k} type="button" onClick={() => update(s.id, { [k]: !d[k] } as Partial<SymDetail>)} data-testid={`flag-${s.id}-${k}`}
                              className={cn("rounded-full border px-2 py-0.5 text-[11px]", d[k] ? (k === "m" ? "border-destructive/50 bg-destructive/10 text-destructive" : "border-[hsl(var(--gold))] bg-[hsl(var(--gold)/0.15)] text-foreground") : "border-border bg-background text-muted-foreground")}>
                              {d[k] ? "✓ " : ""}{label}
                            </button>
                          ))}
                        </div>
                        {showNotes && s.note && <p className="rounded-lg bg-background/70 px-2.5 py-1.5 text-[11.5px] leading-5 text-muted-foreground">{s.note}</p>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function SlotPicker({
  cfg, service, date, start, onDate, onStart,
}: {
  cfg: PublicConfig; service: "ruqyah" | "hijama"; date: string; start: number | null;
  onDate: (d: string) => void; onStart: (m: number | null) => void;
}) {
  const days = useMemo(() => upcomingDays(cfg), [cfg]);
  const from = days[0], to = days[days.length - 1];
  const { data: booked, isLoading } = useQuery<Booked[]>({
    queryKey: ["/api/public/booked?from=" + from + "&to=" + to],
    enabled: !!from,
    refetchInterval: 20000,
    staleTime: 0,
  });
  const slots = useMemo(() => (date && booked ? buildSlots(cfg, date, service, booked) : []), [cfg, date, service, booked]);
  const freeCount = (d: string) => (booked ? buildSlots(cfg, d, service, booked).filter((s) => s.status === "free").length : 0);

  if (!days.length) return <p className="text-sm text-muted-foreground">لا توجد أيام عمل متاحة حالياً.</p>;
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-primary" /> اختر اليوم</div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {days.map((d) => {
            const h = hijri(d);
            const sunnah = service === "hijama" && isSunnahHijamaDay(d);
            const free = freeCount(d);
            return (
              <button
                key={d}
                type="button"
                data-testid={`day-${d}`}
                onClick={() => { onDate(d); onStart(null); }}
                className={cn(
                  "relative flex min-w-[104px] shrink-0 flex-col items-center gap-0.5 rounded-md border px-3 py-2 text-center",
                  date === d ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/40",
                )}
              >
                <span className="text-sm font-semibold">{fmtDate(d).split("،")[0]}</span>
                <span className="text-xs opacity-80">{fmtDate(d).split("،").slice(1).join("،") || fmtDate(d)}</span>
                <span className="text-[11px] opacity-70">{h.label}</span>
                <span className={cn("mt-1 text-[11px] font-medium", date === d ? "" : free ? "text-primary" : "text-destructive")}>
                  {isLoading ? "…" : free ? `${toArabicDigits(free)} وقت متاح` : "ممتلئ"}
                </span>
                {sunnah && <span className="absolute -top-2 left-1 rounded-full bg-[hsl(38_62%_45%)] px-1.5 text-[10px] text-white">سُنّة</span>}
              </button>
            );
          })}
        </div>
        {service === "hijama" && <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><Moon className="h-3.5 w-3.5" /> الأيام المعلّمة «سُنّة» توافق ١٧ و١٩ و٢١ من الشهر الهجري، وهي أيام الحجامة المستحبة.</p>}
      </div>
      {date && (
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><Clock className="h-4 w-4 text-primary" /> الأوقات في {fmtDate(date)} — مدة الجلسة {toArabicDigits(cfg.durations[service])} دقيقة</div>
          {isLoading ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-11" />)}</div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
              {slots.map((s) => (
                <button
                  key={s.start}
                  type="button"
                  disabled={s.status !== "free"}
                  data-testid={`slot-${s.start}`}
                  onClick={() => onStart(s.start)}
                  className={cn(
                    "flex h-12 flex-col items-center justify-center rounded-md border text-sm transition-colors",
                    s.status === "booked" && "cursor-not-allowed border-destructive/25 bg-destructive/[0.06] text-destructive/80",
                    s.status === "past" && "cursor-not-allowed border-border bg-muted text-muted-foreground/60",
                    s.status === "free" && (start === s.start ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary"),
                  )}
                >
                  <span className="font-medium">{fmtTime(s.start)}</span>
                  {s.status === "booked" && <span className="text-[10px]">محجوز</span>}
                  {s.status === "past" && <span className="text-[10px]">انتهى</span>}
                </button>
              ))}
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-border bg-card" /> متاح</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-destructive/25 bg-destructive/[0.06]" /> محجوز</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-primary" /> اختيارك</span>
          </div>
        </div>
      )}
    </div>
  );
}

type VSet = { title: string; url?: string; blocks: { ref: string; surahName: string; from: number; to: number; ayahs: { n: number; t: string }[] }[] };
export function VerseSetView({ setKey, defaultOpen = true }: { setKey: string; defaultOpen?: boolean }) {
  const set = VERSES[setKey];
  if (!set) return null;
  return <VerseSetCard set={set} id={setKey} defaultOpen={defaultOpen} />;
}

export function VerseSetCard({ set, id, defaultOpen = true }: { set: VSet; id: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [limit, setLimit] = useState(40);
  const total = set.blocks.reduce((a, b) => a + b.ayahs.length, 0);
  return (
    <div className="mushaf rounded-lg p-4 sm:p-6" data-testid={`verses-${id}`}>
      <button type="button" onClick={() => setOpen(!open)} className="no-print mb-1 flex w-full items-center justify-between gap-3 text-right">
        <h4 className="text-base font-semibold gold">{set.title}</h4>
        <span className="shrink-0 text-xs text-muted-foreground">{open ? "إخفاء" : "عرض"} · {toArabicDigits(total)} آية</span>
      </button>
      {set.url && <a href={set.url} target="_blank" rel="noopener noreferrer" className="no-print text-[11px] text-muted-foreground underline-offset-2 hover:underline">المصدر: الموقع الرسمي للشيخ</a>}
      {open && (
        <div className="mt-3 space-y-5">
          {set.blocks.slice(0, limit).map((b, i) => (
            <div key={b.ref + i}>
              <div className="mb-1 text-xs font-medium text-muted-foreground">
                سورة {b.surahName} — {b.from === b.to ? `الآية ${toArabicDigits(b.from)}` : `الآيات ${toArabicDigits(b.from)}–${toArabicDigits(b.to)}`}
              </div>
              <p className="quran text-justify" dir="rtl">
                {b.ayahs.map((a) => (
                  <span key={a.n}>
                    {a.t}
                    <span className="ayah-num">{toArabicDigits(a.n)}</span>{" "}
                  </span>
                ))}
              </p>
            </div>
          ))}
          {set.blocks.length > limit && (
            <button type="button" className="no-print w-full rounded-md border border-dashed border-border py-2 text-sm text-primary" onClick={() => setLimit((l) => l + 60)} data-testid={`more-${id}`}>
              عرض المزيد ({toArabicDigits(set.blocks.length - limit)} مقطعاً متبقياً)
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function DuaCard({ id }: { id: string }) {
  const d = DUAS[id];
  if (!d) return null;
  return (
    <div className="rounded-lg border border-card-border bg-card p-4" data-testid={`dua-${id}`}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{d.title}</h4>
        <span className="text-xs text-muted-foreground">{d.source}</span>
      </div>
      <p className="dua-text">{d.text}</p>
      {d.count && <p className="mt-1 text-xs gold font-medium">{d.count}</p>}
    </div>
  );
}

export function Disclaimer() {
  return (
    <p className="rounded-md border border-[hsl(38_45%_75%)] bg-accent/60 px-3 py-2 text-xs leading-relaxed text-accent-foreground">
      هذا الترجيح مبني على الأعراض المشهورة في كتب الرقية الشرعية وتجارب الرقاة، وهو اجتهاد يساعد الراقي على تحديد اتجاه العلاج وليس تشخيصاً قطعياً. الأعراض تتداخل بين الحالات، ولا بد من مراجعة الطبيب لاستبعاد الأسباب العضوية والنفسية، والشفاء بيد الله وحده.
    </p>
  );
}
