/**
 * O PEDIDO DE AVALIAÇÃO PELO WHATSAPP — d223 (05-12-2026, dono e CEO).
 *
 * Porque nasceu: na Mesa › Concluídos havia 36 trabalhos «por ver», muitos sem
 * pedido de avaliação nenhum, e as respostas dos que o tinham recebido nunca
 * ficavam gravadas. Os porquês (vistos a 05-12, só pelo número do pedido):
 *   · o pedido antigo (a «avaliacao» do `assistente-automatico.ts`) só saía
 *     com o trabalho PAGO pela plataforma — desde 15-11 o cliente paga ao
 *     parceiro, e o `pagoEm` fica quase sempre vazio;
 *   · não saía pelo WhatsApp a quem tem email, nem aos Trabalhos CLYON nem
 *     ao valor único (o assistente não os lê), e esperava pelo agradecimento,
 *     que esses nunca recebem;
 *   · a resposta do cliente («Correu otimamente!», «5») não tinha quem a
 *     gravasse: as regras e o agente respondiam «já passei à equipa» e o
 *     «por ver» só se fechava à mão.
 *
 * Agora, para TODOS os trabalhos dados como feitos (confirmados) a partir de
 * `AVALIACAO_PELO_WHATSAPP_DESDE`:
 *   1. um pedido de avaliação, o mesmo a toda a gente (d39: nunca só a quem
 *      correu bem), pelo WhatsApp, das 9h às 20h e nunca ao domingo, dentro
 *      da regra de uma mensagem automática por dia; um por trabalho;
 *   2. um lembrete no máximo, `DIAS_ATE_AO_LEMBRETE` dias depois;
 *   3. a resposta grava-se SEMPRE, com o texto do cliente tal e qual:
 *      um número de 1 a 5 → a nota (origem «whatsapp»); texto sem número →
 *      pergunta-se só a nota; texto outra vez sem número → fica só o
 *      comentário (sem estrelas); e o «por ver» fecha;
 *   4. sem resposta em `DIAS_PARA_RESPONDER` dias → fecha «sem resposta»,
 *      sem avaliação nenhuma.
 *
 * As estrelas só contam no site pelas regras de sempre (`avaliacao-que-conta.ts`,
 * d10.3). Este ficheiro é puro, para os testes.
 */
import { comoTratar } from "./whatsapp-recolha";
import { estrelasNaResposta, type MensagemDaConversa } from "./pos-trabalho";

/**
 * Só os trabalhos confirmados a partir daqui recebem o pedido sozinhos. Os de
 * antes (os 36 «por ver» de 05-12) ficam para o sim do dono: o envio em
 * atraso não sai sem ele.
 */
export const AVALIACAO_PELO_WHATSAPP_DESDE = new Date("2026-12-05T13:00:00Z");
/** Sem resposta neste prazo (contado do pedido), fecha «sem resposta». */
export const DIAS_PARA_RESPONDER = 7;
/** O único lembrete, se até aqui não houve resposta. */
export const DIAS_ATE_AO_LEMBRETE = 3;
/** Um trabalho dado como feito há mais do que isto já não recebe o pedido (ficou para trás). */
export const DIAS_EM_QUE_AINDA_SE_PEDE = 14;
/** O comentário guarda até 600 caracteres (a coluna `negociacoes.comentario`). */
export const TAMANHO_DO_COMENTARIO = 600;

const UM_DIA_MS = 86_400_000;

export type EstadoDaAvaliacao = "a_enviar" | "antiga" | "pedido" | "nota_pedida" | "gravada" | "comentario" | "sem_resposta";

/** Os estados em que se espera a resposta do cliente. */
export const ESTADOS_ABERTOS: readonly EstadoDaAvaliacao[] = ["pedido", "nota_pedida"];

/** O nome do parceiro como se diz ao cliente: «do parceiro João», ou «do parceiro». */
function doParceiro(parceiro: string | null | undefined): string {
  const nome = String(parceiro ?? "").trim();
  return nome ? `do parceiro ${nome}` : "do parceiro";
}

/**
 * O PEDIDO — a mesma pergunta para todos (d39). Leva «de 1 a 5» e «como
 * correu», que é como `pos-trabalho.ts` reconhece uma pergunta de pós-trabalho.
 */
