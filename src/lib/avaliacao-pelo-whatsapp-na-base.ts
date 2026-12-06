/**
 * O PEDIDO DE AVALIAÇÃO PELO WHATSAPP, NA BASE — d223 (05-12-2026). As
 * regras estão em `avaliacao-pelo-whatsapp.ts`. Aqui:
 *
 *   · `correrOsPedidosDeAvaliacao` — na passagem do assistente (de 10 em 10
 *     minutos): pede, lembra uma vez, fecha «sem resposta» ao fim de 7 dias,
 *     e grava as respostas antigas que ficaram por gravar;
 *   · `responderAAvaliacaoPeloWhatsApp` — quando o cliente escreve: se é a
 *     resposta a um pedido aberto, grava-a e responde; senão, não toca em nada
 *     e segue a Vitória de sempre;
 *   · `gravarAvaliacaoDoAgente` — a ferramenta `gravar_avaliacao` da Vitória
 *     agente, com as palavras do cliente lidas da conversa (nunca as do modelo).
 *
 * Uma linha por trabalho (`negociacaoId` é a chave): um só pedido, nunca
 * repetido. Nunca lança para fora.
 */
import type { Pool } from "mysql2/promise";
import { appendOrderHistory, getPool, marcarConcluidoComoVisto, avaliarProfissional } from "./db";
import { diaEmLisboa, instanteDaBase } from "./hora-de-lisboa";
import { NOTA_SEM_RESPOSTA, comoODisse, type MensagemDaConversa } from "./pos-trabalho";
import {
  AVALIACAO_PELO_WHATSAPP_DESDE,
  DIAS_EM_QUE_AINDA_SE_PEDE,
  NOTA_AVALIACAO_GRAVADA,
  NOTA_SO_COMENTARIO,
  OBRIGADA_PELA_NOTA,
  OBRIGADA_PELO_COMENTARIO,
  OBRIGADA_SEM_GRAVAR,
  PERGUNTA_SO_A_NOTA,
  aindaAceitaResposta,
  comentarioDoCliente,
  decidirARespostaAAvaliacao,
  notaNaRespostaAAvaliacao,
  oQueFazerAoPedidoAberto,
  podePedirAgora,
  respostaAntigaAAvaliacao,
  textoDoLembreteDaAvaliacao,
  textoDoPedidoDeAvaliacao,
  type EstadoDaAvaliacao,
} from "./avaliacao-pelo-whatsapp";

