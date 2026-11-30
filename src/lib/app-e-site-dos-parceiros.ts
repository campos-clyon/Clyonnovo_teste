import { DIAS_DO_TESTE } from "./quem-conta-para-os-12";

/*
 * QUEM USA A APP E QUEM USA O SITE — d171 (30-11-2026).
 *
 * Backoffice → Profissionais → «App e site»: todos os parceiros aprovados
 * (sem contas de teste) em três grupos — os que usam a app CLYON Pro, os que
 * só usam o site (o painel /profissionais/painel) e os que ainda não usaram
 * nenhum —, cada grupo pelo uso mais recente. Aqui só as regras, sem base;
 * a leitura está em `app-e-site-dos-parceiros-na-base.ts`.
 *
 * OS SINAIS QUE A BASE JÁ GUARDA (nada de novo se grava para isto):
 *   · APP — `providers.appAbertaEm` (cada vez que a app abre, desde
 *     27-10-2026, e cada entrada pela app, desde 17-11-2026, d60) e a data do
 *     aparelho da app nos avisos (`pushSubscriptions`, app = 'pro'), que
 *     apanha quem a instalou antes de 27-10-2026. O mais recente dos dois.
 *   · SITE — não há registo de cada visita ao painel. Há dois sinais:
 *       1. `providers.ultimoAcesso`, a última entrada com palavra-passe. É
 *          gravada tanto no site como na app, por isso só conta como site
 *          quando a app não a explica: quem nunca usou a app; ou, desde
 *          18-11-2026 (o d60 a gravar também a entrada pela app), uma entrada
 *          mais de 5 minutos DEPOIS da última abertura da app. Uma entrada no
 *          site seguida de uma abertura da app perde-se (a abertura tapa-a).
 *       2. os avisos do navegador ligados no painel (`pushSubscriptions`,
 *          app = 'web', pelo email da conta) — a data em que os ligou.
 *     O mais recente dos dois. A sessão do painel dura 30 dias: quem fica
 *     ligado e não volta a escrever a palavra-passe aparece com a última vez
 *     que entrou, não com a última visita.
 */

export type GrupoDeUso = "app" | "site" | "nenhum";

export const ROTULOS_DOS_GRUPOS: Record<GrupoDeUso, string> = {
  app: "Usam a app",
  site: "Só usam o site",
  nenhum: "Ainda não usaram nenhum",
};

export const ORDEM_DOS_GRUPOS: GrupoDeUso[] = ["app", "site", "nenhum"];

/** Uma entrada com palavra-passe até 5 min depois da abertura da app é a da app. */
export const MARGEM_DA_ENTRADA_PELA_APP_MS = 5 * 60 * 1000;

/** Desde quando a entrada pela app grava também a abertura (d60, 17-11-2026; um dia de folga). */
export const ENTRADA_PELA_APP_GRAVADA_DESDE = new Date("2026-11-18T00:00:00Z");

const DIA_MS = 24 * 60 * 60 * 1000;

/** Os sinais de um parceiro, já como instantes (lidos da base com `instanteDaBase`). */
export type SinaisDoParceiro = {
  id: number;
  nome: string;
  inscritoEm: Date | null;
  /** `providers.appAbertaEm`. */
  appAbertaEm: Date | null;
  /** O aparelho da CLYON Pro mais recente nos avisos (`pushSubscriptions`, 'pro'). */
  aparelhoDaAppEm: Date | null;
  /** `providers.ultimoAcesso` — a última entrada com palavra-passe (site ou app). */
  ultimoAcesso: Date | null;
  /** Os avisos do navegador ligados no painel (`pushSubscriptions`, 'web'). */
  avisosDoNavegadorEm: Date | null;
};

export type LinhaDeUso = {
  id: number;
  nome: string;
  grupo: GrupoDeUso;
  /** ISO, ou null. */
  ultimoUsoDaApp: string | null;
  ultimoUsoDoSite: string | null;
  inscritoEm: string | null;
  /** Usa a app, mas não a abre há mais de 14 dias (como «Instalou e parou»). */
  appParada: boolean;
};

