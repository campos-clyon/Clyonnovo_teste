import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { comORelogioEm } from "@/lib/relogio-dos-testes";
import {
  escolherOContratadoParaODia,
  marcarODiaDoCliente,
  pedidosDitosNoTexto,
  semONumeroDoPedido,
  type ContratadoParaODia,
  type ResultadoDaGravacaoDoDia,
} from "./o-dia-que-o-cliente-marca";
import { lerAData, quandoSera } from "./ler-a-data";
import { afirmaUmFechoQueNaoHouve } from "./vitoria-agente/guarda";
import { desisteClaramente, dizQueJaEstaFeito, pedidoDaUltimaSaida } from "./a-escolha-e-a-desistencia";
import { notaDoServicoParaOCliente } from "./itens-a-mais";
import { ORCAMENTO_A_DISTANCIA } from "./orcamento-a-distancia";

/**
 * d235 (06-12-2026) — «O cliente aceitou, a Vitória concordou, mas ela não
 * marcou.» Caso real, sem dados: o fecho pelo WhatsApp ficou gravado (a
 * negociação acordada), mas o «09/12 15:15» que o cliente mandou depois só foi
 * para a data que o cliente pediu (`dataAgendada`); a `dataCombinada` (Agenda,
 * app Pro) ficou vazia, o parceiro não soube, e a Vitória respondeu «Marcado».
 */

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

const A: ContratadoParaODia = { pedidoId: 736, negociacaoId: 4835, parceiro: "Parceiro Exemplo" };
const B: ContratadoParaODia = { pedidoId: 735, negociacaoId: 4847, parceiro: "Outro Parceiro" };
const EM = new Date("2026-12-09T15:15:00Z"); // 15h15 em Lisboa (Dezembro = UTC)

function dependencias(contratados: ContratadoParaODia[], resultado: ResultadoDaGravacaoDoDia | Error) {
  const enviadas: string[] = [];
  const passagens: Array<{ motivo: string; mensagem: string }> = [];
  const gravar = vi.fn(async () => {
    if (resultado instanceof Error) throw resultado;
    return resultado;
  });
  const gravarNoPedido = vi.fn(async () => {});
  return {
    enviadas,
    passagens,
    gravar,
    gravarNoPedido,
    deps: {
      contratados: async () => contratados,
      gravar,
      gravarNoPedido,
      enviar: async (t: string) => {
        enviadas.push(t);
      },
      passarAEquipa: async (motivo: string, mensagem: string) => {
        passagens.push({ motivo, mensagem });
      },
    },
  };
}

