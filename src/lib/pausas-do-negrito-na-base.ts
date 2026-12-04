/**
 * AS PAUSAS QUE SÓ FORAM NEGRITO, NA BASE — d214 (04-12-2026). Ver
 * `pausas-do-negrito.ts`. Corre UMA vez (a marca fica em
 * `vitoriaAgenteDefinicoes`), na passagem do assistente. Não escreve ao
 * cliente: só devolve a conversa ao site e deixa a nota no pedido.
 */
import {
  CHAVE_DAS_PAUSAS_DO_NEGRITO,
  MINUTOS_ANTES_DA_PAUSA,
  MINUTOS_DEPOIS_DA_PAUSA,
  notaDaPausaDesfeita,
  pausaFoiSoNegrito,
} from "./pausas-do-negrito";
import { MOTIVO_DA_PAUSA } from "./sinais-da-equipa";

export async function desfazerAsPausasDoNegrito(): Promise<{ linhas: string[] }> {
  const { garantirTabelas } = await import("./vitoria-agente/na-base");
  const pool = await garantirTabelas();
  const [feita] = (await pool.execute("SELECT valor FROM vitoriaAgenteDefinicoes WHERE chave = ? LIMIT 1", [CHAVE_DAS_PAUSAS_DO_NEGRITO])) as [
    Array<{ valor: string }>,
    unknown,
  ];
  if (feita.length > 0) return { linhas: [] };
  // A marca primeiro: uma passagem só, mesmo que esta falhe a meio.
  await pool.execute(
    "INSERT IGNORE INTO vitoriaAgenteDefinicoes (chave, valor, mudadoEm, porQuem) VALUES (?, 'feito', UTC_TIMESTAMP(), 'd214')",
    [CHAVE_DAS_PAUSAS_DO_NEGRITO],
  );

  const db = await import("./db");
  const [pausas] = (await pool.execute("SELECT telefone, criadoEm FROM whatsappInterrompidos WHERE motivo = ?", [MOTIVO_DA_PAUSA])) as [
    Array<{ telefone: string; criadoEm: Date | string }>,
    unknown,
  ];
  const { aplicarOSinalDaEquipa } = await import("./pausa-da-vitoria-na-base");
  const { pedidosDoTelefone } = await import("./whatsapp-negociacao");
  const { MARCA_DE_MAO } = await import("./rajada-do-whatsapp");
  const linhas: string[] = [];
  for (const p of pausas) {
    try {
      if (!(await db.numeroInterrompidoWhatsApp(p.telefone))) continue;
      const [msgs] = (await pool.execute(
        `SELECT texto, criadoEm FROM whatsappMensagens
          WHERE RIGHT(telefone, 9) = RIGHT(?, 9) AND direccao = 'out' AND texto LIKE ?
            AND criadoEm BETWEEN ? - INTERVAL ${MINUTOS_ANTES_DA_PAUSA} MINUTE AND ? + INTERVAL ${MINUTOS_DEPOIS_DA_PAUSA} MINUTE
          ORDER BY id DESC LIMIT 1`,
        [String(p.telefone).replace(/\D/g, ""), `${MARCA_DE_MAO}%`, p.criadoEm, p.criadoEm],
      )) as [Array<{ texto: string }>, unknown];
      const m = msgs[0];
      if (!m || !pausaFoiSoNegrito(m.texto)) continue;
      await aplicarOSinalDaEquipa(p.telefone, "retomar");
      const pedidos = await pedidosDoTelefone(p.telefone).catch(() => [] as number[]);
      const quando = new Date(p.criadoEm).toISOString().slice(0, 16).replace("T", " ") + " UTC";
      for (const id of pedidos.slice(0, 1)) {
        await db.appendOrderHistory(id, { type: "note", by: null, message: notaDaPausaDesfeita(quando) }).catch(() => {});
      }
      linhas.push(pedidos.length > 0 ? `#${pedidos[0]}: voltou ao site` : "uma conversa sem pedido: voltou ao site");
    } catch (e) {
      linhas.push(`uma pausa não foi revista (${e instanceof Error ? e.message.slice(0, 60) : "falhou"})`);
    }
  }
  return { linhas };
}
