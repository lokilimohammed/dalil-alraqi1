import categories from "./categories.json";
import programsData from "./programs.json";
import { REMEDIES, CASE_REMEDIES, REMEDY_BY_ID } from "./remedies";
import { DREAMS, DREAM_RULES, DREAM_SOURCES } from "./dreams";

type Cat = { id: string; name: string; desc: string; signs: string[] };
const CATS = categories as unknown as Cat[];
const CAT_NAME: Record<string, string> = Object.fromEntries(CATS.map((c) => [c.id, c.name]));
const PROGRAMS = (programsData as any).PROGRAMS as Record<string, any>;

export const premiumFull = () => ({
  categories: CATS, programs: PROGRAMS, caseP: (programsData as any).CASE_PROGRAMS,
  remedies: REMEDIES, caseRemedies: CASE_REMEDIES, dreams: DREAMS, dreamRules: DREAM_RULES, dreamSources: DREAM_SOURCES,
});

// ما يخص خطة مريض واحد فقط
export function premiumForPlan(plan: { categories?: string[]; programs?: Record<string, string>; remedies?: string[] } | null) {
  if (!plan) return null;
  const cats = (plan.categories ?? []);
  const programs: Record<string, any> = {};
  for (const c of cats) { const pid = plan.programs?.[c]; if (pid && PROGRAMS[pid]) programs[pid] = PROGRAMS[pid]; }
  return {
    categories: CATS.filter((c) => cats.includes(c.id)),
    programs,
    remedies: (plan.remedies ?? []).map((id) => REMEDY_BY_ID[id]).filter(Boolean),
  };
}

export const describeCats = (ids: string[]) => CATS.filter((c) => ids.includes(c.id)).map((c) => ({ id: c.id, name: c.name, desc: c.desc, signs: c.signs.slice(0, 3) }));

export const publicDreams = () => ({
  rules: DREAM_RULES, source: DREAM_SOURCES,
  groups: DREAMS.map((g) => ({ ...g, items: g.items.map(({ kinds, ...d }) => ({ ...d, means: kinds.map((k) => CAT_NAME[k] ?? (k === "general" ? "رؤيا صالحة" : "")).filter(Boolean) })) })),
});
export const publicRemedies = () => ({ remedies: REMEDIES, caseRemedies: CASE_REMEDIES, caseNames: CAT_NAME });
