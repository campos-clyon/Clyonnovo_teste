import type { PoolConnection } from "mysql2/promise";
import {
  appendOrderHistory,
  ensureNegociacoesTable,
  ensureRegistoTable,
  ensureSimulatorOrdersTable,
  getPool,
  registarNaTransaccao,
} from "@/lib/db";
import { dataEHoraEmLisboa, instanteDaBase } from "@/lib/hora-de-lisboa";
import {
  ACONTECIMENTO_DO_DESFEITO,
  NADA_ACONTECEU,
  ficaEntreguePeloParceiro,
  fraseDaRecusa,
  fraseDoDesfeito,
  porqueNaoSeDesfaz,
  statusDeVoltaDoConcluido,
  trabalhoConfirmadoDe,
  type OQueJaAconteceu,
  type TrabalhoConfirmado,
} from "@/lib/desfazer-concluido";
import { avisarProfissionalDoDesfeitoPorPush } from "@/lib/avisar-por-push";

/**
 * «AINDA NÃO FOI FEITO», NA BASE — d176 (01-12-2026). As regras e o porquê em
 * `desfazer-concluido.ts`.
 *
 * Uma transacção: o pedido e a negociação presos (`FOR UPDATE`), as guardas
 * relidas lá dentro, e as duas escritas — a negociação volta a acordada por
 * fazer, o pedido sai de «concluído» — com a linha do registo permanente,
 * todas ou nenhuma. Cada UPDATE confere o estado no WHERE (d27): se não mudou
 * nada, desfaz-se tudo e diz-se porquê.
 *
 * É o ÚNICO sítio do código que escreve `confirmadoEm = NULL` (o teste
 * `d176-desfazer-concluido.test.ts` guarda-o).
 */

export type ResultadoDoDesfeito =
  | {
      ok: true;
      negociacaoId: number;
      parceiro: string | null;
      valor: number | null;
      statusDeVolta: string;
      ficaEntregue: boolean;
      /** O que o concluído já tinha mandado para fora — não se manda nada, diz-se. */
      jaSaiu: string[];
      historico: string;
    }
  | { ok: false; status: 404 | 409; erro: string; razoes: string[] };

type Conn = PoolConnection;

async function contar(conn: Conn, sql: string, args: Array<string | number>): Promise<number> {
  try {
    const [l] = (await conn.execute(sql, args)) as [Array<{ n: number }>, unknown];
    return Number(l?.[0]?.n ?? 0);
  } catch (e) {
    // Tabela que não existe: não há lá nada. Outro erro: na dúvida, prende.
    const msg = e instanceof Error ? e.message : String(e);
    return /doesn't exist|ER_NO_SUCH_TABLE/i.test(msg) ? 0 : 1;
  }
}

/** O dinheiro e os papéis do pedido — as mesmas tabelas do «Apagar» (d94), com as referências separadas. */
export async function oQueJaAconteceuNoPedido(conn: Conn, pedidoId: number): Promise<OQueJaAconteceu> {
  const d: OQueJaAconteceu = { ...NADA_ACONTECEU };
  d.pagamentosPagos = await contar(conn, "SELECT COUNT(*) AS n FROM pagamentos WHERE pedidoId = ? AND estado = 'pago'", [pedidoId]);
  d.pagamentosPorPagar = await contar(conn, "SELECT COUNT(*) AS n FROM pagamentos WHERE pedidoId = ? AND estado = 'pendente'", [pedidoId]);
  d.naReferenciaDaCarteira = await contar(
    conn,
    `SELECT COUNT(*) AS n FROM pagamentosAgrupadosItens i
       JOIN pagamentosAgrupados a ON a.id = i.agrupadoId
      WHERE i.pedidoId = ? AND a.estado IN ('pendente', 'pago')`,
    [pedidoId],
  );
  d.faturas = await contar(conn, "SELECT COUNT(*) AS n FROM faturasDoTrabalho WHERE pedidoId = ?", [pedidoId]);
  d.dividas = await contar(conn, "SELECT COUNT(*) AS n FROM cobrancasAoProfissional WHERE pedidoId = ? AND activa = 1", [pedidoId]);
  d.movimentosDaCarteira = await contar(conn, "SELECT COUNT(*) AS n FROM movimentosDaCarteira WHERE pedidoId = ?", [pedidoId]);
  d.comprovativos = await contar(conn, "SELECT COUNT(*) AS n FROM comprovativosDosPagamentos WHERE pedidoId = ? AND activo = 1", [pedidoId]);
  d.comissoes = await contar(
    conn,
    `SELECT COUNT(*) AS n FROM comissoesPagas WHERE trabalhosJson REGEXP CONCAT('"pedidoId":', ?, '[,}]')`,
    [String(pedidoId)],
  );
  return d;
}

