// البرامج العلاجية المعتمدة: كل حالة لها برنامجها الخاص + برامج مشهورة مجرّبة عند الرقاة،
// مع ذكر الأصل الشرعي أو المرجع لكل برنامج.
import { CATEGORY_BY_ID } from "./kb";

export type ProgramStep = { when: string; items: string[] };
export type Program = {
  id: string;
  name: string;
  short: string; // سطر يشرح متى يُختار
  basis: string; // الأصل أو المرجع
  url?: string;
  duration: string;
  steps: ProgramStep[];
};

export const PROGRAMS: Record<string, Program> = {};

export const CASE_PROGRAMS: Record<string, string[]> = {};

/** البرنامج الخاص بالحالة كبرنامج موحد الشكل */
export function ownProgram(catId: string): Program | null {
  const c = CATEGORY_BY_ID[catId];
  if (!c) return null;
  return {
    id: "own",
    name: `البرنامج الخاص بـ${c.name}`,
    short: "مأخوذ من كتب الرقية ومخصص لهذه الحالة",
    basis: "«الصارم البتار» لوحيد بالي، و«فتح الحق المبين» للطيار، وتجارب الرقاة",
    duration: c.duration,
    steps: [{ when: "الخطوات", items: c.program }],
  };
}

/** قائمة البرامج المتاحة لحالة: الخاص أولاً ثم المشهورة ثم الوقاية */
export function programsFor(catId: string): Program[] {
  const own = ownProgram(catId);
  const list = (CASE_PROGRAMS[catId] ?? ["self", "sidr"]).map((id) => PROGRAMS[id]).filter(Boolean);
  return [...(own ? [own] : []), ...list, PROGRAMS.wiqaya];
}

export function programById(catId: string, pid: string): Program | null {
  return pid === "own" ? ownProgram(catId) : PROGRAMS[pid] ?? null;
}

/** نص البرنامج لرسالة الواتساب */
export function programText(p: Program): string[] {
  const L: string[] = [];
  L.push(`*${p.name}*`);
  L.push(`المدة: ${p.duration}`);
  for (const s of p.steps) {
    L.push(`▪ _${s.when}:_`);
    s.items.forEach((it) => L.push(`   - ${it}`));
  }
  return L;
}
