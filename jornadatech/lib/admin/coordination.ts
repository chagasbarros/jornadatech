// Indicadores da coordenação do curso (docs/dados-disponiveis-por-setor.pdf, seção 1).
// Funções puras sobre os dados já carregados do banco; testadas em coordination.test.ts.
//
// Privacidade (LGPD): todo número calculado a partir de um grupo com menos de
// MIN_GROUP alunos sai como null (a tela mostra "—"). Textos livres não levam
// email nem id, vêm em ordem alfabética (não na ordem de cadastro) e só mostram
// curso e semestre quando a turma tem pelo menos MIN_GROUP alunos.

import { COURSES, getCourse } from "@/lib/career/courses";
import {
  PROFILES,
  getCourseProfiles,
  getProfile,
  getSkill,
  type SkillKind,
} from "@/lib/career/catalog";
import { analyzeGap, type Recommendation } from "@/lib/career/gap-analysis";
import { CURIOSITIES } from "@/lib/validation/self";
import { STEPS, type Step } from "@/lib/journey";

export const MIN_GROUP = 3;

export type FitAnswer = "YES" | "PARTIAL" | "NO";

export type StudentRecord = {
  /** null quando o aluno ainda não preencheu "Quem sou eu". */
  course: string | null;
  semester: number | null;
  curiosities: string[];
  profileId: string | null;
  currentStep: Step;
  completed: boolean;
  /** skillId → nota 0–5. */
  assessments: Record<string, number>;
  canvas: {
    objective: string;
    skillsToDevelop: string[];
    suggestedSkills: string[];
  } | null;
  goals: { horizon: "SHORT" | "MEDIUM"; objective: string; action: string }[];
  feedback: { clarity: number | null; suggestionsFit: FitAnswer | null } | null;
};

export type Filters = { course?: string; semester?: number; profile?: string };

/** Contagem + percentual sobre o grupo; pct é null em grupos pequenos. */
export type Share = { count: number; pct: number | null };

const MAX_SEMESTERS = Math.max(...COURSES.map((c) => c.semesters));

/** "semestre-3" → 3; qualquer outra coisa → null. */
export function parseSemester(id: string | null | undefined): number | null {
  const n = Number(/^semestre-(\d+)$/.exec(id ?? "")?.[1]);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Valida os filtros vindos da URL. Valores inválidos são ignorados; o perfil só
 * vale se pertence ao curso escolhido.
 */
export function parseFilters(params: Record<string, string | string[] | undefined>): Filters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const course = getCourse(one(params.curso))?.id;
  const maxSem = course ? getCourse(course)!.semesters : MAX_SEMESTERS;
  const sem = Number(one(params.semestre));
  const semester = Number.isInteger(sem) && sem >= 1 && sem <= maxSem ? sem : undefined;
  const profileId = getProfile(one(params.perfil))?.id;
  const profile =
    profileId && (!course || profileOptions(course).some((p) => p.id === profileId))
      ? profileId
      : undefined;
  return { course, semester, profile };
}

/** Perfis disponíveis no filtro: os do curso, ou todos, em ordem alfabética. */
export function profileOptions(course?: string) {
  const list = course ? getCourseProfiles(course) : PROFILES;
  return [...list].sort((a, b) => a.title.localeCompare(b.title));
}

function courseProfileIds(course: string) {
  return getCourseProfiles(course).map((p) => p.id);
}

function share(count: number, total: number): Share {
  return { count, pct: total >= MIN_GROUP ? (100 * count) / total : null };
}

function mean(values: number[]): number | null {
  return values.length >= MIN_GROUP
    ? values.reduce((s, v) => s + v, 0) / values.length
    : null;
}

function matches(s: StudentRecord, f: Filters) {
  return (
    (!f.course || s.course === f.course) &&
    (!f.semester || s.semester === f.semester) &&
    (!f.profile || s.profileId === f.profile)
  );
}

function courseLabel(id: string) {
  return id.toUpperCase();
}

export type SkillStat = {
  id: string;
  name: string;
  kind: SkillKind;
  /** Alunos cujo perfil tem a competência e que a avaliaram. */
  n: number;
  avg: number | null;
  /** % dos avaliados abaixo do mínimo do perfil (nível 3). */
  belowMin: number | null;
  belowMinCount: number;
  /** Quantos alunos têm a competência na trilha sugerida. */
  inTrack: number;
  trackPct: number | null;
  /** Recomendação mais frequente entre os que a têm na trilha. */
  recommendation: Recommendation | null;
};