export function maisRecente(...datas: Array<Date | null | undefined>): Date | null {
  let r: Date | null = null;
  for (const d of datas) {
    if (d && !Number.isNaN(d.getTime()) && (!r || d.getTime() > r.getTime())) r = d;
  }
  return r;
}

/** A última entrada com palavra-passe foi no site? Só quando a app não a explica. */
export function entradaFoiNoSite(s: Pick<SinaisDoParceiro, "ultimoAcesso" | "appAbertaEm" | "aparelhoDaAppEm">): boolean {
  const entrada = s.ultimoAcesso;
  if (!entrada || Number.isNaN(entrada.getTime())) return false;
  const daApp = maisRecente(s.appAbertaEm, s.aparelhoDaAppEm);
  if (!daApp) return true;
  // Antes do d60 a entrada pela app não gravava a abertura: não se sabe de onde veio.
  if (entrada.getTime() < ENTRADA_PELA_APP_GRAVADA_DESDE.getTime()) return false;
  return entrada.getTime() > daApp.getTime() + MARGEM_DA_ENTRADA_PELA_APP_MS;
}

export function ultimoUsoDaApp(s: SinaisDoParceiro): Date | null {
  return maisRecente(s.appAbertaEm, s.aparelhoDaAppEm);
}

export function ultimoUsoDoSite(s: SinaisDoParceiro): Date | null {
  return maisRecente(entradaFoiNoSite(s) ? s.ultimoAcesso : null, s.avisosDoNavegadorEm);
}

export function grupoDoParceiro(s: SinaisDoParceiro): GrupoDeUso {
  if (ultimoUsoDaApp(s)) return "app";
  if (ultimoUsoDoSite(s)) return "site";
  return "nenhum";
}

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);
const tempo = (v: string | null): number => (v ? Date.parse(v) : 0);

/** A linha de um parceiro. */
export function linhaDeUso(s: SinaisDoParceiro, agora: Date): LinhaDeUso {
  const app = ultimoUsoDaApp(s);
  const site = ultimoUsoDoSite(s);
  return {
    id: s.id,
    nome: s.nome.trim() || `Sem nome (#${s.id})`,
    grupo: app ? "app" : site ? "site" : "nenhum",
    ultimoUsoDaApp: iso(app),
    ultimoUsoDoSite: iso(site),
    inscritoEm: iso(s.inscritoEm),
    appParada: app !== null && agora.getTime() - app.getTime() > DIAS_DO_TESTE * DIA_MS,
  };
}

/** O uso que ordena a linha dentro do grupo. */
function usoQueOrdena(l: LinhaDeUso): number {
  if (l.grupo === "app") return tempo(l.ultimoUsoDaApp);
  if (l.grupo === "site") return tempo(l.ultimoUsoDoSite);
  return tempo(l.inscritoEm);
}

export type ArrumacaoPorUso = {
  grupos: Record<GrupoDeUso, LinhaDeUso[]>;
  totais: Record<GrupoDeUso, number>;
  /** Dos que usam a app, quantos também usam o site. */
  appETambemSite: number;
};

/**
 * Os três grupos, cada um pelo uso mais recente primeiro (os que não usaram
 * nenhum: a inscrição mais recente primeiro). Empate: pelo nome.
 */
export function arrumarPorUso(sinais: SinaisDoParceiro[], agora: Date): ArrumacaoPorUso {
  const grupos: Record<GrupoDeUso, LinhaDeUso[]> = { app: [], site: [], nenhum: [] };
  for (const s of sinais) {
    const l = linhaDeUso(s, agora);
    grupos[l.grupo].push(l);
  }
  for (const g of ORDEM_DOS_GRUPOS) {
    grupos[g].sort((a, b) => usoQueOrdena(b) - usoQueOrdena(a) || a.nome.localeCompare(b.nome, "pt"));
  }
  return {
    grupos,
    totais: { app: grupos.app.length, site: grupos.site.length, nenhum: grupos.nenhum.length },
    appETambemSite: grupos.app.filter((l) => l.ultimoUsoDoSite !== null).length,
  };
}
