import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  SO_ACEITAR_OU_RECUSAR,
  TAXAS_DA_OFERTA,
  aceitarFechaLogo,
  lerPrecoAoCliente,
  lerTaxaDoTrabalho,
  lerValorFixo,
  modoDaOferta,
  propostasDaOferta,
  responderAOferta,
  resumoDaOferta,
  taxasDoTrabalhoClyon,
  type NegociacaoDaOferta,
} from "./oferta-clyon";
import { avisoDeEscolhaAoProfissional, avisoDeOfertaAoProfissional } from "./aviso-de-oferta-clyon";
import { contratar, type Negociacao } from "./negociacao";
import { quantoOProfissionalRecebe } from "./taxas-plataforma";
import { destinoDoValorConcluido, type TrabalhoNaCarteira } from "./carteira";
import { historicoDaNegociacao } from "./historico-negociacao";
import { COMO_SE_SAI } from "./aviso-de-pedido-ao-profissional";

/**
 * OS TRABALHOS CLYON DE VALOR FIXO.
 *
 * *«Quero criar uma função no site para gerar trabalhos nas contas dos
 * profissionais (…) já negociámos e já temos os valores, só precisamos de
 * alguém para realizar (…) "pedido oferecido pela CLYON, valor fixo"; os pros
 * podem aceitar ou recusar, como se fosse uma venda.»* — 02-10-2026.
 *
 * As decisões do dono nesse dia: o valor fixo é o que o profissional recebe;
 * distribuído a vários, a CLYON escolhe entre os que aceitarem; paga a CLYON,
 * na carteira; o cliente não recebe mensagens automáticas além do aviso da
 * data. Ver `oferta-clyon.ts`.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
/* Só os comentários que começam a linha — ver a memória dos testes que lêem o código. */
function semNotas(s: string): string {
  return s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");
}

const AGORA = new Date("2026-10-02T14:00:00Z");

function ofertaNova(valor = 250): Negociacao {
  return { estado: "aberta", valorAcordado: null, propostas: propostasDaOferta(valor, AGORA) };
}

describe("o preço ao cliente", () => {
  it("lê-se como o valor fixo, e queixa-se com o nome dele", () => {
    expect(lerPrecoAoCliente("400,50 €")).toEqual({ ok: true, valor: 400.5 });
    expect(lerPrecoAoCliente("")).toEqual({ ok: false, erro: "Escreva o preço combinado com o cliente, sem IVA." });
    expect(lerPrecoAoCliente("abc")).toEqual({ ok: false, erro: "Escreva o preço combinado com o cliente, sem IVA." });
    const baixo = lerPrecoAoCliente("2");
    expect(baixo.ok).toBe(false);
    if (!baixo.ok) expect(baixo.erro).toMatch(/^O preço ao cliente tem de ser pelo menos/);
  });
});

describe("o valor fixo", () => {
  it("lê-se como se escreve", () => {
    expect(lerValorFixo("250")).toEqual({ ok: true, valor: 250 });
    expect(lerValorFixo("250,5")).toEqual({ ok: true, valor: 250.5 });
    expect(lerValorFixo(" 250.50 € ")).toEqual({ ok: true, valor: 250.5 });
    expect(lerValorFixo(180)).toEqual({ ok: true, valor: 180 });
  });

  it("recusa o que não é um valor, o que é pouco e o que é de mais", () => {
    for (const v of ["", "abc", null, "5", "30000"]) {
      expect(lerValorFixo(v).ok, String(v)).toBe(false);
    }
  });

  it("é o que o profissional recebe — as taxas da oferta são zero", () => {
    expect(TAXAS_DA_OFERTA).toEqual({ cliente: 0, profissional: 0 });
    expect(quantoOProfissionalRecebe(250, TAXAS_DA_OFERTA)).toBe(250);
  });
});

