import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  asDuasFaturas,
  asFaturasDoCliente,
  NOME_DA_FATURA,
  NOME_DA_FATURA_UNICA,
  nomeDaFatura,
  oClientePodeVerAFatura,
  type FaturaDoTrabalho,
} from "./faturas-do-trabalho";
import { linhasDasFaturas } from "./faturas-do-trabalho-no-ecra";
import {
  aQuemSeFatura,
  FATURA_UNICA_DESDE_NA_BASE,
  SQL_AO_PARCEIRO_NA_FILA,
  SQL_DAS_FATURAS_POR_EMITIR,
} from "./faturas-por-emitir";
import { partesDaDivida } from "./cobrancas-ao-profissional";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";
import { backofficeAConfirmarNoNovoModelo } from "@/components/admin/frase-do-novo-modelo";
import type { Taxas } from "./taxas-plataforma";

/**
 * d163 (CEO e dono, 30-11-2026) — O BACKOFFICE NA FATURA ÚNICA. Nos trabalhos
 * contratados a partir de 16-12-2026 a fatura «clyon» é a da CLYON AO PARCEIRO
 * (a taxa, sem IVA); a «parceiro» é a dele ao cliente, pelo total. O cliente
 * nunca vê a da CLYON; a fila «Faturas por emitir» diz a quem e quanto; a dívida
 * do parceiro é só a taxa. Os de antes ficam como estão.
 */
// relógio: datas explícitas — a fatura única chega nas taxas (`faturaUnica`), sem relógio.

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const TAXAS: Taxas = { cliente: 0, profissional: 0.1 };
const UNICA: Taxas = { ...TAXAS, faturaUnica: true };

const fatura = (deQuem: "clyon" | "parceiro", id: number): FaturaDoTrabalho => ({
  id,
  negociacaoId: 7,
  pedidoId: 700,
  deQuem,
  url: `/api/faturas-do-trabalho/${id}`,
  nome: `${deQuem}.pdf`,
  carregadaEm: "2026-12-20T10:00:00.000Z",
});

describe("d163 — os nomes das faturas", () => {
  it("antes: os de sempre; na fatura única, a do parceiro pelo total e a da CLYON ao parceiro, sem IVA", () => {
    expect(NOME_DA_FATURA).toEqual({ clyon: "Fatura da taxa da plataforma", parceiro: "Fatura do trabalho" });
    expect(nomeDaFatura("clyon", false)).toBe(NOME_DA_FATURA.clyon);
    expect(nomeDaFatura("parceiro", undefined)).toBe(NOME_DA_FATURA.parceiro);
    expect(nomeDaFatura("clyon", true)).toBe(NOME_DA_FATURA_UNICA.clyon);
    expect(NOME_DA_FATURA_UNICA.clyon).toMatch(/da CLYON ao parceiro, sem IVA/);
    expect(NOME_DA_FATURA_UNICA.parceiro).toMatch(/pelo total/);
  });
});

