import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NO_NOVO_MODELO, NO_NOVO_MODELO_NA_FATURA_UNICA, promessaDaForma } from "./pagamento-na-plataforma";
import { faturaUnicaDaNegociacao } from "./taxas-plataforma";
import { backofficeAConfirmarNoNovoModelo } from "@/components/admin/frase-do-novo-modelo";

/**
 * d32 (CEO e dono, 01-12-2026) — OS TEXTOS POR TRABALHO AO PARCEIRO. Contratados
 * a partir de 16-12: só a taxa, sem IVA, na carteira, em «Pagar». Até 15-12:
 * taxa e IVA, mas a carteira em vez de «recebe a referência».
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const PROIBIDAS = /e o IVA dela|recebe a referência|receber a referência/;
const DIA_14 = { contratadaEm: "2026-12-15T23:00:00Z", estado: "acordada" };
const DIA_15 = { contratadaEm: "2026-12-16T00:00:00Z", estado: "acordada" };
const textos = (p: typeof NO_NOVO_MODELO) =>
  [p.emailProAoContratar, p.emailProParaQueServeAProva, p.proAoFechar, p.proLegendaDoValor, p.backofficeAConfirmar].join("\n");

describe("d32 — fatura única nos textos por trabalho", () => {
  it("contratado a 15/12 fica no modelo de 15/11: taxa e IVA, pela carteira", () => {
    const p = promessaDaForma("dinheiro", "iva_incluido", true, faturaUnicaDaNegociacao(DIA_14 as never));
    expect(p).toBe(NO_NOVO_MODELO);
    expect(p.emailProAoContratar).toContain("e o IVA dela");
    expect(p.emailProAoContratar).toContain("em «Pagar»");
    expect(p.emailProParaQueServeAProva).toContain("em «A pagar à CLYON»");
    expect(textos(p)).not.toMatch(/recebe a referência/);
  });

  it("contratado a 16/12 é a fatura única: só a taxa, sem IVA, em «Pagar»", () => {
    const p = promessaDaForma("dinheiro", "iva_incluido", true, faturaUnicaDaNegociacao(DIA_15 as never));
    expect(p).toBe(NO_NOVO_MODELO_NA_FATURA_UNICA);
    expect(p.emailProAoContratar).toContain("A taxa da plataforma, sem IVA, passa-a à CLYON na sua carteira, em «Pagar» (Multibanco ou MB WAY)");
    expect(p.proAoFechar).toContain("sem IVA, passa-a à CLYON");
    expect(p.emailProParaQueServeAProva).toContain("em «A pagar à CLYON»");
    expect(textos(p)).not.toMatch(PROIBIDAS);
  });

  it("a flag só conta no modelo novo", () => {
    expect(promessaDaForma("na_plataforma", "iva_incluido", false, true)).not.toBe(NO_NOVO_MODELO_NA_FATURA_UNICA);
  });

  it("a frase da Mesa e o diálogo do backoffice dizem o mesmo", () => {
    expect(backofficeAConfirmarNoNovoModelo(10, true)).not.toMatch(PROIBIDAS);
    expect(backofficeAConfirmarNoNovoModelo(10, true)).toContain("sem IVA");
    expect(backofficeAConfirmarNoNovoModelo(10, false)).not.toMatch(/recebe a referência/);
    expect(backofficeAConfirmarNoNovoModelo(10, false)).toContain("«Pagar»");
    expect(ler("src/components/admin/AdminNegociacoesPanel.tsx")).not.toMatch(/o profissional recebe a referência/);
  });

  it("quem lê (emails, ecrã do pedido) passa a flag da fatura única", () => {
    expect(ler("src/lib/email-trabalho.ts")).toContain("p.novoModelo?.faturaUnica === true);");
    expect(ler("src/app/profissionais/pedidos/[token]/NegociacaoProfissional.tsx")).toContain("novoModelo, faturaUnica)");
  });
});
