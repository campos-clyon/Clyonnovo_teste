import { appendOrderHistory, getPool, getSimulatorOrderById, updateSimulatorOrder } from "./db";
import type { DadosDaRecolha } from "./whatsapp-recolha";
import type { PedidoDaBase } from "./pedido-aberto-na-conversa";
import type { AnotadoNoPedido } from "./resposta-ao-que-falta";
import type { ChaveDaFalta } from "./mensagem-do-que-falta";

/**
 * A RESPOSTA AO «PEDIR O QUE FALTA», GRAVADA NO PEDIDO — UMA SÓ FUNÇÃO PARA
 * TODOS OS CANAIS (d3, 23-11-2026; nasceu na d86 dentro do WhatsApp).
 *
 * O que o cliente respondeu, lido parte a parte (`lerARespostaAoQueFalta`),
 * entra nos campos que estavam vazios (`camposParaOPedido` e o dia,
 * `oDiaParaOPedido`) e nas fontes da descrição (`juntarAConversaNaDescricao`);
 * conta-se outra vez o que falta; completo, o pedido sai de «precisa info»
 * (`oPedidoFicouCompleto`) e segue sozinho para os parceiros
 * (`seguirSozinhoParaOsParceiros`, com todas as condições). Devolve a
 * mensagem para o cliente (uma só, curta). Quem chama decide como a entrega:
 * a Vitória, por WhatsApp (guarda também a conversa), ou a CLYON, na conta do
 * site e na app (uma mensagem na conversa do pedido).
 *
 * Devolve `null` quando não havia nada a gravar nem pergunta a responder:
 * quem chama segue o caminho de sempre.
 */
export type CanalDaResposta = "whatsapp" | "conta";

export type RespostaGravada = {
  /** A mensagem para o cliente. */
  resposta: string;
  /** Os dados do pedido depois da leitura (a conversa do WhatsApp guarda-os). */
  depois: DadosDaRecolha;
  anotado: AnotadoNoPedido[];
  faltas: ChaveDaFalta[];
  /** O envio automático aos parceiros foi feito (d87). */
  jaSeguiu: boolean;
  /** As fontes da descrição mudaram: depois da resposta, o modelo reescreve-a. */
  fontesMudaram: boolean;
};

const ONDE: Record<CanalDaResposta, { onde: string; etiqueta: string }> = {
  whatsapp: { onde: "no WhatsApp", etiqueta: "whatsapp/o-que-falta" },
  conta: { onde: "na conta ou na app", etiqueta: "conta/o-que-falta" },
};

const NOMES_DO_QUE_FICOU: Record<string, string> = {
  descricao: "descrição",
  fotografias: "fotografias",
  estacionamento: "estacionamento",
  andar: "andar",
  elevador: "elevador",
  data: "dia",
  numeroDaPorta: "número da porta",
  notas: "notas",
};

/** O que fica no histórico do pedido quando o número da porta entra na morada (d226d). */
export const PORTA_ACRESCENTADA = "Número da porta acrescentado à morada pela resposta do cliente.";

/**
 * O QUE A LEITURA DO NÚMERO DA PORTA PRECISA DE SABER — d226d. As faltas e a
 * morada de destino, do pedido como está na base (a conversa pode não ter o
 * destino de uma mudança). Sem base, sem leitura: não se grava nada.
 */
async function paraONumeroDaPorta(id: number, pedido: PedidoDaBase): Promise<import("./resposta-ao-que-falta").ParaONumeroDaPorta | undefined> {
  try {
    const { oQueFaltaNoPedido, dadosDoQueFalta } = await import("./o-que-falta-no-pedido");
    const naBase = ((await getSimulatorOrderById(id).catch(() => undefined)) ?? pedido) as unknown as Parameters<typeof oQueFaltaNoPedido>[0];
    const faltas = oQueFaltaNoPedido(naBase);
    if (!faltas.includes("numeroDaPorta")) return undefined;
    return { faltas, moradaDestino: dadosDoQueFalta(naBase).moradaDestino ?? null };
  } catch {
    return undefined;
  }
}

/**
 * O NÚMERO DA PORTA NA MORADA DO PEDIDO — d226d. Pelo `lerONumeroDaPorta` da
 * d219b, sobre a morada como está na base AGORA; grava-se só se ela ainda não
 * tiver número e não tiver mudado entretanto (o UPDATE confere a morada
 * antiga). As coordenadas e o resto do pedido ficam como estão; o campo próprio
 * do número (`rawOrderJson.address.streetNumber`, do formulário), quando
 * existe e está vazio, também o recebe. Devolve true se a morada mudou.
 */
