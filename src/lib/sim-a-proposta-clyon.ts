import { eUmSimAoValorUnico } from "./valor-unico-no-whatsapp";
import { precoDaPropostaClyon } from "./proposta-clyon-ao-cliente";
import { normalizar } from "./ler-a-resposta";

/**
 * O SIM A UMA PROPOSTA TRABALHO CLYON, PELO WHATSAPP — d194 (CEO e dono,
 * 02-12-2026; o caso #717).
 *
 * A proposta de um Trabalho CLYON diz «Responda SIM e fica reservado». O
 * cliente respondia «SIM» e a Vitória ficava calada: a guarda dos Trabalhos
 * CLYON (02-10-2026) deixava passar um obrigado sem resposta, e o
 * `eSoUmObrigado` conta «sim» como obrigado. Nenhum caminho do WhatsApp
 * chamava o `depoisDoSimDoCliente` (d130). Desde hoje:
 *
 *   1. com a proposta enviada e ainda sem resposta, o SIM («sim», «SIM», «ok
 *      aceito», «pode avançar», e o «1» quando a última mensagem o dava como
 *      opção) regista o sim e atribui ao parceiro reservado pelo caminho de
 *      sempre (d130); um trabalho já atribuído segue com quem o tem;
 *   2. sem parceiro, ou com o valor da proposta a não bater com o do parceiro
 *      (o parceiro é isento de IVA e a proposta disse «+ IVA»; o acordado com
 *      ele é outro), passa à equipa com o motivo «disse SIM à proposta CLYON
 *      #N — <porquê>». NUNCA em silêncio;
 *   3. tratado o SIM, a Vitória envia logo a mensagem de adjudicação — o
 *      MESMO texto do «Enviar adjudicação» (`mensagemDeAdjudicacao`). É a
 *      resposta ao SIM dele, e não uma rotina (fora da «uma automática por
 *      dia»). O botão na Mesa fica para reenviar à mão.
 *
 * O «sim» continua a ser um obrigado em todos os outros sítios: só aqui, com
 * uma proposta à espera, é um sim.
 *
 * Puro: quem lê a base é `sim-a-proposta-clyon-na-base.ts`.
 */

