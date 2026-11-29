import {
  aceitar,
  desistir,
  type Negociacao,
  type Proposta,
  type ResultadoDaAccao,
} from "./negociacao";
import type { Taxas } from "./taxas-plataforma";
import { pedidoArrumado } from "./pedido-arrumado";

/**
 * OS TRABALHOS CLYON — valor fixo, aceitar ou recusar.
 *
 * *«Quero criar uma função no site para gerar trabalhos nas contas dos
 * profissionais (…) são trabalhos que nós já negociámos e já temos os valores,
 * só precisamos de alguém para realizar (…) vai como "pedido oferecido pela
 * CLYON, valor fixo"; os pros podem aceitar ou recusar, como se fosse uma
 * venda.»* — 02-10-2026.
 *
 * O dono decidiu, nesse dia, com as hipóteses à frente:
 *   · o valor fixo é O QUE O PROFISSIONAL RECEBE — sem comissão descontada. A
 *     margem da CLYON está no preço que ela combinou com o cliente, por fora;
 *   · distribuído a vários, quem aceita fica numa lista e A CLYON ESCOLHE;
 *     enviado só a um, aceitar fecha (a escolha já foi feita ao enviar);
 *   · o profissional é pago pela CLYON, na carteira, depois de confirmado;
 *   · o cliente não recebe mensagens automáticas destes trabalhos — só o aviso
 *     quando a data muda.
 *
 * NÃO É UM FLUXO NOVO: é uma negociação como as outras, com três diferenças.
 * Nasce com uma proposta da CLYON já em cima da mesa (o valor fixo, do lado do
 * cliente), com as taxas a zero (o que se propõe é o que se recebe), e o
 * profissional não pode contrapropor. A partir daí o motor é o de sempre:
 * aceitar deixa-a «à espera de contratação», contratar fecha-a, e o resto —
 * agenda, execução, confirmação, carteira, levantamento — já sabe o caminho.
 *
 * ESTE FICHEIRO É LEVE DE PROPÓSITO: os ecrãs (o cartão do profissional, a
 * página do backoffice) importam-no. Os textos do WhatsApp, que puxam o
 * assistente, vivem em `aviso-de-oferta-clyon.ts`, do lado do servidor.
 */

/** Como a oferta chegou a este profissional. */
export type ModoDaOferta =
  /** A vários: quem aceita fica numa lista, e a CLYON escolhe. */
  | "distribuida"
  /** Só a ele, escolhido pela CLYON: aceitar fecha. */
  | "directa";

export function modoDaOferta(v: unknown): ModoDaOferta | null {
  return v === "distribuida" || v === "directa" ? v : null;
}

/**
 * As taxas de uma negociação de valor fixo: zero dos dois lados.
 *
 * Do lado do profissional, porque o valor fixo é o que ele recebe. Do lado do
 * cliente, porque o cliente desta negociação é a própria CLYON — o preço que o
 * cliente verdadeiro paga foi combinado por fora, e não passa por esta conta.
 */
export const TAXAS_DA_OFERTA: Taxas = { cliente: 0, profissional: 0 };

/**
 * A TAXA DE UM TRABALHO CLYON — 08-10-2026.
 *
 * *«O pedido ao ser criado vem com o valor final que será cobrado pelo serviço
 * (…) ex.: 350 que o cliente aceitou pagar; ao criá-lo vamos colocar os 20 %
 * de taxa; para o pro vai aparecer "trabalho oferecido pela CLYON no valor de
 * 350, ganhos estimados de 280, deseja aceitar?"»* — e as taxas são três: 10,
 * 15 ou 20 %.
 *
 * Desde aí o valor de um Trabalho CLYON é o PREÇO AO CLIENTE, sem IVA, e a
 * negociação nasce com a taxa do lado do profissional — o motor de sempre
 * (`quantoOProfissionalRecebe`) dá-lhe os 280 €, a carteira paga-lhos, e a
 * CLYON fica com 70 €. Os trabalhos de antes ficam com `TAXAS_DA_OFERTA`: o
 * valor deles era o que o profissional recebia.
 */
export const TAXAS_DO_TRABALHO_CLYON = [0.1, 0.15, 0.2] as const;

