import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient, setRaqiToken } from "./queryClient";
import { premiumQuery } from "@/data/premium";

export type Session = { raqi: boolean; role: "owner" | "raqi" | null; name: string; token: string | null; patientCode: string | null; needsSetup: boolean };
export const SESSION_KEY = ["/api/public/session"];

/** جلسة الزائر: تتعرّف على جهاز الراقي الموثوق وعلى صفحة المريض المرتبطة بالجهاز */
export function useSession() {
  return useQuery<Session>({
    queryKey: SESSION_KEY,
    queryFn: async () => {
      const s: Session = await (await apiRequest("GET", "/api/public/session")).json();
      if (s.token) setRaqiToken(s.token);
      return s;
    },
    staleTime: Infinity,
  });
}

export function patchSession(p: Partial<Session>) {
  queryClient.setQueryData<Session>(SESSION_KEY, (s) => ({ raqi: false, role: null, name: "", token: null, patientCode: null, needsSetup: false, ...(s ?? {}), ...p }));
}

/** يحمّل بيانات اللوحة مسبقًا ليظهر كل شيء فور الدخول */
export function prefetchRaqi() {
  for (const k of ["/api/raqi/settings", "/api/raqi/appointments"]) queryClient.prefetchQuery({ queryKey: [k] });
  queryClient.prefetchQuery(premiumQuery);
}

// الوضع الليلي — يُحفظ في الذاكرة فقط
let dark = typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
export function applyTheme(d: boolean) {
  dark = d;
  document.documentElement.classList.toggle("dark", d);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", d ? "#0a1411" : "#f9f7f1");
}
export const isDark = () => dark;