async function juntarONumeroDaPortaAMorada(id: number, numero: string): Promise<boolean> {
  const pedido = (await getSimulatorOrderById(id)) as { address?: string | null } | undefined;
  const antiga = String(pedido?.address ?? "");
  const { lerONumeroDaPorta, moradaTemNumeroDaPorta } = await import("./whatsapp-recolha");
  if (!antiga.trim() || moradaTemNumeroDaPorta(antiga)) return false;
  const copia: DadosDaRecolha = { address: antiga };
  if (!lerONumeroDaPorta(copia, numero)) return false;
  const nova = String(copia.address ?? "").trim();
  if (!nova || nova === antiga.trim() || !moradaTemNumeroDaPorta(nova)) return false;
  const pool = await getPool();
  if (!pool) return false;
  const [r] = (await pool.execute("UPDATE simulatorOrders SET address = ?, updatedAt = NOW() WHERE id = ? AND address = ?", [
    nova,
    id,
    antiga,
  ])) as [{ affectedRows?: number }, unknown];
  const mudou = Number(r?.affectedRows ?? 0) > 0;
  if (mudou && numero !== "s/n") {
    await pool
      .execute(
        `UPDATE simulatorOrders
            SET rawOrderJson = JSON_SET(rawOrderJson, '$.address.streetNumber', ?)
          WHERE id = ?
            AND JSON_VALID(rawOrderJson)
            AND JSON_TYPE(JSON_EXTRACT(rawOrderJson, '$.address')) = 'OBJECT'
            AND COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(rawOrderJson, '$.address.streetNumber')), 'null'), '') = ''`,
        [numero, id],
      )
      .catch(() => {});
  }
  return mudou;
}

