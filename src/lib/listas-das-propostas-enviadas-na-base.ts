/**
 * A LISTA DAS PROPOSTAS QUE SAIU AO CLIENTE, GRAVADA COM OS IDS — urgência de
 * 29-11-2026 (o #695, CEO e dono). As regras puras estão em
 * `a-escolha-e-a-desistencia.ts` (`idsDasLinhas`, `comOsIdsDaListaGravada`).
 *
 * O caso: a lista de 4 saiu ao cliente (a mais barata primeiro), ele respondeu
 * «1)», e o sistema leu o «1» por outra ordem — fechou com a 4.ª. Agora, cada
 * lista das propostas que sai (a rotina das propostas, o «Enviar pela CLYON»,
 * o «Enviar orçamento» mandado do telemóvel da CLYON, a lista da Vitória) fica
 * gravada com a negociação de cada linha, no momento em que sai; a resposta
 * («1», «a primeira») lê-se dela. Uma proposta nova ou um valor mudado depois
 * não mudam o que o número quer dizer — até sair a mensagem seguinte, que passa
 * a ser a lista que vale.
 *
 * Nunca lança, nunca apaga: cada envio é uma linha nova.
 */

import { getPool } from "./db";
import { HORAS_DA_LISTA, idsDasLinhas, lerAListaDasPropostas, type LinhaEnviada } from "./a-escolha-e-a-desistencia";
import { semMarcaDeMao } from "./rajada-do-whatsapp";

type Pool = NonNullable<Awaited<ReturnType<typeof getPool>>>;

let tabelaPronta = false;

export const SQL_DA_TABELA_DAS_LISTAS = `CREATE TABLE IF NOT EXISTS listasDasPropostasEnviadas (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    telefone   VARCHAR(20) NOT NULL,
    pedidoId   INT UNSIGNED NOT NULL,
    enviadaEm  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    origem     VARCHAR(24) NULL DEFAULT NULL,
    linhasJson TEXT NOT NULL,
    KEY idx_listas_enviadas_telefone (telefone, pedidoId, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

async function aTabela(): Promise<Pool | null> {
  const pool = await getPool();
  if (!pool) return null;
  if (!tabelaPronta) {
    await pool.execute(SQL_DA_TABELA_DAS_LISTAS);
    tabelaPronta = true;
  }
  return pool;
}

const noveDigitos = (t: string) => String(t ?? "").replace(/\D/g, "").slice(-9);

export type OrigemDaLista = "rotina" | "mesa" | "a_mao" | "vitoria" | "resposta";

/**
 * GRAVA A LISTA QUE SAIU — se o texto for uma lista das propostas. As linhas
 * ligam-se às propostas do pedido de agora (as que o cliente pode escolher),
 * pelo nome e pelo total (`idsDasLinhas`). Devolve as linhas gravadas, ou null.
 * Nunca lança.
 */
export async function gravarAListaEnviada(
  telefone: string,
  texto: string,
  origem: OrigemDaLista,
): Promise<LinhaEnviada[] | null> {
  try {
    const lida = lerAListaDasPropostas(semMarcaDeMao(String(texto ?? "")));
    const tel = noveDigitos(telefone);
    if (!lida || tel.length < 9) return null;
    const { propostasParaEscolherDeVerdade } = await import("./vitoria-agente/accoes-na-base");
    const propostas = await propostasParaEscolherDeVerdade(lida.pedidoId).catch(() => []);
    let linhas = idsDasLinhas(lida.linhas, propostas);
    // d208: a linha curta da proposta que chegou depois só traz as novas — junta-se à lista de antes.
    if (linhas.length > 0 && !linhas.some((l) => l.n === 1)) {
      const { juntarALinhaCurtaALista } = await import("./proposta-que-chega-depois");
      linhas = juntarALinhaCurtaALista(await ultimaListaEnviada(telefone, lida.pedidoId), linhas);
    }
    const pool = await aTabela();
    if (!pool) return null;
    await pool.execute(
      "INSERT INTO listasDasPropostasEnviadas (telefone, pedidoId, enviadaEm, origem, linhasJson) VALUES (?, ?, UTC_TIMESTAMP(), ?, ?)",
      [tel, lida.pedidoId, origem, JSON.stringify(linhas)],
    );
    return linhas;
  } catch (e) {
    console.error("[listas-das-propostas] não gravei a lista enviada:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * A ÚLTIMA LISTA QUE SAIU A ESTE TELEFONE SOBRE ESTE PEDIDO, há menos de 48 h —
 * as linhas com as negociações, ou null. Nunca lança.
 */
export async function ultimaListaEnviada(telefone: string, pedidoId: number): Promise<LinhaEnviada[] | null> {
  try {
    const tel = noveDigitos(telefone);
    if (tel.length < 9 || !Number.isInteger(pedidoId) || pedidoId <= 0) return null;
    const pool = await aTabela();
    if (!pool) return null;
    const [rows] = (await pool.execute(
      `SELECT linhasJson FROM listasDasPropostasEnviadas
        WHERE telefone = ? AND pedidoId = ? AND enviadaEm > UTC_TIMESTAMP() - INTERVAL ${HORAS_DA_LISTA} HOUR
        ORDER BY id DESC LIMIT 1`,
      [tel, pedidoId],
    )) as [Array<{ linhasJson: string }>, unknown];
    const r = rows[0];
    if (!r) return null;
    const l = JSON.parse(String(r.linhasJson ?? "[]"));
    return Array.isArray(l) ? (l as LinhaEnviada[]) : null;
  } catch (e) {
    console.error("[listas-das-propostas] não li a lista enviada:", e instanceof Error ? e.message : e);
    return null;
  }
}
