/**
 * UMA MENSAGEM AUTOMÁTICA POR DIA, POR TELEFONE — comum a todas as rotinas
 * (d85, fase 0, 22-11-2026).
 *
 * Até aqui cada rotina contava à sua maneira: a validade dos orçamentos (d62)
 * via os seus ciclos e os do seguimento; os lembretes do que falta (d71) só os
 * do seguimento; o seguimento do cliente (d83) os três. Agora há UMA lista das
 * mensagens automáticas (`FONTES_DAS_MENSAGENS_AUTOMATICAS`) e UMA função que
 * todas consultam antes de reservar o passo do dia
 * (`jaSaiuHojeUmaMensagemAutomatica`). Uma rotina nova acrescenta aqui a sua
 * tabela e as colunas das mensagens que saíram — e passa a contar para todas.
 *
 * A regra é a de sempre: o dia é o de Lisboa; o telefone pelo número inteiro
 * (`mesmoTelefoneEstrito`); o email tal e qual. Uma tabela que ainda não
 * existe não tem nada; outra falha lança (quem chama decide: não envia).
 */

import type { Pool } from "mysql2/promise";
import { getPool } from "./db";
import { diaEmLisboa, instanteDaBase } from "./hora-de-lisboa";
import { emailValido } from "./lembrete-do-que-falta";
import { mesmoTelefoneEstrito } from "./validade-do-orcamento";

/** Uma rotina que manda mensagens automáticas a clientes: a tabela e as colunas das que saíram. */
export type FonteDasMensagensAutomaticas = {
  rotina: string;
  tabela: string;
  colunas: readonly string[];
  /**
   * d93 (23-11-2026): a tabela não tem pedido (uma conversa parada antes de o
   * pedido nascer) — lê-se pela coluna `telefone`, sem a junção ao pedido.
   */
  porTelefone?: boolean;
  /**
   * d186 (01-12-2026): uma condição SQL sobre `v` — só as linhas que são
   * mesmo mensagens que saíram ao cliente (o registo do assistente antigo
   * guarda também alertas à equipa e marcas da semeadura).
   */
  filtro?: string;
};

/**
 * AS ESPÉCIES DO ASSISTENTE ANTIGO QUE SÃO MENSAGENS AO CLIENTE — d186.
 * Fora: «sem_propostas» (é para a equipa) e as propostas ditas (já contam
 * pela rotina das propostas, d88).
 */
export const ESPECIES_DO_ASSISTENTE_AO_CLIENTE = Object.freeze([
  "fechado",
  "dia_marcado",
  "vespera",
  "trabalho_feito",
  "agradecimento",
  "avaliacao",
  "recolha_parada",
] as const);