const digitos = (t: unknown) => String(t ?? "").replace(/\D/g, "");
/** O mesmo número? Pelos dígitos todos, ou pelos últimos nove de um português (com ou sem 351). */
export function mesmoNumero(a: unknown, b: unknown): boolean {
  const x = digitos(a);
  const y = digitos(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const pt = (d: string) => (/^9\d{8}$/.test(d) ? d : /^3519\d{8}$/.test(d) ? d.slice(3) : /^003519\d{8}$/.test(d) ? d.slice(5) : null);
  return pt(x) != null && pt(x) === pt(y);
}

let tabelaPronta = false;
export const SQL_DA_TABELA = `CREATE TABLE IF NOT EXISTS avaliacoesPeloWhatsApp (
    negociacaoId       INT UNSIGNED NOT NULL PRIMARY KEY,
    pedidoId           INT UNSIGNED NOT NULL,
    telefone           VARCHAR(32) NOT NULL,
    estado             VARCHAR(20) NOT NULL DEFAULT 'a_enviar',
    pedidoEm           DATETIME NULL DEFAULT NULL,
    lembreteEm         DATETIME NULL DEFAULT NULL,
    notaPedidaEm       DATETIME NULL DEFAULT NULL,
    comentarioPendente VARCHAR(600) NULL DEFAULT NULL,
    respostaEm         DATETIME NULL DEFAULT NULL,
    fechadoEm          DATETIME NULL DEFAULT NULL,
    origem             VARCHAR(12) NOT NULL DEFAULT 'pedido',
    criadoEm           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY avaliacoes_whatsapp_telefone (telefone),
    KEY avaliacoes_whatsapp_estado (estado)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

async function pronta(): Promise<Pool | null> {
  const pool = await getPool();
  if (!pool) return null;
  if (!tabelaPronta) {
    await pool.execute(SQL_DA_TABELA);
    tabelaPronta = true;
  }
  return pool;
}

const naBase = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");
const QUEM = { id: 0, nome: "Vitória (assistente automática)", role: "assistente" };

type LinhaAberta = {
  negociacaoId: number;
  pedidoId: number;
  telefone: string;
  estado: EstadoDaAvaliacao;
  pedidoEm: Date | null;
  lembreteEm: Date | null;
  notaPedidaEm: Date | null;
  comentarioPendente: string | null;
};

const lerLinha = (r: Record<string, unknown>): LinhaAberta => ({
  negociacaoId: Number(r.negociacaoId),
  pedidoId: Number(r.pedidoId),
  telefone: String(r.telefone ?? ""),
  estado: String(r.estado) as EstadoDaAvaliacao,
  pedidoEm: instanteDaBase(r.pedidoEm as never),
  lembreteEm: instanteDaBase(r.lembreteEm as never),
  notaPedidaEm: instanteDaBase(r.notaPedidaEm as never),
  comentarioPendente: r.comentarioPendente == null ? null : String(r.comentarioPendente),
});

// ── Gravar ─────────────────────────────────────────────────────────────────

/**
 * GRAVA A NOTA, com as palavras do cliente tal e qual. Só devolve `true` se a
 * base a gravou — e só então a Vitória diz que ficou registada.
 */
async function gravarANota(l: { negociacaoId: number; pedidoId: number }, estrelas: number, comentario: string | null, em: Date): Promise<boolean> {
  const gravou = await avaliarProfissional(l.negociacaoId, l.pedidoId, estrelas, comentario, {
    origem: "whatsapp",
    por: "Vitória (WhatsApp)",
    comoDisse: comoODisse("whatsapp", em),
  });
  if (!gravou) return false;
  const pool = await pronta();
  await pool
    ?.execute(
      `UPDATE avaliacoesPeloWhatsApp SET estado = 'gravada', respostaEm = UTC_TIMESTAMP(), fechadoEm = UTC_TIMESTAMP(), comentarioPendente = NULL
        WHERE negociacaoId = ?`,
      [l.negociacaoId],
    )
    .catch(() => undefined);
  await appendOrderHistory(l.pedidoId, { type: "note", by: QUEM, message: NOTA_AVALIACAO_GRAVADA(estrelas) }).catch(() => undefined);
  await marcarConcluidoComoVisto(l.pedidoId).catch(() => undefined);
  return true;
}

/**
 * SÓ O COMENTÁRIO, sem estrelas: fica no trabalho (`negociacoes.comentario`,
 * sem `avaliadoEm` — não aparece no site nem conta para as estrelas) e na
 * linha desta tabela. Devolve `true` se ficou gravado.
 */
async function gravarSoOComentario(l: { negociacaoId: number; pedidoId: number }, comentario: string): Promise<boolean> {
  const pool = await pronta();
  if (!pool) return false;
  const [res] = (await pool.execute(
    `UPDATE avaliacoesPeloWhatsApp SET estado = 'comentario', comentarioPendente = ?, respostaEm = UTC_TIMESTAMP(), fechadoEm = UTC_TIMESTAMP()
      WHERE negociacaoId = ?`,
    [comentario, l.negociacaoId],
  )) as [{ affectedRows?: number }, unknown];
  if (Number(res?.affectedRows ?? 0) === 0) return false;
  await pool
    .execute(
      `UPDATE negociacoes SET comentario = ? WHERE id = ? AND avaliadoEm IS NULL AND (comentario IS NULL OR TRIM(comentario) = '')`,
      [comentario, l.negociacaoId],
    )
    .catch(() => undefined);
  await appendOrderHistory(l.pedidoId, { type: "note", by: QUEM, message: NOTA_SO_COMENTARIO }).catch(() => undefined);
  await marcarConcluidoComoVisto(l.pedidoId).catch(() => undefined);
  return true;
}

// ── Quando o cliente escreve ────────────────────────────────────────────────

/** O pedido de avaliação aberto deste número (o mais recente), ou null. */
async function pedidoAbertoDoNumero(pool: Pool, telefone: string, agora: Date): Promise<LinhaAberta | null> {
  const [rows] = (await pool.execute(
    `SELECT * FROM avaliacoesPeloWhatsApp
      WHERE estado IN ('pedido', 'nota_pedida') AND RIGHT(telefone, 9) = ?
      ORDER BY pedidoEm DESC LIMIT 5`,
    [digitos(telefone).slice(-9)],
  )) as [Array<Record<string, unknown>>, unknown];
  const linhas = rows.map(lerLinha).filter((l) => mesmoNumero(l.telefone, telefone) && aindaAceitaResposta(l, agora));
  return linhas[0] ?? null;
}

/**
 * A VITÓRIA PODE RESPONDER NESTA CONVERSA? O painel (ligado, não bloqueado,
 * não entregue a uma pessoa) e a d73 (uma pessoa da equipa escreveu há pouco).
 * Na dúvida, não.
 */
export async function aVitoriaPodeFalarCom(telefone: string): Promise<boolean> {
  try {
    const db = await import("./db");
    if (!(await db.podeOWhatsAppFalarCom(telefone))) return false;
    const { aEquipaFalouHaPouco } = await import("./pedido-em-curso");
    const { aEquipaNaConversa } = await import("./pedido-em-curso-na-base");
    const fio = await db.mensagensDoNumeroWhatsApp(telefone, 40).catch(() => []);
    const daEquipa = await aEquipaNaConversa(telefone).catch(() => ({ respondidaHaSegundos: null, devolvidaHaSegundos: null }));
    return !aEquipaFalouHaPouco(fio, daEquipa);
  } catch {
    return false;
  }
}

/**
 * A RESPOSTA DO CLIENTE A UM PEDIDO DE AVALIAÇÃO ABERTO. Devolve `true` se a
 * tratou (gravou e respondeu): aí a Vitória de sempre não responde. `false`
 * em tudo o resto — não era resposta, não havia pedido aberto, a base falhou —
 * e a conversa segue como sempre. Com a conversa nas mãos de uma pessoa
 * (`podeFalar` falso), grava a nota em silêncio e não responde.
 */
export async function responderAAvaliacaoPeloWhatsApp(
  telefone: string,
  texto: string,
  agora: Date = new Date(),
  opcoes: { podeFalar?: boolean; linkDaRecomendacao?: string | null } = {},
): Promise<boolean> {
  try {
    if (!String(texto ?? "").trim()) return false;
    const pool = await pronta();
    if (!pool) return false;
    const aberto = await pedidoAbertoDoNumero(pool, telefone, agora);
    if (!aberto) return false;
    const decisao = decidirARespostaAAvaliacao(
      { notaJaPedida: aberto.estado === "nota_pedida", comentarioPendente: aberto.comentarioPendente },
      texto,
    );
    if (decisao.tipo === "nao_e_resposta") return false;

    const podeFalar = opcoes.podeFalar ?? (await aVitoriaPodeFalarCom(telefone));
    const { enviarTextoWhatsApp } = await import("./whatsapp-cloud");

    if (decisao.tipo === "gravar") {
      const gravou = await gravarANota(aberto, decisao.estrelas, decisao.comentario, agora);
      if (!gravou) {
        // Já tinha nota (dada na conta ou no link): fecha-se a linha, sem dizer que se gravou.
        await pool.execute(
          `UPDATE avaliacoesPeloWhatsApp SET estado = 'gravada', respostaEm = UTC_TIMESTAMP(), fechadoEm = UTC_TIMESTAMP() WHERE negociacaoId = ?`,
          [aberto.negociacaoId],
        );
        if (podeFalar) await enviarTextoWhatsApp(telefone, OBRIGADA_SEM_GRAVAR).catch(() => false);
        return podeFalar;
      }
      /*
       * d230: nota 4 ou 5 → o pedido de recomendação no Facebook, na mesma
       * resposta (é a resposta a quem escreveu). Sem a Vitória poder falar
       * aqui, fica à espera da passagem do assistente (9h–20h, sem domingo).
       */
      const rec = await import("./recomendacao-no-facebook-na-base");
      const linkReservado = await rec
        .reservarARecomendacao(aberto, decisao.estrelas, agora, { via: podeFalar ? "resposta" : "rotina", link: opcoes.linkDaRecomendacao })
        .catch(() => null);
      if (podeFalar && linkReservado) {
        const { respostaANotaComORecomendar } = await import("./recomendacao-no-facebook");
        const saiu = await enviarTextoWhatsApp(telefone, respostaANotaComORecomendar(OBRIGADA_PELA_NOTA, linkReservado)).catch(() => false);
        if (saiu) await rec.marcarARecomendacaoEnviada(aberto);
        else await rec.largarAReserva(aberto);
        return true;
      }
      if (podeFalar) await enviarTextoWhatsApp(telefone, OBRIGADA_PELA_NOTA).catch(() => false);
      return podeFalar;
    }

    if (decisao.tipo === "pedir_nota") {
      if (!podeFalar) {
        // Ninguém pergunta a nota numa conversa de uma pessoa: fica o comentário.
        await gravarSoOComentario(aberto, decisao.comentarioPendente);
        return false;
      }
      const [res] = (await pool.execute(
        `UPDATE avaliacoesPeloWhatsApp SET estado = 'nota_pedida', notaPedidaEm = UTC_TIMESTAMP(), comentarioPendente = ?
          WHERE negociacaoId = ? AND estado = 'pedido'`,
        [decisao.comentarioPendente, aberto.negociacaoId],
      )) as [{ affectedRows?: number }, unknown];
      if (Number(res?.affectedRows ?? 0) === 0) return false;
      await enviarTextoWhatsApp(telefone, PERGUNTA_SO_A_NOTA).catch(() => false);
      return true;
    }

    // so_comentario
    const ok = await gravarSoOComentario(aberto, decisao.comentario);
    if (!ok) return false;
    if (podeFalar) await enviarTextoWhatsApp(telefone, OBRIGADA_PELO_COMENTARIO).catch(() => false);
    return podeFalar;
  } catch (e) {
    console.error("[avaliacao-pelo-whatsapp] a resposta não se tratou:", e instanceof Error ? e.message : e);
    return false;
  }
}

/**
 * A FERRAMENTA `gravar_avaliacao` DA VITÓRIA AGENTE. A nota vem do modelo
 * (1 a 5, ou nenhuma); as PALAVRAS vêm da conversa — o que o cliente
 * escreveu desde a nossa última mensagem, tal e qual —, nunca do modelo.
 * Só trabalhos deste número, confirmados e sem nota.
 */
export async function gravarAvaliacaoDoAgente(
  telefone: string,
  pedidoId: number,
  nota: number | null,
  agora: Date = new Date(),
  opcoes: { linkDaRecomendacao?: string | null } = {},
): Promise<{ gravada: boolean; soComentario?: boolean; porque?: string }> {
  try {
    const pool = await pronta();
    if (!pool) return { gravada: false, porque: "A base não respondeu." };
    const [negs] = (await pool.execute(
      `SELECT n.id, n.pedidoId, n.avaliadoEm, n.confirmadoEm, o.contactPhone
         FROM negociacoes n JOIN simulatorOrders o ON o.id = n.pedidoId
        WHERE n.pedidoId = ? AND n.estado = 'acordada' AND n.confirmadoEm IS NOT NULL
        ORDER BY n.confirmadoEm DESC LIMIT 1`,
      [pedidoId],
    )) as [Array<Record<string, unknown>>, unknown];
    const n = negs[0];
    if (!n || !mesmoNumero(n.contactPhone, telefone)) return { gravada: false, porque: "Esse pedido não tem um trabalho feito deste número." };
    if (n.avaliadoEm) return { gravada: false, porque: "Esse trabalho já tem avaliação." };

    const { mensagensDoNumeroWhatsApp } = await import("./db");
    const fio = await mensagensDoNumeroWhatsApp(telefone, 20).catch(() => []);
    const desdeANossa: string[] = [];
    for (let i = fio.length - 1; i >= 0; i--) {
      if (fio[i].direccao !== "in") break;
      desdeANossa.unshift(String(fio[i].texto ?? ""));
    }
    const palavras = desdeANossa.join("\n").trim();
    const l = { negociacaoId: Number(n.id), pedidoId: Number(n.pedidoId) };
    await pool.execute(
      `INSERT INTO avaliacoesPeloWhatsApp (negociacaoId, pedidoId, telefone, estado, pedidoEm, origem)
       VALUES (?, ?, ?, 'pedido', UTC_TIMESTAMP(), 'agente') ON DUPLICATE KEY UPDATE negociacaoId = negociacaoId`,
      [l.negociacaoId, l.pedidoId, digitos(telefone).slice(0, 32)],
    );
    /*
     * A NOTA É A QUE O CLIENTE ESCREVEU — nunca a que o modelo deduziu. Se o
     * modelo diz outra, ou o cliente não escreveu número nenhum, fica só o
     * comentário (sem estrelas).
     */
    const lida = notaNaRespostaAAvaliacao(palavras);
    if (lida != null && (nota == null || nota === lida)) {
      const gravou = await gravarANota(l, lida, comentarioDoCliente([palavras]), agora);
      // d230: nota 4 ou 5 → o pedido de recomendação fica à espera da passagem do assistente.
      if (gravou) {
        const rec = await import("./recomendacao-no-facebook-na-base");
        await rec
          .reservarARecomendacao({ ...l, telefone }, lida, agora, { via: "rotina", link: opcoes.linkDaRecomendacao })
          .catch(() => null);
      }
      return gravou ? { gravada: true } : { gravada: false, porque: "Não ficou gravada (o trabalho já tinha nota?)." };
    }
    const comentario = comentarioDoCliente([palavras]);
    if (!comentario) return { gravada: false, porque: "O cliente não escreveu nem nota nem palavras sobre o trabalho." };
    const ok = await gravarSoOComentario(l, comentario);
    return ok ? { gravada: true, soComentario: true } : { gravada: false, porque: "Não ficou gravado." };
  } catch (e) {
    return { gravada: false, porque: e instanceof Error ? e.message : "erro" };
  }
}

// ── A rotina ───────────────────────────────────────────────────────────────

export type ResumoDasAvaliacoes = {
  pedidos: number;
  lembretes: number;
  semResposta: number;
  antigas: number;
  /** d230: os pedidos de recomendação no Facebook que saíram nesta passagem, e ao todo (null sem link). */
  recomendacoes?: number;
  recomendacoesAoTodo?: number | null;
  linhas: string[];
};

/**
 * NA PASSAGEM DO ASSISTENTE. `podeFalar`: o interruptor «agradecer» (o mesmo
 * que mandava o pedido antigo). As respostas antigas gravam-se sempre: não
 * enviam nada.
 */
export async function correrOsPedidosDeAvaliacao(
  agora: Date = new Date(),
  opcoes: { podeFalar: boolean; horaDeFalarAoCliente: boolean; prazoMs?: number },
): Promise<ResumoDasAvaliacoes> {
  const resumo: ResumoDasAvaliacoes = { pedidos: 0, lembretes: 0, semResposta: 0, antigas: 0, linhas: [] };
  const fim = Date.now() + (opcoes.prazoMs ?? 15_000);
  const pool = await pronta().catch(() => null);
  if (!pool) return resumo;

  // 1. As respostas antigas que ficaram por gravar (nunca envia nada).
  resumo.antigas += await gravarRespostasAntigas(pool, agora).catch((e) => {
    console.error("[avaliacao-pelo-whatsapp] respostas antigas:", e instanceof Error ? e.message : e);
    return 0;
  });

  // 2. Fechar os sem resposta e lembrar (uma vez).
  const [abertas] = (await pool.execute(
    `SELECT * FROM avaliacoesPeloWhatsApp WHERE estado IN ('pedido', 'nota_pedida') ORDER BY pedidoEm ASC LIMIT 100`,
  )) as [Array<Record<string, unknown>>, unknown];
  const { enviarTextoWhatsApp } = await import("./whatsapp-cloud");
  const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
  for (const r of abertas.map(lerLinha)) {
    if (Date.now() > fim) break;
    const accao = oQueFazerAoPedidoAberto(r, agora);
    if (accao === "fechar_sem_resposta") {
      if (r.estado === "nota_pedida" && r.comentarioPendente) {
        // Escreveu, mas não deu a nota: fica o que escreveu, sem estrelas.
        if (await gravarSoOComentario(r, r.comentarioPendente).catch(() => false)) resumo.semResposta++;
        continue;
      }
      const [res] = (await pool.execute(
        `UPDATE avaliacoesPeloWhatsApp SET estado = 'sem_resposta', fechadoEm = UTC_TIMESTAMP() WHERE negociacaoId = ? AND estado = 'pedido'`,
        [r.negociacaoId],
      )) as [{ affectedRows?: number }, unknown];
      if (Number(res?.affectedRows ?? 0) > 0) {
        await appendOrderHistory(r.pedidoId, { type: "note", by: QUEM, message: `${NOTA_SEM_RESPOSTA} (7 dias).` }).catch(() => undefined);
        await marcarConcluidoComoVisto(r.pedidoId).catch(() => undefined);
        resumo.semResposta++;
        resumo.linhas.push(`Sem resposta à avaliação: pedido #${r.pedidoId}.`);
      }
      continue;
    }
    if (accao === "lembrar" && opcoes.podeFalar && opcoes.horaDeFalarAoCliente) {
      if (await jaSaiuHojeUmaMensagemAutomatica({ telefone: r.telefone }, agora).catch(() => true)) continue;
      const t = await trabalho(pool, r.negociacaoId);
      if (!t || t.avaliadoEm) continue;
      const [res] = (await pool.execute(
        `UPDATE avaliacoesPeloWhatsApp SET lembreteEm = UTC_TIMESTAMP() WHERE negociacaoId = ? AND lembreteEm IS NULL AND estado = 'pedido'`,
        [r.negociacaoId],
      )) as [{ affectedRows?: number }, unknown];
      if (Number(res?.affectedRows ?? 0) === 0) continue;
      const saiu = await enviarTextoWhatsApp(r.telefone, textoDoLembreteDaAvaliacao(t, agora)).catch(() => false);
      if (saiu) {
        resumo.lembretes++;
        resumo.linhas.push(`Lembrete da avaliação: pedido #${r.pedidoId}.`);
      }
    }
  }

  // d230: os pedidos de recomendação no Facebook que ficaram à espera (sem link, não toca na base).
  const { correrAsRecomendacoesAEspera } = await import("./recomendacao-no-facebook-na-base");
  const rec = await correrAsRecomendacoesAEspera(agora, { podeFalar: opcoes.podeFalar, horaDeFalarAoCliente: opcoes.horaDeFalarAoCliente });
  resumo.recomendacoes = rec.enviadas;
  resumo.recomendacoesAoTodo = rec.aoTodo;
  resumo.linhas.push(...rec.linhas);

  // 3. Os pedidos novos.
  if (!opcoes.podeFalar || !opcoes.horaDeFalarAoCliente) return resumo;
  const { eParaNaoContactar } = await import("./nao-contactar");
  for (const t of await trabalhosPorPedir(pool, agora)) {
    if (Date.now() > fim) break;
    if (!podePedirAgora(t, agora, diaEmLisboa)) continue;
    if (await eParaNaoContactar(t.telefone).catch(() => true)) continue;
    if (await jaSaiuHojeUmaMensagemAutomatica({ telefone: t.telefone }, agora).catch(() => true)) continue;
    // Reservar primeiro (a chave é o trabalho): duas passagens ao mesmo tempo nunca pedem duas vezes.
    const [res] = (await pool.execute(
      `INSERT IGNORE INTO avaliacoesPeloWhatsApp (negociacaoId, pedidoId, telefone, estado) VALUES (?, ?, ?, 'a_enviar')`,
      [t.negociacaoId, t.pedidoId, t.telefone],
    )) as [{ affectedRows?: number }, unknown];
    if (Number(res?.affectedRows ?? 0) === 0) continue;
    const saiu = await enviarTextoWhatsApp(t.telefone, textoDoPedidoDeAvaliacao(t, agora)).catch(() => false);
    if (!saiu) {
      await pool.execute(`DELETE FROM avaliacoesPeloWhatsApp WHERE negociacaoId = ? AND estado = 'a_enviar'`, [t.negociacaoId]);
      continue;
    }
    await pool.execute(`UPDATE avaliacoesPeloWhatsApp SET estado = 'pedido', pedidoEm = UTC_TIMESTAMP() WHERE negociacaoId = ?`, [t.negociacaoId]);
    resumo.pedidos++;
    resumo.linhas.push(`Pedido de avaliação: pedido #${t.pedidoId}.`);
  }
  return resumo;
}

