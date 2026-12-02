import {
  AS_DUAS_FATURAS,
  DUAS_FATURAS_POR_TRABALHO,
  DUAS_FATURAS_POR_TRABALHO_CURTA,
  asFaturasAoCliente,
  A_TAXA_AO_CANDIDATO,
  aTaxaAoCandidato,
  faturasPorTrabalho,
  faturasPorTrabalhoCurta,
} from "./pagar-ao-parceiro";

/**
 * AS FATURAS NOS TEXTOS PÚBLICOS, PELA DATA — d163 (CEO e dono, 30-11-2026).
 *
 * Muitos textos do site (os artigos do blog, as perguntas das páginas de
 * preços, a nota da grelha, a «promessa» do preço fechado) levam dentro a frase
 * das duas faturas, montada uma vez quando o módulo carrega. A partir de
 * 16-12-2026 (`FATURA_UNICA_DESDE`), o que se contrata leva uma só fatura, do
 * parceiro, pelo total. Em vez de reescrever cada texto, troca-se a frase no
 * sítio que o desenha, com o dia de hoje (`agoraDoModelo()` no servidor,
 * `new Date()` num componente do browser): antes do corte o texto sai igual,
 * letra a letra; depois, com a frase da fatura única.
 *
 * Sem relógio aqui dentro (o guarda do relógio, d29): quem chama passa `agora`.
 */

/** As frases das duas faturas e a que as substitui, pela data. */
function trocas(agora: Date): Array<[string, string]> {
  return [
    [DUAS_FATURAS_POR_TRABALHO, faturasPorTrabalho(agora)],
    [DUAS_FATURAS_POR_TRABALHO_CURTA, faturasPorTrabalhoCurta(agora)],
    [AS_DUAS_FATURAS, asFaturasAoCliente(agora)],
    [A_TAXA_AO_CANDIDATO, aTaxaAoCandidato(agora)],
  ];
}

/** O texto com a frase das faturas de hoje (antes de 16-12, o mesmo texto). */
export function comAsFaturasDeHoje(texto: string, agora: Date): string {
  let s = texto;
  for (const [antes, depois] of trocas(agora)) {
    if (antes !== depois && s.includes(antes)) s = s.split(antes).join(depois);
  }
  return s;
}

/**
 * O mesmo, em todos os textos de um objecto (um artigo, uma lista de perguntas):
 * devolve uma cópia com as frases trocadas; os outros valores passam tal e qual.
 */
export function comAsFaturasDeHojeEmTudo<T>(valor: T, agora: Date): T {
  if (typeof valor === "string") return comAsFaturasDeHoje(valor, agora) as unknown as T;
  if (Array.isArray(valor)) return valor.map((v) => comAsFaturasDeHojeEmTudo(v, agora)) as unknown as T;
  // Só objectos simples — um elemento do React (`$$typeof`) ou uma data passam tal e qual.
  if (valor && typeof valor === "object" && Object.getPrototypeOf(valor) === Object.prototype && !("$$typeof" in valor)) {
    const saida: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(valor as Record<string, unknown>)) saida[k] = comAsFaturasDeHojeEmTudo(v, agora);
    return saida as T;
  }
  return valor;
}
