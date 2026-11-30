import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Apagar vários convites de uma vez.
 *
 * "Coloque a opção marcar vários aqui, quero poder apagar vários"
 * — 15-09-2026.
 *
 * Havia só «Anular», que marca a data e deixa o convite na lista: dos oito
 * que lá estavam, seis eram de gente inscrita havia semanas e não havia
 * maneira de os tirar da frente.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const DB = ler("src/lib/db.ts");
const ROTA = ler("src/app/api/admin/convites/route.ts");
/*
 * O ecrã dos convites (com o «marcar vários» e o «apagar») saiu do backoffice a
 * 30-11-2026 (d172, CEO e dono). A rota e a base ficam: as ligações de convite
 * já enviadas continuam a funcionar. Os testes do ecrã saíram com ele.
 */

describe("a base apaga, e apaga só o convite", () => {
  it("é um DELETE, não mais uma marca por cima", () => {
    const i = DB.indexOf("export async function apagarConvites");
    expect(i).toBeGreaterThan(-1);
    const corpo = DB.slice(i, i + 1200);
    expect(corpo).toContain("DELETE FROM convitesProfissionais");
    expect(corpo).toContain("WHERE id IN (");
  });

  it("os ids entram por marcas, não colados à instrução", () => {
    const i = DB.indexOf("export async function apagarConvites");
    const corpo = DB.slice(i, i + 1200);
    expect(corpo).toContain('.map(() => "?")');
    expect(corpo).toMatch(/Number\.isInteger/);
  });

  it("não toca na tabela dos profissionais", () => {
    const i = DB.indexOf("export async function apagarConvites");
    const corpo = DB.slice(i, i + 1200);
    expect(corpo).not.toMatch(/DELETE FROM providers|DELETE FROM profissionais/i);
  });
});

describe("a rota responde ao conjunto, não a cada um", () => {
  it("aceita uma lista de ids", () => {
    expect(ROTA).toContain('corpo.accao === "apagar"');
    expect(ROTA).toContain("Array.isArray(corpo.ids)");
  });

  it("diz quantos saíram", () => {
    expect(ROTA).toContain("apagados");
  });

  it("tem tecto, para um «marcar todos» não virar uma consulta sem fim", () => {
    expect(ROTA).toContain("MAXIMO_A_APAGAR");
    expect(ROTA).toMatch(/const MAXIMO_A_APAGAR = \d+/);
  });
});
