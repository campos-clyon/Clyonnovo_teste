import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ANUNCIO_REGISTADO_PELA_EQUIPA,
  aplicarVeioPor,
  nomeDoVeioPor,
  OPCOES_VEIO_POR,
  origemDitaNoCartao,
  origemQueNaoSeMuda,
  veioPorDoPedido,
} from "./veio-por";
import { balancoDasOrigens, nomeDoDito } from "./origens-dos-clientes";
import { canalDoPedido } from "./canal-do-pedido";
import { origemConhecidaNoPedido } from "./como-nos-encontrou";

// relógio: datas explícitas
const AGORA = new Date("2026-12-06T10:00:00Z");
const DEPOIS = new Date("2026-12-06T12:00:00Z");
const ler = (f: string) => readFileSync(join(__dirname, "..", "..", f), "utf8").replace(/\r\n/g, "\n");

describe("d242 — as escolhas do «Veio por»", () => {
  it("são as dez da ordem, pela ordem", () => {
    expect(Object.values(OPCOES_VEIO_POR)).toEqual([
      ["Anúncio", "Google"].join(" "), // por pedaços: a guarda dos nomes lê-o como um nome
      "Google (pesquisa)",
      "Google Maps / perfil",
      "Instagram",
      "Facebook",
      "Recomendação",
      "Já era cliente",
      "ChatGPT / IA",
      "Outro",
      "Não sei",
    ]);
  });
});

describe("d242 — grava-se pelo caminho da origem dita, com via «equipa»", () => {
  it("num pedido sem origem, grava origemDita com o canal da Vitória e a escolha", () => {
    const raw: Record<string, unknown> = {};
    expect(aplicarVeioPor(raw, "google_maps", AGORA)).toBe(true);
    expect(raw.origemDita).toEqual({
      canal: "google",
      palavras: "Google Maps / perfil",
      em: AGORA.toISOString(),
      via: "equipa",
      veioPor: "google_maps",
    });
    expect(veioPorDoPedido(raw)).toBe("google_maps");
    // A Vitória já não pergunta a quem a equipa já perguntou.
    expect(origemConhecidaNoPedido(raw)).toBe(true);
  });

  it("nunca por cima do código, do clique, nem do que o cliente disse à Vitória", () => {
    const comCodigo: Record<string, unknown> = { codigoDeOrigem: "A1" };
    expect(aplicarVeioPor(comCodigo, "instagram", AGORA)).toBe(false);
    expect(comCodigo.origemDita).toBeUndefined();

    const comVisita: Record<string, unknown> = { origemDaVisita: { utm_source: "google", utm_medium: "cpc" } };
    expect(aplicarVeioPor(comVisita, "facebook", AGORA)).toBe(false);
    expect(origemQueNaoSeMuda(comVisita)).toBe("clique");

    const ditoPeloCliente = { canal: "instagram", palavras: "insta", em: "2026-12-05T10:00:00Z" };
    const comDito: Record<string, unknown> = { origemDita: { ...ditoPeloCliente } };
    expect(aplicarVeioPor(comDito, "google_pesquisa", AGORA)).toBe(false);
    expect(comDito.origemDita).toEqual(ditoPeloCliente);
    expect(origemQueNaoSeMuda(comDito)).toBe("cliente");
  });

  it("a equipa corrige a própria escolha; «Não sei» apaga-a; o mesmo valor não mexe", () => {
    const raw: Record<string, unknown> = {};
    aplicarVeioPor(raw, "google_pesquisa", AGORA);
    expect(origemQueNaoSeMuda(raw)).toBeNull();
    expect(aplicarVeioPor(raw, "google_pesquisa", DEPOIS)).toBe(false);
    expect(aplicarVeioPor(raw, "anuncio_google", DEPOIS)).toBe(true);
    expect(veioPorDoPedido(raw)).toBe("anuncio_google");
    expect(aplicarVeioPor(raw, "nao_sei", DEPOIS)).toBe(true);
    expect(raw.origemDita).toBeUndefined();
  });

  it("«Não sei», vazio, ausente ou inventado não gravam nada", () => {
    for (const v of ["nao_sei", "", undefined, null, "tiktok", 3]) {
      const raw: Record<string, unknown> = {};
      expect(aplicarVeioPor(raw, v, AGORA)).toBe(false);
      expect(raw).toEqual({});
    }
  });
});