type TrabalhoLido = {
  negociacaoId: number;
  pedidoId: number;
  telefone: string;
  nomeDoCliente: string | null;
  parceiro: string | null;
  confirmadoEm: Date | null;
  avaliadoEm: Date | null;
  agradecimentoEm: Date | null;
  semAgradecimento: boolean;
};

const SELECT_DO_TRABALHO = `SELECT n.id AS negociacaoId, n.pedidoId, n.confirmadoEm, n.avaliadoEm, n.ofertaClyon,
        o.contactPhone, o.contactName, o.valorFixoClyon, o.valorUnicoCliente, p.name AS parceiro,
        (SELECT a.enviadoEm FROM assistenteAvisos a WHERE a.chave = CONCAT('obrigado:', n.id) AND a.texto IS NOT NULL LIMIT 1) AS agradecimentoEm
   FROM negociacoes n
   JOIN simulatorOrders o ON o.id = n.pedidoId
   LEFT JOIN providers p ON p.id = n.providerId`;

function lerTrabalho(r: Record<string, unknown>): TrabalhoLido {
  return {
    negociacaoId: Number(r.negociacaoId),
    pedidoId: Number(r.pedidoId),
    telefone: digitos(r.contactPhone).length === 9 && /^9/.test(digitos(r.contactPhone)) ? `351${digitos(r.contactPhone)}` : digitos(r.contactPhone),
    nomeDoCliente: r.contactName == null ? null : String(r.contactName),
    parceiro: r.parceiro == null ? null : String(r.parceiro),
    confirmadoEm: instanteDaBase(r.confirmadoEm as never),
    avaliadoEm: instanteDaBase(r.avaliadoEm as never),
    agradecimentoEm: instanteDaBase(r.agradecimentoEm as never),
    semAgradecimento: r.valorFixoClyon != null || r.valorUnicoCliente != null || (r.ofertaClyon != null && String(r.ofertaClyon).trim() !== ""),
  };
}