export async function gravarARespostaAoQueFalta(x: {
  canal: CanalDaResposta;
  pedido: PedidoDaBase;
  /** O pedido como o cliente o via antes da resposta (`dadosDoPedido`). */
  doPedido: DadosDaRecolha;
  /** Os dados da conversa (`dadosDaConversaNoPedido`), com as fotografias novas já contadas. */
  dados: DadosDaRecolha;
  texto: string;
  /** Fotografias que vieram com a resposta. */
  imagens: number;
  contratado: boolean;
  /** A Vitória ainda não se apresentou (só conta no WhatsApp). */
  apresentar: boolean;
  agora?: Date;
}): Promise<RespostaGravada | null> {
  const pa = await import("./pedido-aberto-na-conversa");
  const rq = await import("./resposta-ao-que-falta");
  const nb = await import("./descricao-do-pedido-na-base");
  const { onde, etiqueta } = ONDE[x.canal];
  const id = Number(x.pedido.id);
  const agora = x.agora ?? new Date();

  // d226d: o que faltava antes da resposta e a morada de destino, do pedido como está na base.
  const porta = await paraONumeroDaPorta(id, x.pedido);
  const lido = rq.lerARespostaAoQueFalta(x.dados, x.texto, agora, { imagens: x.imagens, porta });
  if (lido.anotado.length === 0 && lido.perguntas.length === 0) return null;
  const depois = lido.dados;

  // d226d: o número da porta junta-se à morada do pedido — só se ela ainda não tiver número.
  if (lido.numeroDaPorta) {
    const juntou = await juntarONumeroDaPortaAMorada(id, lido.numeroDaPorta).catch((e) => {
      console.error(`[${etiqueta}] não juntei o número da porta à morada:`, e);
      return false;
    });
    if (juntou) {
      await appendOrderHistory(id, { type: "created", by: null, message: PORTA_ACRESCENTADA }).catch(() => {});
    }
  }

  // Os campos que estavam vazios — nunca por cima do que lá está.
  const campos = {
    ...pa.camposParaOPedido(x.pedido, depois),
    ...rq.oDiaParaOPedido(x.pedido as { dataAgendada?: Date | string | null; urgency?: string | null }, depois, agora),
  };
  if (Object.keys(campos).length > 0) {
    try {
      await updateSimulatorOrder(id, campos as unknown as Parameters<typeof updateSimulatorOrder>[1]);
    } catch (e) {
      console.error(`[${etiqueta}] não actualizei os campos do pedido:`, e);
    }
  }
  // A descrição, a partir das fontes: o que ela contou do trabalho e as notas (o estacionamento, a flexibilidade).
  let fontesMudaram = false;
  let porTraduzir = false;
  try {
    const novos = { ...pa.oQueEDaConversa(x.doPedido, depois), fotosRecebidas: depois.fotosRecebidas };
    const escrita = await nb.juntarAConversaNaDescricao(id, novos);
    fontesMudaram = escrita?.fontesMudaram === true;
    porTraduzir = escrita?.porTraduzir === true;
  } catch (e) {
    console.error(`[${etiqueta}] não actualizei a descrição:`, e);
  }
  if (lido.anotado.length > 0) {
    await appendOrderHistory(id, {
      type: "created",
      by: null,
      message:
        x.canal === "whatsapp"
          ? `A Vitória juntou ao pedido o que o cliente respondeu ao «Pedir o que falta» no WhatsApp: ${lido.anotado.map((a) => NOMES_DO_QUE_FICOU[a] ?? a).join(", ")}.`
          : `O cliente respondeu ao «Pedir o que falta» ${onde} e ficou junto ao pedido: ${lido.anotado.map((a) => NOMES_DO_QUE_FICOU[a] ?? a).join(", ")}.`,
    }).catch(() => {});
  }

  // As perguntas: o que o site responde, responde-se; o resto fica para a equipa, como sempre.
  const respostas: string[] = [];
  let paraAEquipa = false;
  for (const q of lido.perguntas) {
    const a = pa.respostaAPerguntaNoPedido(q, { compreensao: null, contratado: x.contratado });
    if (a.paraAEquipa) {
      paraAEquipa = true;
      await appendOrderHistory(id, {
        type: "created",
        by: null,
        message: `Pergunta do cliente ${onde}, por responder: «${q.replace(/\s+/g, " ").slice(0, 200)}»`,
      }).catch(() => {});
    } else if (!respostas.includes(a.resposta)) {
      respostas.push(a.resposta);
    }
  }

  // O que ainda falta, com o pedido como ficou; completo, sai de «precisa info».
  const { oPedidoFicouCompleto } = await import("./resposta-ao-que-falta-na-base");
  const { oQueFaltaNoPedido, fotografiasDoPedido } = await import("./o-que-falta-no-pedido");
  const fim = await oPedidoFicouCompleto(id, x.canal).catch((e) => {
    console.error(`[${etiqueta}] não contei o que falta:`, e);
    return {
      faltas: oQueFaltaNoPedido({ ...(x.pedido as object), ...campos } as unknown as Parameters<typeof oQueFaltaNoPedido>[0]),
      saiu: false,
    };
  });

  /*
   * O PEDIDO COMPLETO SEGUE SOZINHO PARA OS PARCEIROS (d87/d2). Antes de
   * responder, para a mensagem dizer a verdade: feito o envio, «já seguiu…»;
   * nos «por enviar» ou na fila das 9h00, «a equipa confere-o e segue…».
   * Pela MESMA função da Mesa.
   */
  let jaSeguiu = false;
  // d226b: a data e o número da porta já não travam o envio — seguem a pedir-se ao cliente.
  const { faltasQueTravamOEnvio } = await import("./envio-automatico-aos-parceiros");
  if (faltasQueTravamOEnvio(fim.faltas).length === 0) {
    const { seguirSozinhoParaOsParceiros } = await import("./envio-automatico-aos-parceiros-na-base");
    const envio = await seguirSozinhoParaOsParceiros(id, { origem: "pedir_o_que_falta", porTraduzir }).catch(() => null);
    // d226c: o pedido que já tinha seguido (o lembrete da data e da porta) — «já seguiu», nunca «a equipa confere-o».
    jaSeguiu = envio?.estado === "enviado" || envio?.estado === "ja_enviado";
  }

  const { PERGUNTA_ANOTADA } = await import("./voz-da-vitoria");
  const principal = rq.respostaAoQueFalta({
    pedidoId: id,
    nome: pa.pedidoNaConversa(x.pedido).nome,
    servico: x.pedido.serviceType,
    anotado: lido.anotado,
    quando: lido.anotado.includes("data") ? rq.oQuandoParaAResposta(depois) : null,
    faltam: fim.faltas,
    apresentar: x.apresentar,
    // d233: as fotografias que o pedido tem agora (as de antes e as desta resposta).
    fotos: Math.max(fotografiasDoPedido(x.pedido.filesJson) + x.imagens, depois.fotosRecebidas ?? 0),
    jaSeguiu,
  });
  const resposta = [principal, ...respostas, ...(paraAEquipa ? [PERGUNTA_ANOTADA] : [])].join("\n");
  return { resposta, depois, anotado: lido.anotado, faltas: fim.faltas, jaSeguiu, fontesMudaram };
}
