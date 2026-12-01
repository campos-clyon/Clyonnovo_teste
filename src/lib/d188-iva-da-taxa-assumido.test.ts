import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";
import { dividasDe, type TrabalhoNaCarteira } from "./carteira";
import { contasDoMes, dividirEntrada, lucroNoIntervalo, despesasNoIntervalo, type DadosDasContas } from "./financas-do-mes";
import {
  MOTIVO_MINIMO_DO_IVA_ASSUMIDO,
  fraseDoIvaAssumido,
  ivaDaTaxaAssumidoDaLinha,
  nomeDoCustoDoIvaAssumido,
  podeAssumirOIvaDaTaxa,
  porqueNaoAssume,
} from "./iva-da-taxa-assumido";

/*
 * d188 (CEO e dono, 01-12-2026) — A CLYON ASSUME O IVA DA TAXA.
 * No #710 (110 €, taxa 10 %), o parceiro passava 11,00 + 2,53 = 13,53 €; com a
 * marca, passa só 11,00 €. O IVA continua a ser entregue ao Estado: é custo da CLYON.
 */
const RAIZ = process.cwd();
const ler = (f: string) => readFileSync(join(RAIZ, f), "utf8");
const TAXAS = { cliente: 0, profissional: 0.1 };

describe("a conta: taxaAPassarAClyon com a marca", () => {
  it("sem a marca, 13,53 € (a taxa e o IVA dela); com ela, só a taxa — 11,00 €", () => {
    const antes = taxaAPassarAClyon(110, TAXAS, "normal", 0)!;
    expect(antes).toMatchObject({ total: 13.53, iva: 2.53, comissao: 11 });
    expect(antes.ivaAssumidoPelaClyon).toBeUndefined();
    const depois = taxaAPassarAClyon(110, TAXAS, "normal", 0, true)!;
    expect(depois).toMatchObject({ total: 11, iva: 0, comissao: 11, ivaAssumidoPelaClyon: 2.53 });
    // O cliente pagou o mesmo; o que fica ao parceiro sobe o que a CLYON assumiu.
    expect(depois.recebidoDoCliente).toBe(antes.recebidoDoCliente);
    expect(Math.round((depois.liquido - antes.liquido) * 100) / 100).toBe(2.53);
    expect(Math.round((depois.liquido + depois.total) * 100) / 100).toBe(depois.recebidoDoCliente);
  });

  it("na fatura única (sem IVA da taxa) a marca não muda nada", () => {
    const f = { ...TAXAS, faturaUnica: true };
    expect(taxaAPassarAClyon(110, f, "normal", 0, true)).toEqual(taxaAPassarAClyon(110, f, "normal", 0));
  });

  it("a marca lê-se da coluna da negociação", () => {
    expect(ivaDaTaxaAssumidoDaLinha({ ivaDaTaxaAssumidoPelaClyonEm: "2026-12-01 12:00:00" })).toBe(true);
    expect(ivaDaTaxaAssumidoDaLinha({ ivaDaTaxaAssumidoPelaClyonEm: null })).toBe(false);
    expect(ivaDaTaxaAssumidoDaLinha({})).toBe(false);
    expect(ivaDaTaxaAssumidoDaLinha(null)).toBe(false);
  });
});

describe("a carteira do parceiro (a mesma de «A receber dos profissionais», Carteiras e referência)", () => {
  const agora = new Date("2026-12-01T12:00:00Z");
  const feito = (ivaDaTaxaAssumido?: boolean): TrabalhoNaCarteira => ({
    negociacaoId: 4557,
    estado: "acordada",
    valorAcordado: 110,
    taxaCliente: 0,
    taxaProfissional: 0.1,
    contratadaEm: "2026-11-25 09:00:00",
    execucaoEnviadaEm: new Date("2026-11-28T10:00:00Z"),
    confirmadoEm: new Date("2026-11-29T10:00:00Z"),
    noNovoModelo: true,
    ...(ivaDaTaxaAssumido != null ? { ivaDaTaxaAssumido } : {}),
  });

  it("a dívida passa de 13,53 € (IVA + taxa) a 11,00 € (só a taxa)", () => {
    const [antes] = dividasDe([feito()], agora);
    expect(antes).toMatchObject({ total: 13.53, iva: 2.53, comissao: 11, porPagar: 13.53 });
    expect(antes.partes.map((p) => p.parte).sort()).toEqual(["iva", "taxa"]);
    const [depois] = dividasDe([feito(true)], agora);
    expect(depois).toMatchObject({ total: 11, iva: 0, comissao: 11, porPagar: 11, ivaAssumidoPelaClyon: 2.53 });
    expect(depois.partes.map((p) => p.parte)).toEqual(["taxa"]);
  });
});

