import { describe, expect, it } from "vitest";
import { getCourseProfiles, getProfileSkills, getSkill } from "@/lib/career/catalog";
import {
  MIN_GROUP,
  buildCoordinationReport,
  parseFilters,
  parseSemester,
  profileOptions,
  type StudentRecord,
} from "./coordination";

const [P1, P2] = getCourseProfiles("ads");
const P1_SKILLS = getProfileSkills(P1).map((s) => s.id);

function student(over: Partial<StudentRecord> = {}): StudentRecord {
  return {
    course: "ads",
    semester: 1,
    curiosities: [],
    profileId: P1.id,
    currentStep: "DONE",
    completed: true,
    assessments: {},
    canvas: null,
    goals: [],
    feedback: null,
    ...over,
  };
}

/** Todas as competências do perfil P1 com a mesma nota. */
function allLevels(level: number) {
  return Object.fromEntries(P1_SKILLS.map((id) => [id, level]));
}

describe("parseSemester", () => {
  it("lê o id do semestre", () => {
    expect(parseSemester("semestre-3")).toBe(3);
    expect(parseSemester("3")).toBeNull();
    expect(parseSemester(null)).toBeNull();
  });
});

describe("parseFilters", () => {
  it("aceita valores válidos", () => {
    expect(parseFilters({ curso: "ads", semestre: "5", perfil: P1.id })).toEqual({
      course: "ads",
      semester: 5,
      profile: P1.id,
    });
  });

  it("ignora curso, semestre e perfil inválidos", () => {
    expect(parseFilters({ curso: "xyz", semestre: "abc", perfil: "nada" })).toEqual({
      course: undefined,
      semester: undefined,
      profile: undefined,
    });
  });

  it("limita o semestre ao curso (ADS tem 5)", () => {
    expect(parseFilters({ curso: "ads", semestre: "6" }).semester).toBeUndefined();
    expect(parseFilters({ curso: "cc", semestre: "8" }).semester).toBe(8);
  });

  it("descarta perfil que não é do curso", () => {
    const ccOnly = getCourseProfiles("cc").find(
      (p) => !getCourseProfiles("ads").some((a) => a.id === p.id),
    )!;
    expect(parseFilters({ curso: "ads", perfil: ccOnly.id }).profile).toBeUndefined();
    expect(parseFilters({ perfil: ccOnly.id }).profile).toBe(ccOnly.id);
  });

  it("lista os perfis do curso no filtro", () => {
    expect(profileOptions("ads")).toHaveLength(8);
  });
});