/** TODAS as mensagens automáticas a clientes. Uma rotina nova entra aqui. */
export const FONTES_DAS_MENSAGENS_AUTOMATICAS: readonly FonteDasMensagensAutomaticas[] = Object.freeze([
  { rotina: "validade dos orçamentos (d62)", tabela: "validadeDosOrcamentos", colunas: ["lembrete1Em", "ultimoAvisoEm", "fechadoEm"] },
  // d201 (03-12-2026): o 2.º lembrete — à parte, para uma base ainda sem a coluna não esconder as outras três.
  { rotina: "validade dos orçamentos — 2.º lembrete (d201)", tabela: "validadeDosOrcamentos", colunas: ["lembrete2Em"] },
  { rotina: "lembretes do que falta (d71)", tabela: "lembretesDoQueFalta", colunas: ["lembrete1Em", "lembrete2Em", "lembrete3Em", "arquivadoEm"] },
  { rotina: "seguimento do cliente (d83)", tabela: "seguimentoDoCliente", colunas: ["mensagem1Em", "mensagem2Em", "mensagem3Em", "arquivadoEm"] },
  // d88 (23-11-2026): o orçamento que a Vitória envia sozinha ao cliente.
  { rotina: "propostas ao cliente (d88)", tabela: "envioDasPropostasAoCliente", colunas: ["enviadoEm"] },
  /*
   * d240 (06-12-2026, R3): o RESUMO das propostas que chegam depois (a última mensagem de propostas) também conta —
   * no dia em que sai, o seguimento e a validade já não falam. À parte, para uma base ainda sem a coluna não esconder a de cima.
   */
  { rotina: "resumo das propostas (d240)", tabela: "envioDasPropostasAoCliente", colunas: ["ultimoEnvioEm"] },
  // d102 (24-11-2026): o aviso do pedido sem propostas (ou sem parceiros na zona). O «recebemos o seu pedido» NÃO conta:
  // é a resposta ao pedido que ele acabou de fazer, e contá-lo atrasava para o dia seguinte as propostas desse mesmo dia.
  { rotina: "pedido sem propostas (d102)", tabela: "semPropostasAoCliente", colunas: ["enviadoEm"] },
  // d93 (23-11-2026): os lembretes da conversa parada a meio, antes do pedido (os 10 minutos da d25 não contam).
  {
    rotina: "conversa parada a meio (d93)",
    tabela: "conversasParadas",
    colunas: ["lembrete1Em", "lembrete2Em", "lembrete3Em", "fechadoEm"],
    porTelefone: true,
  },
  // d180 (01-12-2026): a Vitória pede o dia aos contratados sem dia, pergunta se o dia passado correu bem, e confirma o dia que o cliente já tinha dito.
  // As respostas dela ao que o cliente escreve não contam (são conversa, não começam nada).
  /*
   * d186 (01-12-2026): o ASSISTENTE AUTOMÁTICO ANTIGO (`assistente-automatico.ts`) —
   * a véspera, o fechado, o agradecimento, a avaliação e os lembretes (o último
   * toque) — também conta, e também consulta. O #697 levou quatro automáticas
   * no mesmo dia; o #658 e o #663 o agradecimento e a avaliação juntos. Só o
   * que saiu mesmo (`texto` gravado: a semeadura não tem).
   */
  {
    rotina: "assistente automático (véspera, agradecimento, avaliação, lembretes)",
    tabela: "assistenteAvisos",
    colunas: ["enviadoEm", "ultimoToqueEm"],
    porTelefone: true,
    filtro: `v.texto IS NOT NULL AND v.especie IN (${ESPECIES_DO_ASSISTENTE_AO_CLIENTE.map((e) => `'${e}'`).join(", ")})`,
  },
  {
    rotina: "dia dos contratados (d180)",
    tabela: "vitoriaDiaDosContratados",
    colunas: ["tentativa1Em", "tentativa2Em", "tentativa3Em", "passadoEm", "confirmacaoEm"],
  },
  /*
   * d197-F1 (03-12-2026): O CARTEIRO DO CLIENTE — o que ele enviou (ligado); o
   * ensaio não envia nada e não conta.
   */
  { rotina: "carteiro do cliente (d197)", tabela: "carteiroDoCliente", colunas: ["enviadoEm"], filtro: "v.estado = 'enviado'" },
  // d223 (05-12-2026): o pedido de avaliação pelo WhatsApp e o seu único lembrete.
  { rotina: "pedido de avaliação (d223)", tabela: "avaliacoesPeloWhatsApp", colunas: ["pedidoEm", "lembreteEm"], porTelefone: true },
  // d226c (05-12-2026): o lembrete da data e do número da porta, depois de o pedido seguir para os parceiros.
  { rotina: "data e número da porta (d226c)", tabela: "lembretesDaDataEDaPorta", colunas: ["lembrete1Em", "lembrete2Em"] },
  /*
   * d230 (06-12-2026): o pedido de recomendação no Facebook que sai na passagem do assistente. O que vai
   * na própria resposta à nota não conta (é conversa: responde a quem escreveu).
   */
  {
    rotina: "recomendação no Facebook (d230)",
    tabela: "recomendacoesNoFacebook",
    colunas: ["enviadoEm"],
    porTelefone: true,
    filtro: "v.estado = 'enviado' AND v.via = 'rotina'",
  },
]);

/** Pura: alguma destas datas é de hoje, em Lisboa? */
export function algumaDeHoje(datas: ReadonlyArray<Date | null | undefined>, agora: Date): boolean {
  const hoje = diaEmLisboa(agora);
  return datas.some((d) => d instanceof Date && !Number.isNaN(d.getTime()) && diaEmLisboa(d) === hoje);
}

const noveDigitos = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
};

const naoHaTabela = (err: unknown) => {
  const code = (err as { code?: string })?.code;
  return code === "ER_NO_SUCH_TABLE" || code === "ER_BAD_FIELD_ERROR";
};

/** O contacto: o telefone (WhatsApp) e, só quando a rotina fala por email, o email. */
export type ContactoDaMensagem = { telefone: string | null | undefined; email?: string | null | undefined };

/**
 * AS DATAS DE TODAS AS MENSAGENS AUTOMÁTICAS A ESTE CONTACTO, de qualquer
 * pedido dele e de qualquer rotina. Lança se a base falhar (não uma tabela
 * em falta).
 */
