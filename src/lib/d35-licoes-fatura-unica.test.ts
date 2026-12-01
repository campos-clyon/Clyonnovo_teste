import { describe, expect, it } from "vitest";
// relógio: datas explícitas
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  deixouDeValer,
  licaoDaFaturaAntiga,
  licoesParaOModelo,
  licoesQueValem,
  queDeixariamDeValer,
  respostaPelasLicoes,
  type Licao,
} from "./licoes-da-vitoria";
import { comAFaturaDeHoje } from "./licoes-da-vitoria-na-base";
import { AS_DUAS_FATURAS_DO_TRABALHO, A_FATURA_UNICA_DO_TRABALHO } from "./voz-da-vitoria";
import { AS_DUAS_FATURAS, A_FATURA_UNICA, DUAS_FATURAS_POR_TRABALHO, FATURA_UNICA_POR_TRABALHO } from "./pagar-ao-parceiro";

/**
 * d35 (CEO e dono, 01-12-2026) — A GUARDA DAS LIÇÕES CONHECE A FATURA ÚNICA.
 * Desde 15-12-2026 (a mesma data da d163), uma lição aprovada que fale de
 * «duas faturas» ou de uma fatura da CLYON sai do modelo e fica «por rever»,
 * com «Deixou de valer: …». Antes, nada muda. Nada se grava na base.
 */

const ANTES = new Date("2026-12-14T23:59:00Z");
const DEPOIS = new Date("2026-12-15T00:00:00Z");

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const lic = (id: number, resposta: string, estado: Licao["estado"] = "aprovada"): Licao => ({
  id,
  criadaEm: "2026-11-20T10:00:00.000Z",
  origem: "anotada",
  pergunta: `Pergunta ${id} sobre faturas do trabalho?`,
  respostaDaEquipa: null,
  respostaProposta: resposta,
  estado,
  revistaPor: "Equipa",
  revistaEm: "2026-11-21T10:00:00.000Z",
  usos: 0,
  bloqueadaPor: null,
});

describe("d35 — o que conta como falar das faturas como antes", () => {
  it("apanha as duas faturas e a fatura da CLYON", () => {
    for (const t of [
      AS_DUAS_FATURAS_DO_TRABALHO,
      AS_DUAS_FATURAS,
      DUAS_FATURAS_POR_TRABALHO,
      "Recebe 2 faturas, uma do parceiro.",
      "A CLYON passa uma fatura da taxa, com IVA.",
      "Há também a fatura da CLYON com IVA.",
      "A fatura pela CLYON chega junta ao pedido.",
    ]) {
      expect(licaoDaFaturaAntiga(t), t).not.toBeNull();
    }
  });

  it("deixa passar a fatura única e o resto", () => {
    for (const t of [
      A_FATURA_UNICA_DO_TRABALHO,
      A_FATURA_UNICA,
      FATURA_UNICA_POR_TRABALHO,
      "Cada trabalho tem uma só fatura, passada pelo parceiro.",
      "Pode pedir a fatura com o seu NIF, se quiser.",
      "",
    ]) {
      expect(licaoDaFaturaAntiga(t), t).toBeNull();
    }
  });
});

describe("d35 — antes e depois de 15-12-2026", () => {
  const velha = lic(1, AS_DUAS_FATURAS_DO_TRABALHO);
  const nova = lic(2, A_FATURA_UNICA_DO_TRABALHO);

  it("antes de 15-12 nada deixa de valer", () => {
    expect(deixouDeValer(velha, ANTES)).toBeNull();
    expect(comAFaturaDeHoje(velha, ANTES)).toEqual(velha);
    expect(licoesQueValem([velha, nova], ANTES).map((l) => l.id)).toEqual([1, 2]);
  });

  it("a 15-12, às 00:00, a das duas faturas sai do modelo e fica por rever", () => {
    expect(deixouDeValer(velha, DEPOIS)).toMatch(/duas faturas/);
    expect(deixouDeValer(nova, DEPOIS)).toBeNull();
    const l = comAFaturaDeHoje(velha, DEPOIS);
    expect(l.estado).toBe("por_rever");
    expect(l.deixouDeValer).toMatch(/Fala das faturas como antes/);
    expect(comAFaturaDeHoje(nova, DEPOIS)).toEqual(nova);
    expect(licoesQueValem([velha, nova], DEPOIS).map((x) => x.id)).toEqual([2]);
  });

  it("a Vitória não responde nem ensina ao modelo a lição velha, depois de 15-12", () => {
    const l = { id: 1, pergunta: velha.pergunta, respostaProposta: velha.respostaProposta };
    expect(respostaPelasLicoes(velha.pergunta, [l], ANTES)?.id).toBe(1);
    expect(respostaPelasLicoes(velha.pergunta, [l], DEPOIS)).toBeNull();
    expect(licoesParaOModelo([l], ANTES)).toContain("duas faturas");
    expect(licoesParaOModelo([l], DEPOIS)).toBe("");
  });

  it("uma lição recusada ou já por rever não é tocada", () => {
    expect(deixouDeValer(lic(3, AS_DUAS_FATURAS_DO_TRABALHO, "recusada"), DEPOIS)).toBeNull();
    expect(deixouDeValer(lic(4, AS_DUAS_FATURAS_DO_TRABALHO, "por_rever"), DEPOIS)).toBeNull();
  });
});

describe("d35 — o cálculo em seco, antes de 15-12", () => {
  it("diz quais saíam no dia, sem mudar nenhuma", () => {
    const todas = [lic(1, AS_DUAS_FATURAS_DO_TRABALHO), lic(2, A_FATURA_UNICA_DO_TRABALHO), lic(3, "Recebe 2 faturas.", "corrigida")];
    const copia = JSON.stringify(todas);
    const seco = queDeixariamDeValer(todas);
    expect(seco.map((s) => s.id)).toEqual([1, 3]);
    expect(seco[0].motivo).toMatch(/duas faturas/);
    expect(JSON.stringify(todas)).toBe(copia);
  });
});

describe("d35 — a ligação ao painel, à rota e ao selo", () => {
  it("usa a data da d163, sem outra", () => {
    const f = ler("src/lib/licoes-da-vitoria.ts");
    expect(f).toContain("faturaUnicaEmVigor");
    expect(f).not.toMatch(/2026-12-15/);
  });

  it("o painel mostra «Deixou de valer» e a rota e o selo contam-nas", () => {
    expect(ler("src/components/admin/AdminLicoesDaVitoriaPanel.tsx")).toContain("Deixou de valer:");
    const rota = ler("src/app/api/admin/whatsapp/licoes/route.ts");
    expect(rota).toContain("deixaramDeValer");
    expect(rota).toContain("licoesQueDeixariamDeValer");
    expect(ler("src/lib/db.ts")).toContain("contarLicoesQueDeixaramDeValer");
  });

  it("a base não é alterada por esta guarda: só lê", () => {
    const b = ler("src/lib/licoes-da-vitoria-na-base.ts");
    const trecho = b.slice(b.indexOf("export function comAFaturaDeHoje"), b.indexOf("export async function decidirLicao") > 0 ? b.indexOf("/** As por rever que se podem rever") : undefined);
    expect(trecho).not.toMatch(/UPDATE|INSERT|DELETE/);
  });
});
