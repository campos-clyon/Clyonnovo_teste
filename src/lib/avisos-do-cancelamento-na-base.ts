import { getPool, linguaDoNumero, perfilDoProfissional } from "./db";
import {
  destinoDoAviso,
  mensagemAoCliente,
  mensagemAoParceiro,
  naLinguaDoCliente,
  notificacaoAoCliente,
  quandoSaiAoCliente,
  saiAgora,
  TENTATIVAS_DO_AVISO,
  tituloDoCancelamento,
  type CanalDoAviso,
  type QuemCancelou,
} from "./avisos-do-cancelamento";
import type { NegociacaoDoFim } from "./fim-do-pedido";

/**
 * OS AVISOS DO CANCELAMENTO, NA BASE — d203 (dono, 03-12-2026).
 *
 * `avisarTodosDoCancelamento` é chamada por `fimDoPedido` (a função única por
 * onde passam TODOS os cancelamentos: a Mesa, a ficha, os lotes, os Trabalhos
 * CLYON, o cliente no link, na conta, na app e pela Vitória, as rotinas) e só
 * por ela. Cada aviso é uma linha em `avisosDoCancelamento`, com a chave única
 * pedido + destinatário + canal, RESERVADA antes de enviar: dois caminhos a
 * passar pelo mesmo cancelamento não avisam duas vezes.
 *
 * O que não sai já (o cliente fora da janela, um envio que falhou) fica na fila
 * e sai pela rotina `/api/cron/fila-dos-cancelamentos`. Um pedido que voltou
 * (desfazer o cancelamento) leva a fila com ele: nada sai de um pedido que já
 * não está cancelado.
 *
 * O contacto fica na linha só até o aviso sair (ou desistir): depois apaga-se.
 * Nunca lança — o cancelamento já está gravado quando isto corre.
 */

let tabelaPronta = false;

