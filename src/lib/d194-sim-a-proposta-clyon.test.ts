import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  aUltimaDavaOUm,
  decidirOSimAPropostaClyon,
  eSoUmOk,
  eUmSimAPropostaClyon,
  HISTORICO_DO_SIM,
  SIM_COM_VALOR_POR_CONFIRMAR,
  SIM_REGISTADO_A_EQUIPA_SEGUE,
  type EstadoDoSimClyon,
} from "./sim-a-proposta-clyon";
import { eSoUmObrigado } from "./aviso-de-data-ao-cliente";
import { RESPONDA_SIM_CURTO } from "./mensagem-do-orcamento";
import { mensagemDeAdjudicacao } from "./mensagem-de-adjudicacao";
import { contaDoTrabalhoClyon } from "./conta-do-pagamento";
import { valorDaAdjudicacaoClyon } from "./sim-a-proposta-clyon";
import {
  guardarOQueEleDisse,
  oQueEleDisseDepoisDaUltima,
  oQueFazerAoRepetir,
  outraFormaDaPergunta,
  PASSEI_A_EQUIPA,
} from "./pedido-em-curso";
import { passoDaPergunta } from "./reler-a-conversa";
import { servicoPorPalavras, type PassoDaRecolha } from "./whatsapp-recolha";