describe("d235: o dia que o cliente marca só se diz «Marcado» depois de gravado", () => {
  comORelogioEm(new Date("2026-12-05T12:29:00Z"));

  it("o «09/12 15:15» lê-se como 9 de dezembro às 15h15 de Lisboa (e com o número do pedido à frente, como a pergunta ensina)", () => {
    for (const texto of ["09/12 15:15", "#736, 09/12 15:15"]) {
      const lida = lerAData(semONumeroDoPedido(texto));
      expect(lida).not.toBeNull();
      expect(quandoSera(lida!, new Date())?.toISOString()).toBe(EM.toISOString());
    }
  });

  it("gravado: o dia vai para o trabalho contratado e só então sai o «Marcado»", async () => {
    const f = dependencias([A], "gravado");
    expect(await marcarODiaDoCliente("09/12 15:15", EM, f.deps)).toBe("marcado");
    expect(f.gravar).toHaveBeenCalledWith(A, EM);
    expect(f.gravarNoPedido).toHaveBeenCalledWith(736, EM);
    expect(f.enviadas).toEqual(["Marcado: 09/12/2026 às 15:15, com Parceiro Exemplo. Ele vê a data na agenda dele."]);
    expect(f.passagens).toEqual([]);
  });

  for (const r of ["falhou", "conflito", new Error("base em baixo")] as const) {
    it(`${r instanceof Error ? "a gravação lança" : r}: nunca «Marcado» — a verdade ao cliente e a conversa passa à equipa`, async () => {
      const f = dependencias([A], r);
      expect(await marcarODiaDoCliente("09/12 15:15", EM, f.deps)).toBe("por_confirmar");
      expect(f.enviadas).toEqual([]);
      expect(f.gravarNoPedido).not.toHaveBeenCalled();
      expect(f.passagens).toHaveLength(1);
      expect(f.passagens[0].motivo).toContain("#736");
      expect(f.passagens[0].motivo).toContain("09/12 15:15");
      expect(f.passagens[0].mensagem).not.toMatch(/marcado:/i);
      expect(f.passagens[0].mensagem).toContain("ainda não ficou marcado");
    });
  }

  it("com dois trabalhos contratados no mesmo número e sem dizer qual, pergunta — não escolhe por ele", async () => {
    const f = dependencias([B, A], "gravado");
    expect(await marcarODiaDoCliente("09/12 15:15", EM, f.deps)).toBe("qual_pedido");
    expect(f.gravar).not.toHaveBeenCalled();
    expect(f.enviadas[0]).toContain("#736 ou #735");
    expect(f.enviadas[0]).toContain("#736, 09/12 15:15");
  });

  it("com o número do pedido dito, o dia vai para esse pedido", async () => {
    const f = dependencias([B, A], "gravado");
    expect(await marcarODiaDoCliente("#736, 09/12 15:15", EM, f.deps)).toBe("marcado");
    expect(f.gravar).toHaveBeenCalledWith(A, EM);
  });

  it("sem contratado nenhum, não faz nada (segue para as datas aos parceiros, como antes)", async () => {
    const f = dependencias([], "gravado");
    expect(await marcarODiaDoCliente("09/12 15:15", EM, f.deps)).toBe("sem_contratado");
    expect(f.enviadas).toEqual([]);
    expect(f.passagens).toEqual([]);
  });

  it("escolher e ler o número do pedido", () => {
    expect(semONumeroDoPedido("#736, 09/12 15:15")).toBe("09/12 15:15");
    expect(semONumeroDoPedido("09/12 15:15 no pedido 736")).toBe("09/12 15:15 no");
    expect(semONumeroDoPedido("09/12 15:15")).toBe("09/12 15:15");
    expect(pedidosDitosNoTexto("é o pedido 736, dia 09/12 15:15")).toEqual([736]);
    expect(pedidosDitosNoTexto("#736")).toEqual([736]);
    expect(pedidosDitosNoTexto("09/12 15:15")).toEqual([]);
    expect(escolherOContratadoParaODia([A], "09/12 15:15")).toEqual({ tipo: "um", contratado: A });
    expect(escolherOContratadoParaODia([A, B], "#999 09/12 15:15")).toEqual({ tipo: "qual", pedidos: [736, 735] });
    expect(escolherOContratadoParaODia([], "09/12 15:15")).toEqual({ tipo: "nenhum" });
  });
});

describe("d235: o código do WhatsApp grava a data pelo caminho da Agenda", () => {
  const negociacao = ler("src/lib/whatsapp-negociacao.ts");
  const dia = ler("src/lib/dia-dos-contratados-da-vitoria-na-base.ts");

  it("o ramo da data usa marcarODiaDoCliente com gravarODiaPelaVitoria (a dataCombinada), e já não tem o «Marcado» à parte", () => {
    expect(negociacao).toContain("marcarODiaDoCliente(texto, d, {");
    expect(negociacao).toContain('gravarODiaPelaVitoria(t, em, { ditoEm: agora, porQuem: "cliente" })');
    expect(negociacao).not.toContain("`Marcado: ");
    expect(dia).toContain("export async function contratadosDosPedidos(");
    expect(dia).toMatch(/UPDATE negociacoes SET dataCombinada = \?/);
  });

  it("o «Fechado com …» só sai depois de a negociação ficar gravada", () => {
    const i = negociacao.indexOf("async function fecharPeloCliente(");
    const corpo = negociacao.slice(i, negociacao.indexOf("async function recusarUmaNaBase(", i));
    const gravou = corpo.indexOf("if (!gravou.ok)");
    expect(gravou).toBeGreaterThan(0);
    expect(corpo.indexOf("`Fechado com ${alvo.profissionalNome}")).toBeGreaterThan(gravou);
    expect(corpo.indexOf("await enviarTextoWhatsApp(\n    telefone,\n    semRua")).toBeGreaterThan(gravou);
  });
});