/**
 * O QUE O CONCLUÍDO JÁ MANDOU PARA FORA — para dizer à equipa, nunca para
 * repetir nem «desmandar». O aviso do trabalho confirmado ao parceiro (app e
 * email) sai sempre ao confirmar; o agradecimento e o pedido de avaliação da
 * Vitória ao cliente ficam em `assistenteAvisos`.
 */
async function oQueJaSaiu(conn: Conn, negociacaoId: number, confirmadoEm: unknown): Promise<string[]> {
  const out: string[] = [];
  const quando = instanteDaBase((confirmadoEm as Date | string | null) ?? null);
  out.push(
    `o aviso «trabalho confirmado» ao parceiro (na app e por email, se o tiver)${quando ? `, a ${dataEHoraEmLisboa(quando)}` : ""}`,
  );
  try {
    const [linhas] = (await conn.execute(
      `SELECT chave, especie, enviadoEm FROM assistenteAvisos
        WHERE chave IN (?, ?) AND enviadoEm IS NOT NULL`,
      [`obrigado:${negociacaoId}`, `avaliacao:${negociacaoId}`],
    )) as [Array<{ chave: string; especie: string; enviadoEm: Date | string | null }>, unknown];
    for (const l of linhas ?? []) {
      const em = instanteDaBase(l.enviadoEm ?? null);
      const o = String(l.chave).startsWith("obrigado:") ? "o agradecimento da Vitória ao cliente (WhatsApp)" : "o pedido de avaliação da Vitória ao cliente (WhatsApp)";
      out.push(`${o}${em ? `, a ${dataEHoraEmLisboa(em)}` : ""}`);
    }
  } catch (e) {
    console.error("[desfazer-concluido] não li os avisos da Vitória:", e instanceof Error ? e.message : e);
  }
  return out;
}

/**
 * DESFAZ O CONCLUÍDO DO PEDIDO. `porQuem` é o colaborador da sessão. Nunca
 * envia nada a ninguém.
 */
