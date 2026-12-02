import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fontesDeUmaDescricao, lerFontes } from "./fontes-da-descricao";
import {
  PRAZO_DA_DESCRICAO,
  escreverADescricao,
  pensamentoDaDescricao,
  type PedidoParaADescricao,
  type RespostaDoModelo,
} from "./descricao-pelo-modelo";
import { guardarAsFotografiasVistas, type PedidoComDescricao } from "./descricao-do-pedido-na-base";
import { oQueORecomecoFaz } from "./recomecar-do-zero";
import { MODELO_ACTUAL } from "./modelo-do-gemini";

/**
 * d191 — O BOTÃO «ARRUMAR A DESCRIÇÃO», 02-12-2026 (ordem do CEO, aprovada
 * pelo dono). A análise: as fotografias voltavam a ser vistas a cada clique,
 * com frases diferentes, e a guarda travava a descrição como «inventada»; o
 * ecrã dizia «o modelo não respondeu» também quando a resposta fora travada;
 * e o aviso «as propostas acabam» aparecia mesmo sem propostas.
 *
 * O caso é inventado (o repositório é público).
 */

vi.mock("./saude-da-ia-na-base", () => ({
  anotarSaudeDaIa: async () => {},
  anotarRespostaTravada: async () => {},
  falhasDaIa: async () => [],
}));

/** Como responde cada chamada ao modelo, pela ordem; o que sobra repete a última. */
let respostas: Array<{ erro?: string; texto?: string; nunca?: boolean }> = [];
const chamados: Array<{ model: string; generationConfig: Record<string, unknown> }> = [];
vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel({ model, generationConfig }: { model: string; generationConfig: Record<string, unknown> }) {
      return {
        generateContent: async () => {
          chamados.push({ model, generationConfig });
          const r = respostas[Math.min(chamados.length - 1, respostas.length - 1)] ?? { erro: "sem resposta" };
          if (r.nunca) return new Promise(() => {});
          if (r.erro) throw new Error(r.erro);
          return { response: { text: () => r.texto ?? "" } };
        },
      };
    }
  },
}));

/** A base: só o que se grava das fontes. */
const gravadas: Array<{ id: number; descricao: string | undefined; fontes: string; antes: unknown }> = [];
vi.mock("./db", () => ({
  gravarDescricaoEFontes: async (id: number, descricao: string | undefined, fontes: string, antes?: unknown) => {
    gravadas.push({ id, descricao, fontes, antes });
    return true;
  },
}));

/** As fotografias: quantas vezes foram ao modelo de visão, e o que ele «viu». */
let vistasPeloModelo = 0;
vi.mock("./url-externo-seguro", () => ({
  buscarImagemExterna: async () => ({ buffer: Buffer.from("imagem"), mimeType: "image/jpeg" }),
}));
vi.mock("./whatsapp-imagem", () => ({
  verAImagem: async () => {
    vistasPeloModelo++;
    return `um sofá de três lugares (vista n.º ${vistasPeloModelo})`;
  },
}));

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const AGORA = new Date("2026-12-02T10:00:00Z");
const COM_TEMPO = 60_000;

const PEDIDO: PedidoParaADescricao = {
  serviceType: "recolha_moveis",
  city: "Lisboa",
  postalCode: "1100-000",
  floor: "2",
  hasElevator: "yes",
  parkingDistance: null,
  dataAgendada: null,
  fotos: 0,
};
const FONTES = fontesDeUmaDescricao("Recolha de 2 roupeiros e 1 cama");
const BOA: RespostaDoModelo = {
  paraLevar: ["2 roupeiros", "1 cama"],
  confirmarSeTambemVai: [],
  quando: "",
  estacionamento: "",
  notas: [],
  porConfirmar: [],
};