describe("d163 — o cliente não recebe a fatura da CLYON ao parceiro", () => {
  const as2 = [fatura("clyon", 1), fatura("parceiro", 2)];

  it("nos de antes vê as duas; na fatura única só a do parceiro", () => {
    expect(asFaturasDoCliente(as2, false)).toEqual(asDuasFaturas(as2));
    const unica = asFaturasDoCliente(as2, true);
    expect(unica.clyon).toBeNull();
    expect(unica.parceiro?.id).toBe(2);
    expect(oClientePodeVerAFatura("clyon", true)).toBe(false);
    expect(oClientePodeVerAFatura("parceiro", true)).toBe(true);
    expect(oClientePodeVerAFatura("clyon", false)).toBe(true);
  });

  it("o servidor filtra: o bloco «Pagar a …» e a rota de leitura", () => {
    const pagar = ler("src/lib/pagar-ao-parceiro-para-o-cliente.ts");
    expect(pagar).toContain("asFaturasDoCliente(await faturasDaNegociacao(t.negociacaoId), t.taxas.faturaUnica === true)");
    expect(pagar).not.toMatch(/asDuasFaturas\(/);
    const rota = ler("src/app/api/faturas-do-trabalho/[id]/route.ts");
    expect(rota).toContain("return oClientePodeVerAFatura(f.deQuem, acesso.trabalho.taxas.faturaUnica);");
  });
});

describe("d163 — o quadro das faturas no cartão do trabalho", () => {
  it("antes: a da CLYON com IVA (a taxa e o IVA dela)", () => {
    const l = linhasDasFaturas(100, TAXAS, "normal")!;
    expect(l.map((x) => [x.deQuem, x.valor])).toEqual([["parceiro", 110.7], ["clyon", 12.3]]);
  });

  it("na fatura única: a do parceiro pelo total, a da CLYON ao parceiro sem IVA, sem a empresa parceira", () => {
    const n = linhasDasFaturas(100, UNICA, "normal")!;
    expect(n.map((x) => [x.deQuem, x.valor])).toEqual([["parceiro", 123], ["clyon", 10]]);
    expect(n[0].valorPorExtenso).toBe("123,00 € com IVA");
    expect(n[1].valorPorExtenso).toBe("10,00 € — isenta de IVA (art. 53.º do CIVA)");
    expect(n[1].nome).toMatch(/CLYON ao parceiro/);
    expect(JSON.stringify(n)).not.toMatch(/empresa parceira/i);
    const isento = linhasDasFaturas(100, UNICA, "isento")!;
    expect(isento[0].valorPorExtenso).toBe("100,00 € — isento de IVA");
  });
});

describe("d163 — a fila «Faturas por emitir»", () => {
  it("entra a taxa paga por um parceiro num trabalho da fatura única, pela data do contrato", () => {
    expect(FATURA_UNICA_DESDE_NA_BASE).toBe("2026-12-16 00:00:00");
    expect(SQL_DAS_FATURAS_POR_EMITIR).toMatch(/pg\.parte = 'divida'/);
    expect(SQL_DAS_FATURAS_POR_EMITIR).toMatch(/n\.contratadaEm >= '2026-12-16 00:00:00'/);
    // As de sempre continuam: pagas com fatura, do euPago.
    expect(SQL_DAS_FATURAS_POR_EMITIR).toMatch(/pg\.comFactura = 1 AND pg\.metodo IN \('mbway', 'multibanco'\)/);
    expect(SQL_AO_PARCEIRO_NA_FILA).toMatch(/AS aoParceiro$/);
  });

  it("diz a quem (o parceiro, pelo número do pedido) e quanto, sem IVA", () => {
    expect(aQuemSeFatura({ aoParceiro: true, pedidoId: 712, valor: 10 })).toBe(
      "Fatura da CLYON ao parceiro do pedido #712 · 10,00 € sem IVA (isenta, art. 53.º do CIVA)",
    );
    expect(aQuemSeFatura({ aoParceiro: false, pedidoId: 712, valor: 12.3 })).toBeNull();
    const painel = ler("src/components/admin/AdminPagamentosPanel.tsx");
    expect(painel).toContain("{f.aQuem} · {nomeDoRecebimento(f.metodo)}");
    const rota = ler("src/app/api/admin/pagamentos/route.ts");
    expect(rota).toMatch(/aQuem: aQuemSeFatura\(/);
    const marcar = ler("src/app/api/admin/pagamentos/fatura-emitida/route.ts");
    expect(marcar).toContain('(!p.comFactura && p.parte !== "divida")');
  });
});

describe("d163 — a dívida do parceiro na fatura única é só a taxa", () => {
  it("as partes: antes IVA e taxa; na fatura única só a taxa", () => {
    const antes = taxaAPassarAClyon(100, TAXAS, "normal")!;
    const depois = taxaAPassarAClyon(100, UNICA, "normal")!;
    expect(partesDaDivida(antes, [], null).map((p) => [p.parte, p.valor])).toEqual([["iva", 2.3], ["taxa", 10]]);
    expect(partesDaDivida(depois, [], null).map((p) => [p.parte, p.valor])).toEqual([["taxa", 10]]);
  });

  it("a frase da Mesa: só a taxa, sem IVA, faturada pela CLYON", () => {
    const f = backofficeAConfirmarNoNovoModelo(10, true);
    expect(f).toMatch(/só a taxa da plataforma, sem IVA \(10,00 €\)/);
    expect(f).toMatch(/art\. 53\.º/);
    expect(f).not.toMatch(/IVA dela/);
    expect(backofficeAConfirmarNoNovoModelo(12.3)).toMatch(/a taxa da plataforma e o IVA dela aparecem na carteira do profissional, em «A pagar à CLYON» \(12,30 €\)/);
  });
});
