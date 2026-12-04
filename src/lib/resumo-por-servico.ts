/**
 * O RESUMO POR SERVIÇO, NO INÍCIO — d27, 30-11-2026. A conta, pura, sem base.
 *
 * Uma linha por serviço, nas últimas 4 semanas (segunda a domingo, Lisboa):
 * pedidos, com proposta ao cliente, aceites, fechados sem resposta,
 * cancelados com motivo, feitos e pagos; e, por semana, as cinco contagens do
 * envio ao pagamento. SÓ NÚMEROS e n.º de pedido: nada de nomes nem telefones.
 *
 * AS REGRAS
 *  - Cada coluna conta-se pelo dia do SEU acontecimento (o pedido nasceu, a
 *    proposta foi ao cliente, o preço foi aceite, o pedido fechou, o trabalho
 *    foi feito, o pagamento entrou). Datas da base em UTC lidas por
 *    `instanteDaBase`; as semanas, em Lisboa.
 *  - CORTE: um pedido com valor acima de 500 € COM IVA fica fora de todas as
 *    contas e aparece à parte, só pelo n.º (nunca um valor sem IVA sozinho).
 *  - CANCELADO FICA CANCELADO: um pedido cancelado/arquivado/rejeitado só
 *    conta em «pedidos», «proposta» e nas colunas de fecho; não conta como
 *    aceite, feito ou pago — salvo se o trabalho foi mesmo confirmado ou pago.
 *  - ACEITE: o dia do preço aceite ou, na falta dele, o primeiro marco de
 *    quem foi contratado, enviado, confirmado ou feito (d59): um trabalho
 *    feito conta sempre como aceite.
 *  - Contas de teste fora.
 *  - Só de leitura: esta conta nunca escreve.
 */
import { semanasDoFunil } from "@/lib/funil-do-simulador";
import { instanteDaBase } from "@/lib/hora-de-lisboa";
import { TAXA_IVA } from "@/lib/taxas-plataforma";

export const CORTE_COM_IVA = 500;
export const SEMANAS_DO_RESUMO = 4;
export const ESTADOS_FECHADOS = ["cancelado", "arquivado", "rejeitado"] as const;

type Data = Date | string | null;

/** Um pedido, já lido da base (datas como a base as devolve). */
export type LinhaDoResumo = {
  id: number;
  servico: string | null;
  status: string | null;
  criadoEm: Data;
  propostaEm: Data;
  aceiteEm: Data;
  fechadoEm: Data;
  motivoDoFecho: string | null;
  feitoEm: Data;
  confirmadoEm: Data;
  pagoEm: Data;
  /** Negociação: contratada, trabalho enviado, cliente diz que pagou. */
  contratadaEm: Data;
  trabalhoEnviadoEm: Data;
  clienteDisseQuePagouEm: Data;
  /** Valor ao cliente COM IVA, quando se sabe. */
  valorComIva: number | null;
  deTeste: boolean;
};

export type ContagemDoServico = {
  pedidos: number;
  comProposta: number;
  aceites: number;
  semResposta: number;
  cancelados: number;
  feitos: number;
  pagos: number;
};

export type SemanaDoPagamento = {
  /** Segunda-feira, AAAA-MM-DD em Lisboa. */
  inicio: string;
  contratados: number;
  trabalhoEnviado: number;
  confirmados: number;
  clienteDissePagou: number;
  pagos: number;
};

export type ResumoPorServico = {
  desde: string;
  servicos: Array<{ servico: string } & ContagemDoServico>;
  total: ContagemDoServico;
  semanas: SemanaDoPagamento[];
  /** Pedidos acima do corte: só os números. */
  foraDoCorte: number[];
};

export const zeroServico = (): ContagemDoServico => ({
  pedidos: 0,
  comProposta: 0,
  aceites: 0,
  semResposta: 0,
  cancelados: 0,
  feitos: 0,
  pagos: 0,
});

/** O valor COM IVA a partir de um valor sem IVA. */
export function comIva(semIva: number | null | undefined): number | null {
  if (semIva == null || !Number.isFinite(Number(semIva))) return null;
  return Math.round(Number(semIva) * (1 + TAXA_IVA) * 100) / 100;
}

