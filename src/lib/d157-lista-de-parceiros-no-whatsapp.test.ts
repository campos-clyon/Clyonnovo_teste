import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REGRAS_DAS_MUDANCAS, congelarTarifa, type TarifaDasMudancas } from "./conta-da-mudanca";
import { precoComTaxaAoCliente, modeloDoCartao, type CandidatoDaMudanca } from "./lista-de-parceiros-da-mudanca";
import {
  escolhaNaListaDosParceiros,
  ficouComOParceiro,
  linhaDoParceiro,
  linhaDosKm,
  listaValida,
  mensagemDaListaDosParceiros,
  MAXIMO_NA_LISTA_DO_WHATSAPP,
  ordenarALista,
  pedidoDaMensagemDaLista,
  renumerar,
  validaAteDaLista,
  type LinhaDaListaDosParceiros,
} from "./lista-de-parceiros-no-whatsapp";
import { lerOsCartoes } from "./propostas-em-cartoes";
import { lerAListaDasPropostas } from "./a-escolha-e-a-desistencia";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { correrOsEscolhidosSemResposta, VIA_DA_LISTA_NO_WHATSAPP, type DependenciasDaRotina, type PedidoComEscolhidos } from "./escolhidos-sem-resposta";
import { instanteEmLisboa } from "./hora-de-lisboa";
import { escolherDaLista, prepararAListaDoPedido, type ListaGravada } from "./lista-de-parceiros-no-whatsapp-na-base";

/*
 * d157 (CEO e dono, 29-11-2026) — as mudanças registadas no backoffice com a
 * lista de parceiros pelo WhatsApp: a mensagem em cartões, a ordem, a resposta
 * que congela a tarifa da lista ENVIADA, o link da página, a validade, e o
 * escolhido que não confirma em 3 h a passar à Mesa. Os nomes são inventados.
 */

const raiz = join(__dirname, "..", "..");
const ler = (f: string) => readFileSync(join(raiz, f), "utf8");

// Uma terça-feira às 11h de Lisboa, no modelo de 15-11 (o regime do parceiro conta).
const AGORA = instanteEmLisboa("2026-12-01T11:00:00") as Date;

const BASE: TarifaDasMudancas = {
  precoHora2: 45,
  precoHora3: 65,
  minimoHoras: 3,
  precoKm: 0.5,
  kmMinimo: 20,
  kmMaximo: 100,
  caixa: 2,
  cartaoMetro: null,
  filmeRolo: 8,
  plasticoBolhaRolo: null,
  aparecerNaLista: true,
};

function candidato(id: number, nome: string, tarifa: Partial<TarifaDasMudancas>, mais: Partial<CandidatoDaMudanca> = {}) {
  return {
    id,
    nome,
    isActive: true,
    estado: "aprovado",
    categorias: ["mudancas"],
    raioKm: 60,
    emiteFatura: true,
    emiteGuiaTransporte: false,
    guiaVerificadaEm: null,
    contaDeTeste: false,
    verificado: true,
    notaMedia: null,
    avaliacoes: 0,
    regimeIva: "normal",
    regimeIvaConfirmadoEm: "2026-11-16T10:00:00Z",
    ...mais,
    tarifa: { ...BASE, ...tarifa },
    tarifaGravadaEm: "2026-11-20T10:00:00Z",
  } as CandidatoDaMudanca & { tarifa: TarifaDasMudancas; tarifaGravadaEm: string };
}

const NORMAL = candidato(11, "Tiago Exemplo Mudanças", {});
const ISENTO = candidato(12, "mudanças fictícias", { precoHora2: 40, precoHora3: 58, minimoHoras: 4 }, { regimeIva: "isento" });
const SEM_TRES = candidato(13, "Transportes Inventados", { precoHora2: 50, precoHora3: null, precoKm: 0.8, kmMinimo: 0 });

const linhaDe = (c: ReturnType<typeof candidato>) => linhaDoParceiro({ candidato: c, id: `id-${c.id}`, assinatura: `ass-${c.id}` }, AGORA);
const LINHAS = ordenarALista([linhaDe(NORMAL), linhaDe(SEM_TRES), linhaDe(ISENTO)]);
const LINK = "https://clyon.pt/pedido/parceiros/TokenDeExemploComMaisDeVinteCaracteres";
const MENSAGEM = mensagemDaListaDosParceiros({ pedidoId: 704, nomeDoCliente: "Rui Exemplo", linhas: LINHAS, enviadaEm: AGORA, link: LINK });