/** «1» só conta quando a última mensagem que lhe saiu o dava como opção («1 — …», «Responda 1»). */
export function aUltimaDavaOUm(ultimaSaida: string | null | undefined): boolean {
  // Sem o `normalizar`: aqui contam as linhas e os travessões.
  const t = (ultimaSaida ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  return /(^|\n)\s*1\s*[-–—.):]/.test(t) || /\bresponda\s+(com\s+)?(o\s+)?["«]?1\b/.test(t);
}

/**
 * É UM SIM À PROPOSTA? — «sim», «SIM!», «ok aceito», «sim pode avançar», e o
 * «1» quando era a opção. Um «ok» ou um «obrigado» sozinhos não são um sim
 * (ver `eSoUmOk`).
 */
export function eUmSimAPropostaClyon(texto: string | null | undefined, o: { umEOpcao?: boolean } = {}): boolean {
  const t = normalizar(texto ?? "")
    .replace(/[\p{Extended_Pictographic}\p{Cf}]/gu, " ")
    .replace(/[.!,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return false;
  if (t === "1") return o.umEOpcao === true;
  if (eSoUmOk(t)) return false;
  return eUmSimAoValorUnico(t);
}

/** «ok», «okay», «certo» sozinhos: talvez sim, talvez «li» — à equipa, nunca em silêncio nem como sim. */
export function eSoUmOk(texto: string | null | undefined): boolean {
  const t = normalizar(texto ?? "")
    .replace(/[\p{Extended_Pictographic}\p{Cf}]/gu, " ")
    .replace(/[.!,]+/g, " ")
    .trim();
  return /^(ok|okay|okey|oki|certo|ta bem|esta bem)$/.test(t);
}

/** O que se sabe do Trabalho CLYON quando chega a resposta. */
export type EstadoDoSimClyon = {
  pedidoId: number;
  /** A proposta foi ao cliente (`propostaEnviadaEm`). */
  propostaEnviada: boolean;
  /** Ele já aceitou esta versão (app, Vitória, telefone). */
  precoAceite: boolean;
  /** A reserva da d130, se a há. */
  reserva: { tipo: "reserva" | "falta_o_sim"; providerId: number | null; profissional: string | null } | null;
  /** A negociação já atribuída (acordada e não retirada), se a há. */
  atribuida: { negociacaoId: number; providerId: number; profissional: string | null; valorAcordado: number | null } | null;
  /** O valor da proposta ao parceiro (`valorFixoClyon`). */
  valorDaProposta: number | null;
  /** O parceiro que fica (o reservado, ou o atribuído) é isento de IVA, com o regime confirmado. */
  parceiroIsento: boolean;
};

export type DecisaoDoSimClyon =
  /** Não há proposta à espera, ou a mensagem não é um sim: segue o caminho de sempre. */
  | { tipo: "seguir" }
  /** À equipa, com o motivo; `registarOSim`: o «Aceito este preço» grava-se na mesma. */
  | { tipo: "equipa"; registarOSim: boolean; motivo: string; mensagem: string }
  /** Regista o sim e segue pelo caminho dado; a seguir, a adjudicação. */
  | { tipo: "aceitar"; caminho: "reserva" | "falta_o_sim" | "atribuida" };

/** A Mesa das conversas: «disse SIM à proposta CLYON #N — porquê». */
export function motivoDoSimAPropostaClyon(pedidoId: number, porque: string): string {
  return `Disse SIM à proposta CLYON #${pedidoId} — ${porque}`;
}

/** O que a Vitória diz quando o sim ficou registado e a equipa trata do resto. */
export const SIM_REGISTADO_A_EQUIPA_SEGUE =
  "Obrigada pela confirmação! Fica registado, e os meus colegas dizem-lhe já por aqui os passos seguintes.";

/** O que a Vitória diz quando o valor tem de ser confirmado antes. */
export const SIM_COM_VALOR_POR_CONFIRMAR =
  "Obrigada pela resposta! Passo já aos meus colegas, que confirmam o valor consigo por aqui antes de avançar.";

/** O que a Vitória diz a um «ok» sozinho depois da proposta. */
export const OK_A_PROPOSTA_A_EQUIPA =
  "Obrigada! Passo aos meus colegas, que confirmam consigo por aqui se avançamos.";

const euros = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2).replace(".", ",")} €`;

/**
 * A DECISÃO. `texto` já é um sim (`eUmSimAPropostaClyon`) ou um «ok»
 * sozinho (`eSoUmOk`); outra coisa segue o caminho de sempre.
 */
export function decidirOSimAPropostaClyon(texto: string, e: EstadoDoSimClyon, o: { umEOpcao?: boolean } = {}): DecisaoDoSimClyon {
  if (!e.propostaEnviada || e.precoAceite) return { tipo: "seguir" };
  const sim = eUmSimAPropostaClyon(texto, o);
  if (!sim) {
    if (eSoUmOk(texto)) {
      return {
        tipo: "equipa",
        registarOSim: false,
        motivo: `Respondeu «ok» à proposta CLYON #${e.pedidoId} — confirmar se aceita`,
        mensagem: OK_A_PROPOSTA_A_EQUIPA,
      };
    }
    return { tipo: "seguir" };
  }

  const quem =
    e.reserva?.providerId != null
      ? { profissional: e.reserva.profissional, caminho: e.reserva.tipo === "falta_o_sim" ? ("falta_o_sim" as const) : ("reserva" as const) }
      : e.atribuida
        ? { profissional: e.atribuida.profissional, caminho: "atribuida" as const }
        : null;
  if (!quem) {
    return {
      tipo: "equipa",
      registarOSim: true,
      motivo: motivoDoSimAPropostaClyon(e.pedidoId, "não há parceiro reservado nem escolhido: escolher e enviar a adjudicação"),
      mensagem: SIM_REGISTADO_A_EQUIPA_SEGUE,
    };
  }
  const nome = quem.profissional?.trim() || "o parceiro";
  if (e.parceiroIsento) {
    return {
      tipo: "equipa",
      registarOSim: false,
      motivo: motivoDoSimAPropostaClyon(
        e.pedidoId,
        `${nome} é isento de IVA e a proposta foi com IVA${e.valorDaProposta != null ? ` («${euros(e.valorDaProposta)} + IVA»)` : ""}: acertar o valor com o cliente`,
      ),
      mensagem: SIM_COM_VALOR_POR_CONFIRMAR,
    };
  }
  const acordado = quem.caminho === "atribuida" ? e.atribuida?.valorAcordado ?? null : null;
  if (acordado != null && e.valorDaProposta != null && Math.abs(acordado - e.valorDaProposta) > 0.005) {
    return {
      tipo: "equipa",
      registarOSim: false,
      motivo: motivoDoSimAPropostaClyon(
        e.pedidoId,
        `a proposta foi de ${euros(e.valorDaProposta)} + IVA e o acordado com ${nome} é ${euros(acordado)}: acertar o valor`,
      ),
      mensagem: SIM_COM_VALOR_POR_CONFIRMAR,
    };
  }
  return { tipo: "aceitar", caminho: quem.caminho };
}

/** As linhas do histórico do pedido. */
export const HISTORICO_DO_SIM = {
  sim: "O cliente disse SIM à proposta pelo WhatsApp — o sim fica registado (d194).",
  adjudicacao:
    "A Vitória enviou ao cliente a mensagem de adjudicação (a mesma do «Enviar adjudicação»), logo a seguir ao SIM dele (d194). O botão fica para reenviar à mão.",
  adjudicacaoNaoSaiu: (porque: string) =>
    `O cliente disse SIM e o trabalho seguiu, mas a mensagem de adjudicação não saiu sozinha (${porque}) — envie-a à mão (d194).`,
};

/**
 * O VALOR AO CLIENTE NA ADJUDICAÇÃO — o preço da proposta que ele aceitou
 * (`precoDaPropostaClyon`); sem fatura, o valor sem IVA (como a conta em
 * degraus do cartão, `contaDoTrabalhoClyon`: o teste d194 confere-os).
 */
export function valorDaAdjudicacaoClyon(
  t: { valorFixo: number; taxa: number | null; precoAoCliente: number | null },
  semFactura: boolean,
): { semIva: number; total: number } | null {
  const p = precoDaPropostaClyon(t);
  if (!p) return null;
  return { semIva: p.semIva, total: semFactura ? p.semIva : p.total };
}
