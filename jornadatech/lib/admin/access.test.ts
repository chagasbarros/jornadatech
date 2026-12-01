import { describe, expect, it } from "vitest";
import { isAdminEmail, parseAdminEmails } from "./access";

describe("parseAdminEmails", () => {
  it("separa por vírgula, ignora espaços, vazios e maiúsculas", () => {
    expect(parseAdminEmails(" A@x.com, ,b@y.com ,")).toEqual(
      new Set(["a@x.com", "b@y.com"]),
    );
  });

  it("sem variável não há admin", () => {
    expect(parseAdminEmails(undefined).size).toBe(0);
    expect(parseAdminEmails("").size).toBe(0);
  });
});

describe("isAdminEmail", () => {
  const list = "coord@uni.edu.br";

  it("reconhece o email da lista sem diferenciar maiúsculas", () => {
    expect(isAdminEmail("Coord@Uni.edu.br", list)).toBe(true);
  });

  it("rejeita emails fora da lista", () => {
    expect(isAdminEmail("aluno@uni.edu.br", list)).toBe(false);
    expect(isAdminEmail("coord@uni.edu.br.evil.com", list)).toBe(false);
    expect(isAdminEmail("", list)).toBe(false);
  });

  it("rejeita todos quando a lista está vazia", () => {
    expect(isAdminEmail("coord@uni.edu.br", "")).toBe(false);
  });
});