export function textoDoPedidoDeAvaliacao(t: { nomeDoCliente: string | null; parceiro: string | null }, agora: Date): string {
  return (
    `${comoTratar(t.nomeDoCliente, agora)} Uma última coisa e não volto a incomodar: como correu o trabalho ${doParceiro(t.parceiro)}? ` +
    `Se puder, responda com uma nota de 1 a 5 e, se quiser, duas linhas sobre como correu. Ajuda quem vier a seguir a escolher bem.`
  );
}

/** O ÚNICO LEMBRETE — curto, e diz que é o último. */
export function textoDoLembreteDaAvaliacao(t: { nomeDoCliente: string | null; parceiro: string | null }, agora: Date): string {
  return (
    `${comoTratar(t.nomeDoCliente, agora)} Só mais esta vez, e é a última: de 1 a 5, que nota dá ao trabalho ${doParceiro(t.parceiro)}? ` +
    `Se preferir não responder, está tudo bem.`
  );
}

/** Depois de um comentário sem número: só a nota. */
export const PERGUNTA_SO_A_NOTA = "Obrigada pelas suas palavras! E de 1 a 5, que nota dá?";
/** Só depois de a nota ficar gravada na base. */
export const OBRIGADA_PELA_NOTA = "Obrigada! A sua avaliação ficou registada.";
/** Só depois de o comentário ficar gravado na base. */
export const OBRIGADA_PELO_COMENTARIO = "Obrigada! As suas palavras ficaram registadas.";
/** O trabalho já tinha nota (dada na conta ou no link): agradece-se sem dizer que se gravou. */
export const OBRIGADA_SEM_GRAVAR = "Obrigada pela resposta!";

/** As notas internas do histórico do pedido (a equipa vê; o cliente não). */
export const NOTA_AVALIACAO_GRAVADA = (estrelas: number) => `Avaliação recebida pelo WhatsApp: ${estrelas}/5, com as palavras do cliente.`;
export const NOTA_SO_COMENTARIO = "O cliente respondeu ao pedido de avaliação pelo WhatsApp sem dar nota: ficou só o comentário (sem estrelas).";

const semAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * A NOTA NUMA RESPOSTA AO PEDIDO DE AVALIAÇÃO. Mais larga do que
 * `estrelasNaResposta` (que lê qualquer conversa), porque aqui a pergunta foi
 * «de 1 a 5»: «5, gostei muito», «Gostei muito, 5», «nota máxima» também
 * contam. Dois números diferentes não contam.
 */
export function notaNaRespostaAAvaliacao(texto: string | null | undefined): number | null {
  const bruto = String(texto ?? "");
  const achadas = new Set<number>();
  const deSempre = estrelasNaResposta(bruto);
  if (deSempre != null) achadas.add(deSempre);
  const t = semAcentos(bruto).replace(/[⭐★]/g, " ").trim();
  for (const linha of t.split(/\n+/)) {
    const l = linha.trim();
    // Com mais do que um número na linha («entre 3 e 4»), só as regras de sempre.
    if ((l.match(/\d+/g) ?? []).length > 1) continue;
    // «5, gostei muito» / «5 - excelente» / «4 correu bem»: o número a abrir.
    const aAbrir = /^([1-5])(?![\d.,]\d)(?=\s|[,.;:!)\-–—]|$)/.exec(l);
    if (aAbrir) achadas.add(Number(aAbrir[1]));
    // «Gostei muito, 5» / «correu bem. 4!»: o número a fechar.
    // Nunca uma hora («chegaram às 5») nem um decimal («1.5»).
    const aFechar = /(?:^|[\s,;:\-–—])([1-5])\s*[.!]*\s*$/.exec(l);
    if (aFechar && !/\b(?:as|das|ate|pelas|para as)\s*$/.test(l.slice(0, aFechar.index + 1))) achadas.add(Number(aFechar[1]));
  }
  if (/\bnota\s+maxima\b|\bcinco\s+estrelas\b/.test(t)) achadas.add(5);
  return achadas.size === 1 ? [...achadas][0] : null;
}