/** Corre a escrita com o relógio a andar, até ela acabar. */
async function escreverComRelogio(opcoes: Parameters<typeof escreverADescricao>[2]) {
  vi.useFakeTimers({ toFake: ["setTimeout", "Date"] });
  vi.setSystemTime(AGORA);
  let fim: Awaited<ReturnType<typeof escreverADescricao>> | null = null;
  const p = escreverADescricao(FONTES, PEDIDO, opcoes).then((r) => {
    fim = r;
  });
  for (let i = 0; i < 400 && fim == null; i++) {
    await new Promise((ok) => setImmediate(ok));
    await vi.advanceTimersByTimeAsync(1000);
  }
  await p;
  return fim as unknown as Awaited<ReturnType<typeof escreverADescricao>>;
}

describe("d191 — 1. as fotografias vêem-se uma vez, e ficam no pedido", () => {
  beforeEach(() => {
    gravadas.length = 0;
    vistasPeloModelo = 0;
  });

  const FOTOS = JSON.stringify([{ url: "https://armazem.exemplo/f1.jpg", type: "image/jpeg" }]);

  it("o primeiro clique vê-a e grava SÓ as fontes — nunca a descrição", async () => {
    const doBanco: PedidoComDescricao = { id: 9001, description: "Recolha de um sofá", fontesDaDescricao: null, filesJson: FOTOS };
    const f = await guardarAsFotografiasVistas(doBanco, FOTOS, AGORA);
    expect(vistasPeloModelo).toBe(1);
    expect(f.fotosVistas).toEqual(["https://armazem.exemplo/f1.jpg"]);
    expect(gravadas).toHaveLength(1);
    expect(gravadas[0].descricao).toBeUndefined();
    // Só grava se a descrição ainda for a que se leu.
    expect(gravadas[0].antes).toBe("Recolha de um sofá");
    expect(lerFontes(gravadas[0].fontes)?.visto.map((d) => d.t).join(" ")).toContain("um sofá de três lugares");
  });

  it("o segundo clique já não a manda ao modelo — e a frase é a mesma", async () => {
    // Outra fotografia (a primeira já está lembrada nesta instância).
    const OUTRA = JSON.stringify([{ url: "https://armazem.exemplo/f9.jpg", type: "image/jpeg" }]);
    const doBanco: PedidoComDescricao = { id: 9002, description: "Recolha de um sofá", fontesDaDescricao: null, filesJson: OUTRA };
    const primeira = await guardarAsFotografiasVistas(doBanco, OUTRA, AGORA);
    const depois: PedidoComDescricao = { ...doBanco, fontesDaDescricao: gravadas[0].fontes };
    const segunda = await guardarAsFotografiasVistas(depois, OUTRA, AGORA);
    expect(vistasPeloModelo).toBe(1);
    expect(segunda.visto).toEqual(primeira.visto);
    // Nada de novo: nem se volta a gravar.
    expect(gravadas).toHaveLength(1);
  });

  it("«*» (vistas na conversa) vale só para as da base; a que o formulário acrescentou vê-se", async () => {
    const fontes = { ...fontesDeUmaDescricao("Recolha de um sofá"), fotosVistas: ["*"] };
    const doBanco: PedidoComDescricao = {
      id: 9003,
      description: "Recolha de um sofá",
      fontesDaDescricao: JSON.stringify(fontes),
      filesJson: FOTOS,
    };
    const doFormulario = JSON.stringify([
      { url: "https://armazem.exemplo/f1.jpg", type: "image/jpeg" },
      { url: "https://armazem.exemplo/f2-nova.jpg", type: "image/jpeg" },
    ]);
    const f = await guardarAsFotografiasVistas(doBanco, doFormulario, AGORA);
    expect(f.fotosVistas).toEqual(["https://armazem.exemplo/f1.jpg", "https://armazem.exemplo/f2-nova.jpg"]);
    expect(vistasPeloModelo).toBe(1);
  });

  it("a rota usa-as, e quem grava é a função que não toca na descrição", () => {
    const ROTA = ler("src/app/api/admin/pedidos/arrumar-descricao/route.ts");
    expect(ROTA).toContain("await guardarAsFotografiasVistas(doBanco, doFormulario.filesJson, agora)");
    const BASE = ler("src/lib/descricao-do-pedido-na-base.ts");
    const i = BASE.indexOf("export async function guardarAsFotografiasVistas(");
    const corpo = BASE.slice(i, BASE.indexOf("\n}", i));
    expect(corpo).toContain('gravarDescricaoEFontes(doBanco.id, undefined, JSON.stringify(f), doBanco.description ?? "")');
    expect(corpo).not.toMatch(/recomecarDoZero|appendOrderHistory|comTextoDaEquipa/);
  });
});