async function trabalho(pool: Pool, negociacaoId: number): Promise<TrabalhoLido | null> {
  const [rows] = (await pool.execute(`${SELECT_DO_TRABALHO} WHERE n.id = ? LIMIT 1`, [negociacaoId])) as [Array<Record<string, unknown>>, unknown];
  return rows[0] ? lerTrabalho(rows[0]) : null;
}

/**
 * TODOS os trabalhos dados como feitos desde a d223 e sem nota — os da Mesa,
 * os Trabalhos CLYON, o valor único, com email ou sem ele, de qualquer país.
 */
async function trabalhosPorPedir(pool: Pool, agora: Date): Promise<TrabalhoLido[]> {
  const desde = new Date(Math.max(AVALIACAO_PELO_WHATSAPP_DESDE.getTime(), agora.getTime() - DIAS_EM_QUE_AINDA_SE_PEDE * 86_400_000));
  const [rows] = (await pool.execute(
    `${SELECT_DO_TRABALHO}
      WHERE n.estado = 'acordada' AND n.confirmadoEm IS NOT NULL AND n.confirmadoEm >= ? AND n.avaliadoEm IS NULL
        AND o.contactPhone IS NOT NULL AND TRIM(o.contactPhone) <> ''
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'rejeitado', 'arquivado'))
        AND NOT EXISTS (SELECT 1 FROM avaliacoesPeloWhatsApp w WHERE w.negociacaoId = n.id)
        AND NOT EXISTS (SELECT 1 FROM assistenteAvisos a WHERE a.chave = CONCAT('avaliacao:', n.id))
      ORDER BY n.confirmadoEm ASC LIMIT 40`,
    [naBase(desde)],
  )) as [Array<Record<string, unknown>>, unknown];
  return rows.map(lerTrabalho).filter((t) => digitos(t.telefone).length >= 9);
}

