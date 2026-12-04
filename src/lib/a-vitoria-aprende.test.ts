import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { motivoParaBloquear } from "./frases-que-nao-saem";
import { EUROS_DAS_FONTES, eurosNoTexto, oQueOSiteSabe } from "./o-que-o-site-sabe";
import { PERGUNTA_ANOTADA, O_QUE_ELA_FAZ } from "./voz-da-vitoria";
import { recolhaNova, responderComCompreensao, responderNaRecolha, type EstadoDaRecolha } from "./whatsapp-recolha";
import { respostaLivre } from "./whatsapp-compreensao";
import { precoDaMudancaNoWhatsApp, SEM_PARCEIROS } from "./preco-publico-das-mudancas";
import { QUEM_FAZ_O_TRABALHO, PROMESSA_DO_PRAZO } from "./promessas-publicas";
import { RESPOSTA_SOBRE_CONTENTORES } from "./sacos-de-entulho";
import { ITENS_A_MAIS_PARA_O_CLIENTE } from "./itens-a-mais";
import { PRECOS } from "./precos-publicos";

/**
 * A VITÓRIA RESPONDE PELO QUE O SITE SABE — 27-10-2026 (decisão d11). As
 * lições da Vitória saíram na d213 (04-12-2026); ficam o que o site sabe, a
 * guarda das respostas e a resposta livre do modelo.
 *
 * Os nomes, os números e as moradas daqui são INVENTADOS (o repositório é
 * público): a Rosalina Teste, o 912 345 678, a Rua das Amendoeiras Inventadas.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("o que o site sabe — lido das fontes", () => {
  const texto = oQueOSiteSabe();

  it("traz as frases das constantes do site, e não cópias", () => {
    expect(texto).toContain(QUEM_FAZ_O_TRABALHO);
    expect(texto).toContain(PROMESSA_DO_PRAZO);
    expect(texto).toContain(RESPOSTA_SOBRE_CONTENTORES);
    expect(texto).toContain(precoDaMudancaNoWhatsApp(SEM_PARCEIROS));
    expect(texto).toContain(ITENS_A_MAIS_PARA_O_CLIENTE);
  });

  it("cada preço sem IVA vai com o valor com IVA ao lado", () => {
    // Os móveis por peça desde 03-11-2026 (d6 v2), com o com IVA de cada peça; os monos, a faixa.
    // Desde a d60 (16-11-2026) a primeira peça grande conta à parte (d62/d63).
    expect(texto).toMatch(/pequena 15 €, média 30 €, grande 65 € a primeira e 50 € as seguintes sem IVA \(com IVA: pequena 18,45 €, média 36,90 €, grande 79,95 € a primeira e 61,50 € as seguintes\)/);
    // Os monos com a recolha mínima da d60 (d62/d63).
    expect(texto).toMatch(/Recolha de monos: desde 60 € sem IVA \(desde 73,80 € com IVA\)/);
  });

  it("os euros das fontes têm os preços do site e o seu valor com IVA", () => {
    expect(EUROS_DAS_FONTES).toContain(PRECOS.recolha_moveis.minimo);
    expect(EUROS_DAS_FONTES).toContain(49.2);
    // Os itens a mais pela tabela das peças (d7, 04-11-2026): os 32 € (39,36 € com IVA) saíram.
    expect(EUROS_DAS_FONTES).toContain(30);
    expect(EUROS_DAS_FONTES).toContain(36.9);
    expect(EUROS_DAS_FONTES).not.toContain(32);
    expect(EUROS_DAS_FONTES).not.toContain(39.36);
    // O m³ ao preço dos sacos (d7): 160–192 €, e não o 144 €/m³ de antes.
    expect(EUROS_DAS_FONTES).toContain(160);
    expect(EUROS_DAS_FONTES).toContain(192);
    expect(EUROS_DAS_FONTES).not.toContain(144);
  });

  it("lê os euros de um texto, faixas incluídas", () => {
    expect(eurosNoTexto("de 40 – 120 € sem IVA, ou € 50, ou 39,36 euros")).toEqual([40, 120, 39.36, 50]);
  });

  it("entra no aviso ao modelo da compreensão, com a resposta livre — e sem lições (d213)", () => {
    const c = ler("src/lib/whatsapp-compreensao.ts");
    expect(c).toContain("${oQueOSiteSabe()}");
    expect(c).not.toMatch(/licoesParaOModelo|lições da equipa/);
    expect(c).toContain('"resposta": "..."');
  });
});

describe("a guarda: a Vitória nunca muda um preço, uma taxa ou uma promessa", () => {
  it("um preço que não bate com o site fica bloqueado, com o motivo", () => {
    // 35 € é, desde 26-11-2026 (d132), o mínimo da montagem de móveis: o exemplo passou a 37 €.
    expect(motivoParaBloquear("A recolha de um sofá fica em 37 € + IVA.")).toMatch(/37 €.*não bate com os preços do site/);
  });

  it("os preços do site, com o IVA ao lado, passam", () => {
    expect(motivoParaBloquear("A recolha mínima fica em 60 € sem IVA (73,80 € com IVA).")).toBeNull();
    // d154 (29-11-2026): a faixa «40 – 120 €» dos móveis acabou na d6 (03-11-2026); já não passa.
    expect(motivoParaBloquear("A recolha de móveis fica entre 40 – 120 € sem IVA (49,20 – 147,60 € com IVA).")).toMatch(/faixa antiga dos móveis/);
    expect(motivoParaBloquear("Cada item a mais conta pela tabela das peças: média 30 € + IVA (36,90 € com IVA).")).toBeNull();
    // Os 32 € por item de antes da d7 (04-11-2026) já não batem.
    expect(motivoParaBloquear("Cada item a mais acresce 32 € + IVA = 39,36 €.")).toMatch(/32 €.*não bate com os preços do site/);
  });

  it("«próprio dia», contentores e big bags ficam bloqueados — negados, não", () => {
    expect(motivoParaBloquear("Fazemos no próprio dia!")).toMatch(/próprio dia/);
    expect(motivoParaBloquear("Levamos um contentor ao local.")).toMatch(/contentores/);
    expect(motivoParaBloquear("Deixamos big bags para encher.")).toMatch(/big bags/);
    expect(motivoParaBloquear("A CLYON não fornece nem aluga contentores.")).toBeNull();
  });

  it("uma percentagem que não é o IVA fica bloqueada — não se mudam taxas", () => {
    expect(motivoParaBloquear("A plataforma fica com 15 %.")).toMatch(/15 %/);
    expect(motivoParaBloquear("O preço já vem com o IVA de 23 %.")).toBeNull();
  });

  it("nunca a fazer-se passar por uma pessoa (d85), nem a CLYON a fazer o trabalho", () => {
    expect(motivoParaBloquear("Sou uma assistente virtual.")).toMatch(/assistente automática/);
    expect(motivoParaBloquear("Sou a Vitória, a assistente automática da CLYON — não sou uma pessoa.")).toBeNull();
    expect(motivoParaBloquear("Sou uma pessoa, pode confiar.")).toMatch(/passar por uma pessoa/);
    expect(motivoParaBloquear("Não sou um robô, sou a Vitória.")).toMatch(/Nega ser automática/);
    expect(motivoParaBloquear("A nossa equipa vai lá buscar tudo.")).toMatch(/profissional escolhido/);
  });

  it("a resposta livre do modelo passa pela mesma guarda", () => {
    expect(respostaLivre("Pode, sim — as fotografias ajudam os profissionais a acertar o preço.")).toBeTruthy();
    expect(respostaLivre("Fica em 37 € no total.")).toBeNull();
    expect(respostaLivre("Fazemos no próprio dia.")).toBeNull();
  });
});

const AGORA = new Date("2026-10-27T12:00:00Z");

const MENSAGENS = [
  "Uma cama de casal para levar",
  "Rosalina Teste",
  "Rua das Amendoeiras Inventadas 12 1.º Esq\n2845-000 Amora",
  "Sem elevador",
  "Vocês também vendem móveis em segunda mão?",
];

function conversa(): string[] {
  let estado: EstadoDaRecolha = recolhaNova();
  const disse: string[] = [];
  MENSAGENS.forEach((m, i) => {
    const r = responderNaRecolha(estado, m, AGORA, i > 0, false, { fotos: 1 });
    estado = r.estado;
    disse.push(r.resposta);
  });
  return disse;
}

describe("uma pergunta que o site não responde", () => {
  it("fica anotada para uma pessoa da CLYON", () => {
    expect(conversa()[4]).toContain(PERGUNTA_ANOTADA);
  });

  it("e a resposta livre do modelo responde antes de anotar", () => {
    let estado: EstadoDaRecolha = recolhaNova();
    for (const [i, m] of MENSAGENS.slice(0, 4).entries()) {
      estado = responderNaRecolha(estado, m, AGORA, i > 0, false, { fotos: 1 }).estado;
    }
    const livre = "Não, a CLYON não vende móveis — liga-o a profissionais que os recolhem.";
    const r = responderComCompreensao(
      estado,
      { intencao: "informar", campos: {}, resposta: livre },
      AGORA,
      { texto: "Vocês também vendem cadeiras?", jaCumprimentou: true, fotos: 1 },
    );
    expect(r.resposta).toContain(livre);
    expect(r.resposta).not.toContain(PERGUNTA_ANOTADA);
  });
});

/* ── A voz de plataforma, nos ficheiros da Vitória ──────────────────────── */