describe("d191 — 2. menos pensamento, mais prazo no botão, e uma segunda curta depois do tempo esgotado", () => {
  const antes = { ...process.env };
  beforeEach(() => {
    chamados.length = 0;
    respostas = [];
    process.env.GEMINI_API_KEY = "chave-de-teste";
    delete process.env.WHATSAPP_GEMINI_MODEL;
    delete process.env.GEMINI_MODEL;
  });
  afterEach(() => {
    process.env = { ...antes };
    vi.useRealTimers();
  });

  it("na família 3, o pensamento vai ao «low»; nos outros não se manda nada", () => {
    expect(pensamentoDaDescricao("gemini-3.6-flash")).toEqual({ thinkingLevel: "low" });
    expect(pensamentoDaDescricao("gemini-2.0-flash-lite")).toBeNull();
  });

  it("a chamada leva o pensamento baixo", async () => {
    respostas = [{ texto: JSON.stringify(BOA) }];
    const r = await escreverADescricao(FONTES, PEDIDO, { modo: "sugestao", agora: AGORA });
    expect(r.ok).toBe(true);
    expect(chamados[0].model).toBe(MODELO_ACTUAL);
    expect(chamados[0].generationConfig.thinkingConfig).toEqual({ thinkingLevel: "low" });
  }, COM_TEMPO);

  it("os prazos: 30 s no botão, 20 s sozinha, 12 s a segunda", () => {
    expect(PRAZO_DA_DESCRICAO).toEqual({ botao: 30, sozinha: 20, segunda: 12 });
  });

  it("no botão: o tempo esgotou-se, há uma segunda curta — e se ela responde, vale", async () => {
    respostas = [{ nunca: true }, { texto: JSON.stringify(BOA) }];
    const r = await escreverComRelogio({ modo: "sugestao", agora: AGORA });
    expect(r.ok).toBe(true);
    expect(chamados).toHaveLength(2);
  }, COM_TEMPO);

  it("no botão: duas vezes sem resposta — fica-se por aí, e diz-se que demorou", async () => {
    respostas = [{ nunca: true }];
    const r = await escreverComRelogio({ modo: "sugestao", agora: AGORA });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.motivo).toMatch(/demorou mais de 12 s/);
      expect(r.travada).toBeUndefined();
    }
    expect(chamados).toHaveLength(2);
  }, COM_TEMPO);

  it("sozinha (a Vitória, depois da resposta): um tempo esgotado não se repete, como antes", async () => {
    respostas = [{ nunca: true }];
    const r = await escreverComRelogio({ agora: AGORA });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/demorou mais de 20 s/);
    expect(chamados).toHaveLength(1);
  }, COM_TEMPO);

  it("nenhuma tentativa passa do «ate» que a rota dá (a função tem 60 s)", async () => {
    respostas = [{ nunca: true }];
    vi.useFakeTimers({ toFake: ["setTimeout", "Date"] });
    vi.setSystemTime(AGORA);
    const r = await escreverADescricao(FONTES, PEDIDO, { modo: "sugestao", agora: AGORA, ate: Date.now() + 3_000 });
    expect(r.ok).toBe(false);
    expect(chamados).toHaveLength(0);
    if (!r.ok) expect(r.motivo).toBe("não havia tempo para o modelo");
  }, COM_TEMPO);

  it("travada pela guarda: diz-se travada, e não se repete", async () => {
    respostas = [{ texto: JSON.stringify({ ...BOA, paraLevar: ["2 roupeiros", "1 piano de cauda"] }) }];
    const r = await escreverADescricao(FONTES, PEDIDO, { modo: "sugestao", agora: AGORA });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.travada).toBe(true);
      expect(r.motivo).toMatch(/inventou/);
    }
    expect(chamados).toHaveLength(1);
  }, COM_TEMPO);
});