/**
 * A TAXA POR ESCALÃO — 19-10-2026. *«Vamos colocar as taxas com valores
 * escalonados: abaixo de 200, 10 %; abaixo de 600, 15 %; acima de 601, 20 %.»*
 * Pelo valor sem IVA, e sem buracos: até 199,99 € → 10 %; de 200 a 600 € →
 * 15 %; mais de 600 € → 20 % (decisão dele para os limites). É a taxa que o
 * ecrã escolhe sozinho; quem oferece pode escolher outra das três.
 */
/** Os limites, sem IVA: 200 € já é o segundo escalão, e 600 € ainda é. */
export const INICIO_DO_SEGUNDO_ESCALAO = 200;
export const FIM_DO_SEGUNDO_ESCALAO = 600;
const [TAXA_DO_PRIMEIRO, TAXA_DO_SEGUNDO, TAXA_DO_TERCEIRO] = TAXAS_DO_TRABALHO_CLYON;

export function taxaPeloValor(valor: number): (typeof TAXAS_DO_TRABALHO_CLYON)[number] {
  if (valor < INICIO_DO_SEGUNDO_ESCALAO) return TAXA_DO_PRIMEIRO;
  if (valor <= FIM_DO_SEGUNDO_ESCALAO) return TAXA_DO_SEGUNDO;
  return TAXA_DO_TERCEIRO;
}

/*
 * OS ESCALÕES E AS TAXAS EM PALAVRAS, LIDOS DAQUI — 28-10-2026 (d8). O ecrã
 * dos Trabalhos CLYON e o erro da rota escreviam «10 %, 15 % ou 20 %» à mão:
 * mudar uma taxa aqui deixava-os a dizer a antiga.
 */