const comIva = (c: ReturnType<typeof candidato>, cent: number) =>
  precoComTaxaAoCliente(cent, congelarTarifa(c.tarifa, REGRAS_DAS_MUDANCAS, AGORA).regras, modeloDoCartao(c, AGORA)).comIvaCent;

describe("d157 — a mensagem com 3 parceiros (um isento, um normal, um sem preço de 3 pessoas)", () => {
  it("sai em cartões, pelo preço da hora com 2 pessoas com IVA (o isento paga só o IVA da taxa)", () => {
    expect(LINHAS.map((l) => l.nome)).toEqual(["mudanças fictícias", "Tiago Exemplo Mudanças", "Transportes Inventados"]);
    // O isento: só o IVA da taxa da plataforma entra no preço.
    expect(LINHAS[0].hora2ComIvaCent).toBe(comIva(ISENTO, 4000));
    expect(LINHAS[0].hora2ComIvaCent).toBe(4092);
    expect(LINHAS[0].isento).toBe(true);
    // O normal (d157b): 45 €/h → 55,35 com IVA, o mesmo do «desde» (um só arredondamento); 65 → 79,95.
    expect(LINHAS[1].hora2ComIvaCent).toBe(comIva(NORMAL, 4500));
    expect(LINHAS[1].hora2ComIvaCent).toBe(5535);
    expect(LINHAS[1].hora3ComIvaCent).toBe(7995);
    expect(LINHAS[2].hora3ComIvaCent).toBeNull();
  });

  it("o texto é o do modelo do dono", () => {
    expect(MENSAGEM).toBe(
      [
        "Olá, Rui! 👋",
        "Para a sua mudança (*#704*), estes",
        "parceiros da sua zona têm preço à hora,",
        "*IVA incluído*:",
        "",
        "1️⃣ *Mudanças Fictícias*",
        "      2 pessoas: *40,92 €/h*",
        `      3 pessoas: *${(comIva(ISENTO, 5800) / 100).toFixed(2).replace(".", ",")} €/h*`,
        "      mínimo 4 horas",
        "      inclui *20 km* · depois *0,51 €/km*",
        "",
        "2️⃣ *Tiago Exemplo Mudanças*",
        "      2 pessoas: *55,35 €/h*",
        "      3 pessoas: *79,95 €/h*",
        "      mínimo 3 horas",
        "      inclui *20 km* · depois *0,62 €/km*",
        "",
        "3️⃣ *Transportes Inventados*",
        "      2 pessoas: *61,50 €/h*",
        "      mínimo 3 horas",
        "      deslocação *0,98 €/km*",
        "",
        "👉 Responda com o número do parceiro.",
        "⏱️ Paga as horas reais do dia, ao parceiro, no fim.",
        "⏳ Válido até sexta, 04/12.",
        `📋 Veja tudo e escolha aqui: ${LINK}`,
      ].join("\n"),
    );
  });

  it("sem preço de 3 pessoas, só a linha das 2; numa casa só de 3, só a das 3 (e quem não faz com 3 sai)", () => {
    const bloco = MENSAGEM.slice(MENSAGEM.indexOf("3️⃣"), MENSAGEM.indexOf("👉"));
    expect(bloco).toContain("2 pessoas:");
    expect(bloco).not.toContain("3 pessoas:");
    const soTres = ordenarALista([linhaDe(NORMAL), linhaDe(SEM_TRES)], true);
    expect(soTres.map((l) => l.providerId)).toEqual([11]);
    const m = mensagemDaListaDosParceiros({ pedidoId: 9, linhas: soTres, soComTres: true, enviadaEm: AGORA, link: LINK });
    expect(m).not.toContain("2 pessoas:");
    expect(m).toContain("3 pessoas: *79,95 €/h*");
    expect(m).toContain("Para a sua mudança (*#9*), este\nparceiro da sua zona tem preço à hora,");
  });

  it("nunca «sem IVA» sozinho, nem «no próprio dia», entulho ou «profissional»", () => {
    expect(MENSAGEM).not.toMatch(/sem IVA|próprio dia|entulho|profissional/i);
  });

  it("sai nas 4 línguas pelas traduções fixas", () => {
    for (const lingua of ["en", "fr", "es"] as const) {
      const t = traducaoFixa(MENSAGEM, lingua);
      expect(t, lingua).not.toBeNull();
      expect(pedidoDaMensagemDaLista(t), lingua).toBe(704);
      expect(t, lingua).toContain(LINK);
    }
    expect(traducaoFixa(ficouComOParceiro("Tiago Exemplo Mudanças"), "en")).toBe(
      "You've chosen the partner Tiago Exemplo Mudanças. They will confirm the day with you shortly.",
    );
  });

  it("não se confunde com a lista das propostas (d152)", () => {
    expect(lerOsCartoes(MENSAGEM)).toBeNull();
    expect(lerAListaDasPropostas(MENSAGEM)).toBeNull();
    expect(pedidoDaMensagemDaLista(MENSAGEM)).toBe(704);
  });
});

