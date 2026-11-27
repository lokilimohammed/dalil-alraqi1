import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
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

  const login = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/raqi/login", { pin, remember, label: navigator.userAgent.includes("Mobile") ? "هاتف" : "حاسوب" })).json(),
    onSuccess: (r: { token: string }) => { setRaqiToken(r.token); prefetchRaqi(); patchSession({ raqi: true, token: r.token }); },
    onError: (e: Error) => { setErr(errText(e)); setPin(""); ref.current?.focus(); },
  });

  if (isLoading) return <div className="mx-auto max-w-sm px-4 py-16"><Skeleton className="h-56 rounded-2xl" /></div>;
  if (s?.raqi)
    return (
      <Suspense fallback={<div className="mx-auto max-w-6xl space-y-3 px-4 py-6"><Skeleton className="h-11" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>}>
        <Panel />
      </Suspense>
    );

  return (
    <div className="mx-auto max-w-sm px-4 py-14">
      <div className="rounded-2xl border border-card-border bg-card p-6 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><Lock className="h-6 w-6" /></div>
        <h1 className="mt-4 text-lg font-bold">دخول الراقي</h1>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">هذه الصفحة خاصة بالراقي. أدخل الرمز السري للمتابعة.</p>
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
