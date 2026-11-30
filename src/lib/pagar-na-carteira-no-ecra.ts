/**
 * O «PAGAR» DA CARTEIRA NO ECRÃ — d167 (CEO e dono, 30-11-2026). Sem imports:
 * o painel do parceiro e a app CLYON Pro leem daqui o mesmo tipo, as mesmas
 * frases e a mesma conta do total marcado. Os números vêm todos do site.
 */

/** O bloco `pagar` de `GET /api/profissionais/carteira`. `null` sem nada a pagar. */
export type PagarDaCarteira = {
  /** O total do que deve (as dívidas abaixo). */
  total: number;
  dividas: Array<{ negociacaoId: number; pedidoId: number | null; titulo: string; total: number }>;
  /** A referência (ou o MB WAY) que gerou e ainda vale. */
  vivo: {
    id: number;
    metodo: "multibanco" | "mbway";
    entidade: string | null;
    referencia: string | null;
    valor: number;
    expiraEm: string | null;
    negociacoes: number[];
  } | null;
  /** O telemóvel do perfil, para o MB WAY. */
  telemovel: string | null;
};

/** A resposta de `POST /api/profissionais/divida`. */
export type RespostaDoPagar = {
  ok: true;
  reaproveitada: boolean;
  referencia: { metodo: "multibanco" | "mbway"; entidade: string | null; referencia: string | null; expiraEm: string | null; valor: number };
  pagamento: { id: number; total: number; negociacoes: number[] };
};

export const PAGAR = "Pagar";
export const PAGAR_SO_ALGUNS = "Pagar só alguns trabalhos";
export const PAGAR_TODOS = "Pagar o total";

const euros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

/** O total dos marcados, em cêntimos certos — o que «Pagar» vai pedir. */
export function totalDasMarcadas(
  dividas: ReadonlyArray<{ negociacaoId: number; total: number }>,
  marcadas: ReadonlySet<number> | ReadonlyArray<number>,
): number {
  const m = new Set(marcadas);
  return dividas.filter((d) => m.has(d.negociacaoId)).reduce((s, d) => s + Math.round(d.total * 100), 0) / 100;
}

/** «1 pagamento de 40,00 € · 4 trabalhos» — como o backoffice o mostra. */
export function rotuloDoAgrupado(valor: number, trabalhos: number): string {
  return `1 pagamento de ${euros(valor)} · ${trabalhos} ${trabalhos === 1 ? "trabalho" : "trabalhos"}`;
}

/**
 * O AVISO AO PARCEIRO SEM NÚMEROS DE REFERÊNCIA — os avisos (WhatsApp, email,
 * app) dizem quanto deve e mandam-no à carteira, onde gera a referência na hora.
 */
export function avisoDeDividaNaCarteira(total: number): string {
  return `Deve ${euros(total)} à CLYON — pague na carteira, em «Pagar» (Multibanco ou MB WAY).`;
}

/** Depois de pedir o MB WAY. */
export function avisoDoMbwayEnviado(valor: number): string {
  return `Enviámos o pedido de ${euros(valor)} para o seu MB WAY — abra a aplicação e confirme (tem 5 minutos).`;
}

/** Por baixo da referência. */
export const COMO_PAGAR_A_REFERENCIA =
  "Pague no homebanking ou numa caixa Multibanco, pelo valor exato. Quando o pagamento entrar, cada trabalho fica pago e a carteira atualiza sozinha.";

/** Por cima da lista de «Pagar só alguns trabalhos». */
export const MARQUE_OS_TRABALHOS = "Desmarque os que não quer pagar agora. Os outros ficam por pagar, com o mesmo prazo.";
