import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CODIGOS_DE_PASSAGEM,
  CODIGO_DAS_PROPOSTAS_AO_CLIENTE,
  CODIGO_DO_ENVIO_AUTOMATICO,
  CODIGOS_QUE_FICAM_SEMPRE_COM_UMA_PESSOA,
  NOMES_DOS_CODIGOS,
  codigoDoMotivo,
  contarPassagens,
  eCodigoDePassagem,
} from "./motivos-de-passagem";
import { MOTIVOS_DO_ENVIO_AUTOMATICO } from "./envio-automatico-aos-parceiros";
import { MOTIVOS_COM_UMA_PESSOA } from "./envio-das-propostas-ao-cliente";
import { caminhoDoPedido, mediana, tempoCurto, type LinhaDoCaminho } from "./caminho-do-pedido";
import { linhaDoCaminho } from "./caminho-do-pedido-na-base";
import { CODIGOS_DO_AGENTE, correrFerramenta, estadoNovo, FERRAMENTAS_DA_VITORIA as FERRAMENTAS } from "./vitoria-agente/ferramentas";
import { MOTIVO_DA_RESPOSTA_A_MAO } from "./prazo-da-volta-a-vitoria";
import { MOTIVO_DA_PAUSA } from "./sinais-da-equipa";
import { MOTIVO_DE_NAO_REPETIR } from "./pedido-em-curso";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("d197-F0 — os motivos de passagem com código", () => {
  it("cada código tem nome, e os do agente são códigos válidos", () => {
    for (const c of CODIGOS_DE_PASSAGEM) expect(NOMES_DOS_CODIGOS[c]).toBeTruthy();
    for (const c of CODIGOS_DO_AGENTE) expect(eCodigoDePassagem(c)).toBe(true);
    for (const c of CODIGOS_QUE_FICAM_SEMPRE_COM_UMA_PESSOA) expect(eCodigoDePassagem(c)).toBe(true);
  });

  it("todos os motivos do envio automático e das propostas têm código (as tabelas não ficam para trás)", () => {
    for (const m of Object.keys(MOTIVOS_DO_ENVIO_AUTOMATICO)) {
      expect(eCodigoDePassagem(CODIGO_DO_ENVIO_AUTOMATICO[m as keyof typeof CODIGO_DO_ENVIO_AUTOMATICO])).toBe(true);
    }
    for (const m of Object.keys(MOTIVOS_COM_UMA_PESSOA)) {
      expect(eCodigoDePassagem(CODIGO_DAS_PROPOSTAS_AO_CLIENTE[m as keyof typeof CODIGO_DAS_PROPOSTAS_AO_CLIENTE])).toBe(true);
    }
  });

  it("lê os motivos em texto livre de sempre", () => {
    expect(codigoDoMotivo("Pediu para falar com uma pessoa")).toBe("pediu_pessoa");
    expect(codigoDoMotivo(MOTIVO_DA_RESPOSTA_A_MAO)).toBe("resposta_a_mao");
    expect(codigoDoMotivo(MOTIVO_DA_PAUSA)).toBe("pausa");
    expect(codigoDoMotivo(MOTIVO_DE_NAO_REPETIR)).toBe("nao_repetir");
    expect(codigoDoMotivo("Quer desistir do pedido #12 — ver a conversa")).toBe("desistencia");
    expect(codigoDoMotivo("Pedido #12: respondeu «3» (X), mas essa proposta já não está de pé — confirmar")).toBe("proposta_caiu");
    expect(codigoDoMotivo("Descrição do pedido #9 por traduzir — o tradutor falhou")).toBe("por_traduzir");
    expect(codigoDoMotivo("O registo automático falhou — ver a conversa")).toBe("registo_falhou");
    expect(codigoDoMotivo("2.ª morada de recolha no pedido #4 — o preço muda: rever")).toBe("pedido_mudou");
    expect(codigoDoMotivo("O cliente queixa-se de um móvel partido")).toBe("queixa");
    expect(codigoDoMotivo("")).toBe("outro");
    expect(codigoDoMotivo(null)).toBe("outro");
    expect(codigoDoMotivo("qualquer coisa nova")).toBe("outro");
  });

  it("o código explícito ganha ao texto", () => {
    expect(codigoDoMotivo("Pediu uma pessoa", "dinheiro")).toBe("dinheiro");
  });

  it("conta por código, as desconhecidas como «outro», e separa as da Vitória", () => {
    const c = contarPassagens([
      { codigo: "queixa", quem: "vitoria" },
      { codigo: "queixa", quem: "pessoa" },
      { codigo: "xpto", quem: "vitoria" },
    ]);
    expect(c[0]).toMatchObject({ codigo: "queixa", n: 2, daVitoria: 1 });
    expect(c[1]).toMatchObject({ codigo: "outro", n: 1 });
  });

  it("passar_a_equipa pede o código, de uma lista, e guarda-o", async () => {
    const f = FERRAMENTAS.find((x) => x.name === "passar_a_equipa") as unknown as {
      input_schema: { properties: Record<string, { enum?: string[] }>; required: string[] };
    };
    expect(f.input_schema.required).toContain("codigo");
    expect(f.input_schema.properties.codigo.enum).toEqual([...CODIGOS_DO_AGENTE]);
    const e = estadoNovo();
    await correrFerramenta("passar_a_equipa", { motivo: "quer falar com alguém", codigo: "pediu_pessoa", mensagem: "" }, {} as never, e);
    expect(e.codigoDaPassagem).toBe("pediu_pessoa");
    const e2 = estadoNovo();
    await correrFerramenta("passar_a_equipa", { motivo: "Pediu para falar com uma pessoa", codigo: "inventado", mensagem: "" }, {} as never, e2);
    expect(e2.codigoDaPassagem).toBe("pediu_pessoa");
  });

  it("a entrega grava o código e deixa uma linha no diário das passagens", () => {
    const db = ler("./db.ts");
    const i = db.indexOf("export async function interromperNumeroWhatsApp(");
    expect(i).toBeGreaterThan(-1);
    const corpo = db.slice(i, db.indexOf("export async function retomarNumeroWhatsApp", i));
    expect(corpo).toMatch(/codigoDoMotivo\(agora\.motivo, codigoExplicito\)/);
    expect(corpo).toMatch(/INSERT INTO passagensAEquipa/);
    expect(db).toMatch(/CREATE TABLE IF NOT EXISTS passagensAEquipa/);
    // A Vitória passa o código que escolheu.
    expect(ler("./vitoria-agente/ao-vivo-na-base.ts")).toMatch(/interromperNumeroWhatsApp\(telefone, motivo\.slice\(0, 480\), "vitoria", codigo \?\? null\)/);
  });
});

