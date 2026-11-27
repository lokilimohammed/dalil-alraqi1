import { toArabicDigits } from "@/data/kb";
import { cn } from "@/lib/utils";

export function Bars({ series, height = 64 }: { series: { date: string; pct: number }[]; height?: number }) {
  return (
    <div className="flex items-end gap-[3px]" style={{ height }} dir="ltr" aria-label="نسبة الإنجاز اليومية">
      {series.map((s) => (
        <div key={s.date} className="flex h-full flex-1 flex-col justify-end rounded-t-sm bg-muted" title={`${s.date}: ${s.pct}%`}>
          <div className={cn("w-full rounded-t-sm", s.pct >= 80 ? "bg-primary" : s.pct > 0 ? "bg-primary/50" : "")} style={{ height: `${s.pct}%` }} />
        </div>
      ))}
    </div>
  );
}

/** منحنى تقييم المريض لحاله (٠–١٠) */
export function ScoreLine({ points, sessions = [] }: { points: { date: string; score: number }[]; sessions?: string[] }) {
  if (points.length === 0) return <p className="py-6 text-center text-xs text-muted-foreground">لم يسجّل المريض تقييماً لحاله بعد</p>;
  const W = 320, H = 110, P = 14;
  const t0 = +new Date(points[0].date), t1 = Math.max(+new Date(points[points.length - 1].date), t0 + 864e5);
  const x = (d: string) => P + ((+new Date(d) - t0) / (t1 - t0)) * (W - 2 * P);
  const y = (v: number) => H - P - (v / 10) * (H - 2 * P);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ direction: "ltr" }} role="img" aria-label="تطور الحالة">
      {[0, 5, 10].map((v) => <g key={v}><line x1={P} x2={W - P} y1={y(v)} y2={y(v)} stroke="hsl(var(--border))" strokeDasharray="3 4" /><text x={2} y={y(v) + 3} fontSize="8" fill="hsl(var(--muted-foreground))">{toArabicDigits(v)}</text></g>)}
      {sessions.filter((d) => +new Date(d) >= t0 && +new Date(d) <= t1).map((d) => <line key={d} x1={x(d)} x2={x(d)} y1={P} y2={H - P} stroke="hsl(var(--gold))" strokeWidth="1.2" opacity=".7" />)}
      <path d={path} fill="none" stroke="hsl(var(--primary))" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.score)} r="2.8" fill="hsl(var(--primary))"><title>{`${p.date}: ${p.score}/10`}</title></circle>)}
    </svg>
  );
}
