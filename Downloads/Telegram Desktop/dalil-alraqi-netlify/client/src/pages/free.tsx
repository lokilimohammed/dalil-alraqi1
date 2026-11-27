import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, HandHeart, Leaf, Moon, Search, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DuaCard, VerseSetView, Disclaimer } from "@/components/shared";
import { DescribePage, Locked, PublicDreams, PublicRemedies } from "@/components/premium";
import { DUAS, GENERAL_PROGRAM, VERSES } from "@/data/kb";
import type { PublicConfig } from "@/lib/ruqyah";

/** الصفحة المجانية: رقى وأدعية ونصائح، وما يفتحه المالك للعامة */
export default function FreePage() {
  const { data: cfg } = useQuery<PublicConfig & { access?: { library: boolean; describe: boolean; dreams: boolean; remedies: boolean } }>({ queryKey: ["/api/public/config"] });
  const a = cfg?.access ?? { library: true, describe: true, dreams: false, remedies: false };
  const tabs = [
    a.library && ["ruqya", "الرقية الشرعية", BookOpen], a.library && ["duas", "الأدعية والأذكار", HandHeart], a.library && ["tips", "نصائح عامة", ShieldCheck],
    a.describe && ["check", "حالتي", Search], a.dreams && ["dreams", "المنامات", Moon], a.remedies && ["rx", "الوصفات", Leaf],
  ].filter(Boolean) as [string, string, typeof Moon][];
  const [tab, setTab] = useState("");
  const cur = tab || tabs[0]?.[0] || "";
  if (!cfg) return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-muted-foreground">جارٍ التحميل…</div>;
  if (!tabs.length) return <div className="mx-auto max-w-3xl px-4 py-10"><Locked what="هذا القسم" /></div>;
  const keys = Object.keys(VERSES);
  return (
    <div className="mx-auto max-w-3xl px-4 py-6" data-testid="page-free">
      <h1 className="text-xl font-bold">القسم المجاني</h1>
      <p className="mb-4 text-sm text-muted-foreground">رقى شرعية وأدعية ونصائح عامة متاحة للجميع. البرنامج العلاجي الخاص بحالتك يضعه الراقي بعد المقابلة.</p>
      <Tabs value={cur} onValueChange={setTab}>
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1 bg-secondary p-1">
          {tabs.map(([id, label, Icon]) => <TabsTrigger key={id} value={id} data-testid={`free-tab-${id}`}><Icon className="ml-1.5 h-4 w-4" />{label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="ruqya" className="space-y-3">{cur === "ruqya" && keys.map((k, i) => <VerseSetView key={k} setKey={k} defaultOpen={i === 0} />)}</TabsContent>
        <TabsContent value="duas" className="grid gap-3 md:grid-cols-2">{cur === "duas" && Object.keys(DUAS).map((id) => <DuaCard key={id} id={id} />)}</TabsContent>
        <TabsContent value="tips"><ol className="list-inside list-decimal space-y-2 rounded-xl border border-card-border bg-card p-5 text-sm leading-7">{GENERAL_PROGRAM.map((g) => <li key={g}>{g}</li>)}</ol><div className="mt-4"><Disclaimer /></div></TabsContent>
        <TabsContent value="check">{cur === "check" && <DescribePage />}</TabsContent>
        <TabsContent value="dreams">{cur === "dreams" && <PublicDreams />}</TabsContent>
        <TabsContent value="rx">{cur === "rx" && <PublicRemedies />}</TabsContent>
      </Tabs>
    </div>
  );
}