describe("as Finanças: o IVA a entregar fica igual, e o que a CLYON assumiu é custo", () => {
  const base = { id: 1, pedidoId: 710, dia: "2026-12-01", formaDoTrabalho: null, trid: null, parte: "divida", comissaoEupago: null, conta: null };

  it("os 11,00 € entrados dão 2,53 € de IVA (o de sempre), 11,00 € de taxa e 2,53 € assumidos", () => {
    const com = dividirEntrada({ ...base, metodo: "pro_transferencia", valor: 11, passagemDoNovoModelo: { iva: 2.53, comissao: 11, ivaAssumido: 2.53 } });
    expect(com).toMatchObject({ iva: 2.53, receita: 11, profissional: 0, ivaAssumido: 2.53, semConta: false });
    // Sem a marca, os 13,53 € davam o mesmo IVA e a mesma taxa.
    const sem = dividirEntrada({ ...base, metodo: "pro_transferencia", valor: 13.53, passagemDoNovoModelo: { iva: 2.53, comissao: 11 } });
    expect(sem).toMatchObject({ iva: 2.53, receita: 11 });
    expect(sem.ivaAssumido).toBeUndefined();
    // valor = iva + receita + profissional − ivaAssumido
    expect(Math.round((com.iva + com.receita + com.profissional - (com.ivaAssumido ?? 0)) * 100) / 100).toBe(com.valor);
  });

  it("um pagamento parcial divide-se na mesma proporção", () => {
    const e = dividirEntrada({ ...base, metodo: "pro_transferencia", valor: 5.5, passagemDoNovoModelo: { iva: 2.53, comissao: 11, ivaAssumido: 2.53 } });
    expect(e).toMatchObject({ iva: 1.27, ivaAssumido: 1.27, receita: 5.5 });
  });

  it("o mês: IVA 2,53 €, taxas 11,00 €, gasto «IVA da taxa assumido — #710» de 2,53 €, lucro 8,47 €", () => {
    const entrada = dividirEntrada({ ...base, metodo: "pro_transferencia", valor: 11, passagemDoNovoModelo: { iva: 2.53, comissao: 11, ivaAssumido: 2.53 } });
    const d: DadosDasContas = { entradas: [entrada], movimentos: [], categorias: [], gastos: [], assistentes: [] };
    const c = contasDoMes(d, "2026-12");
    expect(c.iva).toBe(2.53);
    expect(c.receita.taxas).toBe(11);
    expect(c.bruto).toBe(11);
    expect(c.gastos.ivaAssumido).toBe(2.53);
    expect(c.gastos.total).toBe(2.53);
    expect(c.gastos.ivaAssumidoLinhas).toEqual([{ pedidoId: 710, dia: "2026-12-01", valor: 2.53 }]);
    expect(nomeDoCustoDoIvaAssumido(710)).toBe("IVA da taxa assumido — #710");
    expect(c.lucro).toBe(8.47);
    // O Início conta o mesmo gasto.
    expect(lucroNoIntervalo(d, "2026-12-01", "2026-12-01", { hoje: "2026-12-01", recorrentes: "por_dia", socia: null }).gastos).toBe(2.53);
    expect(despesasNoIntervalo(d, "2026-12-01", "2026-12-01", "por_dia")).toMatchObject({ ivaAssumido: 2.53, total: 2.53 });
  });

  it("a passagem das Finanças leva o IVA de sempre e o que se assumiu (financas-na-base.ts)", () => {
    const f = ler("src/lib/financas-na-base.ts");
    expect(f).toMatch(/taxaAPassarAClyon\(acordado, taxasDaNegociacao\(l\), "normal", reservas\.get\(id\) \?\? 0, ivaAssumido\.has\(id\)\)/);
    expect(f).toContain("{ iva: t.iva + assumido, comissao: t.comissao, ivaAssumido: assumido }");
  });
});

