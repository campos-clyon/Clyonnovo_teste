/**
 * d233 (06-12-2026) — «JÁ AGORA, COMO NOS ENCONTROU?» e AS FOTOGRAFIAS DOS
 * ESVAZIAMENTOS ANTES DO VALOR FECHADO. Ver `como-nos-encontrou.ts` e
 * `fotografias-do-esvaziamento.ts`. Sem nomes nem ruas de pessoas: pedidos
 * e números inventados.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { comORelogioEm } from "./relogio-dos-testes";

// ── A base fingida (só para `como-nos-encontrou-na-base`) ────────────────────
const mundo = vi.hoisted(() => ({
  fio: [] as Array<{ direccao: string; texto: string; criadoEm: string; haSegundos: number | null }>,
  pedidos: [] as Array<{ id: number; contactPhone: string; rawOrderJson: string }>,
  historico: [] as Array<{ pedidoId: number; message: string }>,
  parceiro: false,
}));

vi.mock("./db", () => {
  const pool = {
    execute: async (sql: string, p: unknown[] = []) => {
      const s = sql.replace(/\s+/g, " ").trim();
      if (/^SELECT id, rawOrderJson FROM simulatorOrders/.test(s)) {
        const [noves, fora] = p as [string, number];
        return [mundo.pedidos.filter((o) => o.contactPhone.endsWith(noves) && o.id !== fora), null];
      }
      if (/SET rawOrderJson = JSON_SET\(rawOrderJson, '\$\.origemDita'/.test(s)) {
        const [json, id] = p as [string, number];
        const o = mundo.pedidos.find((x) => x.id === id);
        if (!o) return [{ affectedRows: 0 }, null];
        const raw = JSON.parse(o.rawOrderJson) as Record<string, unknown>;
        if (raw.codigoDeOrigem != null || raw.origemDaVisita != null || raw.origemDita != null) return [{ affectedRows: 0 }, null];
        o.rawOrderJson = JSON.stringify({ ...raw, origemDita: JSON.parse(json) });
        return [{ affectedRows: 1 }, null];
      }
      if (/SET rawOrderJson = JSON_SET\(rawOrderJson, '\$\.origemPerguntada'/.test(s)) {
        const [em, id] = p as [string, number];
        const o = mundo.pedidos.find((x) => x.id === id);
        if (o) o.rawOrderJson = JSON.stringify({ ...JSON.parse(o.rawOrderJson), origemPerguntada: em });
        return [{ affectedRows: o ? 1 : 0 }, null];
      }
      throw new Error(`SQL inesperado: ${s}`);
    },
  };
  return {
    getPool: async () => pool,
    mensagensDoNumeroWhatsApp: async (_t: string, limite = 100) => mundo.fio.slice(-limite),
    profissionalDoTelefone: async () => (mundo.parceiro ? { id: 1, nome: "Parceiro", avisos: true } : null),
    appendOrderHistory: async (pedidoId: number, e: { message: string }) => {
      mundo.historico.push({ pedidoId, message: e.message });
    },
  };
});

import {
  canalDaResposta,
  devePerguntarComoNosEncontrou,
  eSoARespostaDaOrigem,
  jaPerguntouNoFio,
  OBRIGADA_POR_NOS_DIZER,
  origemConhecidaNoPedido,
  origemDitaPorExtenso,
  pedidoDaPergunta,
  pedidoDaPerguntaNoFio,
  PERGUNTA_COMO_NOS_ENCONTROU,
} from "./como-nos-encontrou";
import { gravarAOrigemDita, lerARespostaComoNosEncontrou, perguntarComoNosEncontrou } from "./como-nos-encontrou-na-base";
import {
  ESVAZIAMENTO_COM_FOTOGRAFIAS_NO_PROMPT,
  eEsvaziamentoDeCasa,
  FOTOGRAFIAS_DO_ESVAZIAMENTO_NO_REGISTO,
  LINHA_DAS_FOTOGRAFIAS_DO_ESVAZIAMENTO,
  MAIS_FOTOGRAFIAS_DO_ESVAZIAMENTO,
  PERGUNTA_DO_ESVAZIAMENTO,
  PRECO_DO_ESVAZIAMENTO,
} from "./fotografias-do-esvaziamento";
import { AS_FOTOGRAFIAS_DO_REGISTO, mensagemDePedidoRegistado, notaDoPrecoPara, perguntaDo } from "./whatsapp-recolha";
import { linhaDaFalta, mensagemAutomaticaDoQueFalta } from "./mensagem-do-que-falta";
import { respostaAoQueFalta } from "./resposta-ao-que-falta";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { QUEM_E_A_VITORIA, OS_LIMITES } from "./vitoria-agente/prompt-da-vitoria";

const AGORA = new Date("2026-12-09T11:00:00Z");
const TEL = "351900000233";
const ler = (f: string) => readFileSync(join(__dirname, f), "utf8").replace(/\r\n/g, "\n");
const LINGUAS = ["en", "fr", "es"] as const;

const registada = (id: number, perguntarAOrigem: boolean) =>
  mensagemDePedidoRegistado(id, true, null, false, false, AGORA, { servico: "recolha_moveis", fotos: 2, perguntarAOrigem });

// ═══ 1. «Como nos encontrou?» ════════════════════════════════════════════════

describe("d233 — a pergunta sai no fim do «Pedido #N registado», só quando se pede", () => {
  comORelogioEm(AGORA);

  it("com a pergunta: começa pelo registo (a marca da releitura) e acaba no «já agora»", () => {
    const m = registada(9233, true);
    expect(m.startsWith("Pedido #9233 registado!")).toBe(true);
    expect(m.trimEnd().endsWith(PERGUNTA_COMO_NOS_ENCONTROU)).toBe(true);
    expect(m.indexOf("Qualquer dúvida")).toBeLessThan(m.indexOf("Já agora"));
    expect(PERGUNTA_COMO_NOS_ENCONTROU).toBe(
      "Já agora, como nos encontrou? (Google, Instagram, Facebook, recomendação de alguém…)",
    );
  });

  it("sem a pergunta: a mensagem de sempre", () => {
    expect(registada(9233, false)).not.toContain("como nos encontrou");
    expect(mensagemDePedidoRegistado(9233, true, null)).not.toContain("como nos encontrou");
  });

  it("a pergunta reconhece-se no fio e dá o número do pedido", () => {
    const m = registada(9233, true);
    expect(pedidoDaPergunta(m)).toBe(9233);
    expect(pedidoDaPergunta(registada(9233, false))).toBeNull();
    expect(jaPerguntouNoFio([{ direccao: "out", texto: m }])).toBe(true);
    expect(jaPerguntouNoFio([{ direccao: "in", texto: m }])).toBe(false);
  });
});

describe("d233 — a quem se pergunta (uma vez por cliente, nunca a parceiros)", () => {
  const base = { codigoDaConversa: null, eParceiro: false, pedidosAnteriores: [], jaPerguntadaNoFio: false };

  it("cliente novo sem código: pergunta-se", () => {
    expect(devePerguntarComoNosEncontrou(base)).toBe(true);
  });
  it("com código de origem (A0, I0, F0, G2…): não", () => {
    for (const c of ["A0", "I0", "F0", "G2", "D3"]) expect(devePerguntarComoNosEncontrou({ ...base, codigoDaConversa: c })).toBe(false);
  });
  it("um parceiro: não", () => {
    expect(devePerguntarComoNosEncontrou({ ...base, eParceiro: true })).toBe(false);
  });
  it("já ouviu a pergunta nesta conversa ou num pedido anterior: não", () => {
    expect(devePerguntarComoNosEncontrou({ ...base, jaPerguntadaNoFio: true })).toBe(false);
    expect(devePerguntarComoNosEncontrou({ ...base, pedidosAnteriores: [{ origemConhecida: false, perguntada: true }] })).toBe(false);
  });
  it("tem pedidos anteriores com origem: não; sem origem nem pergunta: sim", () => {
    expect(devePerguntarComoNosEncontrou({ ...base, pedidosAnteriores: [{ origemConhecida: true, perguntada: false }] })).toBe(false);
    expect(devePerguntarComoNosEncontrou({ ...base, pedidosAnteriores: [{ origemConhecida: false, perguntada: false }] })).toBe(true);
  });
  it("a origem conhecida de um pedido: código, visita ao site ou dita", () => {
    expect(origemConhecidaNoPedido({ codigoDeOrigem: "A1" })).toBe(true);
    expect(origemConhecidaNoPedido({ origemDaVisita: { utm_source: "google" } })).toBe(true);
    expect(origemConhecidaNoPedido({ origemDita: { canal: "google" } })).toBe(true);
    expect(origemConhecidaNoPedido({ origemPedido: "whatsapp" })).toBe(false);
    expect(origemConhecidaNoPedido({ origemDaVisita: {} })).toBe(false);
    expect(origemConhecidaNoPedido(null)).toBe(false);
  });
});

describe("d233 — a resposta lê-se pelas palavras dele", () => {
  const casos: Array<[string, string | null]> = [
    ["Google", "google"],
    ["Pelo google", "google"],
    ["pesquisei na internet", "google"],
    ["Instagram", "instagram"],
    ["vi no insta", "instagram"],
    ["Facebook", "facebook"],
    ["pelo face", "facebook"],
    ["Uma amiga recomendou", "recomendacao"],
    ["foi a minha vizinha que me disse", "recomendacao"],
    ["recomendação de um colega", "recomendacao"],
    ["Uma amiga viu no Instagram", "instagram"],
    ["A friend recommended you", "recomendacao"],
    ["Found you on Google", "google"],
    ["Olx", "outro"],
    ["Já conhecia", "outro"],
    ["Obrigado", null],
    ["Ok", null],
    ["As fotografias da casa da minha mãe", null],
    ["[fotografia]", null],
  ];
  for (const [texto, canal] of casos) {
    it(`«${texto}» → ${canal ?? "nada"}`, () => expect(canalDaResposta(texto)).toBe(canal));
  }

  it("só a origem: agradece-se; com mais coisas ou uma pergunta, segue o caminho de sempre", () => {
    expect(eSoARespostaDaOrigem("Pelo Google")).toBe(true);
    expect(eSoARespostaDaOrigem("Foi uma amiga que me recomendou")).toBe(true);
    expect(eSoARespostaDaOrigem("Google. E podem vir no sábado?")).toBe(false);
    expect(eSoARespostaDaOrigem("Vi no Instagram mas queria também saber se levam um frigorífico e um colchão grande")).toBe(false);
    expect(eSoARespostaDaOrigem("Obrigado")).toBe(false);
  });

  it("a pergunta espera 72 h e no máximo quatro mensagens dele; os automáticos depois não a tapam", () => {
    const p = { direccao: "out", texto: registada(9233, true), haSegundos: 600 };
    const dele = (t: string) => ({ direccao: "in", texto: t, haSegundos: 10 });
    const auto = { direccao: "out", texto: "Recebi a fotografia — ficou anexada ao pedido #9233.", haSegundos: 30 };
    expect(pedidoDaPerguntaNoFio([p, dele("Google")])).toBe(9233);
    expect(pedidoDaPerguntaNoFio([p, dele("[fotografia]"), auto, dele("Google")])).toBe(9233);
    expect(pedidoDaPerguntaNoFio([p, dele("a"), dele("b"), dele("c"), dele("d"), dele("Google")])).toBeNull();
    expect(pedidoDaPerguntaNoFio([{ ...p, haSegundos: 73 * 3600 }, dele("Google")])).toBeNull();
    expect(pedidoDaPerguntaNoFio([{ direccao: "out", texto: registada(9233, false) }, dele("Google")])).toBeNull();
  });
});

describe("d233 — na base: pergunta-se, grava-se, nunca se sobrescreve", () => {
  comORelogioEm(AGORA);
  beforeEach(() => {
    mundo.fio = [];
    mundo.pedidos = [];
    mundo.historico = [];
    mundo.parceiro = false;
  });

  it("cliente novo sem código, sem pedidos anteriores: pergunta-se", async () => {
    mundo.fio = [{ direccao: "in", texto: "Olá, preciso de levar um sofá", criadoEm: "", haSegundos: 600 }];
    mundo.pedidos = [{ id: 9233, contactPhone: TEL, rawOrderJson: JSON.stringify({ origemPedido: "whatsapp" }) }];
    expect(await perguntarComoNosEncontrou(TEL, 9233)).toBe(true);
  });

  it("com código na conversa, a parceiros, ou com um pedido anterior com origem: não", async () => {
    mundo.fio = [{ direccao: "in", texto: "Olá! Gostava de pedir um orçamento à CLYON. (I0.3)", criadoEm: "", haSegundos: 600 }];
    expect(await perguntarComoNosEncontrou(TEL, 9233)).toBe(false);
    mundo.fio = [{ direccao: "in", texto: "Olá", criadoEm: "", haSegundos: 600 }];
    mundo.parceiro = true;
    expect(await perguntarComoNosEncontrou(TEL, 9233)).toBe(false);
    mundo.parceiro = false;
    mundo.pedidos = [{ id: 9100, contactPhone: TEL, rawOrderJson: JSON.stringify({ codigoDeOrigem: "G6" }) }];
    expect(await perguntarComoNosEncontrou(TEL, 9233)).toBe(false);
    mundo.pedidos = [{ id: 9100, contactPhone: TEL, rawOrderJson: JSON.stringify({ origemPerguntada: "2026-11-30T10:00:00Z" }) }];
    expect(await perguntarComoNosEncontrou(TEL, 9233)).toBe(false);
  });

  it("a resposta só com a origem grava-a no pedido, com a linha no histórico, e agradece", async () => {
    mundo.pedidos = [{ id: 9233, contactPhone: TEL, rawOrderJson: JSON.stringify({ origemPedido: "whatsapp" }) }];
    mundo.fio = [
      { direccao: "out", texto: registada(9233, true), criadoEm: "", haSegundos: 300 },
      { direccao: "in", texto: "Pelo Instagram", criadoEm: "", haSegundos: 1 },
    ];
    const r = await lerARespostaComoNosEncontrou(TEL, "Pelo Instagram", AGORA);
    expect(r).toEqual({ agradecer: OBRIGADA_POR_NOS_DIZER });
    const raw = JSON.parse(mundo.pedidos[0].rawOrderJson);
    expect(raw.origemDita).toEqual({ canal: "instagram", palavras: "Pelo Instagram", em: AGORA.toISOString() });
    expect(origemDitaPorExtenso(raw)).toBe("Instagram (dito pelo cliente)");
    expect(mundo.historico).toEqual([
      { pedidoId: 9233, message: "Como nos encontrou (dito pelo cliente no WhatsApp): Instagram." },
    ]);
  });

  it("com mais coisas: grava-se em silêncio e a mensagem segue", async () => {
    mundo.pedidos = [{ id: 9233, contactPhone: TEL, rawOrderJson: JSON.stringify({}) }];
    mundo.fio = [{ direccao: "out", texto: registada(9233, true), criadoEm: "", haSegundos: 300 }];
    const r = await lerARespostaComoNosEncontrou(TEL, "Google. E podem vir no sábado?", AGORA);
    expect(r).toEqual({ agradecer: null });
    expect(JSON.parse(mundo.pedidos[0].rawOrderJson).origemDita.canal).toBe("google");
  });

  it("nunca sobrescreve: com código ou já com origem dita, fica como estava", async () => {
    mundo.pedidos = [{ id: 9233, contactPhone: TEL, rawOrderJson: JSON.stringify({ codigoDeOrigem: "A1" }) }];
    expect(await gravarAOrigemDita(9233, "facebook", "Facebook", AGORA)).toBe(false);
    expect(JSON.parse(mundo.pedidos[0].rawOrderJson).origemDita).toBeUndefined();
    mundo.pedidos = [{ id: 9233, contactPhone: TEL, rawOrderJson: JSON.stringify({ origemDita: { canal: "google" } }) }];
    expect(await gravarAOrigemDita(9233, "facebook", "Facebook", AGORA)).toBe(false);
    expect(JSON.parse(mundo.pedidos[0].rawOrderJson).origemDita.canal).toBe("google");
    expect(mundo.historico).toEqual([]);
  });

  it("sem a pergunta no fio, ou sem resposta que se leia: nada (não se insiste)", async () => {
    mundo.pedidos = [{ id: 9233, contactPhone: TEL, rawOrderJson: JSON.stringify({}) }];
    mundo.fio = [{ direccao: "out", texto: registada(9233, false), criadoEm: "", haSegundos: 300 }];
    expect(await lerARespostaComoNosEncontrou(TEL, "Google", AGORA)).toBeNull();
    mundo.fio = [{ direccao: "out", texto: registada(9233, true), criadoEm: "", haSegundos: 300 }];
    expect(await lerARespostaComoNosEncontrou(TEL, "Obrigado!", AGORA)).toBeNull();
    expect(JSON.parse(mundo.pedidos[0].rawOrderJson).origemDita).toBeUndefined();
  });

  it("o SQL só grava quando o pedido não tem código, visita nem origem dita", () => {
    const fonte = ler("como-nos-encontrou-na-base.ts");
    const i = fonte.indexOf("export async function gravarAOrigemDita");
    const corpo = fonte.slice(i, fonte.indexOf("export async function lerARespostaComoNosEncontrou"));
    expect(corpo).toContain("JSON_EXTRACT(rawOrderJson, '$.codigoDeOrigem') IS NULL");
    expect(corpo).toContain("JSON_EXTRACT(rawOrderJson, '$.origemDaVisita') IS NULL");
    expect(corpo).toContain("JSON_EXTRACT(rawOrderJson, '$.origemDita') IS NULL");
  });
});

describe("d233 — ligado onde deve (lido no código)", () => {
  const NEG = ler("whatsapp-negociacao.ts");

  it("o registo pergunta à base, passa o serviço e as fotografias, e marca a pergunta", () => {
    const corpo = NEG.slice(NEG.indexOf("export async function registarARecolha("), NEG.indexOf("type DadosDaRecolhaNoRegisto"));
    expect(corpo).toContain("perguntarComoNosEncontrou(telefone, id)");
    expect(corpo).toContain("perguntarAOrigem,");
    expect(corpo).toContain("servico: dados.serviceType");
    expect(corpo).toContain("jaSeguiu, new Date(), doRegisto)");
    expect(corpo).toContain("marcarAPerguntaDaOrigem(id");
  });

  it("a resposta grava-se antes das portas (também calada) e o obrigado sai depois da porta da equipa (d73)", () => {
    const corpo = NEG.slice(NEG.indexOf("export async function tratarMensagemDoCliente("));
    const le = corpo.indexOf("lerARespostaComoNosEncontrou(");
    const porta = corpo.indexOf("podeOWhatsAppFalarCom(telefone)");
    const equipa = corpo.indexOf("aEquipaFalouHaPouco(fioDaEquipa");
    const obrigada = corpo.indexOf("enviarTextoWhatsApp(telefone, obrigadaPelaOrigem)");
    expect(le).toBeGreaterThan(0);
    expect(le).toBeLessThan(porta);
    expect(obrigada).toBeGreaterThan(equipa);
  });

  it("na ponte, a resposta só com a origem não passa pelo agente", () => {
    const ponte = readFileSync(join(__dirname, "..", "app", "api", "whatsapp", "ponte", "route.ts"), "utf8").replace(/\r\n/g, "\n");
    const le = ponte.indexOf("lerARespostaComoNosEncontrou(telefone, junto)");
    expect(le).toBeGreaterThan(0);
    expect(le).toBeLessThan(ponte.indexOf("responderAoClienteAoVivo(telefone,"));
  });
});

// ═══ 2. Esvaziamentos: as fotografias antes do valor fechado ════════════════

describe("d233 — esvaziamentos de casa: 5 a 8 fotografias antes do valor fechado", () => {
  comORelogioEm(AGORA);

  it("que esvaziamentos contam (o de empresa fica como estava)", () => {
    for (const s of ["esvaziamento_casa", "esvaziamento_apartamento", "esvaziamento_garagem", "esvaziamento_sotao", "esvaziamento_cave"]) {
      expect(eEsvaziamentoDeCasa(s), s).toBe(true);
    }
    for (const s of ["esvaziamento_empresa", "recolha_moveis", "mudanca", null, undefined]) expect(eEsvaziamentoDeCasa(s)).toBe(false);
  });

  it("a pergunta da descrição pede as fotografias com calma, e diz porquê", () => {
    expect(perguntaDo("descricao", { serviceType: "esvaziamento_casa" }, false, AGORA)).toBe(PERGUNTA_DO_ESVAZIAMENTO);
    expect(PERGUNTA_DO_ESVAZIAMENTO).toContain("com calma");
    expect(PERGUNTA_DO_ESVAZIAMENTO).toContain("5 a 8 fotografias das divisões");
    expect(PERGUNTA_DO_ESVAZIAMENTO).toContain("valor justo, sem surpresas no dia");
    expect(perguntaDo("descricao", { serviceType: "esvaziamento_empresa" }, false, AGORA)).not.toContain("5 a 8");
    expect(perguntaDo("descricao", { serviceType: "recolha_moveis" }, false, AGORA)).not.toContain("5 a 8");
  });

  it("a quem pergunta o preço: orçamento à medida, sem valor nenhum", () => {
    const n = notaDoPrecoPara("Quanto custa esvaziar a casa?", "andar", false, "esvaziamento_apartamento");
    expect(n).toContain(PRECO_DO_ESVAZIAMENTO);
    expect(n).toContain("orçamento à medida");
    expect(n).not.toMatch(/\d+(,\d+)? ?€/);
    expect(notaDoPrecoPara("Quanto custa?", "andar", false, "recolha_moveis")).not.toContain("orçamento à medida");
  });

  it("no pedido registado: sem fotografias pede 5 a 8; com poucas pede mais; com 5 ou mais nada", () => {
    const sem = mensagemDePedidoRegistado(9233, false, null, false, false, AGORA, { servico: "esvaziamento_casa", fotos: 0 });
    expect(sem).toContain(FOTOGRAFIAS_DO_ESVAZIAMENTO_NO_REGISTO);
    expect(sem).not.toContain(AS_FOTOGRAFIAS_DO_REGISTO);
    const poucas = mensagemDePedidoRegistado(9233, true, null, false, false, AGORA, { servico: "esvaziamento_garagem", fotos: 2 });
    expect(poucas).toContain(MAIS_FOTOGRAFIAS_DO_ESVAZIAMENTO);
    const chegam = mensagemDePedidoRegistado(9233, true, null, false, false, AGORA, { servico: "esvaziamento_casa", fotos: 6 });
    expect(chegam).not.toContain("5 a 8");
    // A recolha de sempre não muda.
    expect(mensagemDePedidoRegistado(9233, false, null, false, false, AGORA, { servico: "recolha_moveis" })).toContain(AS_FOTOGRAFIAS_DO_REGISTO);
    expect(mensagemDePedidoRegistado(9233, false, null)).toContain(AS_FOTOGRAFIAS_DO_REGISTO);
  });

  it("o «Pedir o que falta» (o da equipa e o automático) pede 5 a 8 num esvaziamento de casa", () => {
    expect(linhaDaFalta("fotografias", "esvaziamento_apartamento")).toBe(LINHA_DAS_FOTOGRAFIAS_DO_ESVAZIAMENTO);
    expect(linhaDaFalta("fotografias", "esvaziamento_empresa")).toContain("2 ou 3 fotografias");
    expect(linhaDaFalta("fotografias", "recolha_moveis")).toContain("2 ou 3 fotografias");
    expect(mensagemAutomaticaDoQueFalta({ id: 9233, serviceType: "esvaziamento_casa", city: "Lisboa" }, ["fotografias"])).toContain(
      `- ${LINHA_DAS_FOTOGRAFIAS_DO_ESVAZIAMENTO}`,
    );
  });

  it("a resposta ao «Pedir o que falta» com poucas fotografias pede mais, com calma", () => {
    const p = { pedidoId: 9233, nome: null, servico: "esvaziamento_casa", anotado: ["fotografias"] as const, quando: null, faltam: [], apresentar: false };
    expect(respostaAoQueFalta({ ...p, fotos: 2 })).toContain(MAIS_FOTOGRAFIAS_DO_ESVAZIAMENTO);
    expect(respostaAoQueFalta({ ...p, fotos: 6 })).not.toContain(MAIS_FOTOGRAFIAS_DO_ESVAZIAMENTO);
    expect(respostaAoQueFalta({ ...p, servico: "recolha_moveis", fotos: 1 })).not.toContain(MAIS_FOTOGRAFIAS_DO_ESVAZIAMENTO);
  });

  it("a Vitória agente tem a mesma regra no aviso", () => {
    expect(OS_LIMITES).toContain(ESVAZIAMENTO_COM_FOTOGRAFIAS_NO_PROMPT);
    expect(ESVAZIAMENTO_COM_FOTOGRAFIAS_NO_PROMPT).toContain("sem humor e sem pressa");
    expect(ESVAZIAMENTO_COM_FOTOGRAFIAS_NO_PROMPT).toContain("orçamento à medida");
    expect(QUEM_E_A_VITORIA).toContain("assistente automática");
  });
});

// ═══ 3. A voz e as traduções ═════════════════════════════════════════════════

describe("d233 — a voz da Vitória e as traduções fixas", () => {
  comORelogioEm(AGORA);

  const novas = (): string[] => [
    PERGUNTA_COMO_NOS_ENCONTROU,
    OBRIGADA_POR_NOS_DIZER,
    PERGUNTA_DO_ESVAZIAMENTO,
    PRECO_DO_ESVAZIAMENTO,
    FOTOGRAFIAS_DO_ESVAZIAMENTO_NO_REGISTO,
    MAIS_FOTOGRAFIAS_DO_ESVAZIAMENTO,
    LINHA_DAS_FOTOGRAFIAS_DO_ESVAZIAMENTO,
  ];

  it("as frases novas: «parceiro», sem «profissional», sem «link», sem «assistente online/virtual», sem preços", () => {
    for (const f of [...novas(), ESVAZIAMENTO_COM_FOTOGRAFIAS_NO_PROMPT]) {
      expect(f).not.toMatch(/profissiona/i);
      expect(f).not.toMatch(/\blinks?\b/i);
      expect(f).not.toMatch(/assistente (online|virtual)/i);
      expect(f).not.toMatch(/€/);
    }
  });

  for (const lingua of LINGUAS) {
    it(`as mensagens novas saem traduzidas — em ${lingua}`, () => {
      const mensagens = [
        ...novas(),
        registada(9233, true),
        mensagemDePedidoRegistado(9233, false, null, false, false, AGORA, { servico: "esvaziamento_casa", fotos: 0, perguntarAOrigem: true }),
        mensagemDePedidoRegistado(9233, true, null, false, false, AGORA, { servico: "esvaziamento_casa", fotos: 2 }),
        notaDoPrecoPara("Quanto custa?", "andar", false, "esvaziamento_casa").trim(),
        perguntaDo("descricao", { serviceType: "esvaziamento_cave" }, false, AGORA),
      ];
      const faltam = mensagens.filter((m) => traducaoFixa(m, lingua) == null);
      expect(faltam).toEqual([]);
    });
  }
});
