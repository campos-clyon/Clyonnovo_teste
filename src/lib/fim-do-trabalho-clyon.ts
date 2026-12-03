import { estaVerificado, parceiroNaFrase } from "./parceiro-verificado";
import { faseParaOCliente } from "./trabalho";
import { isoOuNulo, quandoEmLisboa } from "./pedido-para-a-app";
import { sePagaPelaNegociacao } from "./trabalho-clyon-paga-se";

/**
 * O FIM DE UM TRABALHO CLYON, PARA O CLIENTE — d6, 31-10-2026.
 *
 * Num Trabalho CLYON, a app e o link do pedido ficavam calados depois de
 * «O trabalho é feito por …»:
 * o cliente não via o dia, não pagava nem avaliava. Agora, pela ordem de uma
 * negociação: o dia combinado (o da Agenda), o pagamento (a referência que o
 * backoffice gerou, ou pagar sozinho), «A CLYON confirma consigo quando o
 * trabalho estiver feito» e, depois de confirmado, «Como correu com {nome}?».
 *
 * SÓ A PARTE DO CLIENTE. A negociação de um Trabalho CLYON é o que a CLYON
 * paga ao profissional: daqui não sai o valor dele, a taxa, nem o telefone.
 * Sai o id dela (é por ela que se paga e se avalia), a fase, as datas e os
 * textos — uma lista fechada de campos, escrita aqui. O dinheiro vem à parte,
 * do mesmo estado do pagamento das outras portas (o preço ao cliente, com
 * IVA), e só no modelo com taxa: nos antigos o valor da negociação era o do
 * profissional, e esses continuam a pagar-se pela referência que a CLYON envia.
 */

export const A_CLYON_CONFIRMA = "A CLYON confirma consigo quando o trabalho estiver feito.";
// «verificado» só com o NIF, a identidade e o contacto confirmados (01-11-2026).
export const quemFazOTrabalhoClyon = (nome: string, verificado = false) => `O trabalho é feito por ${parceiroNaFrase(nome, verificado)}.`;
export const perguntaDaAvaliacao = (nome: string) => `Como correu com ${nome}?`;
export const O_PARCEIRO_COMBINA_O_DIA = "A CLYON combina o dia consigo e diz-lho aqui.";
/** «Dia marcado: quinta-feira, 5 de novembro, às 10:00» — em Lisboa (d20, 05-11-2026). */
export const diaMarcado = (quando: string) => `Dia marcado: ${quando}`;

/** O que se lê de uma linha crua de `negociacoes` (a de quem ficou com o trabalho). */
export type LinhaDoTrabalhoClyon = {
  id: number;
  estado: string;
  /** Só para conferir que é o preço ao cliente (nunca sai). */
  valorAcordado?: unknown;
  profissionalNome?: unknown;
  /** As três confirmações (`SQL_DO_VERIFICADO`), 1 ou 0. */
  parceiroVerificado?: unknown;
  dataCombinada?: Date | string | null;
  execucaoEnviadaEm?: Date | string | null;
  confirmadoEm?: Date | string | null;
  pagoEm?: Date | string | null;
  estrelas?: unknown;
  avaliadoEm?: Date | string | null;
  avaliacaoOrigem?: unknown;
  ofertaClyon?: unknown;
};

export type FimDoTrabalhoClyon = {
  negociacaoId: number;
  profissional: string;
  fase: string;
  dataCombinada: string | null;
  dataCombinadaTexto: string | null;
  confirmadoEm: string | null;
  confirmadoEmTexto: string | null;
  /** Pode pagar pela app ou pelo link (o modelo com taxa: o valor da negociação é o preço dele). */
  podePagar: boolean;
  /** A nota que ELE deu, quando deu (as da equipa não contam como dele). */
  estrelas: number | null;
  podeAvaliar: boolean;
  textos: { quemFaz: string; dia: string; aClyonConfirma: string | null; pergunta: string };
  /** d204: as horas marcadas num Trabalho CLYON à hora (`horas-do-trabalho-clyon.ts`); ausente ou null antes. */
  horas?: import("./horas-do-trabalho-clyon").HorasDoTrabalhoClyon | null;
};

/** Uma avaliação da equipa: marcada como tal, ou de antes de 31-10 num trabalho que nasceu de uma oferta. */
function daEquipa(l: LinhaDoTrabalhoClyon): boolean {
  if (l.avaliacaoOrigem === "equipa") return true;
  return (l.avaliacaoOrigem == null || l.avaliacaoOrigem === "") && typeof l.ofertaClyon === "string" && l.ofertaClyon.trim() !== "";
}

export function fimDoTrabalhoClyonParaOCliente(
  pedido: {
    valorFixoClyon?: unknown;
    taxaClyon?: unknown;
    /**
     * O dia do pedido. Sem dia combinado na negociação, é o dia que a equipa
     * usa no cartão e nas mensagens ao cliente (proposta e «Enviar valores para
     * pagamento»): o cliente lê aqui o mesmo dia (d20, 05-11-2026).
     */
    dataAgendada?: Date | string | null;
    /** O pedido já fechou (d76): o cliente vê o trabalho concluído, sem «confirme» (d1 de 22/11). */
    status?: unknown;
  },
  cruas: readonly LinhaDoTrabalhoClyon[],
): FimDoTrabalhoClyon | null {
  if (pedido.valorFixoClyon == null) return null;
  const a = cruas.find((n) => n.estado === "acordada");
  if (!a) return null;
  const nome = String(a.profissionalNome ?? "").trim() || "o parceiro";
  const fase = faseParaOCliente({ estado: a.estado, execucaoEnviadaEm: a.execucaoEnviadaEm, confirmadoEm: a.confirmadoEm, pagoEm: a.pagoEm, pedidoConcluido: pedido.status === "concluido" });
  const confirmado = fase === "confirmado" || fase === "pago";
  const avaliadoPeloCliente = a.avaliadoEm != null && !daEquipa(a);
  const dia = a.dataCombinada ?? pedido.dataAgendada ?? null;
  const dataCombinadaTexto = quandoEmLisboa(dia);
  return {
    negociacaoId: Number(a.id),
    profissional: nome,
    fase,
    dataCombinada: isoOuNulo(dia),
    dataCombinadaTexto,
    confirmadoEm: isoOuNulo(a.confirmadoEm ?? null),
    confirmadoEmTexto: quandoEmLisboa(a.confirmadoEm ?? null),
    podePagar: sePagaPelaNegociacao(pedido, a),
    estrelas: avaliadoPeloCliente && Number.isFinite(Number(a.estrelas)) ? Number(a.estrelas) : null,
    podeAvaliar: confirmado && !avaliadoPeloCliente,
    textos: {
      quemFaz: quemFazOTrabalhoClyon(nome, estaVerificado({ parceiroVerificado: a.parceiroVerificado ?? 0 })),
      dia: dataCombinadaTexto ? diaMarcado(dataCombinadaTexto) : O_PARCEIRO_COMBINA_O_DIA,
      aClyonConfirma: confirmado ? null : A_CLYON_CONFIRMA,
      pergunta: perguntaDaAvaliacao(nome),
    },
  };
}

/** Os campos que saem — e nenhum outro (o teste de segurança lê esta lista). */
export const CAMPOS_DO_FIM_CLYON = [
  "negociacaoId",
  "profissional",
  "fase",
  "dataCombinada",
  "dataCombinadaTexto",
  "confirmadoEm",
  "confirmadoEmTexto",
  "podePagar",
  "estrelas",
  "podeAvaliar",
  "textos",
] as const;