/** Só um cumprimento, um «ok» ou um «obrigado»: não é uma resposta ao pedido. */
const SO_CUMPRIMENTO =
  /^(?:ola|bom dia|boa tarde|boa noite|ok|okay|okey|obrigad[oa]s?|muito obrigad[oa]|obg|sim|nao|de nada|ate breve|👍|🙏|😊|🙂)[\s.!,]*$/u;

/**
 * ISTO É UMA RESPOSTA AO PEDIDO DE AVALIAÇÃO? Com nota, sempre. Sem nota: não
 * é se traz uma pergunta (essa responde-a a Vitória de sempre) nem se é só um
 * cumprimento. Um cumprimento seguido da resposta na mesma rajada («Boa
 * tarde\nCorreu tudo bem») conta.
 */
export function eRespostaAAvaliacao(texto: string | null | undefined): boolean {
  const bruto = String(texto ?? "").trim();
  if (!bruto) return false;
  if (notaNaRespostaAAvaliacao(bruto) != null) return true;
  if (bruto.includes("?")) return false;
  const linhas = semAcentos(bruto)
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  return linhas.some((l) => !SO_CUMPRIMENTO.test(l));
}

/** O texto é só a nota (sem palavras)? Então não é comentário. */
function eSoANota(texto: string): boolean {
  return !/\p{L}/u.test(semAcentos(texto).replace(/\bnota\b|\bestrelas?\b|\bde\b|\bum\b|\buma\b|\bdois\b|\bduas\b|\btres\b|\bquatro\b|\bcinco\b/g, ""));
}

/** As palavras do cliente, tal e qual, juntas por linhas — nunca reescritas. */
export function comentarioDoCliente(partes: ReadonlyArray<string | null | undefined>): string | null {
  const ditas = partes.map((p) => String(p ?? "").trim()).filter((p) => p && !eSoANota(p));
  if (ditas.length === 0) return null;
  return ditas.join("\n").slice(0, TAMANHO_DO_COMENTARIO);
}

export type OQueFazerComAResposta =
  | { tipo: "gravar"; estrelas: number; comentario: string | null }
  | { tipo: "pedir_nota"; comentarioPendente: string }
  | { tipo: "so_comentario"; comentario: string }
  | { tipo: "nao_e_resposta" };

/**
 * A RESPOSTA DO CLIENTE, decidida. `notaJaPedida`: já se lhe perguntou só a
 * nota (e o que ele tinha escrito está em `comentarioPendente`).
 */
export function decidirARespostaAAvaliacao(
  estado: { notaJaPedida: boolean; comentarioPendente: string | null },
  texto: string,
): OQueFazerComAResposta {
  if (!eRespostaAAvaliacao(texto)) return { tipo: "nao_e_resposta" };
  const estrelas = notaNaRespostaAAvaliacao(texto);
  if (estrelas != null) return { tipo: "gravar", estrelas, comentario: comentarioDoCliente([estado.comentarioPendente, texto]) };
  if (!estado.notaJaPedida) {
    return { tipo: "pedir_nota", comentarioPendente: comentarioDoCliente([texto]) ?? texto.trim().slice(0, TAMANHO_DO_COMENTARIO) };
  }
  const comentario = comentarioDoCliente([estado.comentarioPendente, texto]);
  return comentario ? { tipo: "so_comentario", comentario } : { tipo: "nao_e_resposta" };
}

/** O trabalho, como o lê a rotina que pede a avaliação. */
export type TrabalhoParaPedirAvaliacao = {
  negociacaoId: number;
  pedidoId: number;
  confirmadoEm: Date | null;
  avaliadoEm: Date | null;
  /** O agradecimento («Está tudo fechado») deste trabalho, se saiu. */
  agradecimentoEm: Date | null;
  /** Trabalho CLYON ou valor único: esses não recebem o agradecimento (o assistente não os lê). */
  semAgradecimento: boolean;
};

/**
 * PEDE-SE AGORA? Trabalho confirmado a partir da data da d223, sem nota, nos
 * últimos `DIAS_EM_QUE_AINDA_SE_PEDE` dias. O agradecimento, onde o há, vai
 * primeiro e num dia antes (d186: nunca os dois no mesmo dia); se ao fim de
 * dois dias ainda não saiu (o interruptor desligado), pede-se na mesma.
 */
