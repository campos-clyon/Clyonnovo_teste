/**
 * O ESTADO DE UM PEDIDO, LIDO DA BASE — d197-F1. A conta está em `estado-do-pedido.ts`.
 *
 * Para quem não tem a linha à mão (as ferramentas da Vitória, o carteiro):
 * lê o pedido e as negociações e passa pela MESMA conta da app e da conta do
 * site (`resumoDoPedidoParaOCliente`), com o lado de quem negoceia. Na dúvida
 * (a base falhou), null — quem chama diz o que sabe sem a fase.
 */
import { getSimulatorOrderById, negociacoesDoPedido } from "./db";
import { origemDoPedido } from "./acesso";
import { quemNegoceia } from "./quem-negoceia";
import { valorUnicoAceiteValido } from "./estado-do-pedido-ao-cliente";
import { resumoDoPedidoParaOCliente, type PedidoParaOResumo } from "./pedidos-do-cliente";
import type { FaseDoPedido } from "./estado-do-pedido";

export type EstadoLido = { fase: FaseDoPedido; frase: string };

export async function estadoDoPedidoDaBase(id: number, agora: Date = new Date()): Promise<EstadoLido | null> {
  try {
    const pedido = (await getSimulatorOrderById(id)) as Record<string, unknown> | undefined;
    if (!pedido) return null;
    const cruas = (await negociacoesDoPedido(id)) as Parameters<typeof resumoDoPedidoParaOCliente>[1];
    const origem = origemDoPedido(typeof pedido.rawOrderJson === "string" ? pedido.rawOrderJson : null).slug;
    const contactEmail = typeof pedido.contactEmail === "string" ? pedido.contactEmail : null;
    const r = await resumoDoPedidoParaOCliente(
      {
        ...(pedido as unknown as PedidoParaOResumo),
        trabalhoClyon: pedido.valorFixoClyon != null,
        valorUnico: pedido.valorUnicoCliente ?? null,
        valorUnicoAceite: valorUnicoAceiteValido(pedido.valorUnicoAceiteEm, pedido.valorUnicoEm),
        aClyonResponde: quemNegoceia({ origem, contactEmail }) === "clyon",
      },
      cruas,
      agora,
    );
    return { fase: r.fase, frase: r.estadoTexto };
  } catch {
    return null;
  }
}
