import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * d214 — A VITÓRIA RESPONDE SEMPRE; O NEGRITO NÃO A PAUSA (CEO e dono, 04-12-2026).
 *
 * O caso (sem dados reais; o repositório é público): a lista das propostas do
 * #733 saiu pelo «Enviar orçamento», no telemóvel da CLYON. Os cartões (d152)
 * levam o negrito do WhatsApp — *#733*, *3 propostas*, *IVA incluído*, *1* —
 * e cada «*» contava como o sinal de pausa da d116. A cliente respondeu «1» e
 * ninguém lhe respondeu.
 */

import { asteriscosDoNegrito, oQueFazAMensagemDaEquipa, semOSinal, sinalDaEquipa } from "./pausa-da-vitoria";
import { mensagemEmCartoes } from "./propostas-em-cartoes";
import { lerAListaDasPropostas } from "./a-escolha-e-a-desistencia";
import { A_EQUIPA_A_ESCREVER_CALA_A_VITORIA, aEquipaFalouHaPouco } from "./pedido-em-curso";
import { quemResponde } from "./vitoria-agente/ao-vivo";
import { MARCA_DE_MAO } from "./rajada-do-whatsapp";
import { notaDaPausaDesfeita, pausaFoiSoNegrito } from "./pausas-do-negrito";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const LISTA = mensagemEmCartoes({
  saudacao: "Olá! Temos novidades 😊",
  pedidoId: 9733,
  servico: "recolha de móveis",
  propostas: [
    { parceiro: "Parceiro Um", total: 82.86 },
    { parceiro: "Parceiro Dois", total: 110.7 },
    { parceiro: "Parceiro Três", total: 121.77 },
  ],
});

describe("o negrito do WhatsApp não é o sinal de pausa", () => {
  it("a lista do «Enviar orçamento» tem negrito, e não pausa nada", () => {
    expect(LISTA).toContain("*");
    expect(sinalDaEquipa(LISTA)).toBeNull();
    expect(sinalDaEquipa(`${MARCA_DE_MAO} ${LISTA}`)).toBeNull();
    expect(oQueFazAMensagemDaEquipa({ texto: LISTA, profissional: false })).toBe("nada");
    expect(lerAListaDasPropostas(LISTA)?.pedidoId).toBe(9733);
  });

  it("*texto* colado é negrito; o «*» sozinho ou solto continua a pausar", () => {
    expect(sinalDaEquipa("Responda *1* para aceitar.")).toBeNull();
    expect(sinalDaEquipa("O seu pedido *#9733* já tem *3 propostas*.")).toBeNull();
    expect(sinalDaEquipa("*")).toBe("pausar");
    expect(sinalDaEquipa("Eu trato disto *")).toBe("pausar");
    expect(sinalDaEquipa("Bom dia, eu trato disto * obrigado")).toBe("pausar");
    expect(sinalDaEquipa("*eu trato")).toBe("pausar");
    expect(sinalDaEquipa("* já vi *")).toBe("pausar");
    // Negrito e um «*» sozinho: o sozinho manda.
    expect(sinalDaEquipa("O valor é *82,86 €* *")).toBe("pausar");
    // O negrito não atravessa linhas.
    expect(sinalDaEquipa("*abre\nfecha*")).toBe("pausar");
    expect([...asteriscosDoNegrito("a *b* c")]).toEqual([2, 4]);
  });

  it("a resposta pelo backoffice já não perde o negrito", () => {
    expect(semOSinal("Responda *1* para aceitar.")).toBe("Responda *1* para aceitar.");
    expect(semOSinal("Eu trato disto *")).toBe("Eu trato disto");
  });
});

describe("mensagem nossa à mão → a cliente responde «1» → a Vitória trata", () => {
  it("a mensagem da equipa sem sinal não cala a Vitória (d116), e o «1» é lido pelo código", () => {
    expect(A_EQUIPA_A_ESCREVER_CALA_A_VITORIA).toBe(false);
    const fio = [
      { direccao: "out", texto: `${MARCA_DE_MAO} ${LISTA}`, haSegundos: 540 },
      { direccao: "in", texto: "1", haSegundos: 0 },
    ];
    expect(aEquipaFalouHaPouco(fio, {})).toBe(false);
    const q = quemResponde({ temPedidos: true, interrompida: false, recolhaEmCurso: false, imagens: 0, videos: 0, texto: "1", perguntaDeDadosAEspera: false });
    expect(q.quem).toBe("regras");
  });

  it("na ponte, a lista mandada à mão nunca pausa (como o envio de modelo)", () => {
    const ponte = ler("src/app/api/whatsapp/ponte/route.ts");
    expect(ponte).toContain('eAListaDasPropostas = (await gravarAListaEnviada(telefone, daMao, "a_mao")) != null;');
    expect(ponte).toContain("if (eEnvioDeModelo(daMao) || eAListaDasPropostas) {");
  });
});

describe("as pausas de antes que só foram negrito voltam ao site, uma vez", () => {
  it("só negrito → volta; um «*» sozinho → fica; sem «*» → fica", () => {
    expect(pausaFoiSoNegrito(`${MARCA_DE_MAO} ${LISTA}`)).toBe(true);
    expect(pausaFoiSoNegrito(`${MARCA_DE_MAO} Eu trato disto *`)).toBe(false);
    expect(pausaFoiSoNegrito(`${MARCA_DE_MAO} Bom dia`)).toBe(false);
    expect(pausaFoiSoNegrito(null)).toBe(false);
    expect(notaDaPausaDesfeita("2026-12-04 15:51 UTC")).toMatch(/voltou a esta conversa \(d214\)/);
  });

  it("corre uma vez, na passagem do assistente, e devolve pelo «retomar» de sempre", () => {
    const naBase = ler("src/lib/pausas-do-negrito-na-base.ts");
    expect(naBase).toContain("if (feita.length > 0) return { linhas: [] };");
    expect(naBase).toContain('await aplicarOSinalDaEquipa(p.telefone, "retomar");');
    expect(ler("src/app/api/cron/assistente/route.ts")).toContain('await passo("assistente-d214", () => desfazerAsPausasDoNegrito(), { linhas: [] as string[] });');
  });
});
