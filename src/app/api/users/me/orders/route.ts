import { NextRequest, NextResponse } from "next/server";
import { sessaoDoCliente } from "@/lib/cliente-auth";
import { getPool, ensureSimulatorOrdersTable } from "@/lib/db";
import { pedidoDaContaParaOEcra, porPedido, sqlDasNegociacoesDaConta } from "@/lib/pedidos-da-conta";
import { marcarVistasPeloCliente } from "@/lib/pedidos-do-cliente";
import { ESTADOS_DE_PEDIDO_FECHADO_SQL } from "@/lib/pedido-arrumado";
import { validadeDosPedidosParaOCliente } from "@/lib/validade-do-orcamento-na-base";

/**
 * Constrói a condição SQL que liga os pedidos ao cliente autenticado.
 *
 * Um pedido pertence ao cliente se o email do pedido (contactEmail) corresponde
 * ao email da sessão — comparação normalizada (TRIM + LOWER) para tolerar maiúsculas/espaços.
 *
 * Nota: Fallback por telefone desactivado até que a coluna `phone` exista na tabela `users`.
 *
 * Devolve o fragmento SQL e os respectivos parâmetros.
 */
function buildOwnershipMatch(emailNorm: string) {
  return { sql: `LOWER(TRIM(contactEmail)) = ?`, params: [emailNorm] };
}

/**
 * Mapeia cada separador visível ao cliente para o grupo de estados internos
 * correspondente. Os estados internos do backoffice (ex: "sem_assistente",
 * "atribuido") não devem aparecer crus ao cliente — são agrupados em buckets.
 */
const STATUS_GROUPS: Record<string, string[]> = {
  novo:       ["novo", "pendente", "sem_assistente", "atribuido"],
  em_analise: ["em_analise", "precisa_info", "estimativa_pronta", "presencial_recomendado"],
  aprovado:   ["aprovado", "enviado_cliente", "confirmado"],
  agendado:   ["agendado", "em_execucao", "em_curso"],
};

/**
 * OS SEPARADORES DA CONTA, PELO ESTADO QUE O CLIENTE VÊ — 28-10-2026 (S9).
 * «Cancelado» e «Concluído» são os mesmos da tabela única
 * (`estadoDoPedidoParaOCliente`): cancelado pela equipa ou pelo cliente; com
 * o trabalho confirmado (ou pago), ou dado por concluído sem negociação.
 * «Em aberto» é o resto. Em SQL, para a lista continuar a paginar na base.
 */
const CANCELADO_SQL = "(o.status IN ('cancelado','rejeitado','arquivado') OR o.canceladoPeloCliente = 1)";
const CONCLUIDO_SQL =
  "(o.status = 'concluido' OR EXISTS (SELECT 1 FROM negociacoes nf WHERE nf.pedidoId = o.id AND nf.estado = 'acordada'" +
  " AND (nf.confirmadoEm IS NOT NULL OR nf.pagoEm IS NOT NULL)))";
const SEPARADORES: Record<string, string> = {
  em_aberto: `(NOT ${CANCELADO_SQL} AND NOT ${CONCLUIDO_SQL})`,
  concluido: `(NOT ${CANCELADO_SQL} AND ${CONCLUIDO_SQL})`,
  cancelado: CANCELADO_SQL,
};

