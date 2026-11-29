import { describe, expect, it } from "vitest";
import { licaoDoModeloAntigo, licoesParaOModelo, licoesQueValem, motivoParaBloquear } from "./licoes-da-vitoria";

/**
 * d154 (29-11-2026) — AS LIÇÕES EM USO PASSAM PELA GUARDA DE HOJE.
 *
 * Uma lição aprovada antes de um preço mudar, ou antes do modelo de 15-11,
 * continuava «em uso» e chegava ao modelo. `licoesQueValem` volta a passá-la
 * pela guarda dos preços e promessas (`motivoParaBloquear`) e pela do dinheiro
 * (`licaoDoModeloAntigo`). Os textos são de lições de exemplo, sem pessoas.
 *
 * relógio: datas explícitas — cada chamada que depende do dia leva `DEPOIS_DO_NOVO_MODELO`.
 */

const DEPOIS_DO_NOVO_MODELO = new Date("2026-11-29T12:00:00Z");

const PRECO_ANTIGO = {
  id: 1,
  pergunta: "Qual é o preço da recolha de móveis?",
  respostaProposta:
    "A recolha de móveis tem como referência entre 40 € e 120 € sem IVA (49,20 € a 147,60 € com IVA). O pedido é gratuito e sem compromisso.",
};
const PAGAMENTO_ANTIGO = {
  id: 2,
  pergunta: "Como é feito o pagamento por MB WAY?",
  respostaProposta:
    "Após aceitar a proposta, recebe os dados para pagar por MB WAY. O valor fica guardado em segurança pela CLYON e só é entregue ao parceiro depois de o trabalho estar concluído.",
};
const CERTA = {
  id: 3,
  pergunta: "Como e quando se paga?",
  respostaProposta:
    "Paga o trabalho diretamente ao parceiro que contratar, por transferência, MB WAY ou dinheiro no local. Os dados dele aparecem no seu pedido depois de o contratar.",
};

describe("d154 — as lições em uso passam pela guarda de hoje", () => {
  it("corta a lição de um preço antigo e a do modelo de pagamento antigo; fica a certa", () => {
    const valem = licoesQueValem([PRECO_ANTIGO, PAGAMENTO_ANTIGO, CERTA], DEPOIS_DO_NOVO_MODELO);
    expect(valem.map((l) => l.id)).toEqual([3]);
    const bloco = licoesParaOModelo([PRECO_ANTIGO, PAGAMENTO_ANTIGO, CERTA], DEPOIS_DO_NOVO_MODELO);
    expect(bloco).toContain("diretamente ao parceiro");
    expect(bloco).not.toContain("40 € e 120 €");
    expect(bloco).not.toContain("guardado em segurança");
  });

  it("corta também um preço de antes da d60 (a peça grande sem a primeira a 65 €)", () => {
    const sofa = { id: 4, pergunta: "Quanto custa recolher um sofá?", respostaProposta: "Um sofá conta como peça grande: 50 € + IVA (61,50 € com IVA)." };
    expect(licoesQueValem([sofa], DEPOIS_DO_NOVO_MODELO)).toEqual([]);
  });

  it("os números que existem noutros preços, ditos onde não valem: a faixa antiga dos móveis e a visita paga", () => {
    expect(motivoParaBloquear("A recolha de móveis custa entre 40 € e 120 € sem IVA.")).toMatch(/faixa antiga dos móveis/);
    expect(motivoParaBloquear("A recolha de móveis custa 40 – 120 € + IVA.")).toMatch(/faixa antiga dos móveis/);
    expect(motivoParaBloquear("Se preferir uma visita presencial para orçamento, a deslocação tem um custo de 30,00 €.")).toMatch(/visita/);
    // As mesmas peças, ditas onde valem, passam.
    expect(motivoParaBloquear("Peça média 30 € + IVA (36,90 € com IVA); recolha mínima 60 € + IVA (73,80 € com IVA).")).toBeNull();
    expect(motivoParaBloquear("A visita ao local só acontece se o parceiro a propuser.")).toBeNull();
  });

  it("o dinheiro como antes, por outras palavras: através da plataforma, fatura em todos os trabalhos, IVA incluído sem condição", () => {
    expect(licaoDoModeloAntigo("Caso efetue o pagamento através da plataforma, basta enviar o comprovativo.")).not.toBeNull();
    expect(licaoDoModeloAntigo("Na CLYON todos os trabalhos incluem fatura com IVA.")).not.toBeNull();
    expect(licaoDoModeloAntigo("O preço final já traz o IVA a 23% incluído.")).not.toBeNull();
    expect(licaoDoModeloAntigo("Já inclui todo o serviço, o embalamento e o IVA.")).not.toBeNull();
    // Com a condição do parceiro isento, passa.
    expect(licaoDoModeloAntigo("Na proposta, o preço já é o total a pagar: com IVA incluído ou isento, conforme o regime do parceiro.")).toBeNull();
    expect(licaoDoModeloAntigo(CERTA.respostaProposta)).toBeNull();
  });
});