describe("d235: o fecho diz «O que aparecer a mais…» uma vez só", () => {
  it("pelo trabalho todo, a nota da base não se junta aos pormenores", () => {
    const negociacao = ler("src/lib/whatsapp-negociacao.ts");
    expect(negociacao).toContain('${alvo.base === "total" ? "" : comNotaDaCarga(alvo.base)}\\n\\n${pormenores}');
    const pormenores = [notaDoServicoParaOCliente("recolha_moveis"), ORCAMENTO_A_DISTANCIA].join(" ");
    expect(pormenores.match(/O que aparecer a mais/g) ?? []).toHaveLength(1);
  });
});

describe("d235: o texto do agente não anuncia fechos nem marcações", () => {
  it("«Fechado com …», «marquei», «fica marcado» não saem do modelo", () => {
    expect(afirmaUmFechoQueNaoHouve("Fechado com Parceiro Exemplo: 117,65 € a pagar.", true)).not.toBeNull();
    expect(afirmaUmFechoQueNaoHouve("Perfeito! Marquei para 09/12 às 15:15.", true)).not.toBeNull();
    expect(afirmaUmFechoQueNaoHouve("Fica marcado para dia 9 às 15h15.", true)).not.toBeNull();
  });

  it("dizer o estado («já está fechado com um parceiro») continua a poder", () => {
    expect(afirmaUmFechoQueNaoHouve("O pedido #736 já está fechado com um parceiro.", true)).toBeNull();
    expect(afirmaUmFechoQueNaoHouve(`Reservo ${A.parceiro} por 117,65 € no pedido #736? Responda SIM.`, false)).toBeNull();
  });
});

describe("d235 (o #734): «já contratualizei com outra empresa» é desistência, e não impaciência", () => {
  const LINHA_CURTA =
    `Chegou mais uma proposta para o seu pedido #734: 5️⃣ ${A.parceiro} - 286,44 € (IVA incluído). Responda com o número da que prefere (1 a 5).`;

  it("as frases do dono lêem-se como desistência clara", () => {
    for (const t of [
      "Já contratualizei com outra empresa. Obrigado",
      "Já contratei com outra empresa",
      "Já contratei. Obrigada",
      "já adjudicámos a outra empresa",
      "Já não preciso",
      "Já resolvi, obrigado",
      "Já está feito",
      "Já está tudo feito, obrigada",
    ]) {
      expect(desisteClaramente(t), t).toBe(true);
    }
  });

  it("o que não é desistência continua a não ser", () => {
    for (const t of ["Já contratei? Não sei se ficou", "Ainda estou a decidir", "Obrigado", "Vou ver", "Já está feito o pagamento?"]) {
      expect(desisteClaramente(t), t).toBe(false);
    }
  });

  it("a resposta à linha curta da proposta que chegou depois (d208) é sobre esse pedido", () => {
    expect(pedidoDaUltimaSaida(LINHA_CURTA)).toBe(734);
  });

  it("«já está feito» distingue-se (com parceiro contratado não cancela: é o trabalho dele)", () => {
    expect(dizQueJaEstaFeito("Já está feito, obrigado")).toBe(true);
    expect(dizQueJaEstaFeito("Já contratualizei com outra empresa")).toBe(false);
    const fonte = ler("src/lib/a-escolha-e-a-desistencia-no-whatsapp.ts");
    expect(fonte).toContain("if (dizQueJaEstaFeito(texto) && (await temContratado(pedidoId))) return false;");
  });

  it("a desistência vem antes da impaciência no WhatsApp, e cancela pelo caminho único (com o SIM da d222 se houver contratado)", () => {
    const negociacao = ler("src/lib/whatsapp-negociacao.ts");
    const desistencia = negociacao.indexOf("d111.tratarADesistencia(telefone, conteudo.texto)");
    const paciencia = negociacao.indexOf("estaAPerderAPaciencia, RESPOSTA_A_QUEM_ESPEROU");
    expect(desistencia).toBeGreaterThan(0);
    expect(paciencia).toBeGreaterThan(desistencia);
    const fonte = ler("src/lib/a-escolha-e-a-desistencia-no-whatsapp.ts");
    expect(fonte).toContain("cancelarEApagarNaHora(pedidoId");
    expect(fonte).toContain("perguntaDoSimDoCancelamento(pedidoId)");
  });
});
