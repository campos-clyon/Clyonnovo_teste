/**
 * O DIA QUE O CLIENTE MARCA PELO WHATSAPP — d235 (06-12-2026).
 *
 * Caso real (sem dados): o cliente fechou o pedido #736 pelo WhatsApp e, horas
 * depois, mandou «09/12 15:15». A Vitória respondeu «Marcado: 09/12/2026 às
 * 15:15, com …. Ele vê a data na agenda dele.» — mas o código só escrevia a
 * `dataAgendada` do pedido (a data que o CLIENTE pediu). A `dataCombinada` da
 * negociação, a que manda na Agenda, na app Pro e no «Já está feito», ficou
 * vazia: a Agenda dizia «ainda não foi combinada com ninguém», o parceiro
 * continuava com o trabalho «sem dia» e ninguém lhe disse a data.
 *
 * Agora:
 *  - grava-se pelo MESMO caminho da equipa na Agenda (`gravarODiaPelaVitoria`:
 *    a `dataCombinada`, o histórico, o registo que o parceiro vê, o aviso de
 *    data ao parceiro e o push da app Pro);
 *  - o «Marcado» só sai com a gravação feita («gravado»). Se não gravar, a
 *    Vitória diz a verdade («anotei, a equipa confirma») e a conversa passa à
 *    equipa, com o motivo (o alerta na Mesa);
 *  - com mais de um trabalho contratado no mesmo número, o dia vai para o
 *    pedido que o cliente disser («#736 09/12 15:15»); sem o dizer, pergunta-se
 *    — nunca se escolhe por ele.
 *
 * Puro: o mundo de fora entra pelas dependências (os testes fingem-no).
 */

export type ContratadoParaODia = {
  pedidoId: number;
  negociacaoId: number;
  /** O nome do parceiro contratado. */
  parceiro: string;
};

export type EscolhaDoContratado<T extends ContratadoParaODia> =
  | { tipo: "um"; contratado: T }
  | { tipo: "nenhum" }
  | { tipo: "qual"; pedidos: number[] };

