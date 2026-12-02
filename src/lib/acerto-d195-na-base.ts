import { ensureRegistoTable, getPool, registarSemFalhar } from "./db";
import { lerADividaDoTrabalho } from "./cobrar-divida-do-profissional";
import { fecharSemPagar, pagamentosDaNegociacao } from "./pagamentos-na-base";
import { fraseDaAnulacao } from "./anular-a-referencia";
import {
  MARCA_DO_ACERTO_D195,
  MOTIVO_D195,
  MOTIVO_GRAVADO_D195,
  QUEM_ANULA_D195,
  eReferenciaPorTrabalhoDoParceiro,
  type ResultadoDoAcertoD195,
} from "./acerto-d195-referencias-por-trabalho";

/**
 * O ACERTO DA d195, NA BASE — as referências por trabalho da dívida do
 * parceiro, ainda por pagar, passam a anuladas (ver
 * `acerto-d195-referencias-por-trabalho.ts`). Corre UMA vez: quem chega
 * primeiro grava a marca em `acertosDeDados` (INSERT IGNORE — duas funções ao
 * mesmo tempo não o correm duas vezes). Se falhar a meio, a marca sai para se
 * tentar de novo; as já anuladas ficam (cada uma só sai de `pendente`), e a
 * volta seguinte já não as conta. Nunca apaga nada; o euPago não é avisado.
 *
 * Chamam-no a conferência de hora a hora (`/api/cron/conferir-pagamentos`) e a
 * leitura dos acertos no backoffice (`/api/admin/acertos`).
 */

let acertoD195Visto = false;

