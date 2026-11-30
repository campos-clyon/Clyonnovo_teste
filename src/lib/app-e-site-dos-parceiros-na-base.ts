import { ensureProvidersSchema, getPool } from "./db";
import { instanteDaBase } from "./hora-de-lisboa";
import { eContaDeTeste } from "./perfil-publico-do-profissional";
import { eGmail } from "./gmail-do-telemovel";
import { telemovelParaWhatsApp } from "./whatsapp-cloud";
import { ultimosAvisosDaAppPro } from "./aviso-da-app-pro-na-base";
import { arrumarPorUso, type ArrumacaoPorUso, type LinhaDeUso, type SinaisDoParceiro } from "./app-e-site-dos-parceiros";

/*
 * «APP E SITE», NA BASE — d171 (30-11-2026). As regras estão em
 * `app-e-site-dos-parceiros.ts`. Só lê: nada aqui grava.
 *
 * Os parceiros aprovados e activos, fora a conta da CLYON e as contas de
 * teste (a marca `contaDeTeste` e o nome com «teste»). Os aparelhos vêm numa
 * consulta à parte, juntados por email aqui: um JOIN por email entre tabelas
 * criadas em alturas diferentes pode chocar nas colações.
 */

type Parceiro = {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  gmailDoTeste: string | null;
  appAbertaEm: Date | string | null;
  ultimoAcesso: Date | string | null;
  createdAt: Date | string | null;
};

/** Para o «Avisar no WhatsApp» (d134) dos que só usam o site. Sem o telefone: só se há WhatsApp. */
export type AvisoDaLinha = { temWhatsApp: boolean; avisadoEm: string | null; naoGmail: boolean };

export type LinhaDeUsoComAviso = LinhaDeUso & { aviso: AvisoDaLinha | null };

export type AppESiteDosParceiros = Omit<ArrumacaoPorUso, "grupos"> & {
  grupos: Record<keyof ArrumacaoPorUso["grupos"], LinhaDeUsoComAviso[]>;
};

const minusculo = (v: unknown): string => (typeof v === "string" ? v.trim().toLowerCase() : "");

export async function appESiteDosParceiros(agora: Date = new Date()): Promise<AppESiteDosParceiros> {
  await ensureProvidersSchema();
  const pool = await getPool();
  if (!pool) throw new Error("[app-e-site] base de dados indisponível");

  const [linhas] = (await pool.query(
    `SELECT id, name, email, phone, gmailDoTeste, appAbertaEm, ultimoAcesso, createdAt
       FROM providers
      WHERE isClyon = 0 AND isActive = 1 AND estado = 'aprovado'
        AND COALESCE(contaDeTeste, 0) = 0
      LIMIT 3000`,
  )) as [Parceiro[], unknown];
  const parceiros = linhas.filter((l) => !eContaDeTeste(l.name));

  // Os aparelhos: a data mais recente por email, da app ('pro') e do navegador ('web').
  const aparelhos = new Map<string, { pro: Date | null; web: Date | null }>();
  try {
    const [a] = (await pool.query(
      `SELECT LOWER(TRIM(userEmail)) AS e, app, MAX(createdAt) AS em
         FROM pushSubscriptions WHERE app IN ('pro', 'web') GROUP BY LOWER(TRIM(userEmail)), app`,
    )) as [Array<{ e: string; app: string; em: Date | string | null }>, unknown];
    for (const l of a) {
      const k = String(l.e);
      const r = aparelhos.get(k) ?? { pro: null, web: null };
      if (l.app === "pro") r.pro = instanteDaBase(l.em ?? null);
      else r.web = instanteDaBase(l.em ?? null);
      aparelhos.set(k, r);
    }
  } catch (err) {
    // Sem a tabela (nenhum aviso ligado), não há aparelhos: o resto sai na mesma.
    if ((err as { code?: string })?.code !== "ER_NO_SUCH_TABLE") throw err;
  }

  const sinais: SinaisDoParceiro[] = parceiros.map((p) => {
    const a = aparelhos.get(minusculo(p.email));
    return {
      id: Number(p.id),
      nome: String(p.name ?? ""),
      inscritoEm: instanteDaBase(p.createdAt ?? null),
      appAbertaEm: instanteDaBase(p.appAbertaEm ?? null),
      aparelhoDaAppEm: a?.pro ?? null,
      ultimoAcesso: instanteDaBase(p.ultimoAcesso ?? null),
      avisosDoNavegadorEm: a?.web ?? null,
    };
  });
  const arrumado = arrumarPorUso(sinais, agora);

  // O aviso da app só faz sentido a quem ainda não a usa (o «Nunca entrou» do quadro d134).
  let avisados: Map<number, string> = new Map();
  try {
    avisados = await ultimosAvisosDaAppPro();
  } catch (e) {
    console.error("[app-e-site] avisos da app:", e instanceof Error ? e.message : e);
  }
  const porId = new Map(parceiros.map((p) => [Number(p.id), p]));
  const comAviso = (l: LinhaDeUso): LinhaDeUsoComAviso => {
    if (l.grupo === "app") return { ...l, aviso: null };
    const p = porId.get(l.id);
    const emailQueConta = minusculo(p?.gmailDoTeste) || minusculo(p?.email);
    return {
      ...l,
      aviso: {
        temWhatsApp: telemovelParaWhatsApp(p?.phone ?? null) !== null,
        avisadoEm: avisados.get(l.id) ?? null,
        naoGmail: emailQueConta !== "" && !eGmail(emailQueConta),
      },
    };
  };

  return {
    ...arrumado,
    grupos: {
      app: arrumado.grupos.app.map(comAviso),
      site: arrumado.grupos.site.map(comAviso),
      nenhum: arrumado.grupos.nenhum.map(comAviso),
    },
  };
}