describe("d191 — 3. o que o gravar faz às propostas, pela regra do recomeço", () => {
  const aberta = { estado: "aberta", confirmadoEm: null, pagoEm: null, execucaoEnviadaEm: null };
  const morta = { ...aberta, estado: "morta" };

  it("há propostas abertas e o pedido recomeça: diz quantas", () => {
    expect(oQueORecomecoFaz({ valorFixoClyon: null, valorDesejadoCliente: "80" }, [aberta, aberta, morta])).toEqual({
      recomeca: true,
      abertas: 2,
    });
  });

  it("sem negociações, Trabalho CLYON, trabalho fechado ou sem valor: o gravar não acaba nenhuma", () => {
    expect(oQueORecomecoFaz({ valorDesejadoCliente: "80" }, [])).toEqual({ recomeca: false, porque: "sem_negociacoes" });
    expect(oQueORecomecoFaz({ valorFixoClyon: "120", valorDesejadoCliente: "80" }, [aberta])).toEqual({
      recomeca: false,
      porque: "trabalho_clyon",
    });
    expect(
      oQueORecomecoFaz({ valorDesejadoCliente: "80" }, [aberta, { ...aberta, estado: "acordada", profissionalNome: "Parceiro" }]),
    ).toMatchObject({ recomeca: false, porque: "trabalho_fechado" });
    expect(oQueORecomecoFaz({ valorDesejadoCliente: null }, [aberta])).toEqual({ recomeca: false, porque: "sem_valor" });
  });

  it("o recomeço decide pela mesma função — a regra vive num sítio só", () => {
    const LIB = ler("src/lib/recomecar-do-zero.ts");
    const i = LIB.indexOf("export async function recomecarDoZero(");
    expect(LIB.slice(i)).toContain("const decisao = oQueORecomecoFaz(pedido, existentes);");
    expect(LIB.match(/const fechada = existentes\.find\(/g)).toHaveLength(1);
  });

  it("a rota pergunta-lhe, e manda só o número (nada de nomes)", () => {
    const ROTA = ler("src/app/api/admin/pedidos/arrumar-descricao/route.ts");
    expect(ROTA).toContain("oQueORecomecoFaz(lido, await negociacoesDoPedido(pedidoId))");
    expect(ROTA).toContain("propostasQueAcabam,");
    expect(ROTA).not.toMatch(/\bpropostas,\n/);
    expect(ROTA).toContain("travada: r.travada === true,");
    expect(ROTA).toContain('{ modo: "sugestao", agora, ate }');
  });
});

describe("d191 — 4. o ecrã diz a verdade", () => {
  const FORM = ler("src/components/admin/RegistarPedido.tsx");
  const i = FORM.indexOf("async function arrumarADescricao(");
  const corpo = FORM.slice(i, FORM.indexOf("\n  }\n", i));

  it("travada não é «não respondeu»", () => {
    expect(corpo).toContain("A resposta do modelo foi travada pela verificação");
    expect(corpo).toMatch(/d\.travada\s*\n?\s*\?/);
    expect(corpo).toContain("O modelo não respondeu (");
  });

  it("o aviso das propostas só com propostas abertas, e com quantas — sem repetir a regra aqui", () => {
    expect(corpo).not.toContain("as propostas atuais acabam");
    expect(corpo).toContain("as ${acabam} propostas abertas acabam.");
    expect(corpo).toContain("a proposta aberta acaba.");
    // A regra é a do recomeço, lida pela rota: aqui não se decide pelo valor fixo.
    expect(corpo).not.toContain("valorFixo == null");
  });
});