/** Os dias de conversa lidos para as respostas antigas. */
const DIAS_DAS_RESPOSTAS_ANTIGAS = 45;

/**
 * AS RESPOSTAS QUE FICARAM POR GRAVAR (d223, ponto 3) — dos trabalhos feitos
 * antes da d223 (nos últimos 45 dias), sem nota e sem linha nesta tabela,
 * incluindo as perguntas escritas à mão pela equipa: se a conversa tem a
 * pergunta e a resposta dele, grava-se com as palavras dele (a nota só se ele
 * a deu com um número). Nunca envia nada.
 */
async function gravarRespostasAntigas(pool: Pool, agora: Date): Promise<number> {
  const [rows] = (await pool.execute(
    `${SELECT_DO_TRABALHO}
      WHERE n.estado = 'acordada' AND n.confirmadoEm IS NOT NULL AND n.avaliadoEm IS NULL
        AND n.confirmadoEm > ? AND n.confirmadoEm < ? AND o.contactPhone IS NOT NULL AND TRIM(o.contactPhone) <> ''
        AND (o.status IS NULL OR o.status NOT IN ('cancelado', 'rejeitado', 'arquivado'))
        AND NOT EXISTS (SELECT 1 FROM avaliacoesPeloWhatsApp w WHERE w.negociacaoId = n.id)
      ORDER BY n.confirmadoEm DESC LIMIT 60`,
    // Só os de antes da d223: os de depois têm o pedido novo, e é a ele que se responde.
    [naBase(new Date(agora.getTime() - DIAS_DAS_RESPOSTAS_ANTIGAS * 86_400_000)), naBase(AVALIACAO_PELO_WHATSAPP_DESDE)],
  )) as [Array<Record<string, unknown>>, unknown];
  const trabalhos = rows.map(lerTrabalho);
  if (trabalhos.length === 0) return 0;

  const [datas] = (await pool.execute(
    `SELECT id, execucaoEnviadaEm, confirmadoEm FROM negociacoes WHERE id IN (${trabalhos.map(() => "?").join(", ")})`,
    trabalhos.map((t) => t.negociacaoId),
  )) as [Array<Record<string, unknown>>, unknown];
  const desdeDe = new Map<number, Date | null>();
  for (const d of datas) {
    const e = instanteDaBase((d.execucaoEnviadaEm ?? d.confirmadoEm ?? null) as never);
    desdeDe.set(Number(d.id), e ? new Date(e.getTime() - 60 * 60 * 1000) : null);
  }

  let gravadas = 0;
  for (const t of trabalhos) {
    const noves = digitos(t.telefone).slice(-9);
    const formas = [...new Set([digitos(t.telefone), noves, `351${noves}`])];
    const [linhas] = (await pool.execute(
      `SELECT telefone, direccao, texto, criadoEm FROM whatsappMensagens
        WHERE telefone IN (${formas.map(() => "?").join(", ")}) AND criadoEm > NOW() - INTERVAL ${DIAS_DAS_RESPOSTAS_ANTIGAS} DAY
        ORDER BY id ASC`,
      formas,
    )) as [Array<Record<string, unknown>>, unknown];
    const mensagens: MensagemDaConversa[] = [];
    for (const l of linhas) {
      if (!mesmoNumero(l.telefone, t.telefone)) continue;
      const em = instanteDaBase(l.criadoEm as never);
      if (!em || (l.direccao !== "in" && l.direccao !== "out")) continue;
      mensagens.push({ direccao: l.direccao, texto: String(l.texto ?? ""), em });
    }
    const resposta = respostaAntigaAAvaliacao(mensagens, desdeDe.get(t.negociacaoId) ?? null);
    if (!resposta) continue;
    const [res] = (await pool.execute(
      `INSERT IGNORE INTO avaliacoesPeloWhatsApp (negociacaoId, pedidoId, telefone, estado, pedidoEm, origem)
       VALUES (?, ?, ?, 'antiga', ?, 'antiga')`,
      [t.negociacaoId, t.pedidoId, t.telefone, naBase(resposta.em)],
    )) as [{ affectedRows?: number }, unknown];
    if (Number(res?.affectedRows ?? 0) === 0) continue;
    const ok =
      resposta.estrelas != null
        ? await gravarANota(t, resposta.estrelas, comentarioDoCliente([resposta.texto]), resposta.em)
        : await gravarSoOComentario(t, comentarioDoCliente([resposta.texto]) ?? resposta.texto);
    if (ok) gravadas++;
  }
  return gravadas;
}
