import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { A_FACTURA_LEVA_IVA, TAXA_IVA, contaDoCliente } from "./taxas-plataforma";
import { IDENTIFICACAO } from "./identificacao-legal";
import { ENTIDADE_QUE_FACTURA } from "./entidade-que-factura";

/**
 * UMA FACTURA, DA EMPRESA PARCEIRA, COM IVA SOBRE TUDO.
 *
 * "A CLYON vai emitir as facturas a partir de agora, então vamos ignorar os
 * pros: tudo deve ser a 23 % caso deseje factura." E, no mesmo dia: "esqueça
 * isso, quem vai facturar será uma empresa parceira chamada Miragem."
 *
 * A correcção importa e não é de nomes: a CLYON está na isenção do artigo
 * 53.º e NÃO pode liquidar os 23 % que o site anuncia. Quem os liquida é a
 * `ENTIDADE_QUE_FACTURA` de `identificacao-legal.ts`.
 *
 * ESTE FICHEIRO SUBSTITUIU O `as-duas-facturas.test.ts`, e vale a pena saber
 * o que ele guardava, porque a razão dele continua de pé.
 *
 * Nasceu a 14-09-2026 de uma queixa concreta: "o cliente pagou 107,52 mas a
 * factura é de apenas 103,32". A diferença eram 4,20 € de taxa da CLYON que o
 * cliente pagava e que não apareciam em documento nenhum — sistematicamente,
 * em todos os trabalhos. A regra que dali saiu é a que fica: **o que sai da
 * carteira do cliente tem de caber em factura**.
 *
 * O que mudou foi o número de facturas. Enquanto o profissional facturava o
 * serviço ao cliente, o imposto era do regime DELE, e um profissional na
 * isenção do artigo 53.º não podia liquidar nada: a conta fazia-se por
 * vendedor, e 350 € davam 371,53 € a um cliente e 452,03 € a outro, pelo mesmo
 * trabalho. Com uma parceira no regime normal a facturar, há uma factura e um
 * imposto — o de quem a emite.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("o que o cliente paga cabe na fatura", () => {
  it("a fatura é o total, e o total é o que sai da carteira dele", () => {
    for (const v of [84, 120, 350, 1000]) {
      const c = contaDoCliente(v);
      expect(Number((c.semIva + c.iva).toFixed(2))).toBe(c.total);
      // Nada fica de fora do documento: o serviço, a taxa e o acréscimo estão
      // todos na base sobre a qual o imposto se calcula.
      expect(Number((c.servico + c.taxa + c.acrescimo).toFixed(2))).toBe(c.semIva);
    }
  });

  it("o imposto é 23 % da base — nem mais, nem por partes", () => {
    for (const v of [10, 84, 350, 1000, 12345.67]) {
      const c = contaDoCliente(v);
      expect(c.iva).toBe(Math.round(c.semIva * TAXA_IVA * 100) / 100);
    }
  });

  it("o mesmo trabalho dá o mesmo total, venha o profissional de onde vier", () => {
    /*
     * O CORAÇÃO DA MUDANÇA.
     *
     * A conta deixou de ter um segundo argumento. Não é arrumação: era esse
     * argumento que fazia o mesmo trabalho custar 371,53 € ou 452,03 €
     * conforme quem o fizesse, e era o cliente que pagava a diferença sem
     * nunca perceber porquê.
     */
    expect(contaDoCliente.length).toBeLessThanOrEqual(3);
    expect(contaDoCliente(350).total).toBe(452.03);
  });

  it("a fatura leva IVA — e é disso que tudo isto depende", () => {
    /*
     * A constante chamava-se `CLYON_LIQUIDA_IVA` e o nome era falso: a CLYON
     * está isenta. Quem liquida é a parceira.
     */
    expect(A_FACTURA_LEVA_IVA).toBe(true);
    expect(TAXA_IVA).toBe(0.23);
    expect(contaDoCliente(350).temIva).toBe(true);
  });
});