/**
 * O dia em que o pedido passou a aceite. Um trabalho combinado fora do fluxo
 * (fecho pela equipa, feito sem negociação aceite) não tem «preço aceite»
 * nem «contratada», mas foi feito: quem foi contratado, enviado, confirmado
 * ou feito conta como aceite no dia do primeiro desses marcos (d59).
 */
export function aceiteEfectivo(l: LinhaDoResumo, lerData: (v: Data) => Date | null): Data {
  let melhor: { d: Date; v: Data } | null = null;
  for (const v of [l.aceiteEm, l.contratadaEm, l.trabalhoEnviadoEm, l.confirmadoEm, l.feitoEm]) {
    const d = lerData(v);
    if (d && (!melhor || d < melhor.d)) melhor = { d, v };
  }
  return melhor ? melhor.v : null;
}

export function resumoPorServico(linhas: readonly LinhaDoResumo[], agora: Date = new Date()): ResumoPorServico {
  const semanas = semanasDoFunil(SEMANAS_DO_RESUMO, agora); // 0 = esta
  const desde = semanas[semanas.length - 1].desde;
  const semanaDe = (v: Data): number => {
    const d = instanteDaBase(v);
    if (!d || d < desde || d > agora) return -1;
    for (let i = 0; i < semanas.length; i++) if (d >= semanas[i].desde) return i;
    return -1;
  };
  const dentro = (v: Data) => semanaDe(v) >= 0;

  const porServico = new Map<string, ContagemDoServico>();
  const total = zeroServico();
  const porSemana: SemanaDoPagamento[] = semanas.map((s) => ({
    inicio: s.inicio,
    contratados: 0,
    trabalhoEnviado: 0,
    confirmados: 0,
    clienteDissePagou: 0,
    pagos: 0,
  }));
  const foraDoCorte: number[] = [];

  for (const l of linhas) {
    if (l.deTeste) continue;
    if (l.valorComIva != null && l.valorComIva > CORTE_COM_IVA) {
      foraDoCorte.push(l.id);
      continue;
    }
    const fechado = (ESTADOS_FECHADOS as readonly string[]).includes(String(l.status ?? ""));
    const feitoDeVerdade = instanteDaBase(l.confirmadoEm) != null;
    const pagoDeVerdade = instanteDaBase(l.pagoEm) != null;
    const chave = l.servico || "outro";
    const c = porServico.get(chave) ?? zeroServico();
    const somar = (k: keyof ContagemDoServico) => {
      c[k] += 1;
      total[k] += 1;
    };

    if (dentro(l.criadoEm)) somar("pedidos");
    if (dentro(l.propostaEm)) somar("comProposta");
    if (dentro(aceiteEfectivo(l, instanteDaBase)) && (!fechado || feitoDeVerdade)) somar("aceites");
    if (fechado && dentro(l.fechadoEm)) {
      if (l.motivoDoFecho === "sem_resposta") somar("semResposta");
      else if (l.motivoDoFecho) somar("cancelados");
    }
    if (dentro(l.feitoEm) && (!fechado || feitoDeVerdade)) somar("feitos");
    if (dentro(l.pagoEm) && (!fechado || pagoDeVerdade)) somar("pagos");
    porServico.set(chave, c);

    // As cinco contagens semanais, uma por marco da negociação.
    const marco = (v: Data, k: Exclude<keyof SemanaDoPagamento, "inicio">) => {
      const i = semanaDe(v);
      if (i >= 0 && (!fechado || feitoDeVerdade || pagoDeVerdade)) porSemana[i][k] += 1;
    };
    marco(l.contratadaEm, "contratados");
    marco(l.trabalhoEnviadoEm, "trabalhoEnviado");
    marco(l.confirmadoEm, "confirmados");
    marco(l.clienteDisseQuePagouEm, "clienteDissePagou");
    marco(l.pagoEm, "pagos");
  }

  return {
    desde: semanas[semanas.length - 1].inicio,
    servicos: [...porServico.entries()]
      .map(([servico, c]) => ({ servico, ...c }))
      .sort((a, b) => b.pedidos - a.pedidos || a.servico.localeCompare(b.servico)),
    total,
    semanas: porSemana,
    foraDoCorte: foraDoCorte.sort((a, b) => a - b),
  };
}