describe("o profissional responde", () => {
  it("a oferta nasce com a proposta da CLYON pendente, do lado de quem paga", () => {
    expect(propostasDaOferta(250, AGORA)).toEqual([
      { por: "cliente", valor: 250, criadaEm: AGORA, estado: "pendente" },
    ]);
  });

  it("não há propostas: só aceitar ou recusar", () => {
    expect(responderAOferta(ofertaNova(), "propor", AGORA)).toEqual({ ok: false, erro: SO_ACEITAR_OU_RECUSAR });
  });

  it("aceitar deixa-o à espera da escolha, com o valor fixo como acordado", () => {
    const r = responderAOferta(ofertaNova(250), "aceitar", AGORA);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.negociacao.estado).toBe("aguarda_contratacao");
    expect(r.negociacao.valorAcordado).toBe(250);
    // E a escolha da CLYON é o «contratar» de sempre.
    const escolhido = contratar(r.negociacao, AGORA);
    expect(escolhido.ok && escolhido.negociacao.estado).toBe("acordada");
  });

  it("recusar é desistir", () => {
    for (const accao of ["desistir", "recusar"]) {
      const r = responderAOferta(ofertaNova(), accao, AGORA);
      expect(r.ok && r.negociacao.estado).toBe("desistida");
    }
  });

  it("só a directa fecha ao aceitar — a escolha já estava feita", () => {
    expect(aceitarFechaLogo("directa")).toBe(true);
    expect(aceitarFechaLogo("distribuida")).toBe(false);
    expect(modoDaOferta("directa")).toBe("directa");
    expect(modoDaOferta("outra")).toBeNull();
    expect(modoDaOferta(null)).toBeNull();
  });
});

describe("em que pé está cada trabalho", () => {
  const neg = (o: Partial<NegociacaoDaOferta>): NegociacaoDaOferta => ({
    negociacaoId: 1,
    providerId: 1,
    profissional: "João",
    estado: "aberta",
    modo: "distribuida",
    atribuidaEm: null,
    execucaoEnviadaEm: null,
    confirmadoEm: null,
    pagoEm: null,
    ...o,
  });

  it("ninguém respondeu", () => {
    expect(resumoDaOferta([neg({}), neg({ negociacaoId: 2 })]).fase).toBe("a_espera");
  });

  it("há quem aceite: falta escolher", () => {
    const r = resumoDaOferta([
      neg({}),
      neg({ negociacaoId: 2, estado: "aguarda_contratacao" }),
      neg({ negociacaoId: 3, estado: "desistida" }),
    ]);
    expect(r.fase).toBe("escolher");
    expect(r.interessados.map((n) => n.negociacaoId)).toEqual([2]);
    expect(r.recusaram).toBe(1);
    expect(r.enviados).toBe(3);
  });

  it("todos recusaram", () => {
    expect(resumoDaOferta([neg({ estado: "desistida" }), neg({ negociacaoId: 2, estado: "desistida" })]).fase).toBe(
      "sem_ninguem",
    );
  });

  it("do atribuído ao pago", () => {
    const dia = "2026-10-02T10:00:00Z";
    expect(resumoDaOferta([neg({ estado: "acordada" }), neg({ negociacaoId: 2, estado: "morta" })]).fase).toBe(
      "atribuida",
    );
    expect(resumoDaOferta([neg({ estado: "acordada", execucaoEnviadaEm: dia })]).fase).toBe("por_confirmar");
    expect(resumoDaOferta([neg({ estado: "acordada", execucaoEnviadaEm: dia, confirmadoEm: dia })]).fase).toBe(
      "confirmada",
    );
    expect(
      resumoDaOferta([neg({ estado: "acordada", execucaoEnviadaEm: dia, confirmadoEm: dia, pagoEm: dia })]).fase,
    ).toBe("paga");
  });
});