const pontos = (t: number) => `${Math.round(t * 100)} %`;
const emEuros = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(2).replace(".", ",")} €`;

/** «Pelo valor sem IVA: até 199,99 € → 10 % · de 200 a 600 € → 15 % · mais de 600 € → 20 %.» */
export const ESCALOES_EM_PALAVRAS =
  `Pelo valor sem IVA: até ${emEuros(INICIO_DO_SEGUNDO_ESCALAO - 0.01)} → ${pontos(TAXA_DO_PRIMEIRO)} · ` +
  `de ${INICIO_DO_SEGUNDO_ESCALAO} a ${emEuros(FIM_DO_SEGUNDO_ESCALAO)} → ${pontos(TAXA_DO_SEGUNDO)} · ` +
  `mais de ${emEuros(FIM_DO_SEGUNDO_ESCALAO)} → ${pontos(TAXA_DO_TERCEIRO)}.`;

/** «Escolha a taxa: 10 %, 15 % ou 20 %.» */
export const ESCOLHA_A_TAXA = `Escolha a taxa: ${TAXAS_DO_TRABALHO_CLYON.slice(0, -1).map(pontos).join(", ")} ou ${pontos(
  TAXAS_DO_TRABALHO_CLYON[TAXAS_DO_TRABALHO_CLYON.length - 1],
)}.`;

/**
 * ABAIXO DO ESCALÃO, SÓ COM O MOTIVO ESCRITO — 25-10-2026 (decisão d18).
 *
 * O dono manteve os três escalões. Quem escolher à mão uma taxa ABAIXO da do
 * escalão do valor escreve porquê; sem o motivo, não se grava. Subir acima do
 * escalão não pede nada. O motivo fica no trabalho (`motivoTaxaClyon`) e
 * lê-se no cartão do trabalho e nos Pagamentos.
 */
export const MOTIVO_DA_TAXA_MINIMO = 5;
export const MOTIVO_DA_TAXA_MAXIMO = 300;

/** A taxa escolhida fica abaixo da do escalão deste valor? */
export function taxaAbaixoDoEscalao(valor: number, taxa: number): boolean {
  return taxa < taxaPeloValor(valor) - 1e-9;
}

const emPct = (t: number) => `${Math.round(t * 100)} %`;

/**
 * O motivo que se grava com a taxa: nulo quando a taxa não fica abaixo do
 * escalão (não se pede, e um que venha não se guarda); o texto, aparado,
 * quando fica — e, sem ele, o erro que o ecrã mostra.
 */
export function lerMotivoDaTaxa(
  valor: number,
  taxa: number,
  motivo: unknown,
): { ok: true; motivo: string | null } | { ok: false; erro: string } {
  if (!taxaAbaixoDoEscalao(valor, taxa)) return { ok: true, motivo: null };
  const texto = typeof motivo === "string" ? motivo.replace(/\s+/g, " ").trim() : "";
  if (texto.length < MOTIVO_DA_TAXA_MINIMO) {
    return {
      ok: false,
      erro:
        `A taxa de ${emPct(taxa)} fica abaixo da do escalão deste valor (${emPct(taxaPeloValor(valor))}). ` +
        "Escreva o motivo — sem ele, não se grava.",
    };
  }
  return { ok: true, motivo: texto.slice(0, MOTIVO_DA_TAXA_MAXIMO) };
}

/** Para o ecrã: com o que está escrito, falta o motivo para poder gravar? */
export function faltaOMotivoDaTaxa(valor: string, taxa: number | null, motivo: string): boolean {
  const lido = lerValorFixo(valor);
  if (!lido.ok || taxa == null) return false;
  return !lerMotivoDaTaxa(lido.valor, taxa, motivo).ok;
}

/** «20», «20 %», 20, 0.2 → 0,20 — e só uma das três. */
export function lerTaxaDoTrabalho(v: unknown): { ok: true; taxa: number } | { ok: false; erro: string } {
  const n =
    typeof v === "number"
      ? v
      : typeof v === "string"
        ? Number(v.replace("%", "").replace(",", ".").trim())
        : NaN;
  const fraccao = n > 1 ? n / 100 : n;
  const certa = TAXAS_DO_TRABALHO_CLYON.find((t) => Math.abs(t - fraccao) < 1e-9);
  return certa != null ? { ok: true, taxa: certa } : { ok: false, erro: ESCOLHA_A_TAXA };
}

/** As taxas da negociação de um Trabalho CLYON: nada ao cliente, a taxa ao profissional. */
export function taxasDoTrabalhoClyon(taxa: number): Taxas {
  return { cliente: 0, profissional: taxa };
}

export const VALOR_FIXO_MINIMO = 10;
export const VALOR_FIXO_MAXIMO = 20_000;

/** Um valor em euros, «250», «250,5», «250.50 €» → 250.5, aos cêntimos, entre os limites. */
function lerEuros(
  v: unknown,
  emFalta: string,
  oQue: string,
): { ok: true; valor: number } | { ok: false; erro: string } {
  const texto = typeof v === "number" ? String(v) : typeof v === "string" ? v : "";
  const limpo = texto.replace("€", "").replace(/\s/g, "").replace(",", ".");
  const n = Number(limpo);
  if (!limpo || !Number.isFinite(n)) return { ok: false, erro: emFalta };
  if (n < VALOR_FIXO_MINIMO) return { ok: false, erro: `${oQue} tem de ser pelo menos ${VALOR_FIXO_MINIMO} €.` };
  if (n > VALOR_FIXO_MAXIMO) return { ok: false, erro: "Esse valor parece demasiado alto. Confirme." };
  return { ok: true, valor: Math.round(n * 100) / 100 };
}

/** O valor de um Trabalho CLYON: o preço ao cliente, sem IVA (08-10-2026). */
export function lerValorFixo(
  v: unknown,
): { ok: true; valor: number } | { ok: false; erro: string } {
  return lerEuros(v, "Escreva o valor do trabalho, sem IVA.", "O valor do trabalho");
}

/**
 * O PREÇO AO CLIENTE de um Trabalho CLYON ANTIGO, sem IVA — 08-10-2026. Nos de
 * antes, o valor era o que o profissional recebia, e o preço ao cliente fica à
 * parte: o lucro é a diferença. Os mesmos limites e o mesmo jeito de escrever.
 */
export function lerPrecoAoCliente(
  v: unknown,
): { ok: true; valor: number } | { ok: false; erro: string } {
  return lerEuros(v, "Escreva o preço combinado com o cliente, sem IVA.", "O preço ao cliente");
}

/**
 * A mesa com que a negociação nasce: a proposta da CLYON, pendente.
 *
 * Do lado do CLIENTE de propósito — é desse lado que está quem paga o trabalho
 * ao profissional. Aceitá-la é o `aceitar` de sempre, e o motor já sabe que
 * isso deixa a negociação «à espera de contratação».
 */
export function propostasDaOferta(valor: number, agora: Date): Proposta[] {
  return [{ por: "cliente", valor, criadaEm: agora, estado: "pendente" }];
}

export const SO_ACEITAR_OU_RECUSAR = "Este trabalho tem valor fixo: só pode aceitar ou recusar.";

/**
 * O profissional responde à oferta. O motor é o das negociações; aqui só se
 * fecha o que numa oferta não existe.
 *
 *   · `propor` — recusado: o valor é fixo;
 *   · `aceitar` — o `aceitar` de sempre: «à espera de contratação», com o
 *     valor fixo como acordado;
 *   · `desistir` (o «Recusar» do ecrã) — o de sempre.
 *
 * NUMA OFERTA DIRECTA, ACEITAR FECHA (`aceitarFechaLogo`) — mas não aqui. Quem
 * a fecha é `atribuirOfertaClyon`, numa transacção: esta função não sabe se
 * outro profissional ficou com o trabalho entretanto, e a base sabe.
 */
export function responderAOferta(n: Negociacao, accao: unknown, agora: Date): ResultadoDaAccao {
  if (accao === "propor") return { ok: false, erro: SO_ACEITAR_OU_RECUSAR };
  if (accao === "aceitar") return aceitar(n, "profissional", agora);
  if (accao === "desistir" || accao === "recusar") return desistir(n, "profissional", agora);
  return { ok: false, erro: "Ação desconhecida." };
}

/** Enviada só a ele, a escolha já está feita: aceitar dá-lhe o trabalho. */
export function aceitarFechaLogo(modo: ModoDaOferta): boolean {
  return modo === "directa";
}

/*
 * ── O BACKOFFICE: em que pé está cada trabalho ─────────────────────────────
 */

export type NegociacaoDaOferta = {
  negociacaoId: number;
  providerId: number;
  profissional: string;
  estado: string;
  modo: ModoDaOferta | null;
  atribuidaEm: string | null;
  execucaoEnviadaEm: string | null;
  confirmadoEm: string | null;
  pagoEm: string | null;
  /** d137: a empresa foi tirada do trabalho (`tirar-a-empresa.ts`) — não conta como recusa. */
  retiradaEm?: string | null;
};

export type FaseDaOferta =
  /** Ninguém respondeu ainda. */
  | "a_espera"
  /** Há quem tenha aceitado: falta a CLYON escolher. */
  | "escolher"
  /** Todos os que a receberam recusaram. */
  | "sem_ninguem"
  /** Tem profissional; ainda não foi feito. */
  | "atribuida"
  /** O profissional diz que está feito: falta a CLYON confirmar. */
  | "por_confirmar"
  /** Confirmado: o valor está na carteira dele. */
  | "confirmada"
  /** Transferido ao profissional. */
  | "paga"
  /** O pedido foi cancelado ou arquivado antes de o trabalho ser feito (08-10-2026). */
  | "cancelada";

export type ResumoDaOferta = {
  fase: FaseDaOferta;
  enviados: number;
  interessados: NegociacaoDaOferta[];
  recusaram: number;
  atribuida: NegociacaoDaOferta | null;
};

export function resumoDaOferta(
  negociacoes: NegociacaoDaOferta[],
  /**
   * O estado do pedido. Arquivado ou cancelado, o trabalho que não chegou a
   * ser feito é «cancelada» — e não «Ninguém aceitou», que era o que as
   * negociações encerradas davam a ler (08-10-2026).
   */
  estadoDoPedido: string | null = null,
): ResumoDaOferta {
  const atribuida = negociacoes.find((n) => n.estado === "acordada") ?? null;
  const interessados = negociacoes.filter((n) => n.estado === "aguarda_contratacao");
  const recusaram = negociacoes.filter((n) => n.estado === "desistida").length;
  const enviados = negociacoes.length;

  let fase: FaseDaOferta;
  if (atribuida) {
    if (atribuida.pagoEm) fase = "paga";
    else if (atribuida.confirmadoEm) fase = "confirmada";
    else if (atribuida.execucaoEnviadaEm) fase = "por_confirmar";
    else fase = "atribuida";
  } else if (interessados.length > 0) {
    fase = "escolher";
  } else if (enviados > 0 && negociacoes.every((n) => n.estado === "desistida" || n.estado === "morta")) {
    /*
     * d137: com a empresa tirada e ninguém a ter recusado, o trabalho está «à
     * espera» do caminho que a equipa escolher (voltar a oferecer, ou passar a
     * negociação) — quem ficou de fora quando ela foi escolhida não recusou.
     */
    const tirada = negociacoes.some((n) => n.retiradaEm != null);
    const recusaramMesmo = negociacoes.some((n) => n.estado === "desistida" && n.retiradaEm == null);
    fase = tirada && !recusaramMesmo ? "a_espera" : "sem_ninguem";
  } else {
    fase = "a_espera";
  }
  if (pedidoArrumado(estadoDoPedido) && fase !== "por_confirmar" && fase !== "confirmada" && fase !== "paga") {
    fase = "cancelada";
  }
  return { fase, enviados, interessados, recusaram, atribuida };
}

export const ROTULO_DA_FASE: Record<FaseDaOferta, string> = {
  a_espera: "À espera de resposta",
  escolher: "Escolher profissional",
  sem_ninguem: "Ninguém aceitou",
  atribuida: "Atribuído",
  por_confirmar: "Feito — confirmar",
  confirmada: "Confirmado",
  paga: "Pago ao profissional",
  cancelada: "Cancelado",
};

/*
 * ── MUDAR O VALOR COM ALGUÉM ATRIBUÍDO — 11-11-2026 (dono, o #505) ─────────
 *
 * *«Só queria mudar o valor porque já está acordado com ele. Redistribuir tem
 * de ser uma opção à parte.»* A frase que o ecrã mostra (e a confirmação
 * repete) antes de gravar: o trabalho fica com ele, e só ele é avisado.
 */
export function mensagemDeValorComAtribuido(profissional: string | null | undefined): string {
  const quem = (profissional ?? "").trim() || "o profissional atribuído";
  return `Mantém-se com ${quem}; só o valor muda e ${quem} é avisado. Não volta a ser oferecido a mais ninguém.`;
}

/**
 * REDISTRIBUIR UM DE VALOR FIXO — d151 (29-11-2026). *«Coloca a opção de
 * redistribuir aqui»* — o dono, no cartão de valor fixo da Mesa.
 *
 * O «Redistribuir» da Mesa é a rota de sempre (`negociacoes/redistribuir`):
 * alcança quem ainda não tem o pedido pela regra do raio e das categorias, e
 * não toca em quem já o tem. Num de valor fixo, os novos recebem A MESMA
 * OFERTA — o valor fixo e a taxa do trabalho, para aceitar ou recusar — e não
 * uma negociação aberta. Sem isto, chegavam-lhes «proponha o seu valor».
 *
 * A vários: quem aceita fica na lista e a CLYON escolhe («distribuída»).
 * Taxa por escrever (os trabalhos antigos): as da oferta antiga, zero.
 * `null` quando o pedido não é de valor fixo — segue como negociação.
 */
export function ofertaAoRedistribuir(pedido: {
  valorFixoClyon?: unknown;
  taxaClyon?: unknown;
  dataAgendada?: Date | null;
}): { valor: number; modo: ModoDaOferta; taxas?: Taxas; quando: Date | null } | null {
  if (pedido.valorFixoClyon == null || pedido.valorFixoClyon === "") return null;
  const valor = Number(pedido.valorFixoClyon);
  if (!Number.isFinite(valor) || valor <= 0) return null;
  const taxa = pedido.taxaClyon == null || pedido.taxaClyon === "" ? null : Number(pedido.taxaClyon);
  return {
    valor,
    modo: "distribuida",
    ...(taxa != null && Number.isFinite(taxa) ? { taxas: taxasDoTrabalhoClyon(taxa) } : {}),
    quando: pedido.dataAgendada ?? null,
  };
}
