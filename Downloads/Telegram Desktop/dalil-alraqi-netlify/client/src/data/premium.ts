// محتوى خاص يصل من الخادم بعد الدخول (أو ضمن صفحة المريض لما يخصه فقط)
import { CATEGORIES, CATEGORY_BY_ID, type Category } from "./kb";
import { PROGRAMS, CASE_PROGRAMS, type Program } from "./programs";
import { apiRequest } from "@/lib/queryClient";

export type Remedy = {
  id: string; name: string; kind: string; short: string; duration: string; basis: string;
  ingredients: { item: string; qty: string }[]; prep: string[];
  steps: { when: string; items: string[] }[]; cautions: string[];
};
export type DreamItem = { id: string; text: string; kinds: string[]; note?: string };
export type DreamGroup = { id: string; title: string; intro: string; items: DreamItem[] };
export type PremiumData = {
  categories: Category[]; programs: Record<string, Program>; caseP?: Record<string, string[]>;
  remedies?: Remedy[]; caseRemedies?: Record<string, string[]>;
  dreams?: DreamGroup[]; dreamRules?: { title: string; items: string[] }; dreamSources?: string;
};

export const REMEDY_BY_ID: Record<string, Remedy> = {};
export const CASE_REMEDIES: Record<string, string[]> = {};
export const REMEDY_LIST: Remedy[] = [];

/** يملأ السجلات الحية في مكانها فتبقى كل الاستيرادات القديمة صالحة */
export function fillPremium(d: PremiumData | null | undefined) {
  if (!d) return;
  for (const c of d.categories ?? []) if (!CATEGORY_BY_ID[c.id]) { CATEGORIES.push(c); CATEGORY_BY_ID[c.id] = c; }
  Object.assign(PROGRAMS, d.programs ?? {});
  if (d.caseP) Object.assign(CASE_PROGRAMS, d.caseP);
  if (d.caseRemedies) Object.assign(CASE_REMEDIES, d.caseRemedies);
  for (const r of d.remedies ?? []) { if (!REMEDY_BY_ID[r.id]) REMEDY_LIST.push(r); REMEDY_BY_ID[r.id] = r; }
}

export const premiumQuery = {
  queryKey: ["/api/raqi/premium"],
  staleTime: Infinity,
  queryFn: async () => { const d: PremiumData = await (await apiRequest("GET", "/api/raqi/premium")).json(); fillPremium(d); return d; },
};
