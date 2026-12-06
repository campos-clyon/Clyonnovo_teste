import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { aEntregaPrendeAsPropostas, estadoDoEnvio, linhaDoEnvioNaMesa, type PedidoParaOEnvio } from "./envio-das-propostas-ao-cliente";
import { MOTIVO_DA_CONVERSA_NUMA_PESSOA, oAutomaticoPodeSair } from "./conversa-numa-pessoa";
import { pedidoFechado } from "./pedido-arrumado";
import { comORelogioEm } from "./relogio-dos-testes";

/*
 * d234b (06-12-2026, CEO e dono — o #734): o cliente disse que já tinha
 * contratado outra empresa, a Vitória passou a conversa a uma pessoa, e no dia
 * seguinte saiu «chegaram mais 2 propostas», com lembretes ainda agendados.
 * Com a conversa numa pessoa, NADA automático sai até ela a devolver.
 */
const SABADO_10H = new Date("2026-12-05T10:03:00Z");
comORelogioEm(SABADO_10H);

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

function pedido(extra: Partial<PedidoParaOEnvio> = {}): PedidoParaOEnvio {
  return {
    pedidoId: 1,
    parceiros: 2,
    primeiraEm: new Date("2026-12-05T08:00:00Z"),
    segundaEm: new Date("2026-12-05T08:30:00Z"),
    ultimaMudancaEm: new Date("2026-12-05T08:30:00Z"),
    jaEnviado: false,
    ultimoEnvioEm: new Date("2026-12-04T12:00:00Z"),
    novas: 2,
    melhorComIva: 200,
    temTelemovel: true,
    ...extra,
  };
}

describe("a entrega a uma pessoa prende tudo o que é automático", () => {
  it("a entrega da Vitória já não se solta ao fim de 2 h sem resposta (sexta 19h38 → sábado 10h03)", () => {
    const entregueHa = (SABADO_10H.getTime() - new Date("2026-12-04T19:38:00Z").getTime()) / 1000;
    expect(aEntregaPrendeAsPropostas({ quem: "vitoria", entregueHaSegundos: entregueHa, respostaHaSegundos: null })).toBe(true);
    expect(aEntregaPrendeAsPropostas({ quem: "pessoa", entregueHaSegundos: entregueHa, respostaHaSegundos: null })).toBe(true);
    expect(aEntregaPrendeAsPropostas(null)).toBe(false);
  });

  it("as propostas novas («chegaram mais 2») ficam com uma pessoa, e a Mesa diz porquê", () => {
    const e = estadoDoEnvio(pedido({ comUmaPessoa: true }), SABADO_10H);
    expect(e).toEqual({ tipo: "fica", motivo: "com_uma_pessoa" });
    expect(linhaDoEnvioNaMesa(e, true)).toContain("com uma pessoa");
    // Sem a entrega, sairiam (desde a d240, o resumo de propostas novas sai a partir das 11h).
    const livre = estadoDoEnvio(pedido(), SABADO_10H);
    expect(livre.tipo).toBe("sai");
    expect(livre.tipo === "sai" && (livre.agora || livre.porqueEspera === "resumo")).toBe(true);
  });

  it("o automático não sai com a conversa entregue; à mão (uma pessoa decide), sim", () => {
    expect(oAutomaticoPodeSair(true)).toBe(false);
    expect(oAutomaticoPodeSair(false)).toBe(true);
    expect(oAutomaticoPodeSair(true, { manual: true })).toBe(true);
    expect(MOTIVO_DA_CONVERSA_NUMA_PESSOA).toContain("devolver");
  });

  it("os pedidos cancelados ou arquivados não têm propostas nem lembretes", () => {
    expect(pedidoFechado("cancelado")).toBe(true);
    expect(pedidoFechado("arquivado")).toBe(true);
  });
});

describe("as rotinas vêem a entrega antes de pôr na fila e antes de enviar", () => {
  it("a validade (lembretes 1, 2 e último aviso): na rotina e no passo automático", () => {
    const s = semComentarios(ler("src/lib/validade-do-orcamento-na-base.ts"));
    expect(s).toContain("if (!oAutomaticoPodeSair(await conversaEntregue(p.contactPhone))) continue;");
    expect(s).toContain("if (!oAutomaticoPodeSair(await conversaEntregue(p.contactPhone), { manual: opcoes.manual })) {");
    // d234c: a entrega lê-se pela regra que separa a entrega a sério da de quem só escreveu.
    expect(s).toContain("conversaTravaOAutomatico(telefone).catch(() => true)");
    // O SQL dos pedidos à espera continua a deixar de fora os cancelados e arquivados.
    expect(s).toContain("o.status NOT IN ('arquivado', 'cancelado', 'concluido', 'rejeitado')");
  });

  it("o seguimento (d83): na rotina e no passo", () => {
    const s = semComentarios(ler("src/lib/seguimento-do-cliente-na-base.ts"));
    const n = s.split("oAutomaticoPodeSair(").length - 1;
    expect(n).toBeGreaterThanOrEqual(2);
    expect(s).toContain("return { ok: false, porque: MOTIVO_DA_CONVERSA_NUMA_PESSOA }");
  });

  it("as propostas: a entrega lida na base prende (sem a folga das 2 h)", () => {
    const pura = semComentarios(ler("src/lib/envio-das-propostas-ao-cliente.ts"));
    expect(pura).toContain("export const A_ENTREGA_PRENDE_SEMPRE = true;");
    const base = semComentarios(ler("src/lib/envio-das-propostas-ao-cliente-na-base.ts"));
    expect(base).toContain("conversaTravaOAutomatico(telefone).catch(() => true)");
    expect(base).toContain("const comUmaPessoa = prende ||");
  });
});
