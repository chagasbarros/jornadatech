import "server-only";
import { prisma } from "@/lib/prisma";
import { parseAdminEmails } from "./access";
import {
  buildCoordinationReport,
  parseSemester,
  type Filters,
  type StudentRecord,
} from "./coordination";

/**
 * Carrega os alunos (sem email nem id) e monta os indicadores da coordenação.
 * Chamar só depois de requireAdmin(). Coordenadores ficam fora dos números.
 */
export async function getCoordinationReport(filters: Filters) {
  const users = await prisma.user.findMany({
    where: { email: { notIn: [...parseAdminEmails(process.env.ADMIN_EMAILS)] } },
    select: {
      currentStep: true,
      completedAt: true,
      targetProfileId: true,
      selfProfile: { select: { course: true, semester: true, curiosities: true } },
      assessments: { select: { skillId: true, level: true } },
      canvas: {
        select: { objective: true, skillsToDevelop: true, suggestedSkills: true },
      },
      goals: { select: { horizon: true, objective: true, action: true } },
      feedback: { select: { clarity: true, suggestionsFit: true } },
    },
  });

  const records: StudentRecord[] = users.map((u) => ({
    course: u.selfProfile?.course ?? null,
    semester: parseSemester(u.selfProfile?.semester),
    curiosities: u.selfProfile?.curiosities ?? [],
    profileId: u.targetProfileId,
    currentStep: u.currentStep,
    completed: u.completedAt !== null,
    assessments: Object.fromEntries(u.assessments.map((a) => [a.skillId, a.level])),
    canvas: u.canvas,
    goals: u.goals,
    feedback: u.feedback,
  }));

  return buildCoordinationReport(records, filters);
}