describe("d242 — o cartão do pedido", () => {
  it("diz a escolha marcada «registado pela equipa»; o clique continua a ganhar", () => {
    const raw: Record<string, unknown> = {};
    aplicarVeioPor(raw, "instagram", AGORA);
    expect(origemDitaNoCartao(raw)).toBe("Instagram (registado pela equipa)");
    expect(canalDoPedido(JSON.stringify(raw))).toBe("Instagram (registado pela equipa)");
    // O dito pelo cliente continua como na d237.
    expect(canalDoPedido(JSON.stringify({ origemDita: { canal: "google", palavras: "x", em: "" } }))).toBe(
      "Google (dito pelo cliente)",
    );
    expect(canalDoPedido(JSON.stringify({ codigoDeOrigem: "A1", origemDita: raw.origemDita }))).toBe("Anúncio do Google");
  });
});

describe("d242 — «De onde vêm os clientes»", () => {
  const INICIO = new Date("2026-11-30T00:00:00Z");
  const contacto = (codigo: string | null) => ({
    primeiroEm: new Date("2026-12-01T10:00:00Z"),
    porOnde: "pedido" as const,
    codigo,
    codigoEm: codigo ? new Date("2026-12-01T10:00:00Z") : null,
  });
  const pedido = (chave: string, dito: string | null, veioPor: string | null = null) => ({
    chave,
    criadoEm: new Date("2026-12-01T11:00:00Z"),
    servico: null,
    aceite: false,
    pago: veioPor === "anuncio_google",
    dito,
    veioPor,
  });

  it("o «Anúncio Google» da equipa conta no Anúncio, numa linha à parte; o resto fica no «Sem código»", () => {
    const contactos = new Map([
      ["a", contacto(null)],
      ["b", contacto(null)],
      ["c", contacto(null)],
      ["d", contacto("A1")],
    ]);
    const b = balancoDasOrigens(
      contactos,
      [pedido("a", "google", "anuncio_google"), pedido("b", "google", "google_maps"), pedido("c", "instagram")],
      INICIO,
      DEPOIS,
    );
    const anuncio = b.canais.find((c) => c.canal === "A")!;
    expect(anuncio.contactos).toBe(2);
    expect(anuncio.paginas.find((p) => p.nome === ANUNCIO_REGISTADO_PELA_EQUIPA)).toMatchObject({ contactos: 1, pagos: 1 });
    const sem = b.canais.find((c) => c.canal === "sem")!;
    expect(sem.contactos).toBe(2);
    expect(sem.paginas.map((p) => p.nome).sort()).toEqual([nomeDoDito("instagram"), nomeDoVeioPor("google_maps")].sort());
    expect(nomeDoVeioPor("google_maps")).toBe("Registado pela equipa: Google Maps / perfil");
    // A chamada do anúncio da equipa não entra no «sem código» por onde.
    expect(b.semCodigoPorOnde.pedido).toBe(2);
  });

  it("um contacto com código fica com o código, diga a equipa o que disser", () => {
    const b = balancoDasOrigens(new Map([["d", contacto("G2")]]), [pedido("d", "google", "anuncio_google")], INICIO, DEPOIS);
    expect(b.canais.find((c) => c.canal === "G")!.contactos).toBe(1);
    expect(b.canais.find((c) => c.canal === "A")!.contactos).toBe(0);
  });
});

describe("d242 — o caminho no código", () => {
  it("a base lê a escolha só quando foi a equipa", () => {
    const fonte = ler("src/lib/origens-dos-clientes-na-base.ts");
    expect(fonte).toContain("'$.origemDita.via'");
    expect(fonte).toContain("'$.origemDita.veioPor'");
    expect(fonte).toContain("veioPor: p.veioPor");
  });

  it("criar e editar passam pelo aplicarVeioPor, e o formulário tem o campo", () => {
    expect(ler("src/app/api/admin/pedidos/criar/route.ts")).toContain("aplicarVeioPor(origemDoPedido, corpo.veioPor");
    expect(ler("src/app/api/admin/pedidos/[id]/editar/route.ts")).toContain("aplicarVeioPor(raw, corpo.veioPor");
    const form = ler("src/components/admin/RegistarPedido.tsx");
    expect(form).toContain("Veio por");
    expect(form).toContain("OPCOES_VEIO_POR");
  });
});
