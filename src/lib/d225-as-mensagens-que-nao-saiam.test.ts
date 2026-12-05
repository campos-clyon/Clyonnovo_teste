import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { oQueFazerNaFila, segundosNaHoraDeFalar } from "./fila-do-cliente";
import {
  entregaDasPropostas,
  eMensagemDasPropostas,
  linhaDasPropostasPorChegar,
  oQueJuntar,
  PORQUE_SEM_WHATSAPP,
  PROPOSTAS_POR_CHEGAR,
  type LinhaDaFilaDasPropostas,
} from "./entrega-das-propostas";
import { motivoParaFecharSozinha, FECHOU_SOZINHA, type LinhaParaOFecho } from "./fecho-sozinho-das-conversas";

/**
 * d225 (CEO e dono, 05-12-2026) — AS MENSAGENS QUE NÃO SAÍAM.
 *
 * O #731 (inventado aqui com outros números): a mensagem das propostas e três
 * linhas «Chegou mais uma proposta» presas na fila — a ponte escrevia «No LID
 * for user» de 5 em 5 s, e ao fim de 2 h iam para as atrasadas. Os lembretes
 * do #724 e do #719 também. Os dias são de semana (9 e 10 de Dezembro): em
 * Dezembro Lisboa = UTC.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const cartoes = (pedido: number) =>
  `Olá! Boas notícias 👋\nO seu pedido *#${pedido}* (recolha de móveis)\njá tem *2 propostas*.\n\n1️⃣ *Parceiro A*\n      *80,00 €*\n\n2️⃣ *Parceiro B*\n      *95,00 €*`;
const curta = (pedido: number, n: number) =>
  `Chegou mais uma proposta para o seu pedido #${pedido}: ${n}️⃣ Parceiro C - 73,80 € (IVA incluído). Responda com o número da que prefere (1 a ${n}).`;

const linha = (p: Partial<LinhaDaFilaDasPropostas> & { id: number; texto: string }): LinhaDaFilaDasPropostas => ({
  saiu: false,
  descartada: false,
  porqueDescartada: null,
  atrasada: false,
  haMinutos: 60,
  ...p,
});

describe("1. a noite não conta para o prazo da fila", () => {
  it("a mensagem posta às 22h sai às 9h30 (não cai nas atrasadas)", () => {
    const agora = new Date("2026-12-09T09:30:00Z");
    expect(oQueFazerNaFila({ idadeS: 11.5 * 3600, clienteEscreveuHaS: null }, agora)).toBe("sai");
  });

  it("de noite espera, tenha a idade que tiver (e só sai a resposta a quem escreve agora)", () => {
    const noite = new Date("2026-12-09T23:00:00Z");
    expect(oQueFazerNaFila({ idadeS: 5 * 3600, clienteEscreveuHaS: null }, noite)).toBe("espera");
    expect(oQueFazerNaFila({ idadeS: 30, clienteEscreveuHaS: 60 }, noite)).toBe("sai");
  });

  it("a das 19h30 que não saiu até às 20h tem até às 10h30: conta-se só a hora de falar", () => {
    const criada = new Date("2026-12-09T19:30:00Z");
    const as10 = new Date("2026-12-10T10:00:00Z");
    const as10e45 = new Date("2026-12-10T10:45:00Z");
    expect(segundosNaHoraDeFalar(criada, as10)).toBe(90 * 60);
    const idade = (a: Date) => (a.getTime() - criada.getTime()) / 1000;
    expect(oQueFazerNaFila({ idadeS: idade(as10), clienteEscreveuHaS: null }, as10)).toBe("sai");
    expect(oQueFazerNaFila({ idadeS: idade(as10e45), clienteEscreveuHaS: null }, as10e45)).toBe("atrasada");
  });

  it("de dia continua o prazo de 2 h (a ponte parada à tarde)", () => {
    expect(oQueFazerNaFila({ idadeS: 3 * 3600, clienteEscreveuHaS: null }, new Date("2026-12-09T15:00:00Z"))).toBe("atrasada");
  });
});

describe("2. as propostas que não chegaram (a fila prova-o)", () => {
  it("reconhece a mensagem das propostas de um pedido, em qualquer forma, e só dele", () => {
    expect(eMensagemDasPropostas(cartoes(812), 812)).toBe(true);
    expect(eMensagemDasPropostas(curta(812, 5), 812)).toBe(true);
    expect(eMensagemDasPropostas(cartoes(8120), 812)).toBe(false);
    // Um lembrete fala do pedido mas não traz propostas em tecla.
    expect(eMensagemDasPropostas("O seu pedido #812 (recolha de móveis) continua à espera da sua resposta.", 812)).toBe(false);
  });

  it("o #812 com quatro mensagens presas: «o cliente ainda não recebeu as propostas»", () => {
    const fila = [
      linha({ id: 1, texto: cartoes(812), atrasada: true, haMinutos: 1436 }),
      linha({ id: 2, texto: curta(812, 5), atrasada: true, haMinutos: 1286 }),
      linha({ id: 3, texto: curta(812, 6), atrasada: true, haMinutos: 1106 }),
      linha({ id: 4, texto: curta(812, 7), atrasada: true, haMinutos: 206 }),
    ];
    const e = entregaDasPropostas(fila, 812);
    expect(e?.estado).toBe("presa");
    expect(linhaDasPropostasPorChegar(e)).toMatch(new RegExp(`^${PROPOSTAS_POR_CHEGAR} — presas na fila há 24 h`));
  });

  it("uma que saiu chega: nada a dizer; a que está a sair agora também não", () => {
    expect(entregaDasPropostas([linha({ id: 1, texto: cartoes(812), saiu: true }), linha({ id: 2, texto: curta(812, 3) })], 812)).toBeNull();
    expect(entregaDasPropostas([linha({ id: 1, texto: cartoes(812), haMinutos: 2 })], 812)).toBeNull();
    // Sem nada na fila (o orçamento foi à mão, do telemóvel): não se sabe, não se diz.
    expect(entregaDasPropostas([], 812)).toBeNull();
  });

  it("o número sem WhatsApp: «falar por telefone ou email»", () => {
    const fila = [linha({ id: 1, texto: cartoes(812), saiu: true, descartada: true, porqueDescartada: PORQUE_SEM_WHATSAPP })];
    expect(entregaDasPropostas(fila, 812)).toMatchObject({ estado: "nao_saiu", porque: expect.stringContaining("telefone ou email") });
  });

  it("as presas juntam-se numa só: saem da fila, e a nova é a 1.ª se nenhuma chegou", () => {
    const fila = [
      linha({ id: 1, texto: cartoes(812), atrasada: true }),
      linha({ id: 2, texto: curta(812, 3) }),
      linha({ id: 9, texto: "O seu pedido #812 continua à espera." }),
    ];
    expect(oQueJuntar(fila, 812)).toEqual({ pendentes: [1, 2], algumaChegou: false });
    expect(oQueJuntar([linha({ id: 1, texto: cartoes(812), saiu: true }), linha({ id: 2, texto: curta(812, 3) })], 812)).toEqual({
      pendentes: [2],
      algumaChegou: true,
    });
  });
});

describe("4. sem lembretes sobre propostas que não chegaram; a Mesa di-lo; as presas juntam-se", () => {
  it("a validade e o seguimento perguntam à fila antes de dar o passo", () => {
    expect(ler("src/lib/validade-do-orcamento-na-base.ts")).toContain("await asPropostasNaoChegaram(pedidoId)");
    expect(ler("src/lib/seguimento-do-cliente-na-base.ts")).toContain("await asPropostasNaoChegaram(pedidoId)");
  });

  it("o envio das propostas risca as presas ANTES de pôr a nova na fila", () => {
    const envio = ler("src/lib/envio-das-propostas-ao-cliente-na-base.ts");
    const risca = envio.indexOf("await riscarAsJuntadas(presas.pendentes)");
    const envia = envio.indexOf("let saiu = await enviarTextoManualWhatsApp(");
    expect(risca).toBeGreaterThan(0);
    expect(risca).toBeLessThan(envia);
  });

  it("a Mesa mostra a linha no cartão do pedido", () => {
    expect(ler("src/app/api/admin/negociacoes/route.ts")).toContain("propostasPorChegar: linhaDasPropostasPorChegar(");
    expect(ler("src/components/admin/AdminNegociacoesPanel.tsx")).toContain("{p.propostasPorChegar}");
  });
});

describe("5. as conversas que fecham sozinhas", () => {
  const DIA = 86400;
  const base: LinhaParaOFecho = {
    estado: "a_espera",
    quemFalou: "vitoria",
    haSegundos: 4 * DIA,
    ultimaMensagem: "Ficou anotado.",
    porLerNoTelemovel: 0,
    guardada: null,
    profissional: null,
    pedido: null,
    porque: "",
  };

  it("o cliente calado há 3 dias, a última palavra nossa", () => {
    expect(motivoParaFecharSozinha(base)).toContain(FECHOU_SOZINHA);
    expect(motivoParaFecharSozinha({ ...base, haSegundos: 2 * DIA })).toBeNull();
  });

  it("os cartões sem mensagens, e os pedidos acabados", () => {
    expect(motivoParaFecharSozinha({ ...base, haSegundos: null, quemFalou: null })).toMatch(/^sem mensagens guardadas/);
    expect(
      motivoParaFecharSozinha({ ...base, haSegundos: 600, pedido: { id: 812, estado: "concluído", fechado: true } }),
    ).toMatch(/^pedido #812 concluído/);
  });

  it("o pedido agendado sem nada pendente, um dia depois", () => {
    const l = { ...base, estado: "com_pedido" as const, haSegundos: 1.5 * DIA, pedido: { id: 812, estado: "agendado", fechado: false } };
    expect(motivoParaFecharSozinha(l)).toMatch(/^pedido #812 agendado, nada pendente/);
    expect(motivoParaFecharSozinha({ ...l, pedido: { id: 812, estado: "em negociação", fechado: false } })).toBeNull();
    // O estado do pedido na Mesa fica «novo»; a negociação contratada é que o diz (o #736).
    expect(motivoParaFecharSozinha({ ...l, pedido: { id: 812, estado: "novo", fechado: false }, contratado: true })).toMatch(
      /^pedido #812 com parceiro contratado, nada pendente/,
    );
  });

  it("o aviso a um parceiro que não pede resposta; o que pergunta fica", () => {
    const aviso = { ...base, haSegundos: 3 * 3600, profissional: { id: 1, nome: "Parceiro" }, ultimaMensagem: "O pedido #812 foi cancelado pelo cliente." };
    expect(motivoParaFecharSozinha(aviso)).toMatch(/^aviso ao parceiro/);
    expect(motivoParaFecharSozinha({ ...aviso, ultimaMensagem: "O valor inclui o transporte?" })).toBeNull();
  });

  it("nunca: por responder, guardada, por abrir no telemóvel, bloqueada", () => {
    expect(motivoParaFecharSozinha({ ...base, estado: "por_responder" })).toBeNull();
    expect(motivoParaFecharSozinha({ ...base, guardada: { nota: null } })).toBeNull();
    expect(motivoParaFecharSozinha({ ...base, porLerNoTelemovel: 2 })).toBeNull();
    expect(motivoParaFecharSozinha({ ...base, estado: "bloqueada" })).toBeNull();
  });

  it("corre na rotina das conversas, e fecha como o «Fechar» (por «vitoria»)", () => {
    expect(ler("src/app/api/cron/ler-conversas/route.ts")).toContain("await fecharSozinhasAsConversasParadas()");
    expect(ler("src/lib/fecho-sozinho-das-conversas-na-base.ts")).toContain('arquivarConversaWhatsApp(l.telefone, true, { motivo, porQuem: "vitoria" })');
  });
});

describe("6. o «Fechar» e o «Descartar» já não param a página", () => {
  it("sem prompt nem confirm do navegador no WhatsApp do backoffice", () => {
    const painel = ler("src/components/admin/AdminWhatsAppPanel.tsx");
    expect(painel).not.toMatch(/window\.(prompt|confirm)\(/);
    expect(painel).toContain("useDialogoDaPagina()");
    expect(painel).toContain("{dialogo}");
  });
});
