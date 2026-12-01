import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "./prisma";
import { createSupabaseServerClient } from "./supabase/server";
import { homePath, stepRedirect, type Step } from "./journey";
import { isAdminEmail } from "./admin/access";

/** Usuário do Supabase validado no servidor, ou null. */
export const getAuthUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email) return null;
  return { id: data.user.id, email: data.user.email };
});

/** Cria o User do Prisma no primeiro login; nos seguintes só atualiza o email. */
export async function syncUser(authUser: { id: string; email: string }) {
  return prisma.user.upsert({
    where: { id: authUser.id },
    create: { id: authUser.id, email: authUser.email },
    update: { email: authUser.email },
  });
}

/**
 * Usuário autenticado + registro do Prisma. Redireciona para /login sem sessão.
 * Chamar em toda página privada, Server Action e Route Handler.
 */
export const requireUser = cache(async () => {
  const authUser = await getAuthUser();
  if (!authUser) redirect("/login");

  const user = await prisma.user.findUnique({ where: { id: authUser.id } });
  return user ?? syncUser(authUser);
});

/** requireUser() + regra de navegação da jornada para a etapa da página. */
export async function requireStep(step: Step) {
  const user = await requireUser();
  const target = stepRedirect(user, step);
  if (target) redirect(target);
  return user;
}

/**
 * requireUser() + email em ADMIN_EMAILS. Quem não é admin recebe 404, para não
 * revelar que o painel existe. Chamar em toda página, Server Action e Route
 * Handler de /admin — o layout sozinho não protege as páginas.
 */
export const requireAdmin = cache(async () => {
  const user = await requireUser();
  if (!isAdminEmail(user.email)) notFound();
  return user;
});

/** Para onde o usuário vai ao entrar: /admin para coordenadores, senão a jornada. */
export function landingPath(user: Parameters<typeof homePath>[0] & { email: string }) {
  return isAdminEmail(user.email) ? "/admin" : homePath(user);
}
