import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { premiumQuery } from "@/data/premium";
import { Label } from "@/components/ui/label";
import { Loader2, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, setRaqiToken } from "@/lib/queryClient";
import { patchSession, prefetchRaqi, useSession } from "@/lib/session";

const load = () => import("./raqi");
const Panel = lazy(load);

const errText = (e: Error) => {
  const m = e.message.replace(/^\d+:\s*/, "");
  try { return JSON.parse(m).message as string; } catch { return m; }
};

/** بوابة لوحة الراقي: خفيفة وسريعة، وتحمّل اللوحة في الخلفية أثناء كتابة الرمز */
export function RaqiGate() {
  const { data: s, isLoading } = useSession();
  const [pin, setPin] = useState("");
  const [remember, setRemember] = useState(true);
  const [err, setErr] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { load(); }, []);
  useEffect(() => { if (s?.raqi) prefetchRaqi(); }, [s?.raqi]);

  const [pin2, setPin2] = useState("");
  const [oname, setOname] = useState("");
  const setup = useMutation({
    mutationFn: async () => {
      if (pin.length < 4) throw new Error("الرمز يجب ألا يقل عن ٤ خانات");
      if (pin !== pin2) throw new Error("الرمزان غير متطابقين");
      return (await apiRequest("POST", "/api/raqi/setup", { pin, name: oname, remember, label: navigator.userAgent.includes("Mobile") ? "هاتف" : "حاسوب" })).json();
    },
    onSuccess: (r: { token: string; role: "owner"; name: string }) => { setRaqiToken(r.token); prefetchRaqi(); patchSession({ raqi: true, token: r.token, role: "owner", name: r.name, needsSetup: false }); },
    onError: (e: Error) => setErr(errText(e)),
  });
  const login = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/raqi/login", { pin, remember, label: navigator.userAgent.includes("Mobile") ? "هاتف" : "حاسوب" })).json(),
    onSuccess: (r: { token: string; role: "owner" | "raqi"; name: string }) => { setRaqiToken(r.token); prefetchRaqi(); patchSession({ raqi: true, token: r.token, role: r.role, name: r.name }); },
    // الموقع جديد ولم يُضبط رمز المالك بعد
    onError: (e: Error) => { if (e.message.includes("setup")) { patchSession({ needsSetup: true }); return; } setErr(errText(e)); setPin(""); ref.current?.focus(); },
  });

  const prem = useQuery({ ...premiumQuery, enabled: !!s?.raqi });
  if (isLoading) return <div className="mx-auto max-w-sm px-4 py-16"><Skeleton className="h-56 rounded-2xl" /></div>;
  if (s?.raqi && prem.isLoading)
    return <div className="mx-auto max-w-6xl space-y-3 px-4 py-6"><Skeleton className="h-11" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
  if (s?.raqi)
    return (
      <Suspense fallback={<div className="mx-auto max-w-6xl space-y-3 px-4 py-6"><Skeleton className="h-11" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>}>
        <Panel />
      </Suspense>
    );

  if (s?.needsSetup)
    return (
      <div className="mx-auto max-w-sm px-4 py-14" data-testid="setup-card">
        <div className="rounded-2xl border border-card-border bg-card p-6 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><ShieldCheck className="h-6 w-6" /></div>
          <h1 className="mt-4 text-lg font-bold">إعداد المالك لأول مرة</h1>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">اختر رمزك السري الخاص كمالك للموقع. به تدخل لوحة التحكم وتضيف الرقاة وتحدد ما هو مجاني وما هو مدفوع. لا تشاركه مع أحد.</p>
          <form className="mt-5 space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); setup.mutate(); }}>
            <div><Label htmlFor="oname">اسمك (يظهر في رسائل المرضى)</Label><Input id="oname" value={oname} onChange={(e) => setOname(e.target.value)} className="mt-1" data-testid="input-owner-name" /></div>
            <div><Label htmlFor="p1">الرمز السري (٤ خانات فأكثر)</Label><Input id="p1" type="password" inputMode="numeric" dir="ltr" value={pin} onChange={(e) => { setPin(e.target.value); setErr(""); }} className="mt-1 h-11 text-center text-lg tracking-[0.4em]" data-testid="input-setup-pin" /></div>
            <div><Label htmlFor="p2">أعد كتابة الرمز</Label><Input id="p2" type="password" inputMode="numeric" dir="ltr" value={pin2} onChange={(e) => { setPin2(e.target.value); setErr(""); }} className="mt-1 h-11 text-center text-lg tracking-[0.4em]" data-testid="input-setup-pin2" /></div>
            {err && <p className="text-sm text-destructive" data-testid="text-setup-error">{err}</p>}
            <label className="flex items-center justify-between gap-3 rounded-lg bg-secondary/70 p-3 text-sm"><span>تذكّر هذا الجهاز</span><Switch checked={remember} onCheckedChange={setRemember} /></label>
            <Button type="submit" className="h-11 w-full text-base" disabled={!pin || !pin2 || setup.isPending} data-testid="button-setup">{setup.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "حفظ والدخول"}</Button>
          </form>
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-sm px-4 py-14">
      <div className="rounded-2xl border border-card-border bg-card p-6 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><Lock className="h-6 w-6" /></div>
        <h1 className="mt-4 text-lg font-bold">دخول الرقاة</h1>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">هذه الصفحة خاصة بالرقاة. أدخل رمزك السري (رمز المالك أو رمز الراقي) للمتابعة.</p>
        <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); setErr(""); login.mutate(); }}>
          <Input ref={ref} autoFocus type="password" inputMode="numeric" dir="ltr" value={pin} onChange={(e) => { setPin(e.target.value); setErr(""); }}
            placeholder="••••" className="h-12 text-center text-xl tracking-[0.5em]" data-testid="input-pin" aria-invalid={!!err} />
          {err && <p className="text-sm text-destructive" data-testid="text-login-error">{err}</p>}
          <label className="flex items-start justify-between gap-3 rounded-lg bg-secondary/70 p-3 text-sm">
            <span className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>تذكّر هذا الجهاز<span className="block text-xs text-muted-foreground">يدخل مباشرة في المرات القادمة دون رمز</span></span></span>
            <Switch checked={remember} onCheckedChange={setRemember} data-testid="switch-remember" />
          </label>
          <Button type="submit" className="h-11 w-full text-base" disabled={!pin || login.isPending} data-testid="button-login">
            {login.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "دخول"}
          </Button>
        </form>
      </div>
    </div>
  );
}