async function garantirTabela(): Promise<void> {
  if (tabelaPronta) return;
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS avisosDoCancelamento (
      id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      pedidoId    INT NOT NULL,
      evento      VARCHAR(16) NOT NULL DEFAULT 'cancelado',
      destino     VARCHAR(16) NOT NULL,
      canal       VARCHAR(10) NOT NULL,
      para        VARCHAR(190) NULL DEFAULT NULL,
      titulo      VARCHAR(160) NULL DEFAULT NULL,
      texto       TEXT NOT NULL,
      saiA        DATETIME NOT NULL,
      tentativas  TINYINT UNSIGNED NOT NULL DEFAULT 0,
      tentadoEm   DATETIME NULL DEFAULT NULL,
      enviadoEm   DATETIME NULL DEFAULT NULL,
      desistidoEm DATETIME NULL DEFAULT NULL,
      resultado   VARCHAR(40) NULL DEFAULT NULL,
      criadoEm    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_um_aviso (pedidoId, destino, canal, evento),
      KEY idx_por_sair (enviadoEm, desistidoEm, saiA)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tabelaPronta = true;
}

export type OpcoesDoAvisoDoCancelamento = {
  porQuem?: QuemCancelou;
  /** O motivo que vai ao parceiro (o texto livre da equipa, ou a escolha da lista). */
  motivo?: string | null;
  /** A escolha da lista do fecho (d54) — o único porquê que pode ir ao cliente. */
  chaveDoMotivo?: string | null;
  /**
   * Quem chama já mandou ao cliente o WhatsApp/email deste cancelamento (a
   * confirmação do cancelar pela conversa e pelos lembretes, a mensagem do
   * «fora da zona»). A notificação na app sai na mesma.
   */
  clienteJaAvisado?: boolean;
  /** As negociações lidas ANTES de fechar (depois estão todas «morta»). */
  negociacoesAntes: readonly NegociacaoDoFim[];
};

type PedidoParaAvisar = {
  contactPhone: string | null;
  contactEmail: string | null;
  canceladoPeloCliente: number | null;
};

async function lerPedido(pedidoId: number): Promise<PedidoParaAvisar | null> {
  const pool = await getPool();
  if (!pool) return null;
  const [l] = (await pool.execute(
    "SELECT contactPhone, contactEmail, canceladoPeloCliente FROM simulatorOrders WHERE id = ? LIMIT 1",
    [pedidoId],
  )) as [PedidoParaAvisar[], unknown];
  return l?.[0] ?? null;
}

/**
 * NADA FOI PAGO? Uma referência paga, o cliente que pagou à CLYON ou ao
 * parceiro, um trabalho feito ou pago — qualquer um diz que não. Na dúvida
 * (base a falhar), não se promete nada.
 */
async function nadaFoiPago(pedidoId: number, negociacoes: readonly NegociacaoDoFim[]): Promise<boolean> {
  if (negociacoes.some((n) => n.pagoEm != null || n.confirmadoEm != null || n.execucaoEnviadaEm != null)) return false;
  const pool = await getPool();
  if (!pool) return false;
  const contar = async (sql: string): Promise<number | null> => {
    try {
      const [l] = (await pool.execute(sql, [pedidoId])) as [Array<{ n: number }>, unknown];
      return Number(l?.[0]?.n ?? 0);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return /doesn't exist|ER_NO_SUCH_TABLE/i.test(msg) ? 0 : null;
    }
  };
  const pagos = await contar("SELECT COUNT(*) AS n FROM pagamentos WHERE pedidoId = ? AND estado = 'pago'");
  const pelaNegociacao = await contar(
    "SELECT COUNT(*) AS n FROM negociacoes WHERE pedidoId = ? AND (clientePagaAClyonEm IS NOT NULL OR clienteDisseQuePagouEm IS NOT NULL)",
  );
  return pagos === 0 && pelaNegociacao === 0;
}

/** Reserva o aviso (a chave única). Devolve o id da linha nova, ou null se já existia. */
async function reservar(a: {
  pedidoId: number;
  destino: string;
  canal: CanalDoAviso;
  para: string | null;
  titulo: string | null;
  texto: string;
  saiA: Date;
}): Promise<number | null> {
  const pool = await getPool();
  if (!pool) return null;
  const [r] = (await pool.execute(
    `INSERT IGNORE INTO avisosDoCancelamento (pedidoId, destino, canal, para, titulo, texto, saiA)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [a.pedidoId, a.destino, a.canal, a.para, a.titulo ? a.titulo.slice(0, 160) : null, a.texto, a.saiA],
  )) as [{ affectedRows?: number; insertId?: number }, unknown];
  return Number(r?.affectedRows ?? 0) === 1 ? Number(r.insertId) : null;
}

type LinhaDoAviso = {
  id: number;
  pedidoId: number;
  destino: string;
  canal: CanalDoAviso;
  para: string | null;
  titulo: string | null;
  texto: string;
};

/** Manda UM aviso pelo canal dele. true = saiu (ou não há para onde: push sem aparelho). */
async function mandar(l: LinhaDoAviso): Promise<{ saiu: boolean; resultado: string }> {
  const para = String(l.para ?? "").trim();
  if (!para) return { saiu: false, resultado: "sem_contacto" };
  if (l.canal === "whatsapp") {
    const { enviarAvisoWhatsApp } = await import("./whatsapp-cloud");
    // A Vitória nunca escreve na língua errada (d35): traduz-se, ou passa à equipa.
    const saiu = await enviarAvisoWhatsApp(para, l.texto, { semLinguaErrada: l.destino === "cliente" }).catch(() => false);
    return { saiu, resultado: saiu ? "whatsapp" : "whatsapp_recusado" };
  }
  if (l.canal === "email") {
    const { enviarEmailDoSeguimento } = await import("./seguimento-da-app-envio");
    const saiu = await enviarEmailDoSeguimento({ para, assunto: l.titulo ?? tituloDoCancelamento(l.pedidoId), texto: l.texto }).catch(
      () => false,
    );
    return { saiu, resultado: saiu ? "email" : "email_recusado" };
  }
  const [{ sendPushToUser }, { urlDeAccao }] = await Promise.all([import("./webpush"), import("./url-do-site")]);
  const cliente = l.destino === "cliente";
  const n = await sendPushToUser(
    para,
    {
      title: l.titulo ?? tituloDoCancelamento(l.pedidoId),
      body: l.texto,
      url: new URL(cliente ? "/conta" : "/profissionais/painel", urlDeAccao()).toString(),
      tag: `cancelado-${l.pedidoId}`,
      pedidoId: cliente ? l.pedidoId : undefined,
      tipo: cliente ? "cancelado" : undefined,
    },
    cliente ? "cliente" : "pro",
  ).catch(() => 0);
  // Sem aparelho registado não há conta na app a avisar: dá-se por tratado.
  return { saiu: true, resultado: n > 0 ? `push_${n}` : "push_sem_aparelho" };
}

/**
 * Tenta mandar uma linha já reservada. A tentativa marca-se ANTES (duas
 * rotinas ao mesmo tempo não mandam a mesma); o contacto apaga-se quando sai
 * ou quando se desiste.
 */
async function tentar(l: LinhaDoAviso): Promise<boolean> {
  const pool = await getPool();
  if (!pool) return false;
  const agora = new Date();
  const [r] = (await pool.execute(
    `UPDATE avisosDoCancelamento SET tentativas = tentativas + 1, tentadoEm = ?
      WHERE id = ? AND enviadoEm IS NULL AND desistidoEm IS NULL
        AND (tentadoEm IS NULL OR tentadoEm < ?)`,
    [agora, l.id, new Date(agora.getTime() - 5 * 60_000)],
  )) as [{ affectedRows?: number }, unknown];
  if (Number(r?.affectedRows ?? 0) !== 1) return false;
  let saida: { saiu: boolean; resultado: string };
  try {
    saida = await mandar(l);
  } catch (e) {
    saida = { saiu: false, resultado: "erro" };
    console.error("[avisos-do-cancelamento] envio:", l.pedidoId, l.destino, l.canal, e instanceof Error ? e.message : e);
  }
  if (saida.saiu) {
    await pool
      .execute("UPDATE avisosDoCancelamento SET enviadoEm = ?, resultado = ?, para = NULL WHERE id = ?", [new Date(), saida.resultado, l.id])
      .catch(() => {});
    return true;
  }
  await pool
    .execute(
      `UPDATE avisosDoCancelamento SET resultado = ?,
          desistidoEm = IF(tentativas >= ? OR ? = 'sem_contacto', ?, NULL),
          para = IF(tentativas >= ? OR ? = 'sem_contacto', NULL, para)
        WHERE id = ?`,
      [saida.resultado, TENTATIVAS_DO_AVISO, saida.resultado, new Date(), TENTATIVAS_DO_AVISO, saida.resultado, l.id],
    )
    .catch(() => {});
  return false;
}

export type ResumoDosAvisos = { reservados: number; enviados: number; emFila: number };

/**
 * TODOS FICAM A SABER — chamada por `fimDoPedido` num cancelamento (e só por
 * ele). Nunca lança.
 */
export async function avisarTodosDoCancelamento(pedidoId: number, o: OpcoesDoAvisoDoCancelamento): Promise<ResumoDosAvisos> {
  const resumo: ResumoDosAvisos = { reservados: 0, enviados: 0, emFila: 0 };
  try {
    await garantirTabela();
    const pedido = await lerPedido(pedidoId);
    if (!pedido) return resumo;
    const porQuem: QuemCancelou = o.porQuem ?? (Number(pedido.canceladoPeloCliente) === 1 ? "cliente" : "clyon");
    const agora = new Date();
    const aEnviar: Array<{ linha: LinhaDoAviso; destino: "cliente" | "parceiro" }> = [];

    const juntar = async (
      destino: "cliente" | "parceiro",
      providerId: number | null,
      canal: CanalDoAviso,
      para: string | null,
      titulo: string | null,
      texto: string,
      saiA: Date,
    ) => {
      if (!para || !String(para).trim()) return;
      const d = destinoDoAviso(providerId);
      const id = await reservar({ pedidoId, destino: d, canal, para: String(para).trim(), titulo, texto, saiA }).catch((e) => {
        console.error("[avisos-do-cancelamento] reserva:", pedidoId, d, canal, e instanceof Error ? e.message : e);
        return null;
      });
      if (id == null) return;
      resumo.reservados += 1;
      const linha: LinhaDoAviso = { id, pedidoId, destino: d, canal, para: String(para).trim(), titulo, texto };
      if (saiAgora(destino, canal, porQuem, agora)) aEnviar.push({ linha, destino });
      else resumo.emFila += 1;
    };

    // ── O cliente ──────────────────────────────────────────────────────────
    const telefone = String(pedido.contactPhone ?? "").trim();
    const email = String(pedido.contactEmail ?? "").trim().toLowerCase();
    const lingua = telefone ? await linguaDoNumero(telefone).catch(() => null) : null;
    const emPortugues = mensagemAoCliente({
      pedidoId,
      porQuem,
      chaveDoMotivo: o.chaveDoMotivo ?? null,
      nadaPago: await nadaFoiPago(pedidoId, o.negociacoesAntes).catch(() => false),
    });
    const titulo = naLinguaDoCliente(tituloDoCancelamento(pedidoId), lingua);
    const saiAoCliente = quandoSaiAoCliente(porQuem, agora);
    if (!o.clienteJaAvisado) {
      // O WhatsApp vai em português: o envio traduz para a língua da conversa (d35).
      await juntar("cliente", null, "whatsapp", telefone || null, null, emPortugues, saiAoCliente);
      await juntar("cliente", null, "email", email.includes("@") ? email : null, titulo, naLinguaDoCliente(emPortugues, lingua), saiAoCliente);
    }
    const noTelemovel = notificacaoAoCliente(emPortugues, pedidoId);
    await juntar("cliente", null, "push", email.includes("@") ? email : null, titulo, naLinguaDoCliente(noTelemovel.body, lingua), agora);

    // ── O parceiro contratado (a notificação na app sai pelo fim do pedido, d94) ──
    const contratados = [
      ...new Set(o.negociacoesAntes.filter((n) => String(n.estado) === "acordada").map((n) => Number(n.providerId))),
    ].filter((id) => Number.isInteger(id) && id > 0);
    const aoParceiro = mensagemAoParceiro({ pedidoId, motivo: o.motivo ?? null });
    for (const providerId of contratados) {
      const perfil = await perfilDoProfissional(providerId).catch(() => undefined);
      const tel = typeof perfil?.phone === "string" ? perfil.phone.trim() : "";
      const mail = typeof perfil?.email === "string" ? perfil.email.trim().toLowerCase() : "";
      await juntar("parceiro", providerId, "whatsapp", tel || null, null, aoParceiro, agora);
      await juntar("parceiro", providerId, "email", mail.includes("@") ? mail : null, tituloDoCancelamento(pedidoId), aoParceiro, agora);
    }

    for (const { linha } of aEnviar) {
      if (await tentar(linha)) resumo.enviados += 1;
    }
  } catch (e) {
    console.error("[avisos-do-cancelamento]", pedidoId, e instanceof Error ? e.message : e);
  }
  return resumo;
}

/**
 * A FILA — o que ficou para as 9h e o que falhou. Corre na rotina de 10 em 10
 * minutos. Um pedido que já não está cancelado (o cancelamento desfeito) não
 * manda nada: a linha desiste. Nunca lança.
 */
export async function enviarOsAvisosDoCancelamentoEmFila(agora: Date = new Date()): Promise<{ enviados: number; desistidos: number; falharam: number }> {
  const r = { enviados: 0, desistidos: 0, falharam: 0 };
  try {
    await garantirTabela();
    const pool = await getPool();
    if (!pool) return r;
    const [linhas] = (await pool.execute(
      `SELECT a.id, a.pedidoId, a.destino, a.canal, a.para, a.titulo, a.texto, o.status AS estadoDoPedido
         FROM avisosDoCancelamento a
         LEFT JOIN simulatorOrders o ON o.id = a.pedidoId
        WHERE a.enviadoEm IS NULL AND a.desistidoEm IS NULL AND a.saiA <= ?
          AND (a.tentadoEm IS NULL OR a.tentadoEm < ?)
        ORDER BY a.saiA ASC, a.id ASC
        LIMIT 40`,
      [agora, new Date(agora.getTime() - 5 * 60_000)],
    )) as [Array<LinhaDoAviso & { estadoDoPedido: string | null }>, unknown];
    for (const l of linhas ?? []) {
      if (String(l.estadoDoPedido ?? "") !== "cancelado") {
        await pool
          .execute("UPDATE avisosDoCancelamento SET desistidoEm = ?, resultado = 'ja_nao_cancelado', para = NULL WHERE id = ?", [agora, l.id])
          .catch(() => {});
        r.desistidos += 1;
        continue;
      }
      // Ao cliente, nunca fora da janela (a rotina pode correr às 8h50 com um que falhou às 19h55).
      if (l.destino === "cliente" && l.canal !== "push" && !saiAgora("cliente", l.canal, "clyon", agora)) {
        const { momentoDeSaida } = await import("./janela-das-mensagens-automaticas");
        await pool.execute("UPDATE avisosDoCancelamento SET saiA = ? WHERE id = ?", [momentoDeSaida(agora, agora), l.id]).catch(() => {});
        continue;
      }
      if (await tentar(l)) r.enviados += 1;
      else r.falharam += 1;
    }
  } catch (e) {
    console.error("[avisos-do-cancelamento] fila:", e instanceof Error ? e.message : e);
  }
  return r;
}

/**
 * O PEDIDO VOLTOU (desfazer o cancelamento): os avisos saem da base — o que
 * estava na fila já não sai, e um cancelamento a seguir volta a avisar. Nunca
 * lança.
 */
export async function esquecerAvisosDoCancelamento(pedidoId: number): Promise<void> {
  try {
    await garantirTabela();
    const pool = await getPool();
    if (!pool) return;
    await pool.execute("DELETE FROM avisosDoCancelamento WHERE pedidoId = ?", [pedidoId]);
  } catch (e) {
    console.error("[avisos-do-cancelamento] esquecer:", e instanceof Error ? e.message : e);
  }
}

/** Os avisos de um pedido (sem o contacto), para o ensaio e para o registo. */
export async function avisosDoCancelamentoDoPedido(
  pedidoId: number,
): Promise<Array<{ destino: string; canal: string; saiA: Date; enviadoEm: Date | null; desistidoEm: Date | null; resultado: string | null }>> {
  try {
    await garantirTabela();
    const pool = await getPool();
    if (!pool) return [];
    const [l] = (await pool.execute(
      `SELECT destino, canal, saiA, enviadoEm, desistidoEm, resultado FROM avisosDoCancelamento WHERE pedidoId = ? ORDER BY id`,
      [pedidoId],
    )) as [Array<{ destino: string; canal: string; saiA: Date; enviadoEm: Date | null; desistidoEm: Date | null; resultado: string | null }>, unknown];
    return l ?? [];
  } catch {
    return [];
  }
}
