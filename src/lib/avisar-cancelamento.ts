import { perfilDoProfissional } from "./db";
import { avisarOClienteDoPedido } from "./avisos-ao-cliente";
import { avisoSemOTrabalho } from "./textos-dos-avisos-ao-profissional";
import { avisoDoFimNoTelemovel } from "./fim-do-pedido";

/**
 * UM PEDIDO CANCELADO AVISA QUEM ESTAVA NELE — 29-10-2026 (S19, BO23 e BO24).
 *
 * *«Os cancelamentos não avisam ninguém.»* Cancelar pela Mesa ou pelo cliente
 * encerrava as negociações em silêncio: o profissional contratado só sabia
 * quando aparecesse à porta, e o motivo (obrigatório quando há compromisso)
 * ficava só no histórico.
 *
 *   · cada profissional com proposta em aberto ou contratado: aviso no
 *     telemóvel, com o motivo; o contratado também por WhatsApp (se o ligou);
 *   · o cliente, quando foi a CLYON a cancelar: aviso no telemóvel.
 *
 * As negociações lêem-se ANTES de cancelar (depois estão todas «morta»).
 * Nunca lança: o cancelamento já está gravado.
 *
 * DESDE A d94 (23-11-2026) o aviso no telemóvel e a notificação no sino saem
 * da função única do fim do pedido (`fimDoPedido`, que `cancelarPedido` e
 * `updateSimulatorOrder` chamam), uma vez por profissional. Aqui fica o que é
 * só deste gesto: o WhatsApp ao contratado (o canal de sempre) e o aviso ao
 * cliente.
 */
const COM_O_PROFISSIONAL = new Set(["aberta", "aguarda_contratacao", "acordada"]);

export async function avisarDoCancelamento(c: {
  pedidoId: number;
  negociacoes: Array<{ id: unknown; estado: unknown; providerId: unknown }>;
  motivo: string | null;
  porQuem: "cliente" | "clyon";
  /** O cliente já é avisado por outro lado (o aviso do estado, no PATCH do pedido). */
  semAvisoAoCliente?: boolean;
  /**
   * d186 (01-12-2026): o «Arquivar» da Mesa não é um cancelamento — ao cliente
   * e ao contratado diz-se «arquivado». Por omissão, cancelado.
   */
  fim?: "cancelado" | "arquivado";
}): Promise<void> {
  const fim = c.fim ?? "cancelado";
  /*
   * d203 (dono, 03-12-2026): um CANCELAMENTO avisa pela função única —
   * `avisarTodosDoCancelamento`, que `fimDoPedido` chama em todos os caminhos
   * (o cliente por WhatsApp, email e app; o contratado por WhatsApp, email e
   * app), com a chave que impede o segundo aviso. Aqui fica só o «Arquivar».
   */
  if (fim === "cancelado") return;
  try {
    const afectadas = (c.negociacoes ?? []).filter((n) => COM_O_PROFISSIONAL.has(String(n.estado)));
    for (const n of afectadas.filter((x) => String(x.estado) === "acordada")) {
      try {
        const perfil = await perfilDoProfissional(Number(n.providerId));
        const telefone = typeof perfil?.phone === "string" ? perfil.phone.trim() : "";
        if (!telefone) continue;
        const { enviarAvisoWhatsApp } = await import("./whatsapp-cloud");
        const aviso =
          fim === "arquivado"
            ? avisoDoFimNoTelemovel("arquivado", c.pedidoId, c.motivo)
            : avisoSemOTrabalho({ pedidoId: c.pedidoId, porque: "cancelado", motivo: c.motivo });
        await enviarAvisoWhatsApp(telefone, aviso.body);
      } catch (err) {
        console.error("[avisar-cancelamento] WhatsApp ao contratado:", err instanceof Error ? err.message : err);
      }
    }
    if (c.porQuem === "clyon" && !c.semAvisoAoCliente) {
      // d186: sem o motivo interno (`avisos-ao-cliente.ts`).
      await avisarOClienteDoPedido(c.pedidoId, fim);
    }
  } catch (err) {
    console.error("[avisar-cancelamento]", err instanceof Error ? err.message : err);
  }
}