describe("quem emite a fatura não é quem presta o serviço nem quem gere o site", () => {
  it("são duas entidades, com dois NIF e dois regimes", () => {
    /*
     * A CONTRADIÇÃO QUE ISTO FECHA.
     *
     * O site anuncia «com factura acrescem 23 % de IVA» e a CLYON está na
     * isenção do artigo 53.º: não pode liquidar imposto nenhum. Enquanto as
     * duas coisas coexistiram, uma delas era falsa — e a falsa era a que o
     * cliente lia.
     */
    expect(IDENTIFICACAO.regimeIva).toContain("Isento");
    expect(ENTIDADE_QUE_FACTURA.regimeIva).toContain("normal");
    expect(ENTIDADE_QUE_FACTURA.nif).not.toBe(IDENTIFICACAO.nif);
    expect(ENTIDADE_QUE_FACTURA.nomeLegal).not.toBe(IDENTIFICACAO.nomeLegal);
  });

  it("o NIF da parceira é o de uma pessoa colectiva e fecha no dígito de controlo", () => {
    /*
     * Um NIF errado numa factura é um documento que não serve para nada — e
     * só se descobre quando o cliente o entrega à contabilidade dele.
     *
     * O primeiro dígito 5 identifica uma pessoa colectiva, coerente com a
     * forma jurídica. O último é o dígito de controlo: os oito primeiros
     * multiplicam-se por 9, 8, 7, 6, 5, 4, 3, 2, e o resto da soma por 11 dá
     * o que ele tem de ser.
     */
    const nif = ENTIDADE_QUE_FACTURA.nif;
    expect(nif).toMatch(/^\d{9}$/);
    expect(nif[0]).toBe("5");

    let soma = 0;
    for (let i = 0; i < 8; i++) soma += Number(nif[i]) * (9 - i);
    const resto = soma % 11;
    expect(Number(nif[8])).toBe(resto < 2 ? 0 : 11 - resto);
  });

  it("e o cliente sabe, antes de pedir a fatura, que ela vem da empresa parceira — sem o nome dela", () => {
    /*
     * A factura chega com um nome que não é o do site. Se ele só o descobrir
     * no documento, a primeira reacção é achar que foi enganado — por isso
     * os ecrãs do pedido dizem que a factura é da empresa parceira da CLYON.
     *
     * MAS SEM O NOME — 26-10-2026, o dono: a parceira não é a CLYON e não se
     * expõe ao público; o nome vai só na factura impressa. A categoria chega
     * para ele não estranhar o documento.
     */
    for (const ecra of [
      "src/app/plataforma/pedir/components/ValoresEFaturacao.tsx",
      "src/app/simulador/SimulatorThreePhaseForm.tsx",
      "src/lib/seo-data.ts",
    ]) {
      // «{…}» no JSX, «${…}» na frase do seo-data.ts.
      // d30: os ecrãs do pedido dizem-no pela frase do Jurídico (DUAS_FATURAS_POR_TRABALHO…).
      // d163: desde 15-12-2026 pela data (`faturasPorTrabalhoCurta(…)`, a fatura única).
      expect(ler(ecra), ecra).toMatch(/emitida pela \$?\{EMPRESA_PARCEIRA_AO_PUBLICO\}|DUAS_FATURAS_POR_TRABALHO|faturasPorTrabalho(?:Curta)?\(/);
      // O código, sem os comentários (que podem contar a história da constante).
      const codigo = ler(ecra).replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");
      expect(codigo, ecra).not.toContain("ENTIDADE_QUE_FACTURA");
    }
  });
});

describe("o acréscimo do pagar-depois também leva imposto", () => {
  it("entra na base e não fica de fora do documento", () => {
    const c = contaDoCliente(120, { cliente: 0.05, profissional: 0.06 }, 5);
    expect(c.acrescimo).toBe(5);
    expect(c.semIva).toBe(131);
    expect(c.iva).toBe(30.13);
    expect(c.total).toBe(161.13);
  });
});

describe("o ecrã do backoffice diz a conta pela ordem em que se faz", () => {
  const PAINEL = ler("src/components/admin/AdminNegociacoesPanel.tsx");
  /** Sem os comentários: o que eles CONTAM não pode fazer um teste passar. */
  const semNotas = (t: string) =>
    t.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

  it("as duas faturas saíram do ecrã", () => {
    /*
     * "Essas telas estão muito confusas e erradas." O resumo do trabalho
     * fechado dizia «o cliente paga 47,77 €, em duas facturas — 45,00 € do
     * profissional (isento de IVA) e 2,77 € da CLYON (taxa 2,25 € + IVA
     * 0,52 €)», tudo na mesma linha.
     */
    const limpo = semNotas(PAINEL);
    for (const morto of [
      "em duas faturas",
      // Sem o «} do profissional» genérico: a etiqueta da comissão diz «5 % do
      // cliente + 6 % do profissional», e essa é para ficar.
      "</strong> do profissional",
      "isento de IVA",
      "facturaDoPro",
      "facturaDaClyon",
      "a faturar ao profissional",
      "ivaDoServico",
      "na fatura dele",
    ]) {
      expect(limpo).not.toContain(morto);
    }
  });

  it("e o que ficou é uma ideia por linha", () => {
    /*
     * A PRIMEIRA CORRECÇÃO NÃO CHEGOU — «isso não faz o menor sentido,
     * corrija esses resumos». Tinha tirado as duas facturas e deixado os
     * seis números na mesma linha, com sinais de somar pelo meio. Lia-se
     * como uma equação, e ninguém lê equações de relance.
     *
     * Três linhas, três perguntas: quanto transfere, quanto é com factura,
     * e como é que o dinheiro se reparte.
     */
    const limpo = semNotas(PAINEL);
    /*
     * E DEPOIS, A CONTA EM DEGRAUS — 15-10-2026. *«Seja didático: o valor
     * que o cliente pagou, se pagou o IVA e quanto foi, a taxa usada e o
     * valor dela, e quanto temos de pagar ao profissional.»* As três linhas
     * passam a ser a conta à vista, a mesma de todos os ecrãs; os rótulos e
     * as contas guardam-se em `conta-do-pagamento.test.ts`. Aqui guarda-se
     * que o resumo a usa, com o que decide o IVA desta negociação.
     */
    expect(limpo).toContain("const conta = contaDaLinha(");
    // d49: a Mesa passa-a ao componente que decide o modelo com as faturas.
    expect(limpo).toContain("contaAntiga={conta}");
    expect(limpo).toContain("negociacaoCriadaEm: acordada.criadaEm,");
    expect(limpo).toContain("pagamentoParaQue: acordada.pagamentoParaQue,");
    // A tabela de confirmar, linha a linha e pela mesma ordem.
    for (const rotulo of [
      '"O trabalho"',
      "`Taxa da plataforma (${pct(taxas.cliente)})`",
      '"O cliente paga"',
      "`Se quiser fatura — IVA (${pct(TAXA_IVA)})`",
      '"Com fatura, paga"',
    ]) {
      expect(limpo).toContain(rotulo);
    }
  });

  it("e usa as taxas DESTA negociação, e já não as de hoje", () => {
    /*
     * A caixa de confirmar calculava com as taxas de hoje enquanto a linha
     * por cima dela usava as congeladas na negociação. Dois números para a
     * mesma pergunta, um em cima do outro.
     */
    const limpo = semNotas(PAINEL);
    expect(limpo).toContain("contaDoCliente(valorAcordado, taxas)");
    expect(limpo).toContain("quantoOProfissionalRecebe(valorAcordado, taxas)");
    expect(limpo).toContain("comissaoDaClyon(valorAcordado, taxas)");
    expect(limpo).toContain("taxas={taxasDaNegociacao(feito)}");
  });
});