describe("a regra: só o administrador, com motivo, no modelo de 15/11, com o IVA por pagar", () => {
  const ok = { novoModelo: true, assumidoEm: null, ivaDaTaxa: 2.53, parteDoIva: { paga: false } };
  const motivo = "Trabalho sem fatura do parceiro; dono decidiu (01/12).";

  it("motivo obrigatório", () => {
    expect(porqueNaoAssume(ok, "")).toBe("sem_motivo");
    expect(porqueNaoAssume(ok, "  ab ")).toBe("sem_motivo");
    expect(porqueNaoAssume(ok, "x".repeat(MOTIVO_MINIMO_DO_IVA_ASSUMIDO))).toBeNull();
    expect(porqueNaoAssume(ok, motivo)).toBeNull();
  });

  it("o modelo antigo e os Trabalhos CLYON pagos ao profissional não têm o botão", () => {
    expect(porqueNaoAssume({ ...ok, novoModelo: false }, motivo)).toBe("nao_e_do_modelo_de_15_11");
    expect(porqueNaoAssume({ ...ok, trabalhoClyonEmMao: true }, motivo)).toBe("nao_e_do_modelo_de_15_11");
    expect(podeAssumirOIvaDaTaxa({ ...ok, novoModelo: false })).toBe(false);
    expect(podeAssumirOIvaDaTaxa(ok)).toBe(true);
  });

  it("nem duas vezes, nem com o IVA já pago, nem sem IVA da taxa, nem sem dívida", () => {
    expect(porqueNaoAssume({ ...ok, assumidoEm: new Date() }, motivo)).toBe("ja_assumido");
    expect(porqueNaoAssume({ ...ok, parteDoIva: { paga: true } }, motivo)).toBe("iva_ja_pago");
    expect(porqueNaoAssume({ ...ok, ivaDaTaxa: 0 }, motivo)).toBe("sem_iva_da_taxa");
    expect(porqueNaoAssume({ ...ok, parteDoIva: null }, motivo)).toBe("sem_divida");
    expect(podeAssumirOIvaDaTaxa({ ...ok, parteDoIva: { paga: true } })).toBe(false);
  });

  it("a frase do histórico diz o antes e o depois, e que o IVA vai ao Estado", () => {
    const f = fraseDoIvaAssumido({ quem: "Admin", motivo, antes: { total: 13.53, iva: 2.53, comissao: 11 }, depois: { total: 11, comissao: 11 } });
    expect(f).toContain("passava 13,53 €");
    expect(f).toContain("passa só a taxa, 11,00 €");
    expect(f).toContain("entregue ao Estado");
    expect(f).not.toContain("..");
  });

  it("a rota: o POST é só do administrador geral, com motivo, e regista o antes/depois", () => {
    const r = ler("src/app/api/admin/pagamentos/a-receber-dos-profissionais/route.ts");
    const post = r.slice(r.indexOf("export async function POST"));
    expect(post).toContain("await requireAdminGeral(req)");
    const i = post.indexOf('corpo.accao === "assumir_iva_da_taxa"');
    expect(i).toBeGreaterThan(-1);
    const bloco = post.slice(i, post.indexOf('corpo.accao === "desfazer"'));
    expect(bloco).toContain("assumirOIvaDaTaxa({ negociacaoId, motivo, quem })");
    expect(bloco).toContain("appendOrderHistory(");
    expect(bloco).toContain('tipo: "iva_da_taxa_assumido"');
    expect(bloco).toContain("antes: r.antes, depois: r.depois");
  });

  it("a escrita recusa sem a regra, presa na transacção, e o IVA já marcado como pago trava", () => {
    const b = ler("src/lib/iva-da-taxa-assumido-na-base.ts");
    expect(b).toContain("porqueNaoAssume(");
    expect(b).toContain("FOR UPDATE");
    expect(b).toContain("parte = 'iva' AND activa = 1");
    expect(b).toContain("WHERE id = ? AND ivaDaTaxaAssumidoPelaClyonEm IS NULL");
    // Nada se apaga.
    expect(b).not.toMatch(/\bDELETE\b/);
  });

  it("o botão: só o administrador, só quando a rota diz que pode, ao lado de «Corrigir valor»", () => {
    const u = ler("src/components/admin/AReceberDosProfissionais.tsx");
    expect(u).toContain("eAdministrador && t.ivaDaTaxa?.podeAssumir === true && !aAssumir");
    expect(u).toContain("A CLYON assume o IVA da taxa");
    expect(u).toContain('enviar({ accao: "assumir_iva_da_taxa", motivo: motivoDoIva })');
    expect(u).toContain("motivoDoIva.trim().length < MOTIVO_MINIMO_DO_IVA_ASSUMIDO");
    const g = ler("src/app/api/admin/pagamentos/a-receber-dos-profissionais/route.ts");
    expect(g).toContain("podeAssumirOIvaDaTaxa({");
    expect(g).toContain("novoModelo: d.novoModelo === true");
  });

  it("as colunas só se acrescentam, e a versão das migrações subiu", () => {
    const db = ler("src/lib/db.ts");
    for (const c of ["ivaDaTaxaAssumidoPelaClyonEm", "ivaDaTaxaAssumidoPelaClyonPor", "ivaDaTaxaAssumidoPelaClyonMotivo"]) {
      expect(db).toContain(`ALTER TABLE negociacoes ADD COLUMN ${c} `);
    }
    expect(Number(/const VERSAO_DAS_NEGOCIACOES = (\d+);/.exec(db)?.[1])).toBeGreaterThanOrEqual(30);
  });
});

describe("todos os sítios que leem taxaAPassarAClyon levam a marca", () => {
  it("cada ficheiro de src/ que chama taxaAPassarAClyon( passa a marca da CLYON", () => {
    const ficheiros = execSync("git ls-files src", { cwd: RAIZ, encoding: "utf8" })
      .split(/\r?\n/)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && f !== "src/lib/taxa-a-passar-a-clyon.ts");
    const chamam = ficheiros.filter((f) => /taxaAPassarAClyon\(/.test(ler(f).replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")));
    expect(chamam.length).toBeGreaterThanOrEqual(12);
    const semMarca = chamam.filter((f) => !/ivaDaTaxaAssumido|ivaAssumido/.test(ler(f)));
    expect(semMarca).toEqual([]);
  });
});
