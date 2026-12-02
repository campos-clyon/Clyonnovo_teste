// relógio: datas explícitas em todas as chamadas — nada aqui lê o dia de hoje.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { avaliarElegibilidade, type ProfissionalParaAvaliar } from "./profissional-elegivel";
import { dadosImpedemAceitar } from "./dados-para-receber";
import { podeProporDoParceiro, ATALHO_DADOS_DE_FATURAR, ATALHO_DADOS_PARA_RECEBER } from "./pronto-para-receber";
import { porqueFicaDeFora } from "./lista-de-parceiros-da-mudanca";
import { oQuePodeFazer } from "./email-proposta";
import { estaPropostaEValidaAte, SEPARADOR_DOS_CANCELADOS } from "./frases-do-pedido";
import { linhaDaValidade } from "./validade-do-orcamento";
import { A_PROPOSTA_VALE } from "./validade-da-proposta";
import { ATENDIMENTO } from "./promessas-publicas";

/*
 * d40, d41, d42 (b) e (d), d46 — ordem de 02-12-2026 (CEO e dono). Os casos da
 * d42 (c) estão em d188-iva-da-taxa-assumido.test.ts.
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const DIA_2_12 = new Date("2026-12-02T12:00:00Z");
const DIA_16_12 = new Date("2026-12-16T00:00:01Z");

const base = { iban: "PT50000000000000000000000", ibanTitular: "Parceiro de teste", mbway: "", estado: "aprovado", aprovadoEm: "2026-10-01" };
const semRegime = { ...base, regimeIva: "", regimeIvaConfirmadoEm: null };
const comRegime = { ...base, regimeIva: "normal", regimeIvaConfirmadoEm: "2026-11-20T10:00:00Z" };

const pro = (extra: Partial<ProfissionalParaAvaliar> = {}): ProfissionalParaAvaliar => ({
  id: 1, isActive: true, estado: "aprovado", categorias: ["recolhas"], raioKm: 50,
  emiteFatura: true, emiteGuiaTransporte: false, guiaVerificadaEm: null, ...extra,
});
const pedido = { serviceType: "recolha_moveis", precisaFatura: false, precisaGuiaTransporte: false, distanciaKm: 5, city: "Lisboa" };

describe("d40 — textos", () => {
  it("0 textos com «Avisamo-lo antes» no código", () => {
    for (const f of ["src/lib/dados-para-receber.ts", "src/lib/pronto-para-receber.ts", "src/lib/como-funciona-para-o-profissional.ts", "src/lib/email-aprovacao-profissional.ts"]) {
      expect(ler(f)).not.toContain("Avisamo-lo antes");
    }
  });
});

describe("d41 — quem não pode propor não recebe o pedido", () => {
  it("sem regime, depois de 16-12: o motivo novo; com regime, ou antes, nada", () => {
    const impedido = dadosImpedemAceitar(semRegime, DIA_16_12);
    expect(impedido).toBe(true);
    const r = avaliarElegibilidade(pedido, pro({ dadosParaReceberImpedem: impedido }));
    expect(r.elegivel).toBe(false);
    expect(r.motivos).toEqual(["dados_para_receber_em_falta"]);
    expect(avaliarElegibilidade(pedido, pro({ dadosParaReceberImpedem: dadosImpedemAceitar(comRegime, DIA_16_12) })).elegivel).toBe(true);
    expect(avaliarElegibilidade(pedido, pro({ dadosParaReceberImpedem: dadosImpedemAceitar(semRegime, DIA_2_12) })).elegivel).toBe(true);
    // Sem a leitura, não impede (a rota da proposta recusa na mesma).
    expect(avaliarElegibilidade(pedido, pro()).elegivel).toBe(true);
  });

  it("a lista dos parceiros da mudança usa a mesma regra", () => {
    const candidato = {
      ...pro({ categorias: ["mudancas"], dadosParaReceberImpedem: true }),
      nome: "Parceiro", contaDeTeste: false, verificado: false, notaMedia: null, avaliacoes: 0,
      tarifa: { precoHora2: 50, precoHora3: null, minimoHoras: 2, precoKm: 1, kmMinimo: 0, kmMaximo: 100, caixa: null, cartaoMetro: null, filmeRolo: null, plasticoBolhaRolo: null, aparecerNaLista: true },
    } as unknown as Parameters<typeof porqueFicaDeFora>[0];
    const ctx = { tipologia: null, desmontagem: false, pessoas: 2 as const, kmPercurso: 10, formaDePagamento: "na_plataforma" as const, cidade: "Lisboa" };
    expect(porqueFicaDeFora(candidato, 5, ctx)).toBe("nao_elegivel");
    expect(porqueFicaDeFora({ ...candidato, dadosParaReceberImpedem: false }, 5, ctx)).toBeNull();
  });

  it("as leituras da base calculam-no pela mesma função e a distribuição di-lo", () => {
    const db = ler("src/lib/db.ts");
    expect(db.match(/dadosParaReceberImpedem: dadosImpedemAceitar\(r, agoraDoNovoModelo\)/g)?.length).toBe(2);
    expect(ler("src/lib/distribuicao-do-pedido.ts")).toContain("dadosParaReceberImpedem: dadosImpedemAceitar(r, agoraDoModelo())");
    expect(ler("src/lib/distribuir-pedido.ts")).toContain('r.motivos.includes("dados_para_receber_em_falta")');
  });
});

describe("d41 — o campo podePropor do cartão do trabalho", () => {
  it("pode: sem motivo nem atalho", () => {
    expect(podeProporDoParceiro(comRegime, DIA_16_12)).toEqual({ pode: true, motivo: null, falta: [], atalho: null });
    expect(podeProporDoParceiro(semRegime, DIA_2_12).pode).toBe(true);
  });
  it("sem regime, depois de 16-12: motivo e o atalho «Dados de faturar»", () => {
    const x = podeProporDoParceiro(semRegime, DIA_16_12);
    expect(x.pode).toBe(false);
    expect(x.falta).toEqual(["regime"]);
    expect(x.motivo).toMatch(/regime de IVA/);
    expect(x.atalho).toEqual({ rotulo: ATALHO_DADOS_DE_FATURAR, caminho: "faturacao", app: "/conta/faturacao" });
    expect(ATALHO_DADOS_DE_FATURAR).toBe("Dados de faturar");
  });
  it("sem meio de receber: o atalho leva ao banco", () => {
    const x = podeProporDoParceiro({ ...comRegime, iban: "", ibanTitular: "", mbway: "" }, DIA_16_12);
    expect(x.pode).toBe(false);
    expect(x.atalho).toEqual({ rotulo: ATALHO_DADOS_PARA_RECEBER, caminho: "banco", app: "/conta/banco" });
  });
  it("a rota põe-no em cada cartão, e o painel desliga Aceitar e Enviar proposta", () => {
    expect(ler("src/app/api/profissionais/meus-pedidos/route.ts")).toMatch(/\n\s+podePropor,\n/);
    const trab = ler("src/app/profissionais/painel/Trabalhos.tsx");
    expect(trab).toContain("impedido={impedimento?.motivo ?? null}");
    expect(trab).toContain("impedido={!!impedimento}");
    expect(ler("src/app/profissionais/pedidos/[token]/NegociacaoProfissional.tsx")).toContain('accoes.includes("aceitar") && !impedido');
    expect(ler("src/app/profissionais/painel/ConfirmarAHora.tsx")).toContain("disabled={aEnviar || impedido}");
  });
});

describe("d42 (b) — o horário do orçamento é o do atendimento", () => {
  it("os prompts leem promessas-publicas, sem 08h00–18h00", () => {
    expect(ATENDIMENTO).toBe("de segunda a sábado, das 08:00 às 20:00");
    for (const f of ["src/lib/prompt-do-orcamento.ts", "src/lib/pricing-helper.ts"]) {
      const t = ler(f);
      expect(t).toContain("${ATENDIMENTO}");
      expect(t).not.toMatch(/08h00–18h00/);
    }
  });
});

describe("d42 (d) — datas da fatura única: 16-12 (a chave interna fica)", () => {
  it("sem «a partir de 15-12» como início da fatura única nas fontes (só a chave faturacao-15-12)", () => {
    expect(ler("src/lib/aviso-aos-profissionais.ts")).toContain('chave: "faturacao-15-12"');
    for (const f of ["src/lib/faturas-nos-textos.ts", "src/lib/conta-do-pagamento.ts", "src/app/profissionais/painel/tipos.ts", "src/lib/pagar-ao-parceiro.ts", "src/lib/novo-modelo.ts"]) {
      expect(ler(f)).not.toMatch(/a partir de 15-12/);
    }
  });
});

describe("d46 — a validade da proposta e o separador dos pedidos fechados", () => {
  it("a frase é uma só: a do email, a da linha do orçamento e a da conta", () => {
    const frase = estaPropostaEValidaAte("sexta-feira, 04/12");
    expect(frase).toBe("Esta proposta é válida até sexta-feira, 04/12.");
    expect(oQuePodeFazer("sexta-feira, 04/12")).toMatch(/^Esta proposta é válida até sexta-feira, 04\/12\. /);
    expect(linhaDaValidade(new Date("2026-12-01T12:00:00Z"))).toBe("Esta proposta é válida até sexta-feira, 04/12.");
    expect(oQuePodeFazer(null)).not.toContain("válida até");
  });
  it("/api/users/me/orders devolve-a e o /conta mostra-a", () => {
    const rota = ler("src/app/api/users/me/orders/route.ts");
    expect(rota).toContain("validadeDosPedidosParaOCliente");
    expect(rota).toContain("validadeDaProposta:");
    expect(ler("src/app/conta/components/OrderDetailModal.tsx")).toContain("{order.validadeDaProposta}");
    expect(ler("src/lib/validade-do-orcamento-na-base.ts")).toContain("estaPropostaEValidaAte(diaDaSemanaEDia(dia))");
  });
  it("a dica do backoffice diz o mesmo da validade (3 dias), sem «fica de pé»", () => {
    const painel = ler("src/components/admin/AdminNegociacoesPanel.tsx");
    expect(painel).toContain("${A_PROPOSTA_VALE}");
    expect(painel).not.toContain("A proposta fica de pé até alguém responder");
    expect(A_PROPOSTA_VALE).toMatch(/vale 3 dias/);
  });
  it("o separador «Cancelados e arquivados» tem fonte única, na conta e no backoffice", () => {
    expect(SEPARADOR_DOS_CANCELADOS).toBe("Cancelados e arquivados");
    expect(ler("src/app/conta/components/MeusPedidos.tsx")).toContain("label: SEPARADOR_DOS_CANCELADOS");
    expect(ler("src/components/admin/AdminNegociacoesPanel.tsx")).toContain("titulo: SEPARADOR_DOS_CANCELADOS");
  });
});
