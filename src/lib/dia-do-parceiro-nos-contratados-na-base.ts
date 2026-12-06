/**
 * O DIA SEM HORA, QUANDO O PARCEIRO JÁ O DISSE — d241 (06-12-2026).
 *
 * Depois de contratar, o cliente escreve «terça» (sem hora). Antes, a Vitória
 * perguntava sempre a hora. Se o parceiro contratado disse na proposta que
 * pode ir «terça, 9/12, de manhã», a hora já está dita: o dia marca-se pelo
 * caminho da d235 (`marcarODiaDoCliente` → `gravarODiaPelaVitoria`, o mesmo
 * da equipa na Agenda), com a hora dele (manhã 9h, tarde 14h, ou a que disse).
 *
 * Só com um contratado claro (o único, ou o do pedido que o cliente disse) e
 * só com um dia que é dos dele. Nunca lança: na dúvida, null (pergunta-se a
 * hora, como antes).
 */

import { getPool } from "./db";
import { diaDoParceiroEscolhido } from "./dia-do-parceiro-na-escolha";
import { diasDoParceiroDoJson } from "./dias-da-proposta";
import { escolherOContratadoParaODia } from "./o-dia-que-o-cliente-marca";

export async function diaDoParceiroNosContratados(texto: string, pedidos: readonly number[], agora: Date): Promise<Date | null> {
  try {
    const { contratadosDosPedidos } = await import("./dia-dos-contratados-da-vitoria-na-base");
    const escolha = escolherOContratadoParaODia(await contratadosDosPedidos(pedidos), texto);
    if (escolha.tipo !== "um") return null;
    const pool = await getPool();
    if (!pool) return null;
    const [rows] = (await pool.execute("SELECT propostasJson FROM negociacoes WHERE id = ? LIMIT 1", [escolha.contratado.negociacaoId])) as [
      Array<Record<string, unknown>>,
      unknown,
    ];
    const dias = diasDoParceiroDoJson((rows[0]?.propostasJson as string | null) ?? null, agora);
    const dia = diaDoParceiroEscolhido(texto, dias, agora);
    return dia ? new Date(dia.em) : null;
  } catch (e) {
    console.error("[d241] o dia do parceiro não se leu:", e instanceof Error ? e.message : e);
    return null;
  }
}
