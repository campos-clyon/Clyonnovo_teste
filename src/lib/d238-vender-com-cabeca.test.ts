import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { comORelogioEm } from "./relogio-dos-testes";
import {
  AMANHA_ARQUIVO_SEM_COMPROMISSO,
  cobraResposta,
  DICAS,
  dicaParaOServico,
  eAPerguntaDaIndicacao,
  eSoOQueValoriza,
  esperaARespostaDaIndicacao,
  grupoDaDica,
  jaPerguntouAIndicacaoNoFio,
  lerOQueValoriza,
  linhaDoQueValoriza,
  OBRIGADA_PELO_QUE_LHE_CONTARAM,
  oQueValoriza,
  perguntaDaIndicacao,
  REFORCOS,
  SE_AGORA_NAO_FOR_O_MOMENTO,
  todasAsDicas,
  veioPorIndicacao,
} from "./vender-com-cabeca";
import {
  A_MAIS_EM_CONTA,
  AS_TRES_OPCOES,
  textoDoFechoAoCliente,
  textoDoLembrete,
  textoDoLembrete2,
  textoDoUltimoAviso,
  type DadosDoLembrete,
} from "./validade-do-orcamento";
import {
  AS_OPCOES_DO_SEGUIMENTO,
  eMensagemDoSeguimento,
  MENSAGENS_DO_SEGUIMENTO,
  textoDaMensagem1,
  textoDaMensagem2,
  textoDaMensagem3,
  textoDoFechoDoSeguimento,
  type DadosDaMensagem,
} from "./seguimento-do-cliente";
import { textoDaConversaParada } from "./conversa-parada-a-meio";
import { perguntaParaContinuar } from "./whatsapp-recolha";
import { pedidoDoArquivo } from "./arquivado-pela-validade";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { origemDitaPorExtenso } from "./como-nos-encontrou";
import { canalDoPedido, oQueValorizaDoPedido } from "./canal-do-pedido";

/**
 * VENDER COM CABEÇA — d238 (CEO e dono, 06-12-2026). Duas técnicas na
 * Vitória: a indicação (pergunta uma vez o que lhe contaram e grava o que o
 * cliente valoriza) e o seguimento sem cobrar resposta (tirar a pressão e dar
 * algo útil, alternados; prazo só com validade real; o mesmo número de
 * toques). Nomes inventados (Vasco, Rita); pedidos de exemplo.
 */

// Segunda-feira, 07-12-2026, 10h em Lisboa (fora do domingo — d186).
comORelogioEm(new Date("2026-12-07T10:00:00Z"));

const ler = (f: string) => readFileSync(join(process.cwd(), "src", f), "utf8");
const LINGUAS = ["en", "fr", "es"] as const;

const LEMBRETE: DadosDoLembrete = {
  pedidoId: 512,
  nome: "Rita",
  servico: "recolha de monos",
  semIva: 100,
  total: 123,
  parceiro: "Recolhas Exemplo",
  tipo: "recolha_monos",
};

const SEGUIMENTO: DadosDaMensagem = { pedidoId: 512, nome: "Rita", servico: "recolha de monos", resposta: "vai_pensar", tipo: "recolha_monos" };

