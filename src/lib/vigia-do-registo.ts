/**
 * O VIGIA DO REGISTO — d210 (CEO e dono, 04-12-2026). PURO.
 *
 * O #732: a cliente respondeu SIM ao resumo, o pedido nasceu 67 s depois, e a
 * função da ponte (60 s) foi cortada a meio do envio aos parceiros. Ficou um
 * pedido sem a mensagem «Pedido #N registado», sem envio e sem passagem à
 * equipa — ninguém sabia que estava parado.
 *
 * A mensagem agora sai logo que o pedido nasce (`registarARecolha`), mas uma
 * função cortada pode sempre deixar alguma coisa a meio. Por isso a passagem
 * do assistente (de 10 em 10 minutos) vê os pedidos que a Vitória registou há
 * mais de 3 minutos (e menos de 2 horas): se nenhuma mensagem saiu para o
 * cliente desde que o pedido nasceu, a conversa passa à equipa na Mesa, uma
 * vez por pedido, com o motivo (e se o envio aos parceiros também não
 * começou).
 */

/** Antes disto, a função do registo ainda pode estar a correr. */
export const MINUTOS_ATE_AO_VIGIA = 3;
/** Depois disto, o pedido já não é «acabado de registar»: é da Mesa de sempre. */
export const MINUTOS_DE_VIGIA = 120;
/**
 * Só os pedidos que nasceram com a mensagem primeiro (o deploy da d210); os de
 * antes, a equipa trata-os à mão. Em UTC, como a base.
 */
export const VIGIA_DESDE = "2026-12-04 14:00:00";
/** A marca no histórico do pedido: o vigia passa uma vez só. */
export const MARCA_DO_VIGIA = "Vigia do registo (d210)";

export type PedidoAcabadoDeRegistar = {
  pedidoId: number;
  /** Minutos desde que o pedido nasceu. */
  minutos: number;
  /** Saiu alguma mensagem para o cliente desde que o pedido nasceu. */
  saiuMensagem: boolean;
  /** O envio automático aos parceiros começou (há linha em `envioAutomaticoAosParceiros`). */
  temEnvio: boolean;
  /** O vigia já passou por este pedido. */
  jaVigiado: boolean;
};

/** O motivo para passar à equipa, ou null se está tudo bem (ou ainda é cedo). */
export function motivoDoVigia(p: PedidoAcabadoDeRegistar): string | null {
  if (p.jaVigiado) return null;
  if (!(p.minutos >= MINUTOS_ATE_AO_VIGIA && p.minutos <= MINUTOS_DE_VIGIA)) return null;
  if (p.saiuMensagem) return null;
  return (
    `O registo automático falhou: o pedido #${p.pedidoId} nasceu há ${Math.round(p.minutos)} min e o cliente não recebeu a mensagem do registo` +
    (p.temEnvio ? "" : ", nem o envio aos parceiros começou") +
    " — confirmar com ele e enviar na Mesa"
  );
}