describe("buildCoordinationReport", () => {
  it("aplica os filtros de curso, semestre e perfil", () => {
    const all = [
      student(),
      student({ semester: 2 }),
      student({ course: "si", profileId: null }),
      student({ profileId: P2.id }),
    ];
    expect(buildCoordinationReport(all, {}).total).toBe(4);
    expect(buildCoordinationReport(all, { course: "ads" }).total).toBe(3);
    expect(buildCoordinationReport(all, { course: "ads", semester: 1 }).total).toBe(2);
    expect(buildCoordinationReport(all, { profile: P2.id }).total).toBe(1);
  });

  it("conta alunos sem curso informado só na visão geral", () => {
    const r = buildCoordinationReport(
      [student(), student({ course: null, semester: null, currentStep: "SELF", completed: false })],
      {},
    );
    expect(r.total).toBe(2);
    expect(r.withoutCourse).toBe(1);
    expect(r.bySemester.reduce((n, s) => n + s.count, 0)).toBe(1);
  });

  it(`esconde percentuais e médias de grupos com menos de ${MIN_GROUP} alunos`, () => {
    const curiosity = "Testes e qualidade";
    const all = [
      ...Array.from({ length: 3 }, () => student({ curiosities: [curiosity], assessments: allLevels(2) })),
      student({ semester: 2, curiosities: [curiosity], assessments: allLevels(4) }),
    ];
    const r = buildCoordinationReport(all, { course: "ads" });
    const row = r.curiosities.find((c) => c.name === curiosity)!;
    expect(row.bySemester[0]).toEqual({ count: 3, pct: 100 });
    expect(row.bySemester[1]).toEqual({ count: 1, pct: null });
    expect(r.compatibility.bySemester[0].avg).toBeCloseTo(100 * (2 / 3));
    expect(r.compatibility.bySemester[1].avg).toBeNull();
    expect(r.completionRate).toBe(100);

    const small = buildCoordinationReport(all, { course: "ads", semester: 2 });
    expect(small.completionRate).toBeNull();
    expect(small.compatibility.overall).toBeNull();
  });

  it("calcula nota média, abaixo do mínimo e trilha por competência", () => {
    const skill = P1_SKILLS[0];
    const all = [1, 2, 4].map((level) => student({ assessments: { ...allLevels(5), [skill]: level } }));
    const r = buildCoordinationReport(all, {});
    const stat = r.skills.find((s) => s.id === skill)!;
    expect(stat.n).toBe(3);
    expect(stat.avg).toBeCloseTo(7 / 3);
    expect(stat.belowMinCount).toBe(2);
    expect(stat.belowMin).toBeCloseTo(200 / 3);
    // Só essa competência tem lacuna, então entra na trilha de quem ficou abaixo de 3.
    expect(stat.inTrack).toBe(2);
    expect(r.topGaps[0].id).toBe(skill);
    // A menor média vem primeiro.
    expect(r.skills[0].id).toBe(skill);
  });

  it("ignora quem escolheu o perfil mas não se avaliou", () => {
    const r = buildCoordinationReport([student(), student(), student()], {});
    expect(r.compatibility.n).toBe(0);
    expect(r.skills).toHaveLength(0);
  });

  it("separa técnicas de comportamentais", () => {
    const tech = P1_SKILLS.filter((id) => getSkill(id)!.kind === "TECH");
    const assessments = Object.fromEntries(
      P1_SKILLS.map((id) => [id, tech.includes(id) ? 4 : 1]),
    );
    const r = buildCoordinationReport(Array.from({ length: 3 }, () => student({ assessments })), {});
    expect(r.kinds.find((k) => k.kind === "TECH")!.avg).toBe(4);
    expect(r.kinds.find((k) => k.kind === "BEHAVIORAL")!.avg).toBe(1);
    expect(r.kinds.find((k) => k.kind === "BEHAVIORAL")!.belowMin).toBe(100);
  });

  it("lista as competências acrescentadas fora da sugestão", () => {
    const suggested = P1_SKILLS.slice(0, 2);
    const canvas = {
      objective: "Ser dev",
      suggestedSkills: suggested,
      skillsToDevelop: [getSkill(suggested[0])!.name, "Inglês técnico", " inglês técnico "],
    };
    const r = buildCoordinationReport(
      [student({ canvas }), student({ canvas: { ...canvas, skillsToDevelop: ["Ingles tecnico"] } })],
      {},
    );
    expect(r.addedSkills).toEqual([{ name: "Inglês técnico", count: 2 }]);
  });

  it("mostra textos livres sem identificar o aluno", () => {
    const all = [
      ...["C", "A", "B"].map((objective) =>
        student({ canvas: { objective, skillsToDevelop: [], suggestedSkills: [] } }),
      ),
      student({ semester: 4, canvas: { objective: "D", skillsToDevelop: [], suggestedSkills: [] } }),
    ];
    const r = buildCoordinationReport(all, {});
    expect(r.texts.objectives.map((q) => q.text)).toEqual(["A", "B", "C", "D"]);
    expect(r.texts.objectives[0].context).toBe("ADS · 1º semestre");
    // Turma do 4º semestre tem 1 aluno: o texto aparece sem curso e semestre.
    expect(r.texts.objectives[3].context).toBeNull();

    // Filtro com menos de 3 alunos não mostra textos.
    const small = buildCoordinationReport(all, { semester: 4 });
    expect(small.texts.shown).toBe(false);
    expect(small.texts.objectives).toHaveLength(0);
  });

  it("resume a percepção do aluno", () => {
    const fits = ["YES", "YES", "PARTIAL", "NO"] as const;
    const r = buildCoordinationReport(
      fits.map((suggestionsFit, i) => student({ feedback: { suggestionsFit, clarity: i + 2 } })),
      {},
    );
    expect(r.perception.fitN).toBe(4);
    expect(r.perception.fit.find((f) => f.answer === "YES")).toEqual({ answer: "YES", count: 2, pct: 50 });
    expect(r.perception.clarityAvg).toBe(3.5);
  });
});