export async function desfazerConcluido(pedidoId: number, porQuem: string, agora: Date = new Date()): Promise<ResultadoDoDesfeito> {
  await ensureNegociacoesTable();
  await ensureSimulatorOrdersTable();
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  let resultado: ResultadoDoDesfeito;
  let emailDoParceiro: string | null = null;
  try {
    await conn.beginTransaction();
    const [ps] = (await conn.execute("SELECT id, status, assignedToId FROM simulatorOrders WHERE id = ? LIMIT 1 FOR UPDATE", [
      pedidoId,
    ])) as [Array<{ id: number; status: string | null; assignedToId: number | null }>, unknown];
    const pedido = ps[0];
    if (!pedido) {
      await conn.rollback();
      return { ok: false, status: 404, erro: "Pedido não encontrado.", razoes: [] };
    }
    const [ns] = (await conn.execute(
      `SELECT n.id, n.estado, n.confirmadoEm, n.confirmadoPor, n.execucaoEnviadaEm, n.provaJson, n.pagoEm, n.avaliadoEm,
              n.clienteDisseQuePagouEm, n.parceiroConfirmouEm, n.clientePagaAClyonEm, n.valorAcordado,
              n.pagamentoParaQue, n.pagamentoComo, n.pagamentoDeclaradoEm, n.pagamentoDeclaradoPor, n.motivoSemFactura, n.feitoEm,
              p.name AS parceiro, p.email AS emailDoParceiro
         FROM negociacoes n LEFT JOIN providers p ON p.id = n.providerId
        WHERE n.pedidoId = ? AND n.estado = 'acordada' FOR UPDATE`,
      [pedidoId],
    )) as [Array<TrabalhoConfirmado & Record<string, unknown>>, unknown];
    const trabalho = trabalhoConfirmadoDe(ns);
    const jaAconteceu = await oQueJaAconteceuNoPedido(conn, pedidoId);
    const razoes = porqueNaoSeDesfaz({ statusDoPedido: pedido.status, trabalho, jaAconteceu });
    if (razoes.length > 0 || !trabalho) {
      await conn.rollback();
      return { ok: false, status: 409, erro: fraseDaRecusa(pedidoId, razoes), razoes };
    }

    const ficaEntregue = ficaEntreguePeloParceiro(trabalho);
    /*
     * A NEGOCIAÇÃO VOLTA A COMO ESTAVA ANTES DO CONCLUÍDO. As guardas outra vez
     * no WHERE (d27): ainda confirmada, nada pago, nada avaliado, nada dito
     * pago ao parceiro. O «dado por entregue» só sai quando não há prova do
     * parceiro — a que ele enviou é dele.
     */
    const [n] = (await conn.execute(
      `UPDATE negociacoes
          SET confirmadoEm = NULL, confirmadoPor = NULL,
              pagamentoParaQue = NULL, pagamentoComo = NULL, pagamentoDeclaradoEm = NULL,
              pagamentoDeclaradoPor = NULL, motivoSemFactura = NULL,
              execucaoEnviadaEm = IF(provaJson IS NULL, NULL, execucaoEnviadaEm),
              feitoEm = IF(provaJson IS NULL, NULL, feitoEm)
        WHERE id = ? AND pedidoId = ? AND estado = 'acordada' AND confirmadoEm IS NOT NULL
          AND pagoEm IS NULL AND avaliadoEm IS NULL AND clientePagaAClyonEm IS NULL
          AND clienteDisseQuePagouEm IS NULL AND parceiroConfirmouEm IS NULL`,
      [trabalho.id, pedidoId],
    )) as [{ affectedRows?: number }, unknown];
    if (Number(n?.affectedRows ?? 0) === 0) {
      await conn.rollback();
      return { ok: false, status: 409, erro: "O trabalho mudou entretanto — volte a abrir o pedido.", razoes: [] };
    }
    const statusDeVolta = statusDeVoltaDoConcluido(pedido.assignedToId);
    // Só sai de «concluído»: um pedido noutro estado (ex.: o trabalho confirmado num pedido «atribuído») fica.
    await conn.execute(
      `UPDATE simulatorOrders SET status = ?, concluidoEm = NULL, updatedAt = NOW()
        WHERE id = ? AND status = 'concluido'`,
      [statusDeVolta, pedidoId],
    );

    const valor = trabalho.valorAcordado != null ? Number(trabalho.valorAcordado) : null;
    const parceiro = trabalho.parceiro != null ? String(trabalho.parceiro) : null;
    const historico = fraseDoDesfeito({
      porQuem,
      agora,
      negociacaoId: trabalho.id,
      parceiro,
      valor,
      confirmadoEm: trabalho.confirmadoEm,
      ficaEntregue,
    });
    await registarNaTransaccao(conn, {
      acontecimento: ACONTECIMENTO_DO_DESFEITO,
      pedidoId,
      negociacaoId: trabalho.id,
      autorTipo: "clyon",
      autorNome: porQuem,
      estadoAntes: "confirmado",
      estadoDepois: ficaEntregue ? "a_confirmar" : "acordada",
      valor,
      resumo: historico.slice(0, 500),
      // O que estava gravado — nada se perde.
      detalhe: {
        pedidoStatusAntes: pedido.status,
        pedidoStatusDepois: pedido.status === "concluido" ? statusDeVolta : pedido.status,
        confirmadoEm: trabalho.confirmadoEm ?? null,
        confirmadoPor: trabalho.confirmadoPor ?? null,
        execucaoEnviadaEm: trabalho.execucaoEnviadaEm ?? null,
        feitoEm: trabalho.feitoEm ?? null,
        pagamentoParaQue: trabalho.pagamentoParaQue ?? null,
        pagamentoComo: trabalho.pagamentoComo ?? null,
        pagamentoDeclaradoEm: trabalho.pagamentoDeclaradoEm ?? null,
        pagamentoDeclaradoPor: trabalho.pagamentoDeclaradoPor ?? null,
        motivoSemFactura: trabalho.motivoSemFactura ?? null,
        provaDoParceiro: ficaEntregue,
      },
    });
    emailDoParceiro = typeof ns[0]?.emailDoParceiro === "string" ? (ns[0].emailDoParceiro as string) : null;
    const jaSaiu = await oQueJaSaiu(conn, trabalho.id, trabalho.confirmadoEm);
    await conn.commit();
    resultado = { ok: true, negociacaoId: trabalho.id, parceiro, valor, statusDeVolta, ficaEntregue, jaSaiu, historico };
  } catch (e) {
    try {
      await conn.rollback();
    } catch {
      /* já houve rollback */
    }
    throw e;
  } finally {
    conn.release();
  }

  // d185: depois do commit, o parceiro é avisado por push (o sino da app e do painel vê a fase voltar atrás).
  if (resultado.ok) {
    await avisarProfissionalDoDesfeitoPorPush({ email: emailDoParceiro, pedidoId, negociacaoId: resultado.negociacaoId });
  }

  // Depois do commit: a linha do histórico que a ficha do pedido mostra.
  await appendOrderHistory(pedidoId, { type: "created", by: null, message: resultado.historico }).catch((e) =>
    console.error("[desfazer-concluido] histórico do pedido:", e instanceof Error ? e.message : e),
  );
  return resultado;
}