describe("d157 + d158 — a linha dos km", () => {
  it("com km incluídos, sem km incluídos, e sem preço do km (a linha não sai)", () => {
    expect(linhaDosKm({ kmComIvaCent: 62, kmIncluidos: 20 })).toBe("inclui *20 km* · depois *0,62 €/km*");
    expect(linhaDosKm({ kmComIvaCent: 98, kmIncluidos: 0 })).toBe("deslocação *0,98 €/km*");
    expect(linhaDosKm({ kmComIvaCent: null, kmIncluidos: 20 })).toBeNull();
    const semKm = linhaDe(candidato(14, "Mudanças Sem Km", { precoKm: 0 }));
    expect(semKm.kmComIvaCent).toBeNull();
    const m = mensagemDaListaDosParceiros({ pedidoId: 5, linhas: ordenarALista([semKm]), enviadaEm: AGORA, link: LINK });
    expect(m).not.toMatch(/inclui \*|deslocação \*/);
  });
});

describe("d157 — a ordem", () => {
  it("pelo preço da hora com 2 pessoas (com IVA); no empate, quem gravou a tarifa primeiro; até 7", () => {
    const a = { ...linhaDe(candidato(21, "Empate Mais Recente", {})), tarifaGravadaEm: "2026-11-25T10:00:00Z" };
    const b = { ...linhaDe(candidato(22, "Empate Mais Antigo", {})), tarifaGravadaEm: "2026-11-02T10:00:00Z" };
    expect(ordenarALista([a, b]).map((l) => l.nome)).toEqual(["Empate Mais Antigo", "Empate Mais Recente"]);
    const muitos = Array.from({ length: 9 }, (_, i) => linhaDe(candidato(30 + i, `Parceiro ${i}`, { precoHora2: 60 - i })));
    const sete = ordenarALista(muitos);
    expect(sete).toHaveLength(MAXIMO_NA_LISTA_DO_WHATSAPP);
    expect(sete[0].nome).toBe("Parceiro 8");
    expect(sete.map((l) => l.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(renumerar(sete.slice(1)).map((l) => l.n)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe("d157 — a resposta do cliente", () => {
  it("o número (ou a tecla, ou o ordinal) e o nome", () => {
    expect(escolhaNaListaDosParceiros("2", LINHAS)).toMatchObject({ tipo: "linha", linha: { n: 2 } });
    expect(escolhaNaListaDosParceiros("2️⃣", LINHAS)).toMatchObject({ tipo: "linha", linha: { n: 2 } });
    expect(escolhaNaListaDosParceiros("a segunda", LINHAS)).toMatchObject({ tipo: "linha", linha: { n: 2 } });
    expect(escolhaNaListaDosParceiros("Quero o Tiago", LINHAS)).toMatchObject({ tipo: "linha", linha: { providerId: 11 } });
    expect(escolhaNaListaDosParceiros("transportes inventados", LINHAS)).toMatchObject({ tipo: "linha", linha: { providerId: 13 } });
    expect(escolhaNaListaDosParceiros("9", LINHAS)).toEqual({ tipo: "fora", numero: 9 });
    expect(escolhaNaListaDosParceiros("Qual é o mais rápido?", LINHAS)).toEqual({ tipo: "nada" });
  });

  it("a resposta depois da escolha é curta, sem preços", () => {
    expect(ficouComOParceiro("l exemplo")).toBe("Ficou com o parceiro L Exemplo. Ele confirma o dia consigo em breve.");
  });
});

describe("d157 — a validade do link é a do «⏳ Válido até …»", () => {
  it("vale até ao fim desse dia, em Lisboa; depois já não", () => {
    const ate = validaAteDaLista(AGORA);
    expect(ate.toISOString()).toBe((instanteEmLisboa("2026-12-04T23:59:59") as Date).toISOString());
    expect(listaValida(ate, instanteEmLisboa("2026-12-04T23:00:00") as Date)).toBe(true);
    expect(listaValida(ate, instanteEmLisboa("2026-12-05T00:00:30") as Date)).toBe(false);
  });

  it("a página diz «Esta lista já não está válida — fale connosco», com o WhatsApp da CLYON", () => {
    const pagina = ler("src/app/pedido/parceiros/[token]/page.tsx");
    expect(pagina).toMatch(/!listaValida\(lista\.validaAte\)\)\s*\{\s*return <Aviso[^>]*LISTA_JA_NAO_ESTA_VALIDA[^>]*comWhatsApp/);
    expect(pagina).toContain("BUSINESS_PHONE");
    expect(pagina).toMatch(/robots: \{ index: false, follow: false \}/);
  });
});

/* ── A escolha na base: congela a tarifa da lista ENVIADA ─────────────── */

process.env.JWT_SECRET ??= "segredo-de-teste-da-d157";

const db = vi.hoisted(() => ({
  updates: [] as unknown[][],
  pedido: null as Record<string, unknown> | null,
  negociacoes: [] as Array<Record<string, unknown>>,
  candidatos: vi.fn(),
}));
const envio = vi.hoisted(() => ({ chamadas: [] as unknown[][] }));

vi.mock("./db", () => ({
  getPool: async () => ({
    execute: async (sql: string, args: unknown[]) => {
      if (/^UPDATE listasDosParceirosNoWhatsApp/.test(sql.trim())) {
        db.updates.push(args);
        return [{ affectedRows: 1 }, null];
      }
      return [[], null];
    },
  }),
  getSimulatorOrderById: async () => db.pedido,
  negociacoesDoPedido: async () => db.negociacoes,
  appendOrderHistory: async () => undefined,
  candidatosDaListaDasMudancas: (...a: unknown[]) => db.candidatos(...a),
  listaDeParceirosNasMudancasLigada: async () => true,
  matarNegociacoesDoPedido: async () => 0,
  mensagensDoNumeroWhatsApp: async () => [],
}));
vi.mock("./mudanca-com-parceiros-escolhidos", async (original) => ({
  ...(await original<typeof import("./mudanca-com-parceiros-escolhidos")>()),
  enviarAosEscolhidos: async (...a: unknown[]) => {
    envio.chamadas.push(a);
    // Como a distribuição: a negociação do escolhido nasce com a tarifa congelada.
    const escolhido = (a[1] as { escolhidos: Array<{ providerId: number }> }).escolhidos[0];
    db.negociacoes.push({ providerId: escolhido.providerId, estado: "aberta", tarifaCongeladaJson: "{}" });
  },
}));

describe("d157 — escolher congela a tarifa da linha que o cliente viu", () => {
  beforeEach(() => {
    db.updates = [];
    db.negociacoes = [];
    db.pedido = { id: 704, serviceType: "mudanca", status: "sem_assistente", contactPhone: "912345678", rawOrderJson: "{}", formaDePagamento: "na_plataforma" };
    envio.chamadas = [];
    db.candidatos.mockReset();
  });

  const gravada = (): ListaGravada => ({
    id: 3,
    pedidoId: 704,
    telefone: "912345678",
    enviadaEm: AGORA.toISOString(),
    validaAte: validaAteDaLista(AGORA).toISOString(),
    origem: "clyon",
    operador: "Equipa",
    soComTres: false,
    linhas: LINHAS as LinhaDaListaDosParceiros[],
    contexto: {
      pedidoDaLista: {
        origem: { lat: 38.7, lng: -9.1, morada: null, cidade: "Lisboa" },
        destino: { lat: 38.6, lng: -9.0, morada: null, cidade: "Seixal" },
        tipologia: "T2",
        desmontagem: false,
        pessoas: 2,
        pessoasPedidas: 2,
        soComTres: false,
        embalamento: false,
        data: null,
        formaDePagamento: "na_plataforma",
      },
      kmPercurso: 22,
      horas: [6.5, 9],
      origemPonto: { lat: 38.7, lng: -9.1 },
      zonaPonto: { lat: 38.7, lng: -9.1 },
      destinoPonto: { lat: 38.6, lng: -9.0 },
      cartoes: [],
    },
    escolhidaN: null,
    escolhidaProviderId: null,
    escolhidaPor: null,
    haSegundos: 60,
  });

  it("«2» congela a tarifa do 2.º DA LISTA ENVIADA, mesmo que o parceiro tenha mudado o preço depois", async () => {
    // O parceiro mudou o preço na conta depois de a lista sair: a lista não é refeita.
    db.candidatos.mockResolvedValue([candidato(11, "Tiago Exemplo Mudanças", { precoHora2: 99, precoHora3: 120 })]);
    const r = await escolherDaLista(gravada(), 2, "whatsapp", AGORA);
    expect(r).toEqual({ ok: true, nome: NORMAL.nome, pedidoId: 704 });
    expect(db.candidatos).not.toHaveBeenCalled();
    const [, escolha, , prova] = envio.chamadas[0] as [unknown, { escolhidos: Array<{ providerId: number; tarifa: TarifaDasMudancas }> }, Date, Record<string, unknown>];
    expect(escolha.escolhidos).toHaveLength(1);
    expect(escolha.escolhidos[0].providerId).toBe(11);
    expect(escolha.escolhidos[0].tarifa.precoHora2).toBe(45);
    expect(escolha.escolhidos[0].tarifa).toEqual(LINHAS[1].tarifa);
    expect(prova).toMatchObject({ via: VIA_DA_LISTA_NO_WHATSAPP, listaId: 3, n: 2, assinatura: "ass-11" });
    expect(db.updates[0]).toEqual([2, 11, "whatsapp", 3]);
  });

  it("escolher pela página faz o mesmo que responder «n»", async () => {
    await escolherDaLista(gravada(), 2, "whatsapp", AGORA);
    await escolherDaLista(gravada(), 2, "pagina", AGORA);
    const [a, b] = envio.chamadas as Array<[unknown, { escolhidos: unknown[] }, Date, Record<string, unknown>]>;
    expect(b[1].escolhidos).toEqual(a[1].escolhidos);
    expect(b[3]).toEqual(a[3]);
    const rota = ler("src/app/api/pedido/parceiros/[token]/route.ts");
    expect(rota).toMatch(/escolherDaLista\(lista, n, "pagina"\)/);
    expect(rota).toMatch(/limitarRotaPublica/);
  });

  it("o link expirado não escolhe nada", async () => {
    const r = await escolherDaLista(gravada(), 2, "pagina", instanteEmLisboa("2026-12-05T09:00:00") as Date);
    expect(r).toMatchObject({ ok: false, porque: "expirada" });
    expect(envio.chamadas).toHaveLength(0);
  });

  it("uma lista já escolhida não manda outro pedido", async () => {
    const r = await escolherDaLista({ ...gravada(), escolhidaN: 1, escolhidaProviderId: 12 }, 2, "whatsapp", AGORA);
    expect(r).toMatchObject({ ok: false, porque: "ja_escolhida" });
    expect(envio.chamadas).toHaveLength(0);
  });

  it("sem parceiros na zona, a opção não aparece — e diz porquê", async () => {
    db.pedido = { ...db.pedido, rawOrderJson: JSON.stringify({ address: { lat: 38.7, lng: -9.1, city: "Lisboa" }, destinationAddress: { lat: 38.6, lng: -9.0, city: "Seixal" } }) };
    db.candidatos.mockResolvedValue([]);
    const p = await prepararAListaDoPedido(704, AGORA);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.porque).toMatch(/Não há nenhum parceiro na lista da zona da origem/);
    const ecra = ler("src/components/admin/ListaDeParceirosNaMesa.tsx");
    // Os botões de envio só existem dentro de `e.disponivel`.
    const semLista = ecra.indexOf("{e && !e.disponivel && !e.contratado && (");
    const comLista = ecra.indexOf("{e && e.disponivel && !e.contratado && (");
    expect(semLista).toBeGreaterThan(-1);
    expect(comLista).toBeGreaterThan(semLista);
    expect(ecra.slice(semLista, comLista)).not.toContain("Enviar lista ao cliente");
    expect(ecra.slice(comLista)).toContain("Enviar lista ao cliente");
    // Só em mudanças: no registo e na Mesa.
    expect(ler("src/components/admin/RegistarPedido.tsx")).toMatch(/servico === "mudanca" && !emEdicao && <ListaDeParceirosNaMesa/);
    expect(ler("src/components/admin/AdminNegociacoesPanel.tsx")).toMatch(/p\.serviceType === "mudanca" && !trabalhoFechado\(p\.negociacoes\) && \(\s*<ListaDeParceirosNaMesa/);
  });
});

describe("d157 — o escolhido que não confirma em 3 h passa à Mesa", () => {
  it("a conversa vai à equipa; o cliente não recebe o aviso das três saídas", async () => {
    const pedido: PedidoComEscolhidos = {
      id: 704,
      status: "sem_assistente",
      contactName: "Cliente Exemplo",
      contactPhone: "912345678",
      contactEmail: null,
      procurarMais: false,
      jaAvisado: false,
      via: VIA_DA_LISTA_NO_WHATSAPP,
      negociacoes: [{ estado: "aberta", propostasJson: "[]", confirmadoEm: null, escolhidoPeloCliente: 1, prazoRespostaEm: "2026-12-01T09:00:00Z", profissionalNome: "Tiago Exemplo Mudanças" }],
    };
    const passou: number[] = [];
    const linhas: string[] = [];
    const canal = vi.fn(async () => true);
    const deps: DependenciasDaRotina = {
      ler: async () => [pedido],
      reservar: async () => true,
      ligacao: async () => "https://clyon.pt/x",
      whatsapp: canal,
      email: canal,
      app: canal,
      registar: async (_id, _m, l) => {
        linhas.push(l);
      },
      passarAEquipa: async (p) => {
        passou.push(p.id);
        return true;
      },
    };
    const r = await correrOsEscolhidosSemResposta(deps, AGORA);
    expect(passou).toEqual([704]);
    expect(canal).not.toHaveBeenCalled();
    expect(r.avisados).toEqual([704]);
    expect(linhas[0]).toMatch(/Tiago Exemplo Mudanças não confirmou em 3 horas.*Mandar escolher outro da lista/);
  });
});

describe("d157b — o que o escolhido lê depois de confirmar", () => {
  it("no caminho da lista: a equipa fecha a contratação; no simulador, o texto de sempre", async () => {
    const { textoDepoisDeConfirmar, CONFIRMADO_NA_LISTA } = await import("./escolhidos-sem-resposta-do-escolhido");
    expect(textoDepoisDeConfirmar(4500, 0.23, false, "normal", true)).toBe(
      "Confirmado. O cliente escolheu-o na lista; a equipa da CLYON fecha a contratação consigo em breve.",
    );
    expect(textoDepoisDeConfirmar(4500, 0.23, true, "normal", true)).toBe(CONFIRMADO_NA_LISTA);
    expect(textoDepoisDeConfirmar(4500, 0.23, false)).toMatch(/O cliente está a escolher — avisamos assim que decidir\.$/);
    const rota = ler("src/app/api/profissionais/negociacao/route.ts");
    expect(rota).toMatch(/viaDaEscolhaDoPedido\(linha\.pedidoId\)[^;]*=== "lista_no_whatsapp"/);
    expect(ler("src/app/api/profissionais/meus-pedidos/route.ts")).toMatch(/daLista: m\.via === "lista_no_whatsapp"/);
  });
});