export async function GET(request: NextRequest) {
  const session = await sessaoDoCliente(request);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  // `|| 1`: um ?page=abc dava NaN, e o NaN chegava ao OFFSET como texto.
  const page   = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const status = searchParams.get("status") ?? "todos";
  const limit  = 10;
  const offset = (page - 1) * limit;

  const emailNorm = session.user.email.trim().toLowerCase();

  try {
    await ensureSimulatorOrdersTable();
    const pool = await getPool();
    if (!pool) throw new Error("Pool não disponível");

    const match = buildOwnershipMatch(emailNorm);

    // ── Resumo (Visão Geral) — sempre sobre TODOS os pedidos do cliente ──────────
    const [summaryRows] = await pool.execute(
      `SELECT
         COUNT(*) AS totalOrders,
         SUM(CASE WHEN status NOT IN ('concluido','cancelado','rejeitado') THEN 1 ELSE 0 END) AS activeOrders,
         MAX(createdAt) AS lastOrderDate
       FROM simulatorOrders
       WHERE ${match.sql}`,
      match.params,
    ) as [Array<{ totalOrders: number; activeOrders: number | null; lastOrderDate: string | null }>, unknown];

    const summary = {
      totalOrders:   Number(summaryRows[0]?.totalOrders ?? 0),
      activeOrders:  Number(summaryRows[0]?.activeOrders ?? 0),
      lastOrderDate: summaryRows[0]?.lastOrderDate ?? null,
    };

    // ── Lista paginada (respeita o filtro de estado) ─────────────────────────────
    const conditions = [match.sql];
    const params: string[] = [...match.params];
    if (status !== "todos" && SEPARADORES[status]) {
      conditions.push(SEPARADORES[status]);
    } else if (status !== "todos") {
      const group = STATUS_GROUPS[status];
      if (group) {
        conditions.push(`status IN (${group.map(() => "?").join(", ")})`);
        params.push(...group);
      } else {
        // Retrocompatível: aceita também um estado interno cru.
        conditions.push("status = ?");
        params.push(status);
      }
    }
    const where = conditions.join(" AND ");

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM simulatorOrders o WHERE ${where}`,
      params,
    ) as [Array<{ total: number }>, unknown];
    const total = Number(countRows[0]?.total ?? 0);

    // LIMIT/OFFSET interpolados como inteiros validados — o mysql2 (.execute,
    // prepared statement) rejeita LIMIT ?/OFFSET ? como parâmetros vinculados
    // (ER_WRONG_ARGUMENTS). São calculados a partir de page (inteiro), nunca
    // de input livre, por isso não há risco de injeção.
    const safeLimit = Math.max(1, Math.floor(limit));
    const safeOffset = Math.max(0, Math.floor(offset));

    const [rows] = await pool.execute(
      `SELECT
         o.id, o.serviceType, o.address, o.city, o.postalCode, o.status,
         o.estimateMin, o.estimateMax, o.estimateTotal,
         o.precoFinal, o.precoFinalIva,
         o.mensagemCliente, o.description, o.historyJson,
         o.urgency, o.floor, o.hasElevator, o.parkingDistance,
         o.distanceKm, o.distanceText, o.filesJson,
         o.scheduledDate, o.scheduledStartTime,
         o.createdAt, o.updatedAt, o.confirmadoPeloCliente,
         o.canceladoPeloCliente,
         o.recurrenceFrequency, o.recurringDiscountPercent,
         o.clientRating, o.clientRatingComment,
         -- Os dois são DELE e servem ao ecrã de pagamento: o que ele
         -- respondeu sobre factura decide o valor que se lhe pede, e o
         -- telemóvel poupa-lhe escrevê-lo outra vez no MB WAY.
         o.precisaFatura, o.contactPhone,
         -- d184: o nome do assistente interno não sai para o cliente.
         o.providerId, o.assignedToId, NULL AS assignedToName,
         -- Um trabalho CLYON de valor fixo (02-10-2026): só a marca, e nunca o
         -- valor, que é o que a CLYON paga ao profissional.
         (o.valorFixoClyon IS NOT NULL) AS trabalhoClyon,
         -- O valor único (d39): só a marca, para as propostas não saírem.
         (o.valorUnicoCliente IS NOT NULL) AS valorUnico,
         -- Pelo trabalho todo ou por carga: muda o que o preço quer dizer.
         o.baseDoPreco,
         -- Num Trabalho CLYON, se o preço foi ao cliente e se ele o aceitou (S9).
         o.propostaEnviadaEm, o.precoAceiteEm,
         p.name AS providerName,
         -- d184: o telefone do parceiro só enquanto o pedido está em curso —
         -- cancelado, arquivado, rejeitado ou concluído, já não sai.
         CASE WHEN o.status IS NULL OR o.status NOT IN ${ESTADOS_DE_PEDIDO_FECHADO_SQL}
              THEN p.phone ELSE NULL END AS providerPhone
       FROM simulatorOrders o
       LEFT JOIN providers p ON p.id = o.providerId
       WHERE ${where}
       ORDER BY o.createdAt DESC
       LIMIT ${safeLimit} OFFSET ${safeOffset}`,
      params,
    ) as [Array<Record<string, unknown>>, unknown];

    // As negociações de cada pedido. Sem elas, a conta mostra o pedido e
    // esconde as propostas — e o cliente tem de ir procurar o email para
    // responder a alguém que já lhe respondeu.
    const ids = rows.map((r) => Number(r.id)).filter((n) => Number.isInteger(n));
    let negociacoesPorPedido = new Map<number, Array<Record<string, unknown> & { estado: string }>>();
    if (ids.length > 0) {
      const [negs] = (await pool.execute(sqlDasNegociacoesDaConta(ids.length), ids)) as [
        Array<Record<string, unknown> & { estado: string }>,
        unknown,
      ];
      negociacoesPorPedido = porPedido(negs);
    }

    const agora = new Date();
    const orders = await Promise.all(
      rows.map((r) => pedidoDaContaParaOEcra(r, negociacoesPorPedido.get(Number(r.id)), agora)),
    );
    // d46: «Esta proposta é válida até …» — a mesma frase do email (frases-do-pedido.ts); nula sem validade a correr.
    const validades = await validadeDosPedidosParaOCliente(ids, agora);
    const comValidade = orders.map((o) => ({ ...o, validadeDaProposta: validades.get(Number(o.id)) ?? null }));
    // A conta mostrou-lhe estas propostas: a primeira leitura grava-se (S11).
    await marcarVistasPeloCliente(orders.flatMap((o) => o.negociacoes.map((n) => n.id)));
    return NextResponse.json({
      /*
       * AS NEGOCIAÇÕES JÁ PRONTAS PARA O ECRÃ — 28-10-2026 (d10). Saíam cruas,
       * com o valor do profissional, as propostas em bruto e a taxa do
       * cliente, para o browser fazer a conta. Agora o servidor manda o preço
       * do cliente e os textos, pela mesma regra de todas as portas (d33,
       * `negociacoesParaOCliente`) e pela mesma conversão da página do link;
       * o histórico pela lista fechada (`historicoParaOCliente`). Ver
       * `pedidos-da-conta.ts`. Um Trabalho CLYON continua sem negociações nem
       * histórico.
       */
      orders: comValidade,
      total,
      page,
      pages: Math.ceil(total / limit),
      summary,
    });
  } catch (err) {
    console.error("[api/users/me/orders] GET:", err);
    return NextResponse.json({ error: "Erro ao carregar pedidos." }, { status: 500 });
  }
}