describe("d238 — técnica 1: o cliente vem por indicação", () => {
  it("reconhece a indicação, com quem a fez, e não a confunde com a palavra solta", () => {
    expect(veioPorIndicacao("Olá, o Vasco passou-me o vosso contacto")).toEqual({ quem: "o Vasco" });
    expect(veioPorIndicacao("Bom dia! Foi a Rita que me recomendou. Tenho um sofá para levar")).toEqual({ quem: "a Rita" });
    expect(veioPorIndicacao("Uma amiga recomendou-vos")).toEqual({ quem: "a sua amiga" });
    expect(veioPorIndicacao("A minha vizinha usou-vos no verão")).toEqual({ quem: "a sua vizinha" });
    expect(veioPorIndicacao("Deram-me o vosso número, preciso de uma mudança")).toEqual({ quem: null });
    expect(veioPorIndicacao("A friend recommended you")).toEqual({ quem: null });
    // Não é uma indicação:
    expect(veioPorIndicacao("Recomendam desmontar o sofá antes?")).toBeNull();
    expect(veioPorIndicacao("Preciso de levar um sofá e dois colchões")).toBeNull();
    expect(veioPorIndicacao("")).toBeNull();
  });

  it("a pergunta: obrigada numa linha, o que lhe contaram — e reconhece-se no fio (uma vez)", () => {
    const p = perguntaDaIndicacao("o Vasco");
    expect(p).toBe("Que bom, obrigada pela confiança! Já agora, o que é que o Vasco lhe contou de nós?");
    expect(perguntaDaIndicacao(null)).toBe("Que bom, obrigada pela confiança! Já agora, o que é que lhe contaram de nós?");
    expect(eAPerguntaDaIndicacao(`Olá! Aqui é a Vitória…\n\n${p}`)).toBe(true);
    const fio = [
      { direccao: "in", texto: "O Vasco passou-me o vosso contacto" },
      { direccao: "out", texto: `Olá! Diga-me o que precisa de levar ou fazer.\n\n${p}` },
    ];
    expect(jaPerguntouAIndicacaoNoFio(fio)).toBe(true);
    expect(jaPerguntouAIndicacaoNoFio(fio.slice(0, 1))).toBe(false);
    // A recolha só pergunta se ainda não perguntou (uma vez por cliente), e a pergunta vai no fim da resposta de sempre.
    const neg = ler("lib/whatsapp-negociacao.ts");
    expect(neg).toMatch(/!estado\?\.dados\.indicacao && !vcc\.jaPerguntouAIndicacaoNoFio\(fio\) \? vcc\.veioPorIndicacao\(texto\)/);
    expect(neg).toMatch(/comAPergunta\(r\.resposta\)/);
  });

  it("a resposta: grava o que valoriza, pela ordem dele; só isso → obrigada", () => {
    expect(oQueValoriza("Disse que foram pontuais e muito cuidadosos com os móveis")).toEqual(["pontualidade", "cuidado"]);
    expect(oQueValoriza("Que eram rápidos e baratos")).toEqual(["rapidez", "preco"]);
    expect(oQueValoriza("Que são de confiança e simpáticos")).toEqual(["confianca", "simpatia"]);
    expect(oQueValoriza("They were on time and friendly")).toEqual(["pontualidade", "simpatia"]);
    expect(oQueValoriza("Tenho um sofá")).toEqual([]);
    expect(eSoOQueValoriza("Que foram pontuais")).toBe(true);
    expect(eSoOQueValoriza("Pontuais. E podem vir sábado?")).toBe(false);
    expect(OBRIGADA_PELO_QUE_LHE_CONTARAM).toMatch(/^Obrigada/);
  });

  it("a resposta lê-se só com a pergunta à espera (72 h, até 4 mensagens dele)", () => {
    const pergunta = { direccao: "out", texto: perguntaDaIndicacao(null), haSegundos: 600 };
    expect(esperaARespostaDaIndicacao([pergunta, { direccao: "in", texto: "Que são pontuais" }])).toBe(true);
    expect(esperaARespostaDaIndicacao([{ ...pergunta, haSegundos: 73 * 3600 }, { direccao: "in", texto: "x" }])).toBe(false);
    const cinco = Array.from({ length: 5 }, () => ({ direccao: "in", texto: "x" }));
    expect(esperaARespostaDaIndicacao([pergunta, ...cinco])).toBe(false);
    expect(esperaARespostaDaIndicacao([{ direccao: "in", texto: "Que são pontuais" }])).toBe(false);
  });

  it("grava-se no pedido: a origem «Recomendação» e o que valoriza, visível na Mesa e no pedido", () => {
    const neg = ler("lib/whatsapp-negociacao.ts");
    // O pedido que nasce com a indicação: grava, e o «como nos encontrou?» da d233 não sai (ele já o disse).
    expect(neg).toMatch(/gravarAIndicacaoNoPedido\(id, dados\)/);
    expect(neg).toMatch(/const perguntarAOrigem = dados\.indicacao \? false : await origem\.perguntarComoNosEncontrou/);
    const base = ler("lib/vender-com-cabeca-na-base.ts");
    expect(base).toMatch(/gravarAOrigemDita\(pedidoId, "recomendacao"/);
    expect(base).toMatch(/'\$\.oQueValoriza'/);
    // A Mesa (a rota põe a linha) e o pedido (o modal) mostram-no.
    expect(ler("app/api/admin/negociacoes/route.ts")).toMatch(/oQueValoriza: valoriza\.get/);
    expect(ler("components/admin/AdminNegociacoesPanel.tsx")).toMatch(/p\.oQueValoriza &&/);
    expect(ler("components/admin/PedidoDetailModal.tsx")).toMatch(/oQueValorizaDoPedido\(order\.rawOrderJson\)/);
    const raw = JSON.stringify({
      origemPedido: "whatsapp",
      origemDita: { canal: "recomendacao", palavras: "O Vasco passou-me o contacto", em: "2026-12-07T10:00:00Z" },
      oQueValoriza: { pontos: ["pontualidade", "preco"], palavras: "Que são pontuais e justos no preço", em: "2026-12-07T10:05:00Z" },
    });
    expect(canalDoPedido(raw)).toBe(origemDitaPorExtenso(JSON.parse(raw)));
    expect(oQueValorizaDoPedido(raw)).toBe("Valoriza (veio por recomendação): pontualidade, preço justo — «Que são pontuais e justos no preço»");
    expect(linhaDoQueValoriza(lerOQueValoriza({ pontos: ["nada"] }))).toBeNull();
    // A Vitória agente vê-o no ler_pedido e tem a regra no prompt.
    expect(ler("lib/vitoria-agente/ferramentas.ts")).toMatch(/\.\.\.oQueOClienteValoriza\(p\)/);
    expect(ler("lib/vitoria-agente/prompt-da-vitoria.ts")).toMatch(/O_QUE_VALORIZA_NO_PROMPT/);
  });

  it("o reforço nos lembretes e no seguimento — só com o que é verdade", () => {
    expect(textoDoLembrete({ ...LEMBRETE, valoriza: ["pontualidade"] })).toContain(REFORCOS.pontualidade);
    // Quem valoriza o preço ouve que é a mais em conta (se for) e que não paga nada adiantado.
    const preco = textoDoLembrete({ ...LEMBRETE, valoriza: ["preco"], porque: "preco" });
    expect(preco).toContain(A_MAIS_EM_CONTA);
    expect(preco).toContain(REFORCOS.preco);
    expect(textoDaMensagem1({ ...SEGUIMENTO, valoriza: ["cuidado"] })).toContain(REFORCOS.cuidado);
    for (const r of Object.values(REFORCOS)) {
      expect(r).not.toMatch(/próprio dia|mesmo dia|garantimos|a CLYON faz/i);
    }
  });
});

describe("d238 — técnica 2: quando o cliente deixa de responder", () => {
  const todos = (): string[] => {
    const l: string[] = [];
    for (const tipo of ["recolha_monos", "recolha_entulho", "esvaziamento_casa", "mudanca", "manutencao_casa", "outro"]) {
      for (const validaAte of ["2026-12-11", null]) {
        const d = { ...LEMBRETE, tipo, validaAte };
        l.push(textoDoLembrete(d), textoDoLembrete2(d), textoDoUltimoAviso(d), textoDoUltimoAviso({ ...d, jaDeuADica: true }));
      }
      for (const resposta of ["vai_pensar", "nao_atendeu", "outra_data"] as const) {
        for (const pedidoId of [512, 513]) {
          const d = { ...SEGUIMENTO, tipo, resposta, pedidoId };
          l.push(textoDaMensagem1(d), textoDaMensagem2(d), textoDaMensagem3(d));
        }
      }
    }
    l.push(textoDoFechoAoCliente(512), textoDoFechoDoSeguimento(512));
    for (const passo of ["lembrete1", "lembrete2", "lembrete3", "fechar"] as const) {
      for (const servico of ["recolha de monos", null]) {
        l.push(textoDaConversaParada(passo, { nome: "Rita", servico, anotado: [], pergunta: perguntaParaContinuar("morada", { serviceType: "recolha_monos" }) }));
      }
    }
    return l;
  };

  it("nada cobra resposta: sem «novidade», «conseguiu analisar», «segunda oportunidade», «último lembrete»", () => {
    for (const t of todos()) {
      expect(cobraResposta(t), t).toBe(false);
      expect(t).not.toMatch(/Alguma novidade|Conseguiu analisar|Segunda oportunidade|último lembrete|Ainda quer avançar|terá de o abrir/i);
    }
  });

  it("o prazo só com validade real; sem validade, sem prazo", () => {
    const com = textoDoLembrete({ ...LEMBRETE, validaAte: "2026-12-11" });
    expect(com).toContain(SE_AGORA_NAO_FOR_O_MOMENTO);
    expect(com).toContain("As propostas do pedido #512 (recolha de monos) ficam em aberto até sexta-feira, 11/12;");
    const sem = textoDoLembrete({ ...LEMBRETE, validaAte: null });
    expect(sem).not.toMatch(/ até /);
    expect(sem).toContain("ficam guardadas");
    // O seguimento não lê a validade: nunca põe um prazo.
    for (const t of [textoDaMensagem1(SEGUIMENTO), textoDaMensagem2(SEGUIMENTO)]) expect(t).not.toMatch(/ até \S+-feira|\d{1,2}\/\d{1,2}/);
  });

  it("a dica é do tipo certo, e não se repete", () => {
    expect(grupoDaDica("mudanca")).toBe("mudanca");
    expect(grupoDaDica("recolha_entulho")).toBe("entulho");
    expect(grupoDaDica("recolha_moveis")).toBe("recolha");
    expect(grupoDaDica("esvaziamento_garagem")).toBe("esvaziamento");
    expect(grupoDaDica("manutencao_casa")).toBe("manutencao");
    expect(textoDoLembrete2({ ...LEMBRETE, tipo: "mudanca" })).toContain(DICAS.mudanca[0]);
    expect(textoDoLembrete2({ ...LEMBRETE, tipo: "recolha_monos" })).toContain(DICAS.recolha[0]);
    // Sem o 2.º lembrete, a dica vai no último; com ele, não se repete.
    expect(textoDoUltimoAviso({ ...LEMBRETE, tipo: "mudanca" })).toContain(DICAS.mudanca[0]);
    expect(textoDoUltimoAviso({ ...LEMBRETE, tipo: "mudanca", jaDeuADica: true })).not.toContain(DICAS.mudanca[0]);
    // O seguimento usa a outra dica do banco (a validade usa a 1.ª).
    expect(textoDaMensagem2({ ...SEGUIMENTO, tipo: "esvaziamento_casa" })).toContain(dicaParaOServico("esvaziamento_casa", 1));
    // As câmaras sem telefones, e nenhuma dica com ligações.
    for (const d of todasAsDicas()) expect(d).not.toMatch(/https?:|www\.|\d{3}\s?\d{3}\s?\d{3}/);
  });

  it("alterna: tirar a pressão e dar algo útil (o A/B decide qual vem primeiro)", () => {
    const a = { ...SEGUIMENTO, pedidoId: 512 };
    const b = { ...SEGUIMENTO, pedidoId: 513 };
    expect(textoDaMensagem1(a)).toContain(SE_AGORA_NAO_FOR_O_MOMENTO);
    expect(textoDaMensagem2(a)).toContain(dicaParaOServico("recolha_monos", 1));
    expect(textoDaMensagem1(b)).toContain(dicaParaOServico("recolha_monos", 1));
    expect(textoDaMensagem2(b)).toContain(SE_AGORA_NAO_FOR_O_MOMENTO);
    // O último toque: a porta aberta, sem culpa.
    expect(textoDaMensagem3(a)).toContain(AMANHA_ARQUIVO_SEM_COMPROMISSO);
    expect(textoDoUltimoAviso(LEMBRETE)).toContain(AMANHA_ARQUIVO_SEM_COMPROMISSO);
  });

  it("o mesmo número de toques, as opções e as marcas de sempre (uma por dia fica)", () => {
    expect(MENSAGENS_DO_SEGUIMENTO).toBe(3);
    for (const t of [textoDoLembrete(LEMBRETE), textoDoLembrete2(LEMBRETE), textoDoUltimoAviso(LEMBRETE)]) expect(t.endsWith(AS_TRES_OPCOES)).toBe(true);
    for (const t of [textoDaMensagem1(SEGUIMENTO), textoDaMensagem2(SEGUIMENTO), textoDaMensagem3(SEGUIMENTO)]) {
      expect(t.endsWith(AS_OPCOES_DO_SEGUIMENTO)).toBe(true);
      expect(eMensagemDoSeguimento(t, 512)).toBe(true);
    }
    // O fecho continua a reconhecer-se («o pedido #N foi arquivado»).
    expect(pedidoDoArquivo(textoDoFechoAoCliente(512))).toBe(512);
    // A regra de uma por dia e a janela continuam nas rotinas (não se mexeu nelas).
    expect(ler("lib/validade-do-orcamento-na-base.ts")).toMatch(/jaFalouHoje\(/);
    expect(ler("lib/seguimento-do-cliente-na-base.ts")).toMatch(/jaSaiuHojeUmaMensagemAutomatica\(/);
  });

  it("as frases novas têm tradução fixa (inglês, francês, espanhol)", () => {
    const textos = [
      ...todos(),
      perguntaDaIndicacao(null),
      perguntaDaIndicacao("o Vasco"),
      perguntaDaIndicacao("a sua vizinha"),
      perguntaDaIndicacao("o seu amigo"),
      OBRIGADA_PELO_QUE_LHE_CONTARAM,
      ...Object.values(REFORCOS),
      ...todasAsDicas(),
    ];
    for (const t of textos) for (const l of LINGUAS) expect(traducaoFixa(t, l), `${l}: ${t}`).toBeTruthy();
  });
});
