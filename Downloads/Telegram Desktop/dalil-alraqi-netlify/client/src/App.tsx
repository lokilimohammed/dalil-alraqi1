import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Switch, Route, Router, Link, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DirectionProvider } from "@radix-ui/react-direction";
import { CalendarPlus, Gift, LayoutDashboard, Moon, Sun, UserRound } from "lucide-react";
import NotFound from "@/pages/not-found";
import Booking from "@/pages/booking";
import { RaqiGate } from "@/pages/raqi-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { applyTheme, isDark, useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const PatientPage = lazy(() => import("@/pages/patient"));
const FreePage = lazy(() => import("@/pages/free"));

export function Mark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 2l3.2 5.6L25.9 6l-1.6 6.6L30 16l-5.7 3.4 1.6 6.6-6.7-1.6L16 30l-3.2-5.6L6.1 26l1.6-6.6L2 16l5.7-3.4L6.1 6l6.7 1.6z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M19.5 11.5a6 6 0 1 0 0 9 4.8 4.8 0 1 1 0-9z" fill="currentColor" />
    </svg>
  );
}

function ThemeToggle() {
  const [d, setD] = useState(isDark());
  useEffect(() => applyTheme(d), [d]);
  return (
    <button type="button" onClick={() => setD(!d)} aria-label={d ? "الوضع النهاري" : "الوضع الليلي"} title={d ? "الوضع النهاري" : "الوضع الليلي"}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-foreground hover:bg-secondary" data-testid="button-theme">
      {d ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

function Header() {
  const [loc, navigate] = useLocation();
  const { data: s } = useSession();
  // مدخل خفي للراقي: خمس نقرات متتالية على الشعار
  const taps = useRef<number[]>([]);
  const onLogo = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2500), now];
    if (taps.current.length >= 5) { taps.current = []; navigate("/raqi"); }
    else if (loc !== "/" && taps.current.length === 1) navigate("/");
  };
  const item = (href: string, label: string, id: string, Icon: typeof Moon, active: boolean) => (
    <Link href={href} data-testid={`nav-${id}`}
      className={cn("flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium", active ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground hover:bg-secondary")}>
      <Icon className="h-4 w-4" /><span className={cn(id === "raqi" && "hidden sm:inline")}>{label}</span>
    </Link>
  );
  return (
    <header className="no-print sticky top-0 z-30 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <button type="button" onClick={onLogo} className="flex select-none items-center gap-2.5 text-primary" data-testid="logo" aria-label="دليل الراقي">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-[hsl(var(--gold-soft))] shadow-sm dark:text-[hsl(var(--gold))]"><Mark className="h-7 w-7" /></span>
          <div className="text-right leading-tight">
            <div className="font-bold text-foreground">دليل الراقي</div>
            <div className="hidden text-[11px] text-muted-foreground sm:block">الرقية الشرعية · الحجامة · المواعيد</div>
          </div>
        </button>
        <nav className="flex items-center gap-1">
          {item("/", "حجز", "booking", CalendarPlus, loc === "/")}
          {item("/free", "مجاني", "free", Gift, loc.startsWith("/free"))}
          {item(s?.patientCode ? `/p/${s.patientCode}` : "/p", "صفحتي", "me", UserRound, loc.startsWith("/p"))}
          {s?.raqi && item("/raqi", "اللوحة", "raqi", LayoutDashboard, loc.startsWith("/raqi"))}
          <ThemeToggle />
        </nav>
      </div>
      <div className="gold-line" />
    </header>
  );
}

const PageFallback = () => <div className="mx-auto max-w-3xl space-y-3 px-4 py-10"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>;

function AppRouter() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Switch>
        <Route path="/" component={Booking} />
        <Route path="/raqi" component={RaqiGate} />
        <Route path="/free" component={FreePage} />
        <Route path="/p">{() => <PatientPage code="" />}</Route>
        <Route path="/p/:code">{(p) => <PatientPage code={p.code} />}</Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <DirectionProvider dir="rtl">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router hook={useHashLocation}>
          <div className="min-h-screen pattern-bg" dir="rtl">
            <Header />
            <main className="fade-up"><AppRouter /></main>
            <footer className="no-print mx-auto max-w-6xl px-4 py-8 text-center font-serif text-sm text-muted-foreground">﴿وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِّلْمُؤْمِنِينَ﴾<div className="mt-3 font-sans text-xs"><Link href="/raqi" className="underline-offset-2 hover:underline" data-testid="link-raqi-login">دخول الرقاة</Link></div></footer>
          </div>
        </Router>
      </TooltipProvider>
    </QueryClientProvider>
    </DirectionProvider>
  );
}

export default App;