describe("a carteira: quem paga é a CLYON", () => {
  const trabalho = (o: Partial<TrabalhoNaCarteira> = {}): TrabalhoNaCarteira => ({
    negociacaoId: 1,
    estado: "acordada",
    valorAcordado: 250,
    taxaCliente: 0,
    taxaProfissional: 0,
    formaDePagamento: "na_plataforma",
    execucaoEnviadaEm: "2026-10-03T10:00:00Z",
    confirmadoEm: "2026-10-03T12:00:00Z",
    pagoEm: null,
    clientePagouEm: null,
    // Depois do corte: a carteira pergunta se o cliente pagou.
    negociacaoCriadaEm: "2026-10-02T09:00:00Z",
    ...o,
  });

  it("sem a marca, um trabalho novo confirmado e não pago fica por cobrar", () => {
    expect(destinoDoValorConcluido(trabalho(), { aPlataformaCobra: false })).toBe("por_cobrar");
  });

  // d31 (o #612): a CLYON paga-lhe com o dinheiro do cliente — confirmado e sem o cliente ter pago, por cobrar.
  it("um trabalho CLYON confirmado sem o cliente ter pago fica por cobrar; pago pelo cliente, disponível", () => {
    expect(destinoDoValorConcluido(trabalho({ pagoPelaClyon: true }), { aPlataformaCobra: false })).toBe("por_cobrar");
    expect(
      destinoDoValorConcluido(trabalho({ pagoPelaClyon: true, clientePagouEm: "2026-10-03T13:00:00Z" }), { aPlataformaCobra: false }),
    ).toBe("disponivel");
  });
});

describe("o que se diz ao profissional", () => {
  const base = {
    pedidoId: 410,
    localidade: "Sintra",
    servico: "recolha_entulho",
    descricao: "Dez sacos de entulho na garagem.",
    urgencia: null,
    distanciaKm: 12,
    valor: 250,
    ganhos: 200,
    link: "https://clyon.pt/profissionais/pedidos/abc",
  };

  it("a oferta curta (d135b): CLYON e o n.º, onde, o que recebe, aceitar ou recusar e a saída", () => {
    const t = avisoDeOfertaAoProfissional("João Lima", { ...base, modo: "distribuida" }, AGORA);
    expect(t).toBe(
      [
        "CLYON · Trabalho #410 · Recolha de entulho",
        "📍 Sintra · a 12 km de si",
        "💶 Recebe: 200,00 € (valor fixo, já sem a taxa e sem IVA)",
        `Aceitar ou recusar: ${base.link}`,
        `(${COMO_SE_SAI})`,
      ].join("\n"),
    );
    expect(t).not.toContain("João");
    expect(t).not.toContain("Dez sacos");
    expect(t).not.toMatch(/Bom dia|Boa tarde|Boa noite|Olá/);
  });

  it("com dia marcado, diz o dia; a directa tem o mesmo texto; sem nome nem saudação", () => {
    const comDia = avisoDeOfertaAoProfissional(
      "Nova Recolha",
      { ...base, modo: "directa", quando: new Date("2026-11-28T09:00:00Z") },
      AGORA,
    );
    expect(comDia).toContain("\n📅 Dia: 28/11, 09:00\n");
    expect(comDia).not.toContain("Nova");
    const semDia = avisoDeOfertaAoProfissional("Nova Recolha", { ...base, modo: "directa", quando: null }, AGORA);
    expect(semDia).not.toContain("📅");
    expect(semDia.split("\n")).toHaveLength(5);
  });

  it("a escolha: o trabalho é seu", () => {
    const t = avisoDeEscolhaAoProfissional(
      "João",
      { pedidoId: 410, servico: "recolha_entulho", localidade: "Sintra", valor: 250, link: "https://clyon.pt/profissionais/painel" },
      AGORA,
    );
    expect(t).toContain("O trabalho é seu");
    expect(t).toContain("250,00 €");
  });

  it("o histórico diz que foi a CLYON a oferecer, e a confirmar", () => {
    const h = historicoDaNegociacao(propostasDaOferta(250, AGORA), { confirmadoEm: "2026-10-03T12:00:00Z", valorAcordado: 250 }, "profissional", true);
    // «Trabalho confirmado» desde 28-10-2026 (d4): o prazo também confirma um Trabalho CLYON.
    expect(h.map((e) => e.texto)).toEqual(["A CLYON ofereceu (valor fixo)", "Trabalho confirmado"]);
    const normal = historicoDaNegociacao(propostasDaOferta(250, AGORA), {}, "profissional");
    expect(normal[0].texto).toBe("O cliente propôs");
  });
});