async function criarATabelaDosAcertos(pool: NonNullable<Awaited<ReturnType<typeof getPool>>>): Promise<void> {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS acertosDeDados (
      marca         VARCHAR(60) NOT NULL PRIMARY KEY,
      feitoEm       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      resultadoJson TEXT        NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

/** Os pagamentos que o registo diz terem sido pedidos ao parceiro («a pagar pelo profissional»). */
async function pedidosAoParceiro(
  pool: NonNullable<Awaited<ReturnType<typeof getPool>>>,
  negociacaoIds: number[],
): Promise<Set<number>> {
  const ids = new Set<number>();
  if (negociacaoIds.length === 0) return ids;
  try {
    await ensureRegistoTable();
    const [linhas] = (await pool.execute(
      `SELECT detalheJson FROM registoPermanente
        WHERE acontecimento = 'pagamento_pedido' AND resumo LIKE '%pelo profissional%'
          AND negociacaoId IN (${negociacaoIds.map(() => "?").join(", ")})`,
      negociacaoIds,
    )) as [Array<{ detalheJson: string | null }>, unknown];
    for (const l of linhas) {
      try {
        const d = JSON.parse(l.detalheJson ?? "null") as { pagamentoId?: unknown } | null;
        const id = Number(d?.pagamentoId);
        if (Number.isInteger(id) && id > 0) ids.add(id);
      } catch {
        /* Um detalhe ilegível não diz nada: fica a regra do valor. */
      }
    }
  } catch (e) {
    console.error("[d195] não li o registo:", e instanceof Error ? e.message : e);
  }
  return ids;
}

export async function acertarAsReferenciasPorTrabalhoD195(): Promise<ResultadoDoAcertoD195 | null> {
  if (acertoD195Visto) return null;
  const pool = await getPool();
  if (!pool) return null;
  await criarATabelaDosAcertos(pool);
  const [marcou] = (await pool.execute("INSERT IGNORE INTO acertosDeDados (marca) VALUES (?)", [
    MARCA_DO_ACERTO_D195,
  ])) as [{ affectedRows?: number }, unknown];
  if (Number(marcou?.affectedRows ?? 0) === 0) {
    acertoD195Visto = true;
    return null;
  }

  try {
    // Garante a tabela e a coluna `agrupadoId` (d167) antes de as ler.
    await pagamentosDaNegociacao(0);
    const [linhas] = (await pool.execute(
      `SELECT DISTINCT negociacaoId FROM pagamentos
        WHERE estado = 'pendente' AND metodo IN ('multibanco', 'mbway')
          AND referencia IS NOT NULL AND agrupadoId IS NULL`,
    )) as [Array<{ negociacaoId: number }>, unknown];
    const negociacoes = linhas.map((l) => Number(l.negociacaoId)).filter((n) => Number.isInteger(n) && n > 0);
    const pedidas = await pedidosAoParceiro(pool, negociacoes);
    const agora = Date.now();

    const resultado: ResultadoDoAcertoD195 = {
      antes: 0,
      vivasAntes: 0,
      anuladas: 0,
      depois: 0,
      deixadas: 0,
      euPagoAvisado: false,
    };
    const doParceiro: number[] = [];

    for (const negociacaoId of negociacoes) {
      const todas = await pagamentosDaNegociacao(negociacaoId);
      const porTrabalho = todas.filter(
        (l) =>
          l.estado === "pendente" &&
          (l.metodo === "multibanco" || l.metodo === "mbway") &&
          l.referencia != null &&
          l.agrupadoId == null,
      );
      const lida = await lerADividaDoTrabalho(negociacaoId);
      const destas = lida.ok
        ? porTrabalho.filter((l) =>
            eReferenciaPorTrabalhoDoParceiro(l, {
              parte: lida.aCobrar.parte,
              total: Math.max(lida.aCobrar.divida.total, lida.divida.total),
              pedidaAoParceiro: pedidas.has(l.id),
            }),
          )
        : [];
      resultado.deixadas += porTrabalho.length - destas.length;

      for (const p of destas) {
        resultado.antes += 1;
        if (!p.expiraEm || new Date(p.expiraEm).getTime() > agora) resultado.vivasAntes += 1;
        doParceiro.push(p.id);
        const r = await fecharSemPagar(p.id, "cancelado", { motivo: MOTIVO_GRAVADO_D195 });
        if (!r.feito) continue;
        resultado.anuladas += 1;
        await registarSemFalhar({
          acontecimento: "referencia_anulada",
          pedidoId: p.pedidoId,
          negociacaoId,
          providerId: p.providerId,
          autorTipo: "sistema",
          autorNome: "acerto d195",
          resumo: fraseDaAnulacao(p, { quem: QUEM_ANULA_D195, motivo: MOTIVO_D195 }).replace(
            "se for paga, fica para devolver.",
            "se for paga, aplica-se à dívida do parceiro.",
          ),
          valor: p.valor,
          detalhe: { pagamentoId: p.id, metodo: p.metodo, parte: p.parte, motivo: MOTIVO_D195, euPagoAvisado: false, d195: true },
        });
      }
    }

    if (doParceiro.length > 0) {
      const [l] = (await pool.execute(
        `SELECT COUNT(*) AS n FROM pagamentos WHERE estado = 'pendente' AND id IN (${doParceiro.map(() => "?").join(", ")})`,
        doParceiro,
      )) as [Array<{ n: number }>, unknown];
      resultado.depois = Number(l[0]?.n ?? 0);
    }

    await pool.execute("UPDATE acertosDeDados SET resultadoJson = ? WHERE marca = ?", [
      JSON.stringify(resultado),
      MARCA_DO_ACERTO_D195,
    ]);
    acertoD195Visto = true;
    console.log("[d195] referências por trabalho anuladas:", JSON.stringify(resultado));
    return resultado;
  } catch (e) {
    // Tira a marca para se tentar na próxima vez (as já anuladas não voltam a contar).
    await pool.execute("DELETE FROM acertosDeDados WHERE marca = ?", [MARCA_DO_ACERTO_D195]).catch(() => undefined);
    throw e;
  }
}

/** Os números do acerto da d195, como ficaram gravados — ou null se ainda não correu. */
export async function resultadoDoAcertoD195(): Promise<{ feitoEm: string; resultado: ResultadoDoAcertoD195 | null } | null> {
  const pool = await getPool();
  if (!pool) return null;
  try {
    const [l] = (await pool.execute(
      "SELECT feitoEm, resultadoJson FROM acertosDeDados WHERE marca = ? LIMIT 1",
      [MARCA_DO_ACERTO_D195],
    )) as [Array<{ feitoEm: Date | string; resultadoJson: string | null }>, unknown];
    const r = l[0];
    if (!r) return null;
    return {
      feitoEm: r.feitoEm instanceof Date ? r.feitoEm.toISOString() : String(r.feitoEm),
      resultado: r.resultadoJson ? (JSON.parse(r.resultadoJson) as ResultadoDoAcertoD195) : null,
    };
  } catch {
    return null;
  }
}

/** Corre o acerto sem nunca lançar — para quem o chama a meio de outra coisa. */
export async function acertarAsReferenciasD195SemFalhar(): Promise<void> {
  try {
    await acertarAsReferenciasPorTrabalhoD195();
  } catch (e) {
    console.error("[d195] o acerto das referências por trabalho falhou:", e instanceof Error ? e.message : e);
  }
}