export function podePedirAgora(t: TrabalhoParaPedirAvaliacao, agora: Date, diaEmLisboa: (d: Date) => string): boolean {
  if (!t.confirmadoEm || t.avaliadoEm) return false;
  if (t.confirmadoEm.getTime() < AVALIACAO_PELO_WHATSAPP_DESDE.getTime()) return false;
  if (agora.getTime() - t.confirmadoEm.getTime() > DIAS_EM_QUE_AINDA_SE_PEDE * UM_DIA_MS) return false;
  if (t.semAgradecimento) return true;
  if (t.agradecimentoEm) return diaEmLisboa(t.agradecimentoEm) < diaEmLisboa(agora);
  return agora.getTime() - t.confirmadoEm.getTime() >= 2 * UM_DIA_MS;
}

/** O que fazer a um pedido de avaliação que já saiu. */
export function oQueFazerAoPedidoAberto(
  a: { estado: EstadoDaAvaliacao; pedidoEm: Date | null; lembreteEm: Date | null },
  agora: Date,
): "lembrar" | "fechar_sem_resposta" | null {
  if (!ESTADOS_ABERTOS.includes(a.estado) || !a.pedidoEm) return null;
  const passou = agora.getTime() - a.pedidoEm.getTime();
  if (passou >= DIAS_PARA_RESPONDER * UM_DIA_MS) return "fechar_sem_resposta";
  // O lembrete só a quem não disse nada (quem já respondeu sem nota não leva outro).
  if (a.estado === "pedido" && !a.lembreteEm && passou >= DIAS_ATE_AO_LEMBRETE * UM_DIA_MS) return "lembrar";
  return null;
}

/** Ainda se aceita a resposta deste pedido? */
export function aindaAceitaResposta(a: { estado: EstadoDaAvaliacao; pedidoEm: Date | null }, agora: Date): boolean {
  if (!ESTADOS_ABERTOS.includes(a.estado) || !a.pedidoEm) return false;
  return agora.getTime() - a.pedidoEm.getTime() < DIAS_PARA_RESPONDER * UM_DIA_MS;
}

/** Os pedaços das perguntas de avaliação (as de sempre, as da d223 e as que a equipa escreve à mão). */
const PEDACOS_DA_PERGUNTA = ["como e que correu", "como correu", "correu tudo bem", "que nota da", "de 1 a 5", "uma ultima coisa"];

/**
 * AS RESPOSTAS ANTIGAS QUE FICARAM POR GRAVAR (d223, ponto 3). Numa conversa,
 * depois da última pergunta de avaliação feita desde `desde`, o que o cliente
 * escreveu nas 48 horas seguintes (até 5 mensagens), sem as perguntas dele e
 * sem os cumprimentos soltos. Tal e qual: nunca reescrito.
 */
export function respostaAntigaAAvaliacao(
  mensagens: ReadonlyArray<MensagemDaConversa>,
  desde: Date | null,
): { texto: string; em: Date; estrelas: number | null } | null {
  const ordenadas = mensagens
    .filter((m) => m.em instanceof Date && !Number.isNaN(m.em.getTime()) && String(m.texto ?? "").trim())
    .filter((m) => !desde || m.em.getTime() >= desde.getTime())
    .slice()
    .sort((a, b) => a.em.getTime() - b.em.getTime());
  let i = -1;
  for (let k = ordenadas.length - 1; k >= 0; k--) {
    const t = semAcentos(ordenadas[k].texto);
    if (ordenadas[k].direccao === "out" && PEDACOS_DA_PERGUNTA.some((p) => t.includes(p))) {
      i = k;
      break;
    }
  }
  if (i < 0) return null;
  const limite = ordenadas[i].em.getTime() + 2 * UM_DIA_MS;
  const doCliente = ordenadas
    .slice(i + 1)
    .filter((m) => m.direccao === "in" && m.em.getTime() <= limite)
    .slice(0, 5)
    .filter((m) => eRespostaAAvaliacao(m.texto));
  if (doCliente.length === 0) return null;
  const texto = doCliente.map((m) => m.texto.trim()).join("\n").slice(0, TAMANHO_DO_COMENTARIO);
  return { texto, em: doCliente[0].em, estrelas: notaNaRespostaAAvaliacao(texto) };
}
