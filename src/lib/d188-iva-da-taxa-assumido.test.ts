import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";
import { avisoDoConfirmado } from "./fim-do-trabalho";
import { textoDoTrabalhoConfirmado } from "./email-proposta";
import { oQueMudou } from "./avisos-do-profissional";
import { contaDoNovoModelo, contaFecha, aPassarAClyonDaConta, IVA_DA_TAXA_ASSUMIDO_PELA_CLYON } from "./conta-do-pagamento";
import {
  O_IVA_DA_TAXA_FICA_POR_CONTA_DA_CLYON,
  textosDoValorFinal,
  valorFinalDoTrabalho,
  valorFinalParaOParceiro,
} from "./valor-final-para-o-parceiro";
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
    expect(f).toMatch(/taxaAPassarAClyon\(acordado, comSemFatura\(taxasDaNegociacao\(l\), l\.semFactura\), "normal", reservas\.get\(id\) \?\? 0, ivaAssumido\.has\(id\)\)/);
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

/*
 * d188b (CEO e dono, 01-12-2026) — O MESMO NÚMERO EM TODO O LADO: a conta em
 * degraus do backoffice e o «Passa à CLYON» do parceiro (painel e app Pro)
 * respeitam a marca. No #710: 11,00 €.
 */
describe("d188b: a conta em degraus e o «Passa à CLYON» do parceiro", () => {
  it("o valor final do parceiro passa a 11,00 € com a marca, só no acordado", () => {
    const sem = valorFinalParaOParceiro(110, TAXAS, "normal")!;
    expect(sem).toMatchObject({ passaAClyon: 13.53, ivaNoQuePassa: 2.53, ivaAssumidoPelaClyon: 0 });
    const com = valorFinalParaOParceiro(110, TAXAS, "normal", 0, true)!;
    expect(com).toMatchObject({ passaAClyon: 11, ivaNoQuePassa: 0, ivaAssumidoPelaClyon: 2.53, clientePaga: sem.clientePaga });
    expect(textosDoValorFinal(com).passaAClyon).toBe(`Passa à CLYON: 11,00 € (${O_IVA_DA_TAXA_FICA_POR_CONTA_DA_CLYON}: 2,53 €)`);
    const t = { noNovoModelo: true, regimeParaAConta: "normal" as const, taxas: TAXAS, ivaDaTaxaAssumido: true };
    expect(valorFinalDoTrabalho(t, 110, true)?.passaAClyon).toBe(11);
    // Uma proposta (não o acordado) faz a conta de sempre.
    expect(valorFinalDoTrabalho(t, 110, false)?.passaAClyon).toBe(13.53);
  });

  it("a conta em degraus: um degrau do IVA assumido, o último é 11,00 €, e a conta fecha", () => {
    const sem = contaDoNovoModelo(110, TAXAS, "normal", false)!;
    expect(aPassarAClyonDaConta(sem)).toBe(13.53);
    expect(contaFecha(sem)).toBe(true);
    const com = contaDoNovoModelo(110, TAXAS, "normal", false, 0, true)!;
    expect(aPassarAClyonDaConta(com)).toBe(11);
    expect(com.iva).toBe(2.53); // o IVA da taxa continua a ir ao Estado
    expect(com.ivaAssumidoPelaClyon).toBe(2.53);
    expect(com.degraus.find((d) => d.rotulo === IVA_DA_TAXA_ASSUMIDO_PELA_CLYON)?.valor).toBe(2.53);
    expect(com.degraus.find((d) => d.final)?.nota).toContain("fica por conta da CLYON");
    expect(contaFecha(com)).toBe(true);
  });

  it("o mesmo número na carteira, na conta do backoffice e no ecrã do parceiro", () => {
    const carteira = taxaAPassarAClyon(110, TAXAS, "normal", 0, true)!.total;
    expect(aPassarAClyonDaConta(contaDoNovoModelo(110, TAXAS, "normal", true, 0, true))).toBe(carteira);
    expect(valorFinalParaOParceiro(110, TAXAS, "normal", 0, true)!.passaAClyon).toBe(carteira);
  });

  it("cada ecrã passa a marca: Pagamentos, Carteiras, fatura, painel, link do email, carteira dele e app Pro", () => {
    expect(ler("src/lib/trabalhos-para-gerir.ts")).toContain(
      "contaDoNovoModelo(acordado, linha.taxas, regime, linha.clientePagouEm != null, reserva, ivaDaTaxaAssumidoDaLinha(l))",
    );
    expect(ler("src/app/api/admin/carteiras/route.ts")).toMatch(/contaDoNovoModelo\([\s\S]{0,300}ivaAssumido\.has\(Number\(l\.negociacaoId\)\)/);
    expect(ler("src/app/api/admin/negociacoes/fatura/route.ts")).toContain("t.ivaDaTaxaAssumido === true");
    expect(ler("src/app/profissionais/painel/valor-final-do-pedido.ts")).toContain("ivaDaTaxaAssumido: p.ivaDaTaxaAssumido");
    expect(ler("src/app/api/profissionais/meus-pedidos/route.ts")).toContain("ivaDaTaxaAssumido: ivaAssumido.has(Number(l.id))");
    expect(ler("src/app/api/profissionais/carteira/route.ts")).toContain("ivaDaTaxaAssumido: t.ivaDaTaxaAssumido === true");
    expect(ler("src/app/profissionais/pedidos/[token]/page.tsx")).toContain("ivaDaTaxaAssumido={ivaDaTaxaAssumidoDaLinha(");
    expect(ler("src/lib/valor-final-do-parceiro-no-servidor.ts")).toContain("valorFinalParaOParceiro(valor, taxas, regime, reserva, assumido)");
    expect(ler("app-pro/src/lib/trabalhos.ts")).toContain('"reservaCent" | "ivaDaTaxaAssumido"');
  });
});

describe("d185b: as datas e a validade das propostas saem das fontes", () => {
  const ADMIN = [
    "src/components/admin/AdminPagamentosPanel.tsx",
    "src/components/admin/AReceberDosProfissionais.tsx",
    "src/components/admin/ClientePagaAClyon.tsx",
    "src/components/admin/EnviarValorFinalAoCliente.tsx",
    "src/components/admin/FolhaFinalDaMudanca.tsx",
  ];
  it("nenhuma frase do backoffice diz «15/12» à mão: FATURA_UNICA_DESDE_CURTA", () => {
    for (const f of ADMIN) {
      const s = ler(f);
      expect(s, f).not.toMatch(/a partir de 15\/12/);
      expect(s, f).toContain("FATURA_UNICA_DESDE_CURTA");
    }
  });
  it("«fica de pé até o cliente lhe responder» deu lugar à validade (A_SUA_PROPOSTA_VALE)", () => {
    for (const f of [
      "src/app/profissionais/painel/ConfirmarAHora.tsx",
      "src/app/profissionais/pedidos/[token]/NegociacaoProfissional.tsx",
      "app-pro/src/app/trabalho/[id].tsx",
    ]) {
      const s = ler(f);
      expect(s, f).not.toMatch(/fica de pé até o\s+cliente/);
      expect(s, f).toContain("{A_SUA_PROPOSTA_VALE}");
    }
  });
});

/*
 * d42 (c) (02-12-2026): a frase do «passa à CLYON» decide-se pelo VALOR do IVA da taxa.
 * A 0 — fatura única, ou o IVA assumido pela CLYON (d188) — diz-se «só a taxa».
 */
describe("d42 (c): só a taxa quando o IVA da taxa é 0", () => {
  const confirmado = (extra: Record<string, unknown>) =>
    avisoDoConfirmado({ pedidoId: 710, caso: "por_cobrar", liquido: 99, aPagarAClyon: 11, noNovoModelo: true, ...extra }).body;
  it("o aviso da confirmação (push e sino): IVA a 0, só a taxa; com IVA, a taxa e o IVA dela", () => {
    for (const extra of [{ faturaUnica: true }, { ivaDaTaxa: 0 }, { faturaUnica: false, ivaDaTaxa: 0 }]) {
      const t = confirmado(extra);
      expect(t).toContain("só a taxa da plataforma, sem IVA");
      expect(t).not.toContain("e o IVA dela");
    }
    expect(confirmado({ ivaDaTaxa: 2.53 })).toContain("a taxa da plataforma e o IVA dela");
    expect(confirmado({})).toContain("a taxa da plataforma e o IVA dela");
  });
  it("o email ao parceiro: IVA a 0 sem ser a fatura única (assumido pela CLYON) diz só a taxa", () => {
    const t = textoDoTrabalhoConfirmado({
      pedidoId: 710, liquido: 99, destino: "em_mao",
      divida: { recebidoDoCliente: 121.53, iva: 0, comissao: 11, total: 11, noNovoModelo: true },
    });
    expect(t.corpo).toContain("A taxa da plataforma é da CLYON, sem IVA");
    expect(t.corpo).not.toMatch(/IVA dela/);
    expect(t.corpo).toContain("emita-lhe a fatura do trabalho");
    const com = textoDoTrabalhoConfirmado({
      pedidoId: 710, liquido: 99, destino: "em_mao",
      divida: { recebidoDoCliente: 121.53, iva: 2.53, comissao: 11, total: 13.53, noNovoModelo: true },
    });
    expect(com.corpo).toContain("A taxa da plataforma e o IVA dela são da CLYON");
  });
  it("o painel: o aviso do sino e a lista decidem pelo ivaDaTaxa que a rota manda", () => {
    const antes = new Map([[1, "a_confirmar"]]);
    const trabalho = (extra: Record<string, unknown>) => ({ negociacaoId: 1, pedidoId: 710, fase: "confirmado", noNovoModelo: true, aPassarAClyon: 11, ...extra });
    const texto = (extra: Record<string, unknown>) => oQueMudou(antes, [trabalho(extra)], new Date("2026-12-02T12:00:00Z")).avisos[0]?.texto ?? "";
    expect(texto({ ivaDaTaxa: 0 })).toContain("só a taxa da plataforma, sem IVA");
    expect(texto({ ivaDaTaxa: 2.53 })).toContain("a taxa da plataforma e o IVA dela");
    expect(ler("src/app/api/profissionais/meus-pedidos/route.ts")).toContain("ivaDaTaxa:");
  });
});
