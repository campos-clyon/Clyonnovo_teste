/**
 * UM CLAUDE FINGIDO, SÓ PARA OS TESTES — d228 (05-12-2026).
 *
 * Nenhum teste chama a API da Anthropic: troca-se o cliente por este, que
 * responde pela ordem de um guião (o que sobra repete a última resposta) e
 * guarda o que lhe pediram. Ver `usarNosTestes` em `modelo-da-ia.ts`.
 */
import { MODELO_DA_IA, usarNosTestes, type ClienteDaIa, type LinhaDoRegistoDaIa } from "./modelo-da-ia";

export type PassoDoGuiao = {
  texto?: string;
  erro?: string | Error;
  estado?: number;
  stop?: string;
  demoraMs?: number;
  /** Os tokens que a resposta diz ter gasto (sem nada: 1000 de entrada, 100 de saída). */
  uso?: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
};
export type ParametrosDoPedido = Parameters<ClienteDaIa["beta"]["messages"]["create"]>[0];

export type IaFingida = {
  /** O que vai responder, pela ordem. */
  guiao: PassoDoGuiao[];
  /** Os pedidos que recebeu. */
  pedidos: ParametrosDoPedido[];
  /** As chamadas registadas (como no registo de custos). */
  registadas: LinhaDoRegistoDaIa[];
  /** O texto do sistema de cada pedido. */
  sistemas: () => string[];
  /** O texto (só o texto) da mensagem do utilizador de cada pedido. */
  perguntas: () => string[];
  /** Quantos pedidos recebeu. */
  chamadas: () => number;
  /** Limpa pedidos e registo, e põe um guião novo. */
  repor: (guiao?: PassoDoGuiao[]) => void;
  /** Volta ao cliente verdadeiro (fim do teste). */
  largar: () => void;
};

export function erroDaApi(estado: number, mensagem: string): Error {
  return Object.assign(new Error(mensagem), { status: estado });
}

export function iaFingida(guiao: PassoDoGuiao[] = []): IaFingida {
  const f: IaFingida = {
    guiao,
    pedidos: [],
    registadas: [],
    sistemas: () =>
      f.pedidos.map((p) => {
        const s = p.system;
        if (typeof s === "string") return s;
        return (s ?? []).map((b) => ("text" in b ? b.text : "")).join("\n");
      }),
    perguntas: () =>
      f.pedidos.map((p) => {
        const c = p.messages[0]?.content;
        if (typeof c === "string") return c;
        return (c ?? []).map((b) => (b.type === "text" ? b.text : "")).join("\n");
      }),
    chamadas: () => f.pedidos.length,
    repor: (g = []) => {
      f.guiao = g;
      f.pedidos.length = 0;
      f.registadas.length = 0;
    },
    largar: () => usarNosTestes(null),
  };
  usarNosTestes({
    cliente: {
      beta: {
        messages: {
          create: async (p, opcoes) => {
            f.pedidos.push(p);
            const r = f.guiao[Math.min(f.pedidos.length - 1, f.guiao.length - 1)] ?? { erro: "sem guião" };
            if (r.demoraMs) {
              await new Promise<void>((ok, falha) => {
                const t = setTimeout(ok, r.demoraMs);
                opcoes?.signal?.addEventListener("abort", () => {
                  clearTimeout(t);
                  falha(new Error("Request was aborted."));
                });
              });
            }
            if (r.erro) throw typeof r.erro === "string" ? erroDaApi(r.estado ?? 500, r.erro) : r.erro;
            return {
              id: "msg_fingida",
              type: "message",
              role: "assistant",
              model: MODELO_DA_IA,
              content: [{ type: "text", text: r.texto ?? "" }],
              stop_reason: r.stop ?? "end_turn",
              stop_sequence: null,
              usage: { cache_read_input_tokens: 0, cache_creation_input_tokens: 0, ...(r.uso ?? { input_tokens: 1000, output_tokens: 100 }) },
            } as never;
          },
        },
      },
    },
    registar: async (l) => {
      f.registadas.push(l);
    },
  });
  return f;
}
