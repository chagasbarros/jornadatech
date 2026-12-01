import "server-only";
import { prisma } from "@/lib/prisma";
import { COURSES } from "@/lib/career/courses";
import { STEPS, type Step } from "@/lib/journey";
import { parseAdminEmails } from "./access";

/** Visão geral da turma, só com dados agregados. Chamar após requireAdmin(). */
export async function getAdminOverview() {
  // Coordenadores também têm User (o login cria); ficam fora dos números.
  const notAdmin = {
    email: { notIn: [...parseAdminEmails(process.env.ADMIN_EMAILS)] },
  };

  const [total, completed, byStep, byCourse] = await Promise.all([
    prisma.user.count({ where: notAdmin }),
    prisma.user.count({ where: { ...notAdmin, completedAt: { not: null } } }),
    prisma.user.groupBy({
      by: ["currentStep"],
      where: notAdmin,
      _count: { _all: true },
    }),
    prisma.selfProfile.groupBy({
      by: ["course"],
      where: { user: notAdmin },
      _count: { _all: true },
    }),
  ]);

  const stepCount = new Map(byStep.map((r) => [r.currentStep as Step, r._count._all]));
  const courseCount = new Map(byCourse.map((r) => [r.course, r._count._all]));

  return {
    total,
    completed,
    byStep: STEPS.map((step) => ({ step, count: stepCount.get(step) ?? 0 })),
    byCourse: COURSES.map((c) => ({ ...c, count: courseCount.get(c.id) ?? 0 })),
  };
}
