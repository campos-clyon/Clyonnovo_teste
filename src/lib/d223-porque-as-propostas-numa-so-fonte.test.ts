import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES,
  PORQUE_AS_PROPOSTAS_SAO_DIFERENTES,
  fraseSobreAsPropostas,
} from "./porque-as-propostas";
import { PORQUE_AS_PROPOSTAS_SAO_DIFERENTES as DA_VITORIA } from "./perguntas-frequentes-da-vitoria";
import { PERGUNTAS_FREQUENTES } from "./perguntas-frequentes";

/*
 * d223: a frase «porque é que as propostas são diferentes» tem UMA fonte
 * (`porque-as-propostas.ts`) e as superfícies leem-na — o /pedido/[token] e a
 * /conta (pela mesma `PropostasRecebidas`), a Ajuda (/faq), a rota da app de
 * cliente e a Vitória. Uma cópia à mão (um bocado da frase escrito noutro
 * ficheiro) chumba aqui.
 */
const ler = (f: string) => readFileSync(f, "utf8");

describe("d223 — a frase das propostas diferentes, numa só fonte", () => {
  it("só aparece com 2 ou mais propostas", () => {
    expect(fraseSobreAsPropostas(0)).toBeNull();
    expect(fraseSobreAsPropostas(1)).toBeNull();
    expect(fraseSobreAsPropostas(2)).toBe(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
    expect(fraseSobreAsPropostas(5)).toBe(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
  });

  it("a Vitória e a Ajuda dizem a mesma frase, carácter a carácter", () => {
    expect(DA_VITORIA).toBe(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
    const q = PERGUNTAS_FREQUENTES.flatMap((c) => c.questions).filter((x) => x.q === PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
    expect(q).toHaveLength(1);
    expect(q[0].a).toBe(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
  });

  it("o site (pedido e /conta) mostra a linha recolhida por cima da lista, lida da fonte", () => {
    const lista = ler("src/app/pedido/[token]/PropostasRecebidas.tsx");
    expect(lista).toContain("<PorqueAsPropostasSaoDiferentes quantas={activas.length} />");
    // Antes dos cartões (o map das activas).
    expect(lista.indexOf("<PorqueAsPropostasSaoDiferentes")).toBeLessThan(lista.indexOf("activas.map("));
    // /pedido/[token] e /conta usam esta mesma lista.
    expect(ler("src/app/pedido/[token]/VistaDoPedido.tsx")).toContain("<PropostasRecebidas");
    expect(ler("src/app/conta/components/OrderDetailModal.tsx")).toContain("<PropostasRecebidas");
    const c = ler("src/components/PorqueAsPropostasSaoDiferentes.tsx");
    expect(c).toContain("<details");
    expect(c).toContain("fraseSobreAsPropostas(quantas)");
    expect(c).toContain('from "@/lib/porque-as-propostas"');
  });

  it("a rota da app de cliente devolve a frase no campo textos.porqueAsPropostasSaoDiferentes", () => {
    const f = ler("src/lib/pedidos-do-cliente.ts");
    expect(f).toMatch(/porqueAsPropostasSaoDiferentes: fraseSobreAsPropostas\(/);
    expect(f).toContain('from "@/lib/porque-as-propostas"');
    // A rota entrega o que a função devolve (`...vista`).
    expect(ler("src/app/api/cliente/pedidos/[id]/route.ts")).toContain("...vista");
  });

  it("nenhuma cópia à mão: só a fonte tem a frase", () => {
    const pedacos = [
      "É normal os valores serem diferentes",
      "cada parceiro é uma empresa independente, com os seus custos",
      "Um preço mais baixo não quer dizer menos cuidado",
    ];
    const ficheiros = [
      "src/lib/perguntas-frequentes-da-vitoria.ts",
      "src/lib/perguntas-frequentes.ts",
      "src/lib/pedidos-do-cliente.ts",
      "src/lib/vitoria-agente/accoes-na-base.ts",
      "src/components/PorqueAsPropostasSaoDiferentes.tsx",
      "src/app/pedido/[token]/PropostasRecebidas.tsx",
      "src/app/pedido/[token]/VistaDoPedido.tsx",
      "src/app/conta/components/OrderDetailModal.tsx",
      "src/app/faq/page.tsx",
      "src/app/faq/FAQClient.tsx",
    ];
    for (const f of ficheiros) for (const p of pedacos) expect(ler(f), `${f}: ${p}`).not.toContain(p);
    expect(ler("src/lib/porque-as-propostas.ts")).toContain(pedacos[0]);
  });

  it("sem preços à mão na frase", () => {
    expect(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES).not.toMatch(/\d\s*€|€\s*\d/);
  });
});
