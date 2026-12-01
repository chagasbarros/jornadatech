// Quem pode acessar o painel /admin. Funções puras, testadas em access.test.ts.
// A lista vem de ADMIN_EMAILS (separada por vírgulas), só no servidor.

export function parseAdminEmails(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminEmail(
  email: string,
  raw: string | undefined = process.env.ADMIN_EMAILS,
): boolean {
  return parseAdminEmails(raw).has(email.trim().toLowerCase());
}