/*
 * d194 (CEO e dono, 02-12-2026) — o caso #717 e o #718. Nomes, moradas e
 * números de telefone inventados (o repositório é público).
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const semNotas = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

const PROPOSTA =
  `Olá, Gaspar! A mudança em Almada fica em 58 € + IVA = 71,34 €, já com a taxa da plataforma.\n\n${RESPONDA_SIM_CURTO}`;

const base = (o: Partial<EstadoDoSimClyon> = {}): EstadoDoSimClyon => ({
  pedidoId: 717,
  propostaEnviada: true,
  precoAceite: false,
  reserva: null,
  atribuida: null,
  valorDaProposta: 58,
  parceiroIsento: false,
  ...o,
});

describe("d194 · 1. o SIM à proposta CLYON deixa de ser engolido", () => {
  it("«sim» continua a ser um obrigado nos outros sítios (o aviso da data, o seguimento)", () => {
    expect(eSoUmObrigado("sim")).toBe(true);
    expect(eSoUmObrigado("Ok obrigada")).toBe(true);
  });

  it("depois da proposta, estes são um SIM", () => {
    for (const t of ["SIM", "sim", "Sim!", "Sim 👍", "ok aceito", "Sim, pode avançar", "aceito", "Pode ser", "sim aceito"]) {
      expect(eUmSimAPropostaClyon(t), t).toBe(true);
    }
  });

  it("estes não são: um «ok» sozinho (vai à equipa), um obrigado, uma pergunta, um não", () => {
    for (const t of ["ok", "Ok.", "obrigado", "Obrigada pela informação", "Sim mas pode ser sábado?", "não, obrigado", "e se forem 2 cargas?"]) {
      expect(eUmSimAPropostaClyon(t), t).toBe(false);
    }
    expect(eSoUmOk("Ok!")).toBe(true);
    expect(eSoUmOk("obrigado")).toBe(false);
  });

  it("o «1» só é um sim quando a última mensagem o dava como opção", () => {
    expect(aUltimaDavaOUm(PROPOSTA)).toBe(false);
    expect(eUmSimAPropostaClyon("1", { umEOpcao: aUltimaDavaOUm(PROPOSTA) })).toBe(false);
    const comOpcoes = "Ainda quer avançar?\n1 — Sim, avançar\n2 — Tenho uma dúvida\n3 — Já não preciso";
    expect(aUltimaDavaOUm(comOpcoes)).toBe(true);
    expect(aUltimaDavaOUm("Responda 1 para aceitar.")).toBe(true);
    expect(eUmSimAPropostaClyon("1", { umEOpcao: true })).toBe(true);
  });

  it("CONVERSA: proposta enviada, parceiro reservado (d130) → «SIM» → atribui pela reserva", () => {
    const d = decidirOSimAPropostaClyon("SIM", base({ reserva: { tipo: "reserva", providerId: 41, profissional: "Recolhas Gaivota" } }));
    expect(d).toEqual({ tipo: "aceitar", caminho: "reserva" });
  });

  it("CONVERSA: já atribuído sem o sim («falta o sim») → «sim» → a marca sai e segue", () => {
    const d = decidirOSimAPropostaClyon("sim", base({ reserva: { tipo: "falta_o_sim", providerId: 41, profissional: "Recolhas Gaivota" } }));
    expect(d).toEqual({ tipo: "aceitar", caminho: "falta_o_sim" });
  });

  it("CONVERSA: já atribuído pelo mesmo valor → «ok aceito» → segue com quem o tem", () => {
    const atribuida = { negociacaoId: 9001, providerId: 41, profissional: "Recolhas Gaivota", valorAcordado: 58 };
    expect(decidirOSimAPropostaClyon("ok aceito", base({ atribuida }))).toEqual({ tipo: "aceitar", caminho: "atribuida" });
  });

  it("CONVERSA: «SIM» sem parceiro → o sim regista-se e passa à equipa, com o motivo (nunca em silêncio)", () => {
    const d = decidirOSimAPropostaClyon("SIM", base());
    expect(d.tipo).toBe("equipa");
    if (d.tipo !== "equipa") return;
    expect(d.registarOSim).toBe(true);
    expect(d.motivo).toBe("Disse SIM à proposta CLYON #717 — não há parceiro reservado nem escolhido: escolher e enviar a adjudicação");
    expect(d.mensagem).toBe(SIM_REGISTADO_A_EQUIPA_SEGUE);
  });

  it("CONVERSA: «SIM» com o parceiro isento e a proposta «58 € + IVA» → à equipa, sem gravar o sim", () => {
    const d = decidirOSimAPropostaClyon(
      "SIM",
      base({ reserva: { tipo: "reserva", providerId: 41, profissional: "Recolhas Gaivota" }, parceiroIsento: true }),
    );
    expect(d.tipo).toBe("equipa");
    if (d.tipo !== "equipa") return;
    expect(d.registarOSim).toBe(false);
    expect(d.motivo).toBe(
      "Disse SIM à proposta CLYON #717 — Recolhas Gaivota é isento de IVA e a proposta foi com IVA («58 € + IVA»): acertar o valor com o cliente",
    );
    expect(d.mensagem).toBe(SIM_COM_VALOR_POR_CONFIRMAR);
  });

  it("CONVERSA: «sim» com o acordado diferente da proposta → à equipa", () => {
    const atribuida = { negociacaoId: 9001, providerId: 41, profissional: "Recolhas Gaivota", valorAcordado: 65 };
    const d = decidirOSimAPropostaClyon("sim", base({ atribuida }));
    expect(d.tipo).toBe("equipa");
    if (d.tipo === "equipa") expect(d.motivo).toContain("a proposta foi de 58 € + IVA e o acordado com Recolhas Gaivota é 65 €");
  });

  it("CONVERSA: «ok» sozinho → à equipa («confirmar se aceita»), sem gravar nada", () => {
    const d = decidirOSimAPropostaClyon("ok", base({ reserva: { tipo: "reserva", providerId: 41, profissional: null } }));
    expect(d).toMatchObject({ tipo: "equipa", registarOSim: false, motivo: "Respondeu «ok» à proposta CLYON #717 — confirmar se aceita" });
  });

  it("sem proposta enviada, ou já aceite, segue o caminho de sempre", () => {
    expect(decidirOSimAPropostaClyon("SIM", base({ propostaEnviada: false }))).toEqual({ tipo: "seguir" });
    expect(decidirOSimAPropostaClyon("SIM", base({ precoAceite: true }))).toEqual({ tipo: "seguir" });
    expect(decidirOSimAPropostaClyon("obrigado", base())).toEqual({ tipo: "seguir" });
  });

  it("no cérebro, o SIM lê-se ANTES do obrigado, no bloco dos Trabalhos CLYON", () => {
    const NEG = semNotas(ler("src/lib/whatsapp-negociacao.ts"));
    const i = NEG.indexOf("const doTrabalhoClyon = await pedidoClyonActivoDoTelefone(telefone);");
    expect(i).toBeGreaterThan(-1);
    const bloco = NEG.slice(i, i + 1500);
    const simI = bloco.indexOf("responderAoSimDaPropostaClyon(telefone, doTrabalhoClyon, conteudo.texto)");
    expect(simI).toBeGreaterThan(-1);
    expect(simI).toBeLessThan(bloco.indexOf("if (eSoUmObrigado(conteudo.texto)) return;"));
  });

  it("a base atribui pelo caminho da d130 (depoisDoSimDoCliente) e grava o sim pela versão enviada", () => {
    const B = semNotas(ler("src/lib/sim-a-proposta-clyon-na-base.ts"));
    expect(B).toContain("sim.depoisDoSimDoCliente(pedidoId,");
    expect(B).toContain("aceitarPrecoClyon(pedidoId, versao)");
    expect(B).toContain("decidirOSimAPropostaClyon(texto, estado, { umEOpcao })");
  });
});

describe("d194 · 2. a adjudicação sai sozinha a seguir ao SIM", () => {
  it("o texto é o do botão (mensagemDeAdjudicacao) — a base não escreve outro", () => {
    const B = semNotas(ler("src/lib/sim-a-proposta-clyon-na-base.ts"));
    expect(B).toContain("mensagemDeAdjudicacao(");
    expect(B).toContain("prepararAdjudicacao(a.negociacaoId, { comLink: true, por: null, site })");
    // O link marcado e nunca os dados do dono (d15).
    expect(B).toContain("formas: { comDadosDoDono: false, referencias: [], link: preparada.link, novoModelo: preparada.novoModelo }");
    expect(B).not.toMatch(/Obrigado pela confirma/);
  });

  it("sai como resposta da conversa (enviarTextoWhatsApp), não pelas rotinas, e só depois fica no histórico", () => {
    const NEG = semNotas(ler("src/lib/whatsapp-negociacao.ts"));
    const i = NEG.indexOf("async function responderAoSimDaPropostaClyon(");
    expect(i).toBeGreaterThan(-1);
    const corpo = NEG.slice(i, NEG.indexOf("async function cumprirADecisaoNoPedidoEmCurso("));
    const envio = corpo.indexOf("enviarTextoWhatsApp(telefone, r.texto)");
    expect(envio).toBeGreaterThan(-1);
    expect(corpo.indexOf("sim.HISTORICO_DO_SIM.adjudicacao }")).toBeGreaterThan(envio);
    expect(corpo).not.toMatch(/enviarAvisoWhatsApp|mensagemAutomatica|umaPorDia/);
    // Não saiu → à equipa, nunca em silêncio.
    expect(corpo).toContain("interromperNumeroWhatsApp(");
    expect(HISTORICO_DO_SIM.adjudicacao).toContain("O botão fica para reenviar à mão");
  });

  it("a preparação no servidor diz o mesmo que a rota do botão (o modelo de 15-11, o link, os dados do dono)", () => {
    const P = ler("src/lib/preparar-adjudicacao.ts");
    const R = ler("src/app/api/admin/negociacoes/adjudicacao/route.ts");
    for (const linha of [
      "const noNovoModelo = acesso.ok && acesso.trabalho.novoModelo;",
      "oQueOClienteVeDoParceiro(acesso.trabalho)",
      'visto.perfilFiscal.regimeParaAConta === "isento" ? { isento: true } : {}',
      "visto.faturaUnica ? { faturaUnica: true } : {}",
      "base: lerBase(n.baseDoPreco),",
      "acesso.trabalho.porHora && !acesso.trabalho.porHora.horasConfirmadas",
      "link = noNovoModelo ? gerado : linkParaPagar(gerado);",
    ]) {
      expect(P, linha).toContain(linha);
      expect(R, linha).toContain(linha);
    }
    // A conta antes do link (um link novo mata o anterior).
    expect(P.indexOf("ADJUDICACAO_SEM_CONTA_NO_NOVO_MODELO }")).toBeLessThan(P.indexOf("await linkParaQuemFechou("));
  });

  it("o valor na adjudicação da Vitória é o mesmo da conta em degraus do cartão (com e sem fatura)", () => {
    for (const t of [
      { valorFixo: 58, taxa: 0.15, precoAoCliente: null },
      { valorFixo: 280, taxa: 0.1, precoAoCliente: null },
      { valorFixo: 120, taxa: 0.2, precoAoCliente: 150 },
      { valorFixo: 90, taxa: null, precoAoCliente: 110 },
    ]) {
      for (const semFactura of [false, true]) {
        const c = contaDoTrabalhoClyon(t, null, semFactura);
        const v = valorDaAdjudicacaoClyon(t, semFactura);
        expect(v, JSON.stringify({ t, semFactura })).toEqual(c ? { semIva: c.semIva, total: c.total } : null);
      }
    }
  });

  it("EXEMPLO: a mensagem que o cliente recebe a seguir ao SIM (modelo de 15-11)", () => {
    const texto = mensagemDeAdjudicacao(
      {
        cliente: "Gaspar Moura",
        servico: "mudanca",
        localidade: "Almada",
        quando: null,
        empresa: "Recolhas Gaivota",
        responsavel: "Teófilo",
        telefoneDaEmpresa: "910000000",
        formas: {
          comDadosDoDono: false,
          referencias: [],
          link: "https://clyon.pt/pedido/exemplo",
          novoModelo: { total: 71.34, semIva: 58, formas: ["transferencia", "mbway"] },
        },
      },
      new Date("2026-12-02T12:00:00Z"),
    );
    expect(texto).toContain("Olá, Gaspar! Obrigado pela confirmação.");
    expect(texto).toContain("O trabalho fica a cargo da empresa Recolhas Gaivota.");
    expect(texto).toContain("Paga diretamente à empresa Recolhas Gaivota");
  });
});

describe("d194 · 3. a pergunta repetida sai por outras palavras, e só à segunda vai à equipa", () => {
  const out = (texto: string) => ({ direccao: "out", texto });

  it("cada pergunta por outras palavras é lida como do mesmo passo (a resposta cai no sítio certo)", () => {
    const casos: Array<[PassoDaRecolha, string]> = [
      ["codigoPostal", "E o código postal?"],
      ["codigoPostal", "E a localidade?"],
      ["codigoPostal", "E o código postal, com a localidade?"],
      ["codigoPostalDestino", "E o código postal do destino?"],
      ["morada", "Qual é a morada?"],
      ["moradaDestino", "Para onde é a mudança?"],
      ["andar", "Em que andar fica?"],
      ["andarDestino", "No destino, em que andar fica?"],
      ["elevador", "Tem elevador?"],
      ["elevadorDestino", "No destino há elevador?"],
      ["estacionamento", "A carrinha consegue parar à porta?"],
      ["nome", "Com quem estou a falar?"],
      ["quando", "Para quando precisa?"],
    ];
    for (const [passo, original] of casos) {
      expect(passoDaPergunta(original), original).toBe(passo);
      const outra = outraFormaDaPergunta(passo, original);
      expect(outra, passo).not.toBeNull();
      expect(passoDaPergunta(outra as string), `${passo}: ${outra}`).toBe(passo);
    }
  });

  it("CONVERSA #718: «E o código postal?» → ele responde outra coisa → sai por outras palavras, não «já passei à equipa»", () => {
    const fio = [out("Qual é a morada? Preciso da rua e do número da porta."), out("E o código postal?")];
    const r = oQueFazerAoRepetir("E o código postal?", fio, passoDaPergunta);
    expect(r).toEqual({ tipo: "reformular", texto: "Para eu situar a morada, falta só o código postal (por exemplo, 2840-123). Qual é?" });
    if (r.tipo === "reformular") expect(r.texto).not.toBe(PASSEI_A_EQUIPA);
  });

  it("CONVERSA: a seguir à pergunta por outras palavras, a mesma outra vez → aí sim, à equipa", () => {
    const outra = outraFormaDaPergunta("codigoPostal", "E o código postal?") as string;
    const fio = [out("E o código postal?"), out(outra)];
    expect(oQueFazerAoRepetir("E o código postal?", fio, passoDaPergunta)).toEqual({ tipo: "equipa" });
    expect(oQueFazerAoRepetir(outra, fio, passoDaPergunta)).toEqual({ tipo: "equipa" });
    // A pergunta seguinte (outro passo) segue normalmente.
    expect(oQueFazerAoRepetir("Em que andar fica?", fio, passoDaPergunta)).toEqual({ tipo: "seguir" });
  });

  it("fora das perguntas da recolha fica como estava: o resumo repetido vai à equipa; a cortesia cala-se", () => {
    const resumo = "Serviço: recolha de móveis\nMorada: Rua das Gaivotas 9, Almada\n\nConfirme, por favor: responda SIM e fica registado.";
    expect(oQueFazerAoRepetir(resumo, [out(resumo)], passoDaPergunta)).toEqual({ tipo: "equipa" });
    expect(oQueFazerAoRepetir("De nada. Qualquer coisa, é só dizer.", [out("De nada. Qualquer coisa, é só dizer.")], passoDaPergunta)).toEqual({
      tipo: "calar",
    });
    expect(oQueFazerAoRepetir("Qual é a morada?", [out("E o código postal?")], passoDaPergunta)).toEqual({ tipo: "seguir" });
  });

  it("o que ele disse depois da pergunta fica nas notas do rascunho (uma vez, sem o que já se sabe)", () => {
    const fio = [
      { direccao: "out", texto: "E o código postal?" },
      { direccao: "in", texto: "É o prédio amarelo ao lado da farmácia" },
      { direccao: "in", texto: "Almada" },
    ];
    const ditas = oQueEleDisseDepoisDaUltima(fio);
    expect(ditas).toEqual(["É o prédio amarelo ao lado da farmácia", "Almada"]);
    const dados: Record<string, unknown> = { city: "Almada", address: "Rua das Gaivotas 9" };
    expect(guardarOQueEleDisse(dados, ditas)).toBe(true);
    expect(dados.notas).toEqual(["É o prédio amarelo ao lado da farmácia"]);
    expect(guardarOQueEleDisse(dados, ditas)).toBe(false);
  });

  it("na porta do envio, a reformulação guarda o que ele disse e segue com a Vitória (sem interromper)", () => {
    const CLOUD = semNotas(ler("src/lib/whatsapp-cloud.ts"));
    const i = CLOUD.indexOf('if (repeticao.tipo === "reformular")');
    expect(i).toBeGreaterThan(-1);
    const bloco = CLOUD.slice(i, CLOUD.indexOf('if (repeticao.tipo === "equipa")'));
    expect(bloco).toContain("d73.guardarOQueEleDisse(recolha.dados, disse)");
    expect(bloco).toContain("enviarTextoPorCanal(para, repeticao.texto, { semLinguaErrada: true })");
    expect(bloco).not.toContain("interromperNumeroWhatsApp");
  });
});

describe("d194 · 4. duas moradas são uma mudança", () => {
  it("CONVERSA #717: «recolha de móveis» com morada de recolha e morada de entrega → mudança", () => {
    expect(
      servicoPorPalavras(
        "Boa tarde, preciso de uma recolha de móveis.\nMorada de recolha: Rua das Gaivotas 9, Almada\nMorada de entrega: Avenida dos Lírios 4, Seixal",
      ),
    ).toBe("mudanca");
  });

  it("«de … para …» com duas moradas, e «Recolha: … / Entrega: …», também", () => {
    expect(servicoPorPalavras("Levar um sofá e uma cama da Rua das Gaivotas 9 para a Avenida dos Lírios 4")).toBe("mudanca");
    expect(servicoPorPalavras("Recolha: Rua das Gaivotas 9, Almada\nEntrega: Rua do Sol 12, Seixal")).toBe("mudanca");
    expect(servicoPorPalavras("Uns móveis do 2800-123 para o 2840-456")).toBe("mudanca");
    expect(servicoPorPalavras("morada de entrega: Rua do Sol 12; morada de recolha: Rua das Gaivotas 9")).toBe("mudanca");
  });

  it("uma morada só continua a ser uma recolha; um dia não é uma morada", () => {
    expect(servicoPorPalavras("Recolha de um sofá na Rua das Gaivotas 9, Almada")).not.toBe("mudanca");
    expect(servicoPorPalavras("Morada de recolha: Rua das Gaivotas 9. Tenho um sofá e um colchão")).not.toBe("mudanca");
    expect(servicoPorPalavras("Recolha de um sofá, pode ser de quinta para sexta")).not.toBe("mudanca");
  });
});