describe("as peças estão ligadas", () => {
  const DB = semNotas(ler("src/lib/db.ts"));
  const ROTA = semNotas(ler("src/app/api/admin/trabalhos-clyon/route.ts"));

  it("oferecer não manda o link ao cliente, e distribui com a oferta", () => {
    expect(ROTA).not.toContain("enviarLinkDoPedido");
    // d135b: leva também o dia do pedido, para o aviso curto o dizer.
    expect(ROTA).toContain("{ soPara, oferta: { valor: valor.valor, modo, taxas, quando: pedido.dataAgendada ?? null } }");
    expect(ROTA).toContain('const modo: ModoDaOferta = soPara?.length === 1 ? "directa" : "distribuida";');
    // Desde 25-10-2026 leva também o motivo de uma taxa abaixo do escalão (d18).
    expect(ROTA).toContain("marcarPedidoComoOfertaClyon(pedidoId, valor.valor, valor.valor, taxa.taxa, baseEscolhida, motivoDaTaxa.motivo)");
  });

  /*
   * O PREÇO AO CLIENTE — 08-10-2026. A comissão da sócia conta-se sobre ele.
   * O formulário não oferece sem ele; a rota grava-o ao oferecer e deixa
   * escrevê-lo depois, só num Trabalho CLYON, e sempre com o histórico.
   */
  it("o formulário só oferece com a taxa escolhida, e manda-a", () => {
    const FORM = semNotas(ler("src/components/admin/FormularioDaOferta.tsx"));
    expect(FORM).toMatch(/taxa != null &&\s*!aEnviar/);
    expect(FORM).toMatch(/body: JSON\.stringify\(\{[\s\S]*?valor: lido\.valor,\s*taxa,/);
  });

  it("escrever o preço depois: porta de administrador, só em Trabalhos CLYON, e fica no histórico", () => {
    const patch = ROTA.slice(ROTA.indexOf("export async function PATCH"));
    expect(patch.indexOf("requireAdmin(req)")).toBeGreaterThan(-1);
    expect(patch.indexOf("requireAdmin(req)")).toBeLessThan(patch.indexOf("definirPrecoAoClienteClyon("));
    expect(patch).toContain("lerPrecoAoCliente(corpo.precoAoCliente)");
    expect(patch).toContain("appendOrderHistory(pedidoId");
    const definir = DB.slice(DB.indexOf("export async function definirPrecoAoClienteClyon("));
    expect(definir.slice(0, 1500)).toMatch(/UPDATE simulatorOrders SET precoClienteClyon = \? WHERE id = \? AND valorFixoClyon IS NOT NULL/);
  });

  it("a negociação nasce com as taxas da oferta e o modo escrito", () => {
    const i = DB.indexOf("export async function criarNegociacao(");
    const corpo = DB.slice(i, DB.indexOf("export async function negociacaoPorTokenHash("));
    expect(corpo).toContain("const taxas = dados.oferta\n    ? dados.oferta.taxas");
    expect(corpo).toContain("dados.oferta?.modo ?? null");
    // As da oferta: a taxa escolhida (08-10-2026), ou zero nas antigas.
    const DISTRIBUIR = semNotas(ler("src/lib/distribuir-pedido.ts"));
    expect(DISTRIBUIR).toContain("const taxasDaOferta = oferta?.taxas ?? TAXAS_DA_OFERTA;");
    expect(DISTRIBUIR).toContain("oferta: oferta ? { modo: oferta.modo, taxas: taxasDaOferta } : undefined");
  });

  /*
   * O MODELO DE 08-10-2026: o valor é o preço ao cliente, sem IVA, e a taxa
   * escolhida sai do lado do profissional (números fictícios).
   */
  it("350 € a 8 %: ganhos estimados de 322 € — e a rota só aceita as taxas permitidas", () => {
    expect(quantoOProfissionalRecebe(350, taxasDoTrabalhoClyon(0.08))).toBe(322);
    const F = { limite: 100, abaixo: 0.04, acima: 0.08 };
    expect(lerTaxaDoTrabalho("8", F)).toEqual({ ok: true, taxa: 0.08 });
    expect(lerTaxaDoTrabalho("4 %", F)).toEqual({ ok: true, taxa: 0.04 });
    for (const v of ["12", 0.3, "", null, "abc"]) expect(lerTaxaDoTrabalho(v, F).ok, String(v)).toBe(false);
  });

  it("a escolha é uma transacção que prende o pedido ANTES das negociações", () => {
    const i = DB.indexOf("export async function atribuirOfertaClyon(");
    const corpo = DB.slice(i, DB.indexOf("export type OfertaClyonNaBase"));
    const pedido = corpo.indexOf("SELECT id FROM simulatorOrders WHERE id = ? FOR UPDATE");
    const negociacoes = corpo.indexOf("WHERE pedidoId = ? FOR UPDATE");
    expect(corpo).toContain("await conn.beginTransaction();");
    expect(pedido).toBeGreaterThan(0);
    expect(negociacoes).toBeGreaterThan(pedido);
    expect(corpo).toContain('if (linhas.some((l) => l.estado === "acordada")) return await desistir("ja_atribuida");');
    expect(corpo).toContain("SET estado = 'acordada', atribuidaEm = NOW()");
    expect(corpo).toContain("SET estado = 'morta'");
    expect(corpo).toContain("await conn.commit();");
  });

  it("as duas portas do profissional respondem à oferta antes do motor das propostas", () => {
    for (const f of ["src/app/api/profissionais/negociacao/route.ts", "src/app/api/negociacao/[token]/route.ts"]) {
      const src = semNotas(ler(f));
      const oferta = src.indexOf("await responderOfertaClyon({");
      const motor = src.indexOf("switch (corpo.accao) {\n");
      expect(oferta, f).toBeGreaterThan(0);
      expect(oferta, f).toBeLessThan(motor);
    }
  });

  it("o lado do cliente não mexe num trabalho CLYON", () => {
    // As portas do cliente (link, conta, app) agem por `agirComoCliente` (R8, 28-10-2026):
    // um pedido de Trabalho CLYON, ou uma negociação nascida de uma oferta, dá 403.
    const CLIENTE = semNotas(ler("src/lib/agir-como-cliente.ts"));
    expect(CLIENTE).toContain("if (a.pedido.valorFixoClyon != null) return falha(403, TRATADO_PELA_CLYON);");
    expect(CLIENTE).toContain("if (modoDaOferta(linha.ofertaClyon)) return falha(403, TRATADO_PELA_CLYON);");
    for (const porta of ["src/app/api/negociacao/[token]/route.ts", "src/app/api/users/me/negociacao/route.ts"]) {
      expect(semNotas(ler(porta)), porta).toContain("agirComoCliente(");
    }
    const CONTA = semNotas(ler("src/app/api/users/me/orders/route.ts"));
    expect(CONTA).toContain("(o.valorFixoClyon IS NOT NULL) AS trabalhoClyon");
    // A coluna só entra como marca (IS NOT NULL) — nunca como valor que saia para o cliente.
    expect(CONTA).not.toMatch(/o\.valorFixoClyon\s*(,|AS\b)/);
    // As negociações pela regra das três portas (d33, 26-10-2026): um Trabalho
    // CLYON sai sem nenhuma — ver `negociacoes-para-o-cliente.ts`. A primeira
    // carga da conta pela mesma.
    // Desde 28-10-2026 (d10) pela mesma função do SSR (`pedidos-da-conta.ts`).
    expect(CONTA).toContain("pedidoDaContaParaOEcra(r, negociacoesPorPedido.get(Number(r.id)), agora)");
    expect(semNotas(ler("src/lib/pedidos-da-conta.ts"))).toContain(
      // d39: e o valor único, que só deixa sair a contratada.
      "negociacoesParaOCliente(linhas, pedido.trabalhoClyon, pedido.valorUnico)",
    );
    const SSR = semNotas(ler("src/lib/conta-server.ts"));
    expect(SSR).toContain("(o.valorFixoClyon IS NOT NULL) AS trabalhoClyon");
    expect(SSR).toContain("pedidoDaContaParaOEcra(r, porPedidoDaConta.get(Number(r.id)), agora)");
    expect(ler("src/lib/negociacoes-para-o-cliente.ts")).toContain(
      "if (eTrabalhoClyonDoPedido(trabalhoClyon)) return [];",
    );
    // O histórico de um Trabalho CLYON continua a não sair — agora pela função da lista fechada (d33).
    expect(semNotas(ler("src/lib/pedidos-da-conta.ts"))).toContain(
      "historyJson: historicoParaOCliente(pedido.historyJson, { trabalhoClyon: pedido.trabalhoClyon })",
    );
  });

  it("o cliente não recebe o pedido de confirmação, nem o assistente", () => {
    const FEITO = semNotas(ler("src/app/api/profissionais/trabalho/route.ts"));
    expect(FEITO).toContain("if (doPedido?.contactEmail && !eOfertaClyon) {");
    expect(DB).toContain("AND o.valorFixoClyon IS NULL");
    const NEG = semNotas(ler("src/lib/whatsapp-negociacao.ts"));
    const corpo = NEG.slice(NEG.indexOf("export async function tratarMensagemDoCliente("));
    expect(corpo.indexOf("pedidoClyonActivoDoTelefone(telefone)")).toBeLessThan(
      corpo.indexOf("pedidosDoTelefone(telefone)"),
    );
  });

  it("a carteira recebe a marca", () => {
    expect(semNotas(ler("src/lib/carteira-do-profissional.ts"))).toContain(
      // d33: a pergunta única, pela criação do pedido (com o interruptor ligado, todos); d122: e o que já andou.
      "pagoPelaClyon: trabalhoClyonDoModeloAntigo(\n      { ofertaClyon: l.ofertaClyon, pedidoCriadoEm, clientePagouAClyonEm, confirmadoEm: l.confirmadoEm ?? null, pagoAoProfissionalEm: l.pagoEm ?? null },",
    );
    // d31 (o #612): pago quando o cliente pagou, ou quando a CLYON já lhe transferiu.
    expect(semNotas(ler("src/lib/carteira.ts"))).toContain("if (t.pagoPelaClyon) return t.clientePagouEm != null || t.pagoEm != null;");
  });

  it("o ecrã do profissional desvia antes de qualquer outro return, e a oferta não tem hooks", () => {
    const UI = semNotas(ler("src/app/profissionais/pedidos/[token]/NegociacaoProfissional.tsx"));
    const desvio = UI.indexOf("if (ofertaClyon) {");
    const primeiroReturn = UI.indexOf('if (negociacao.estado === "acordada") {');
    expect(desvio).toBeGreaterThan(0);
    expect(desvio).toBeLessThan(primeiroReturn);
    const filho = UI.slice(UI.indexOf("function OfertaDaClyon("));
    expect(filho).not.toMatch(/use(State|Effect|Memo|Callback)\(/);
    expect(filho).toContain("Aceitar por {v}");
    expect(filho).not.toContain("propor");
  });

  it("as Carteiras do backoffice não inventam o que o cliente pagou, nem o somam ao faturado", () => {
    const ROTA_CARTEIRAS = semNotas(ler("src/app/api/admin/carteiras/route.ts"));
    expect(ROTA_CARTEIRAS).toContain("n.ofertaClyon,");
    // d33: só o Trabalho CLYON do modelo antigo fica fora do faturado (`clyonAntigo`).
    expect(ROTA_CARTEIRAS.match(/if \(!clyonAntigo\) clyon\.faturado/g)?.length).toBe(3);
    expect(ROTA_CARTEIRAS).toMatch(/const clyonAntigo =\s*trabalhoClyonDoModeloAntigo\(/);
    expect(ROTA_CARTEIRAS).not.toMatch(/\n\s*clyon\.faturado = /);
    expect(ler("src/components/admin/AdminCarteirasPanel.tsx")).toContain('"trabalho CLYON · valor fixo"');
  });

  it("e estão na Mesa: os links antigos dos Trabalhos CLYON abrem-na (20-10-2026)", () => {
    const LEGACY = ler("src/components/admin/LegacyAdminClient.tsx");
    expect(LEGACY).toContain('{ id: "trabalhos_clyon", icon: Briefcase }');
    expect(LEGACY).toContain('return s === "trabalhos_clyon" ? "negociacoes_clyon" : s;');
    expect(LEGACY).not.toContain("<AdminTrabalhosClyonPanel");
  });
});