const NUMERO_DO_PEDIDO = /(?:#|\bpedido\s*(?:n\.?\s*º?\s*)?|\bn\.?\s*º\s*)(\d{2,6})\b/giu;

/** Os números de pedido ditos no texto: «#736», «pedido 736», «n.º 736». */
export function pedidosDitosNoTexto(texto: string): number[] {
  const t = String(texto ?? "");
  const ditos = new Set<number>();
  for (const m of t.matchAll(NUMERO_DO_PEDIDO)) {
    const n = Number(m[1]);
    if (Number.isInteger(n) && n > 0) ditos.add(n);
  }
  return [...ditos];
}

/**
 * O texto sem o número do pedido, para a data se ler: «#736, 09/12 15:15» →
 * «09/12 15:15» (a leitura da data recusa uma frase com outros números). Sem
 * número de pedido, o texto fica igual.
 */
export function semONumeroDoPedido(texto: string): string {
  const t = String(texto ?? "");
  if (pedidosDitosNoTexto(t).length === 0) return t;
  return t
    .replace(NUMERO_DO_PEDIDO, " ")
    .replace(/^[\s,;:.\-–—]+|[\s,;:.\-–—]+$/g, "")
    .replace(/\s*[,;]\s*(?=[,;]|$)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * PARA QUE TRABALHO É O DIA. Um só contratado: esse. Vários: o do pedido que
 * o cliente disse no texto; sem o dizer (ou dizendo um que não é dos dele),
 * pergunta-se qual. Nenhum: não há a quem marcar.
 */
export function escolherOContratadoParaODia<T extends ContratadoParaODia>(
  contratados: readonly T[],
  texto: string,
): EscolhaDoContratado<T> {
  const porPedido = new Map<number, T[]>();
  for (const c of contratados) porPedido.set(c.pedidoId, [...(porPedido.get(c.pedidoId) ?? []), c]);
  if (porPedido.size === 0) return { tipo: "nenhum" };
  const ditos = pedidosDitosNoTexto(texto).filter((n) => porPedido.has(n));
  if (ditos.length === 1) {
    const doDito = porPedido.get(ditos[0]) ?? [];
    if (doDito.length === 1) return { tipo: "um", contratado: doDito[0] };
  }
  if (contratados.length === 1) return { tipo: "um", contratado: contratados[0] };
  return { tipo: "qual", pedidos: [...porPedido.keys()].sort((a, b) => b - a) };
}

const DIA = (d: Date) => d.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" });
const HORA = (d: Date) => d.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" });
const CURTO = (d: Date) => `${DIA(d).slice(0, 5)} ${HORA(d)}`;

/** A confirmação — SÓ depois de a gravação ter dado «gravado». */
export function textoDoDiaMarcado(em: Date, parceiro: string): string {
  // Por extenso, com o fuso: `horas-do-site-em-lisboa.test.ts` corre esta frase noutros fusos.
  return `Marcado: ${em.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })} às ${em.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" })}, com ${parceiro}. Ele vê a data na agenda dele.`;
}

/** Quando não gravou: a verdade, e a equipa trata. Nunca «Marcado». */
export function textoDoDiaPorConfirmar(em: Date): string {
  return `Anotei ${DIA(em)} às ${HORA(em)}, mas ainda não ficou marcado na agenda do parceiro. Uma pessoa da equipa confirma consigo e com ele já a seguir, por aqui.`;
}

/** Vários trabalhos contratados no mesmo número, e ele não disse qual. */
export function perguntaDeQualPedidoParaODia(em: Date, pedidos: readonly number[]): string {
  const lista = pedidos.map((n) => `#${n}`);
  const quais = lista.length > 1 ? `${lista.slice(0, -1).join(", ")} ou ${lista[lista.length - 1]}` : lista[0];
  return `Tem mais do que um trabalho contratado (${quais}). Para qual é o dia ${DIA(em)} às ${HORA(em)}? Responda com o número do pedido e a data, por exemplo: #${pedidos[0]}, ${CURTO(em)}`;
}

/** O motivo que a equipa lê na Mesa, quando a data não ficou gravada. */
export function motivoDoDiaNaoGravado(pedidoId: number, em: Date, porque: "conflito" | "falhou"): string {
  return (
    `O cliente marcou ${CURTO(em)} para o pedido #${pedidoId}, mas a data não ficou gravada` +
    (porque === "conflito" ? " (o dia do trabalho mudou entretanto)" : " (erro ao gravar)") +
    " — marcar na Agenda e confirmar com o cliente e o parceiro"
  );
}

export type ResultadoDaGravacaoDoDia = "gravado" | "conflito" | "falhou";

export type DependenciasDoDiaDoCliente<T extends ContratadoParaODia> = {
  /** Os contratados por fazer dos pedidos deste número. */
  contratados: () => Promise<T[]>;
  /** O caminho da equipa na Agenda (a `dataCombinada` e o resto). Não deve lançar. */
  gravar: (t: T, em: Date) => Promise<ResultadoDaGravacaoDoDia>;
  /** A data que o cliente pediu, no pedido (`dataAgendada`) — um extra, depois de gravar. */
  gravarNoPedido: (pedidoId: number, em: Date) => Promise<void>;
  enviar: (texto: string) => Promise<unknown>;
  /** Passa a conversa à equipa (o alerta na Mesa), dizendo-lhe esta frase. */
  passarAEquipa: (motivo: string, mensagem: string) => Promise<void>;
};

export type DesfechoDoDiaDoCliente = "marcado" | "por_confirmar" | "qual_pedido" | "sem_contratado";

/**
 * O CLIENTE DISSE UM DIA E UMA HORA. Marca-o no trabalho contratado e só
 * então diz «Marcado». «sem_contratado»: não fez nada (quem chama segue para
 * as datas aos parceiros, como antes).
 */
export async function marcarODiaDoCliente<T extends ContratadoParaODia>(
  texto: string,
  em: Date,
  deps: DependenciasDoDiaDoCliente<T>,
): Promise<DesfechoDoDiaDoCliente> {
  let contratados: T[];
  try {
    contratados = await deps.contratados();
  } catch (e) {
    console.error("[o-dia-do-cliente] não li os contratados:", e instanceof Error ? e.message : e);
    await deps.passarAEquipa(
      `O cliente marcou ${CURTO(em)}, mas não consegui ler os trabalhos contratados — marcar na Agenda`,
      textoDoDiaPorConfirmar(em),
    );
    return "por_confirmar";
  }
  const escolha = escolherOContratadoParaODia(contratados, texto);
  if (escolha.tipo === "nenhum") return "sem_contratado";
  if (escolha.tipo === "qual") {
    await deps.enviar(perguntaDeQualPedidoParaODia(em, escolha.pedidos));
    return "qual_pedido";
  }
  const t = escolha.contratado;
  let r: ResultadoDaGravacaoDoDia;
  try {
    r = await deps.gravar(t, em);
  } catch (e) {
    console.error("[o-dia-do-cliente] a gravação lançou:", e instanceof Error ? e.message : e);
    r = "falhou";
  }
  if (r !== "gravado") {
    await deps.passarAEquipa(motivoDoDiaNaoGravado(t.pedidoId, em, r), textoDoDiaPorConfirmar(em));
    return "por_confirmar";
  }
  // O dia já está no trabalho dele (e no histórico, pelo `gravar`): a data do pedido é um extra, e não desdiz o que ficou gravado.
  await deps.gravarNoPedido(t.pedidoId, em).catch((e) => {
    console.error("[o-dia-do-cliente] a data do pedido não ficou:", e instanceof Error ? e.message : e);
  });
  await deps.enviar(textoDoDiaMarcado(em, t.parceiro));
  return "marcado";
}
