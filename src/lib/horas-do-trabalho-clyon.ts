import {
  CONFIRMO_AS_HORAS,
  NAO_CONCORDO,
  TITULO_DAS_HORAS,
  clientePodeResponderAsHoras,
  diaEmPalavras,
  estadoDasHorasParaOCliente,
  horasMarcadas,
  quemConfirmouAsHorasEmPalavras,
  regraDasHoras,
  type HorasNaBase,
  type ResumoDasHoras,
} from "./horas-do-trabalho";

/**
 * AS HORAS DE UM TRABALHO CLYON, PARA O CLIENTE — d204 (CEO e dono, 03-12-2026).
 *
 * O #717: num Trabalho CLYON à hora a folha não chegava ao cliente, e o valor
 * ficava no mínimo. Agora, depois de o parceiro (ou a equipa) marcar as horas,
 * o cliente vê-as no fim do Trabalho CLYON — no link do pedido, na conta e na
 * app de cliente, pela mesma lista fechada de campos — e confirma ou diz que
 * não concorda, linha a linha (um dia, o material, outra coisa).
 *
 * Puro: o resumo vem feito do servidor (`resumoDaLinhaNoServidor`, com o modelo
 * e o regime do parceiro — a mesma conta do pagamento).
 */
export type HorasDoTrabalhoClyon = {
  titulo: string;
  /** «O parceiro marcou … → total …» */
  texto: string;
  /** Os dias (vários, ou com pausa), um por linha; [] num dia só. */
  dias: Array<{ dia: string; texto: string }>;
  /** O dia do único dia (AAAA-MM-DD), para a linha das horas no «Não concordo». */
  diaUnico: string | null;
  temMateriais: boolean;
  totalTexto: string;
  estadoTexto: string | null;
  confirmadas: boolean;
  confirmadasPorTexto: string | null;
  contestadas: boolean;
  contestacao: string | null;
  podeResponder: boolean;
  regraTexto: string;
  botaoConfirmar: string;
  botaoNaoConcordo: string;
};

const eur = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

export function horasDoTrabalhoClyonParaOCliente(
  linha: (HorasNaBase & { estado?: unknown }) | null | undefined,
  resumo: ResumoDasHoras | null,
): HorasDoTrabalhoClyon | null {
  if (!linha || !resumo || !horasMarcadas(linha)) return null;
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : typeof v === "string" ? v : null);
  const inicio = iso(linha.horasInicioEm);
  return {
    titulo: TITULO_DAS_HORAS,
    texto: resumo.textoParaOCliente,
    dias: resumo.dias.map((d) => ({ dia: d.dia, texto: diaEmPalavras(d) })),
    diaUnico: resumo.dias.length === 0 && inicio ? inicio.slice(0, 10) : null,
    temMateriais: resumo.materiais.length > 0,
    totalTexto: eur(resumo.cliente.aPagar),
    estadoTexto: estadoDasHorasParaOCliente(linha),
    confirmadas: resumo.confirmadas,
    confirmadasPorTexto: quemConfirmouAsHorasEmPalavras(resumo.confirmadasPor) || null,
    contestadas: resumo.contestadas,
    contestacao: resumo.contestacao,
    podeResponder: linha.estado === "acordada" && clientePodeResponderAsHoras(linha),
    regraTexto: regraDasHoras(null),
    botaoConfirmar: CONFIRMO_AS_HORAS,
    botaoNaoConcordo: NAO_CONCORDO,
  };
}