export async function datasDasMensagensAutomaticas(
  contacto: ContactoDaMensagem,
  opcoes: { pool?: Pool; fontes?: readonly FonteDasMensagensAutomaticas[] } = {},
): Promise<Date[]> {
  const telefone = contacto.telefone ? String(contacto.telefone) : null;
  const tel = noveDigitos(telefone);
  const mail = emailValido(contacto.email ?? null);
  if (!tel && !mail) return [];
  const pool = opcoes.pool ?? (await getPool());
  if (!pool) throw new Error("[uma-mensagem-automatica-por-dia] base de dados indisponível");
  const datas: Date[] = [];
  for (const f of opcoes.fontes ?? FONTES_DAS_MENSAGENS_AUTOMATICAS) {
    if (f.porTelefone) {
      if (!tel || !telefone) continue;
      let linhas: Array<Record<string, unknown>> = [];
      try {
        [linhas] = (await pool.execute(
          `SELECT ${f.colunas.map((c) => `v.${c}`).join(", ")}, v.telefone FROM ${f.tabela} v WHERE RIGHT(v.telefone, 9) = ?${f.filtro ? ` AND ${f.filtro}` : ""} ORDER BY 1 DESC LIMIT 20`,
          [tel],
        )) as [Array<Record<string, unknown>>, unknown];
      } catch (err) {
        if (naoHaTabela(err)) continue;
        throw err;
      }
      for (const r of Array.isArray(linhas) ? linhas : []) {
        if (!mesmoTelefoneEstrito(String(r.telefone ?? ""), telefone)) continue;
        for (const c of f.colunas) {
          const d = instanteDaBase(r[c] as string | Date | null);
          if (d) datas.push(d);
        }
      }
      continue;
    }
    const onde: string[] = [];
    const params: string[] = [];
    if (tel) {
      onde.push("RIGHT(REGEXP_REPLACE(COALESCE(o.contactPhone, ''), '[^0-9]', ''), 9) = ?");
      params.push(tel);
    }
    if (mail) {
      onde.push("LOWER(TRIM(o.contactEmail)) = ?");
      params.push(mail);
    }
    let rows: Array<Record<string, unknown>> = [];
    try {
      [rows] = (await pool.execute(
        `SELECT ${f.colunas.map((c) => `v.${c}`).join(", ")}, o.contactPhone, o.contactEmail
           FROM ${f.tabela} v
           JOIN simulatorOrders o ON o.id = v.pedidoId
          WHERE ${onde.join(" OR ")}
          ORDER BY v.pedidoId DESC
          LIMIT 50`,
        params,
      )) as [Array<Record<string, unknown>>, unknown];
    } catch (err) {
      if (naoHaTabela(err)) continue;
      throw err;
    }
    for (const r of rows ?? []) {
      const doTelefone = telefone ? mesmoTelefoneEstrito(String(r.contactPhone ?? ""), telefone) : false;
      const doEmail = mail ? emailValido(r.contactEmail as string | null) === mail : false;
      if (!doTelefone && !doEmail) continue;
      for (const c of f.colunas) {
        const d = instanteDaBase(r[c] as string | Date | null);
        if (d) datas.push(d);
      }
    }
  }
  return datas;
}

/**
 * JÁ SAIU HOJE UMA MENSAGEM AUTOMÁTICA A ESTE CONTACTO? A pergunta que TODAS
 * as rotinas fazem antes de reservar o passo do dia. Lança se a base falhar.
 */
export async function jaSaiuHojeUmaMensagemAutomatica(
  contacto: ContactoDaMensagem,
  agora: Date,
  opcoes: {
    pool?: Pool;
    /**
     * d240 (R3): as rotinas de DEPOIS DAS PROPOSTAS (o seguimento, a validade):
     * no dia em que ele disse «vou ver», «estou a comparar», «digo depois»,
     * é como se a mensagem do dia já tivesse saído. As outras (a véspera, a
     * avaliação…) não perguntam isto.
     */
    depoisDasPropostas?: boolean;
  } = {},
): Promise<boolean> {
  /*
   * NÃO CONTACTAR — d93 (23-11-2026). Quem cancelou pela conversa ouviu «Não
   * voltaremos a contactá-lo»: para todas as rotinas, é como se a mensagem do
   * dia já tivesse saído — nada sai, hoje nem nunca. Ver `nao-contactar.ts`.
   */
  if (contacto.telefone) {
    const { eParaNaoContactar } = await import("./nao-contactar");
    if (await eParaNaoContactar(String(contacto.telefone), opcoes)) return true;
  }
  if (algumaDeHoje(await datasDasMensagensAutomaticas(contacto, opcoes), agora)) return true;
  if (opcoes.depoisDasPropostas && contacto.telefone) {
    try {
      const { mensagensDoNumeroWhatsApp } = await import("./db");
      const { disseHojeQueVaiVer } = await import("./o-cliente-vai-pensar");
      const fio = await mensagensDoNumeroWhatsApp(String(contacto.telefone), 40);
      if (disseHojeQueVaiVer(fio, agora)) return true;
    } catch {
      // sem o fio, segue como antes (só a contagem das mensagens)
    }
  }
  return false;
}