describe("d197-F0 — o caminho do pedido", () => {
  const h = (n: number) => new Date(Date.UTC(2026, 11, 1, n));
  const linha = (over: Partial<LinhaDoCaminho>): LinhaDoCaminho => ({
    id: 1,
    criadoEm: h(0),
    origem: "Simulador",
    deTeste: false,
    chegou: {},
    em: {},
    passagens: 0,
    ...over,
  });

  it("conta cada passo, a % da entrada e a mediana desde a entrada; sem contas de teste", () => {
    const c = caminhoDoPedido(
      [
        linha({ id: 1, chegou: { parceiros: true, adjudicado: true }, em: { parceiros: h(1), adjudicado: h(10) } }),
        linha({ id: 2, chegou: { parceiros: true }, em: { parceiros: h(3) }, passagens: 2 }),
        linha({ id: 3, origem: "WhatsApp" }),
        linha({ id: 4, deTeste: true, chegou: { parceiros: true }, em: { parceiros: h(1) } }),
      ],
      30,
    );
    expect(c.pedidos).toBe(3);
    const p = Object.fromEntries(c.passos.map((x) => [x.id, x]));
    expect(p.entrada.n).toBe(3);
    expect(p.parceiros).toMatchObject({ n: 2, daEntrada: 67, medianaHoras: 2 });
    expect(p.adjudicado).toMatchObject({ n: 1, medianaHoras: 10 });
    expect(c.adjudicadosSemPassagem).toBe(1);
    expect(c.porOrigem[0]).toEqual({ origem: "Simulador", pedidos: 2, adjudicados: 1 });
  });

  it("lê a linha da base: passagens só depois da entrada, origem do pedido, teste pelo nome", () => {
    const passagens = new Map([["912345678", [new Date("2026-11-30T10:00:00Z"), new Date("2026-12-02T10:00:00Z")]]]);
    const l = linhaDoCaminho(
      { id: 7, createdAt: "2026-12-01 10:00:00", contactPhone: "+351 912 345 678", parceirosEm: "2026-12-01 11:00:00", adjudicado: 1 },
      passagens,
    );
    expect(l.passagens).toBe(1);
    expect(l.chegou.parceiros).toBe(true);
    expect(l.chegou.adjudicado).toBe(true);
    expect(l.chegou.feito).toBe(false);
    expect(l.origem).toBe("Simulador");
  });

  it("mediana e tempo curto", () => {
    expect(mediana([])).toBeNull();
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
    expect(tempoCurto(null)).toBe("—");
    expect(tempoCurto(0.5)).toBe("30 min");
    expect(tempoCurto(3.5)).toBe("3,5 h");
    expect(tempoCurto(72)).toBe("3 d");
  });

  it("o painel é só de leitura: a rota só tem GET e pede admin", () => {
    const r = ler("../app/api/admin/resumo/caminho-do-pedido/route.ts");
    expect(r).toMatch(/export async function GET/);
    expect(r).not.toMatch(/export async function (POST|PUT|PATCH|DELETE)/);
    expect(r).toMatch(/requireAdmin\(req\)/);
    const base = ler("./caminho-do-pedido-na-base.ts").replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "");
    expect(base).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b/);
  });
});