export type Quote = { text: string; context: string | null };

export function buildCoordinationReport(all: StudentRecord[], filters: Filters) {
  const students = all.filter((s) => matches(s, filters));
  const withCourse = students.filter((s) => s.course && s.semester);

  // Semestres mostrados nas colunas.
  const maxSem = filters.course ? getCourse(filters.course)!.semesters : MAX_SEMESTERS;
  const semesters = filters.semester
    ? [filters.semester]
    : Array.from({ length: maxSem }, (_, i) => i + 1);
  const inSemester = (sem: number) => withCourse.filter((s) => s.semester === sem);
  const semCount = new Map(semesters.map((sem) => [sem, inSemester(sem).length]));

  // ---- Visão geral ----
  const completed = students.filter((s) => s.completed).length;
  const funnel = STEPS.map((step) => ({
    step,
    count: students.filter((s) => s.currentStep === step).length,
  }));

  // ---- Perfil das turmas ----
  const bySemester = semesters.map((semester) => ({
    semester,
    count: semCount.get(semester)!,
  }));

  const curiosities = CURIOSITIES.map((name) => {
    const has = (s: StudentRecord) => s.curiosities.includes(name);
    return {
      name,
      total: share(withCourse.filter(has).length, withCourse.length),
      bySemester: semesters.map((sem) =>
        share(inSemester(sem).filter(has).length, semCount.get(sem)!),
      ),
    };
  }).sort((a, b) => b.total.count - a.total.count);

  const withProfile = withCourse.filter((s) => getProfile(s.profileId));
  const profileIds = filters.course
    ? courseProfileIds(filters.course)
    : [...new Set(withProfile.map((s) => s.profileId!))];
  const profiles = profileIds
    .map((id) => {
      const has = (s: StudentRecord) => s.profileId === id;
      return {
        id,
        title: getProfile(id)!.title,
        total: share(withProfile.filter(has).length, withProfile.length),
        bySemester: semesters.map((sem) => {
          const group = inSemester(sem).filter((s) => getProfile(s.profileId));
          return share(group.filter(has).length, group.length);
        }),
      };
    })
    .sort((a, b) => b.total.count - a.total.count || a.title.localeCompare(b.title));

  // ---- Competências ----
  type Acc = {
    levels: number[];
    below: number;
    inTrack: number;
    evaluated: number;
    recs: Map<Recommendation, number>;
  };
  const acc = new Map<string, Acc>();
  const get = (id: string) => {
    let a = acc.get(id);
    if (!a) {
      a = { levels: [], below: 0, inTrack: 0, evaluated: 0, recs: new Map() };
      acc.set(id, a);
    }
    return a;
  };

  const compat: { semester: number; value: number }[] = [];
  for (const s of withProfile) {
    const profile = getProfile(s.profileId)!;
    const analysis = analyzeGap(profile, s.assessments);
    // Só quem avaliou ao menos uma competência do perfil entra nas médias.
    if (analysis.unassessed.length === analysis.gaps.length) continue;
    compat.push({ semester: s.semester!, value: analysis.compatibility });
    for (const g of analysis.gaps) {
      const a = get(g.skillId);
      a.evaluated++;
      if (g.assessed) {
        a.levels.push(g.a);
        if (g.a < g.m) a.below++;
      }
    }
    for (const g of analysis.track) {
      const a = get(g.skillId);
      a.inTrack++;
      if (g.recommendation) a.recs.set(g.recommendation, (a.recs.get(g.recommendation) ?? 0) + 1);
    }
  }

  const skills: SkillStat[] = [...acc.entries()]
    .map(([id, a]) => {
      const skill = getSkill(id)!;
      const rec = [...a.recs.entries()].sort((x, y) => y[1] - x[1])[0];
      return {
        id,
        name: skill.name,
        kind: skill.kind,
        n: a.levels.length,
        avg: mean(a.levels),
        belowMin: a.levels.length >= MIN_GROUP ? (100 * a.below) / a.levels.length : null,
        belowMinCount: a.below,
        inTrack: a.inTrack,
        trackPct: a.evaluated >= MIN_GROUP ? (100 * a.inTrack) / a.evaluated : null,
        recommendation: rec?.[0] ?? null,
      };
    })
    .sort((x, y) => (x.avg ?? Infinity) - (y.avg ?? Infinity) || x.name.localeCompare(y.name));

  const kinds = (["TECH", "BEHAVIORAL"] as const).map((kind) => {
    const levels = [...acc.entries()]
      .filter(([id]) => getSkill(id)!.kind === kind)
      .flatMap(([, a]) => a.levels);
    const below = [...acc.entries()]
      .filter(([id]) => getSkill(id)!.kind === kind)
      .reduce((n, [, a]) => n + a.below, 0);
    return {
      kind,
      ratings: levels.length,
      avg: mean(levels),
      belowMin: levels.length >= MIN_GROUP ? (100 * below) / levels.length : null,
    };
  });

  const compatibility = {
    overall: mean(compat.map((c) => c.value)),
    n: compat.length,
    bySemester: semesters.map((semester) => {
      const values = compat.filter((c) => c.semester === semester).map((c) => c.value);
      return { semester, n: values.length, avg: mean(values) };
    }),
  };

  const topGaps = skills
    .filter((s) => s.inTrack > 0)
    .sort((x, y) => y.inTrack - x.inTrack || x.name.localeCompare(y.name))
    .slice(0, 10);

  const belowMin = skills
    .filter((s) => s.belowMin !== null && s.belowMinCount > 0)
    .sort((x, y) => y.belowMin! - x.belowMin! || y.n - x.n)
    .slice(0, 10);

  // ---- Uso para o currículo ----
  // Itens do Canvas que não estavam na sugestão do sistema.
  const added = new Map<string, { name: string; count: number }>();
  for (const s of withCourse) {
    if (!s.canvas) continue;
    const suggested = new Set(
      s.canvas.suggestedSkills.map((id) => normalize(getSkill(id)?.name ?? id)),
    );
    const seen = new Set<string>();
    for (const raw of s.canvas.skillsToDevelop) {
      const name = raw.trim();
      const key = normalize(name);
      if (!key || suggested.has(key) || seen.has(key)) continue;
      seen.add(key);
      const item = added.get(key) ?? { name, count: 0 };
      item.count++;
      added.set(key, item);
    }
  }
  const addedSkills = [...added.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 15);

  // Turmas (curso + semestre) contadas sobre todos os alunos, não só os filtrados.
  const classSize = new Map<string, number>();
  for (const s of all) {
    if (s.course && s.semester) {
      const key = `${s.course}:${s.semester}`;
      classSize.set(key, (classSize.get(key) ?? 0) + 1);
    }
  }
  const context = (s: StudentRecord) =>
    (classSize.get(`${s.course}:${s.semester}`) ?? 0) >= MIN_GROUP
      ? `${courseLabel(s.course!)} · ${s.semester}º semestre`
      : null;

  const byText = (a: Quote, b: Quote) => a.text.localeCompare(b.text);
  const showTexts = withCourse.length >= MIN_GROUP;
  const objectives: Quote[] = showTexts
    ? withCourse
        .filter((s) => s.canvas?.objective.trim())
        .map((s) => ({ text: s.canvas!.objective.trim(), context: context(s) }))
        .sort(byText)
    : [];
  const goals: (Quote & { horizon: "SHORT" | "MEDIUM" })[] = showTexts
    ? withCourse
        .flatMap((s) =>
          s.goals.map((g) => ({
            text: `${g.objective.trim()} — ${g.action.trim()}`,
            horizon: g.horizon,
            context: context(s),
          })),
        )
        .sort(byText)
    : [];

  // ---- Percepção do aluno ----
  const fits = withCourse.flatMap((s) => (s.feedback?.suggestionsFit ? [s.feedback.suggestionsFit] : []));
  const clarities = withCourse.flatMap((s) => (s.feedback?.clarity ? [s.feedback.clarity] : []));
  const perception = {
    fitN: fits.length,
    fit: (["YES", "PARTIAL", "NO"] as const).map((answer) => ({
      answer,
      ...share(fits.filter((f) => f === answer).length, fits.length),
    })),
    clarityN: clarities.length,
    clarityAvg: mean(clarities),
    clarity: [1, 2, 3, 4, 5].map((level) => ({
      level,
      ...share(clarities.filter((c) => c === level).length, clarities.length),
    })),
  };

  return {
    filters,
    total: students.length,
    completed,
    completionRate: students.length >= MIN_GROUP ? (100 * completed) / students.length : null,
    withoutCourse: students.length - withCourse.length,
    funnel,
    semesters,
    bySemester,
    curiosities,
    profiles,
    skills,
    kinds,
    compatibility,
    topGaps,
    belowMin,
    addedSkills,
    texts: { shown: showTexts, objectives, goals },
    perception,
  };
}

export type CoordinationReport = ReturnType<typeof buildCoordinationReport>;

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
}
