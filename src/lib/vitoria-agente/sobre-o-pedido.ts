import { servicoEmPalavras } from "../servico-em-palavras";
import { destinoDoPedidoParaOAviso, origemEDestinoEmPalavras } from "../origem-e-destino-no-aviso";

/**
 * DE QUE PEDIDO SE FALA — d190 (02-12-2026). PURO.
 *
 * As perguntas da Vitória ao parceiro (a condição da d97 e as datas da d136)
 * diziam só «o cliente do pedido #717» — e o parceiro com cinco pedidos abertos
 * tinha de ir ver qual era. Agora dizem o serviço e onde: «mudança, Alfragide →
 * Almada» numa mudança, «recolha de móveis, Sintra» nos outros. Só a
 * localidade, nunca a morada nem o código postal.
 */
export function sobreOPedido(
  p:
    | {
        serviceType?: string | null;
        city?: string | null;
        rawOrderJson?: string | Record<string, unknown> | null;
      }
    | null
    | undefined,
): string | null {
  if (!p) return null;
  const servico = p.serviceType ? servicoEmPalavras(p.serviceType) : null;
  const { localidadeDestino } = destinoDoPedidoParaOAviso(p.serviceType, p.rawOrderJson ?? null);
  const onde = origemEDestinoEmPalavras({ servico: p.serviceType, localidade: p.city, localidadeDestino });
  return [servico, onde].filter(Boolean).join(", ") || null;
}

/** « (mudança, Alfragide → Almada)» para pôr a seguir ao n.º do pedido — ou nada. */
export function entreParentesis(sobre: string | null | undefined): string {
  const s = String(sobre ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  return s ? ` (${s})` : "";
}