/** O código sem os comentários — só as linhas que começam por comentário (regra ancorada). */
function semComentarios(codigo: string): string {
  return codigo
    .split("\n")
    .filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l))
    .join("\n");
}

const FICHEIROS_DA_VITORIA = [
  "src/lib/voz-da-vitoria.ts",
  "src/lib/whatsapp-recolha.ts",
  "src/lib/whatsapp-negociacao.ts",
  "src/lib/pedido-aberto-na-conversa.ts",
  "src/lib/perguntas-frequentes-da-vitoria.ts",
  "src/lib/aviso-de-data-ao-cliente.ts",
  "src/lib/cliente-a-perder-a-paciencia.ts",
  "src/lib/whatsapp-compreensao.ts",
  "src/lib/leitura-das-conversas.ts",
  "src/lib/whatsapp-imagem.ts",
  "src/lib/calendar-helpers.ts",
  "src/lib/prompt-do-orcamento.ts",
];

const VOZ_DE_EMPRESA = [
  /alguém da nossa equipa/i,
  /a nossa equipa (vai|está|trata)/i,
  /meus colegas/i,
  /vamos buscar/i,
  /\blevamos\b(?!\s*\?)/i,
  /empresa portuguesa de/i,
  /empresa de mudanças e serviços/i,
];

describe("a voz de plataforma nas frases da Vitória", () => {
  it.each(FICHEIROS_DA_VITORIA)("%s não fala como empresa que faz o trabalho", (f) => {
    const codigo = semComentarios(ler(f));
    for (const r of VOZ_DE_EMPRESA) {
      // «nós levamos» só é permitido no leitor, a ler o que o CLIENTE diz.
      expect(codigo, `${f}: ${r}`).not.toMatch(r);
    }
  });

  it("a apresentação diz que o pedido vai aos profissionais, que dão o preço deles", () => {
    expect(O_QUE_ELA_FAZ).toBe(
      // d91 (3.1, 23-11-2026).
      "Faço-lhe só as perguntas de que os parceiros da sua zona precisam e envio-lhes o seu pedido: eles respondem com o preço deles, e pedir é grátis e sem compromisso.",
    );
    expect(PERGUNTA_ANOTADA).toBe("Boa pergunta! Deixo-a anotada para uma pessoa da CLYON lhe responder.");
  });
});
