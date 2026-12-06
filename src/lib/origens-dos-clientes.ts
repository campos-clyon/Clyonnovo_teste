import {
  CODIGO_DO_ANUNCIO,
  codigoDeOrigem,
  nomeDaPersona,
  PAGINA_DAS_REDES,
  personaDoCodigo,
  eAFraseDoAnuncio,
  letraDoCanal,
  numeroDaPagina,
  PAGINAS,
  separarCodigoDeOrigem,
  type LetraDoCanal,
} from "./codigo-de-origem";
import { inicioDoDiaEmLisboa, inicioDoPeriodoEmLisboa } from "./hora-de-lisboa";
import { CANAIS_DITOS, type CanalDito } from "./como-nos-encontrou";
import { ANUNCIO_REGISTADO_PELA_EQUIPA, nomeDoVeioPor } from "./veio-por";
import type { OrigemDaVisita } from "./origem-da-visita";

/**
 * DE ONDE VÊM OS CLIENTES — d175 (CEO e dono, 01-12-2026).
 *
 * *«Na página de leads, deixem um balanço para ver de onde estão a vir os
 * clientes. Os códigos que pusemos nas mensagens do WhatsApp estão a funcionar
 * — temos de os ler e usar como dados: onde temos melhor desempenho e onde
 * temos péssimo. O Ads é só apoio; queremos a grande maioria a vir do
 * orgânico.»* — o dono.
 *
 * UMA PESSOA CONTA UMA VEZ. Uma pessoa é um telefone (os últimos 9 dígitos,
 * como a base em todo o lado). Pode ter escrito no WhatsApp, feito um pedido no
 * simulador e preenchido um formulário: são três toques da mesma pessoa, e ela
 * conta no dia do PRIMEIRO — é um contacto novo nesse dia, e nunca mais.
 *
 * O CÓDIGO DELA é o primeiro código que trouxe, pela ordem do tempo — a mesma
 * regra de `origemDaConversa` (o pedido da Vitória guarda esse) e de
 * `canalDoPedido`:
 *   · no WhatsApp, o «(A1)» da mensagem (ou a frase pronta do anúncio, A0);
 *   · num pedido, o `codigoDeOrigem` que ele guardou, ou a origem da visita
 *     (UTM, gclid, o site que mandou) lida com as MESMAS letras do botão do
 *     WhatsApp (`letraDoCanal`) e a página por onde entrou no site;
 *   · num formulário, as UTM e o gclid dele, e a página onde foi preenchido.
 * Sem nenhum, a pessoa fica em «Sem código»: escreveu à mão no WhatsApp (o
 * perfil do Google no Maps, a Fixando, o Idealista, quem já tinha o número) ou
 * ligou e a equipa registou o pedido.
 *
 * DEPOIS DO CONTACTO, O QUE ACONTECEU: dos contactos novos do período, quantos
 * fizeram um pedido, quantos aceitaram uma proposta e quantos pagaram — até
 * hoje. É assim que um canal se compara com outro: não pelos contactos, mas
 * pelo que eles deram.
 *
 * PURO: as entradas vêm da base (`origens-dos-clientes-na-base.ts`) e o relógio
 * de fora. Só números; nem nomes nem telefones saem daqui.
 */

/** Os canais, pela ordem do bloco: o orgânico primeiro, «Sem código» no fim. */
export const ORDEM_DOS_CANAIS = ["G", "A", "I", "F", "O", "D", "sem"] as const;
export type Canal = (typeof ORDEM_DOS_CANAIS)[number];

export const NOME_DO_CANAL: Record<Canal, string> = {
  G: "Orgânico (Google e outros motores)",
  A: "Anúncio Google",
  I: "Instagram",
  F: "Facebook",
  O: "Outro site",
  D: "Directo",
  sem: "Sem código",
};

/**
 * O que é cada canal — d237, a linha por baixo do bloco. «Outro site» mostrava
 * «Página de uma cidade» e «Página inicial» e parecia um erro: é a página por
 * onde a pessoa entrou, vinda de outro site — quase sempre o ChatGPT.
 */
export const O_QUE_SAO_OS_CANAIS =
  "Orgânico: pesquisa no Google, no Bing, no DuckDuckGo ou no Brave, sem anúncio. Anúncio: clique no anúncio do Google, com ou sem o «Aceitar» dos cookies. Outro site: uma ligação noutro site ou num assistente de IA (sobretudo o ChatGPT) — a página é a da entrada no nosso. Directo: entrou sem ninguém a mandar (escreveu clyon.pt, favoritos, uma ligação no email ou no WhatsApp).";

/** O que conta como «sem código» — a linha por baixo do bloco. */
export const O_QUE_E_SEM_CODIGO =
  "Sem código: a pessoa escreveu à mão no WhatsApp (perfil do Google no Maps, Fixando, Idealista, quem já tinha o número) ou ligou e a equipa registou o pedido — não veio de um botão do site nem da mensagem pronta do anúncio. Por baixo dele, o que a pessoa disse à Vitória quando lhe perguntou «como nos encontrou?» (dito pelo cliente, à parte do clique), ou o «Veio por» que a equipa escolheu ao registar o pedido (registado pela equipa). A chamada do anúncio registada pela equipa conta no Anúncio, numa linha à parte.";

/** Os períodos do bloco, em hora de Lisboa. */
export const PERIODOS = [
  { id: "7d", titulo: "7 dias" },
  { id: "30d", titulo: "30 dias" },
  { id: "desde-1-11", titulo: "Desde 1/11" },
] as const;
export type Periodo = (typeof PERIODOS)[number]["id"];

export function ePeriodo(v: unknown): v is Periodo {
  return typeof v === "string" && PERIODOS.some((p) => p.id === v);
}

/** O primeiro dia do «desde 1/11» — quando os códigos passaram a ser lidos a sério. */
export const PRIMEIRO_DIA_DO_BALANCO = "2026-11-01";

/** O instante em que o período começa: a meia-noite de Lisboa desse dia. */
export function inicioDoPeriodo(periodo: Periodo, agora: Date): Date {
  if (periodo === "desde-1-11") return inicioDoDiaEmLisboa(PRIMEIRO_DIA_DO_BALANCO);
  return inicioDoPeriodoEmLisboa(periodo, agora);
}

/** «A1», e desde d232 também «I0.2» (o dígito da persona, só nas redes). */
const CODIGO_VALIDO = /^[AGFIOD]\d(?:\.\d)?$/;

/** Um código lido de um campo guardado («A1», «I0.2»), ou null. */
export function codigoValido(v: unknown): string | null {
  return typeof v === "string" && CODIGO_VALIDO.test(v) ? v : null;
}

/** O código de uma mensagem do cliente: o «(A1)» no fim, ou a frase pronta do anúncio (A0). */
export function codigoDaMensagem(texto: string): string | null {
  const { codigo } = separarCodigoDeOrigem(texto);
  if (codigo) return codigo;
  return eAFraseDoAnuncio(texto) ? CODIGO_DO_ANUNCIO : null;
}

/**
 * A página de um pedido do site sem página de entrada guardada: a do
 * formulário que o trouxe. O resto (whatsapp, backoffice, app) não é uma
 * página do site — não tem número.
 */
const PAGINA_DO_FORMULARIO: Record<string, number> = {
  simulador: 3,
  hero_quote_form: 2,
  hero_quote_parcial: 2,
  formulario_site: 2,
  formulario_contactos: 5,
  quero_contratar: 0,
  quero_contratar_header: 0,
};

/** Os pedidos que não vêm de uma página do site: sem visita, não têm código. */
const PEDIDOS_DE_FORA_DO_SITE = new Set(["whatsapp", "backoffice", "app_cliente"]);

function visitaDe(v: unknown): OrigemDaVisita | null {
  let o: unknown = v;
  if (typeof v === "string") {
    try {
      o = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  return o as OrigemDaVisita;
}

/**
 * O código de um pedido, a partir do que o rawOrderJson guarda.
 *
 * 1. O código do WhatsApp que o pedido guardou (`codigoDeOrigem`, d4) — o
 *    pedido nasceu da conversa e o código é o dela.
 * 2. A origem da visita ao site (UTM, gclid, o site que mandou), com a letra
 *    do botão do WhatsApp e o número da página por onde entrou.
 * 3. Um pedido do site sem origem guardada é «Directo» — o mesmo D que o botão
 *    do WhatsApp dá a quem não traz origem —, na página do formulário.
 * 4. WhatsApp, equipa ou app sem código: null (sem código).
 */
export function codigoDoPedido(o: { codigoDeOrigem?: unknown; origemDaVisita?: unknown; origemPedido?: unknown }): string | null {
  const guardado = codigoValido(o.codigoDeOrigem);
  if (guardado) return guardado;
  const forma = typeof o.origemPedido === "string" ? o.origemPedido.trim() : "";
  const visita = visitaDe(o.origemDaVisita);
  if (visita && (visita.utm_source || visita.utm_medium || visita.gclid || visita.entrada)) {
    const pagina = visita.entrada ? numeroDaPagina(visita.entrada) : (PAGINA_DO_FORMULARIO[forma] ?? 0);
    // A mesma regra do botão do WhatsApp — com a persona da campanha das redes (d232).
    return codigoDeOrigem(visita, caminhoDoNumero(pagina, visita.entrada));
  }
  if (PEDIDOS_DE_FORA_DO_SITE.has(forma)) return null;
  return `${letraDoCanal(null)}${PAGINA_DO_FORMULARIO[forma || "simulador"] ?? 0}`;
}

/** O código de um formulário do site (`leads`): as UTM e o gclid dele, e a página onde foi preenchido. */
export function codigoDoFormulario(l: {
  utmSource?: string | null;
  utmMedium?: string | null;
  gclid?: string | null;
  pagePath?: string | null;
}): string {
  const visita: OrigemDaVisita | null =
    l.utmSource || l.utmMedium || l.gclid
      ? {
          ...(l.utmSource ? { utm_source: l.utmSource } : {}),
          ...(l.utmMedium ? { utm_medium: l.utmMedium } : {}),
          ...(l.gclid ? { gclid: l.gclid } : {}),
          quando: "",
        }
      : null;
  return `${letraDoCanal(visita)}${numeroDaPagina(l.pagePath ?? "/")}`;
}

/* ── Os toques de cada pessoa ─────────────────────────────────────────── */

export type PorOnde = "whatsapp" | "pedido" | "formulario";

/** Um contacto de uma pessoa com a CLYON: uma conversa, um pedido, um formulário. */
export type Toque = { chave: string; quando: Date; codigo: string | null; porOnde: PorOnde };

/** O que se sabe de cada pessoa: quando chegou, por onde, e o primeiro código que trouxe. */
export type OrigemDoContacto = {
  primeiroEm: Date;
  porOnde: PorOnde;
  codigo: string | null;
  codigoEm: Date | null;
};

/** Junta o que já se sabia de uma pessoa a um toque novo — o mais antigo ganha, de cada lado. */
export function juntarOrigem(antiga: OrigemDoContacto | null, t: Omit<Toque, "chave">): OrigemDoContacto {
  if (!antiga) return { primeiroEm: t.quando, porOnde: t.porOnde, codigo: t.codigo, codigoEm: t.codigo ? t.quando : null };
  const maisCedo = t.quando.getTime() < antiga.primeiroEm.getTime();
  /*
   * d237: o MESMO toque relido (o mesmo segundo) com as regras de hoje troca o
   * código guardado. Sem isto, um código mal lido — o anúncio sem gclid que
   * ficava «Directo», o Bing em «Outro site» — ficava na tabela para sempre,
   * mesmo depois de a regra se corrigir. O que a purga já levou fica como
   * estava: não há com que o reler.
   */
  const mesmoToque =
    antiga.codigoEm != null && Math.floor(t.quando.getTime() / 1000) === Math.floor(antiga.codigoEm.getTime() / 1000);
  const codigoMaisCedo =
    t.codigo != null &&
    (antiga.codigo == null ||
      antiga.codigoEm == null ||
      t.quando.getTime() < antiga.codigoEm.getTime() ||
      (mesmoToque && t.codigo !== antiga.codigo));
  return {
    primeiroEm: maisCedo ? t.quando : antiga.primeiroEm,
    porOnde: maisCedo ? t.porOnde : antiga.porOnde,
    codigo: codigoMaisCedo ? t.codigo : antiga.codigo,
    codigoEm: codigoMaisCedo ? t.quando : antiga.codigoEm,
  };
}

/** Todos os toques, pessoa a pessoa, a partir do que já se sabia (a tabela guardada). */
export function origensDosContactos(
  toques: readonly Toque[],
  guardadas: ReadonlyMap<string, OrigemDoContacto> = new Map(),
): Map<string, OrigemDoContacto> {
  const mapa = new Map(guardadas);
  for (const t of toques) {
    if (!t.chave || Number.isNaN(t.quando.getTime())) continue;
    mapa.set(t.chave, juntarOrigem(mapa.get(t.chave) ?? null, t));
  }
  return mapa;
}

/**
 * As mensagens do WhatsApp de cada número, como toques: a primeira que
 * entrou, e a primeira com código (que pode ser a mesma).
 */
export function toquesDoWhatsApp(
  mensagens: ReadonlyArray<{ chave: string; quando: Date; texto: string }>,
): Toque[] {
  const fora: Toque[] = [];
  for (const m of mensagens) {
    fora.push({ chave: m.chave, quando: m.quando, codigo: codigoDaMensagem(m.texto), porOnde: "whatsapp" });
  }
  return fora;
}

/* ── O balanço ────────────────────────────────────────────────────────── */

/** Um pedido de uma pessoa, e o que aconteceu a seguir. */
export type PedidoDoContacto = {
  chave: string;
  criadoEm: Date;
  servico: string | null;
  aceite: boolean;
  pago: boolean;
  /** d237: o canal que o cliente disse à Vitória («como nos encontrou?», d233), se disse. */
  dito?: string | null;
  /** d242: a escolha «Veio por» da equipa (`origemDita.veioPor` com `via: "equipa"`), se foi a equipa a gravar. */
  veioPor?: string | null;
};

export type Contas = { contactos: number; comPedido: number; aceites: number; pagos: number };

export type LinhaDaPagina = Contas & { numero: number; nome: string };

/** Uma persona das redes (d232): «(I0.1)», ou um post com `utm_campaign=sofa-dez26`. */
export type LinhaDaPersona = Contas & { persona: number; nome: string };

export type LinhaDoCanal = Contas & {
  canal: Canal;
  nome: string;
  /** A parte do total de contactos novos, em % inteira. */
  percentagem: number;
  /** As páginas que trouxeram alguém, das que trouxeram mais para as que trouxeram menos. */
  paginas: LinhaDaPagina[];
  /** As personas (só Instagram e Facebook, d232), da que trouxe mais para a que trouxe menos. */
  personas: LinhaDaPersona[];
};

export type LinhaDoServico = Contas & { servico: string; organicoGoogle: number };

export type Balanco = {
  inicio: string;
  total: Contas;
  /** A % dos contactos novos que veio do Google sem anúncio — o número que se quer a subir. */
  organicoGoogle: number;
  /** A % do anúncio, para comparar. */
  anuncio: number;
  /** A % sem código. */
  semCodigo: number;
  canais: LinhaDoCanal[];
  /** As páginas do site que não trouxeram ninguém (de nenhum canal) no período. */
  paginasSemContactos: string[];
  servicos: LinhaDoServico[];
  /** Por onde chegaram os «sem código»: quantos pelo WhatsApp, quantos por um pedido registado. */
  semCodigoPorOnde: Record<PorOnde, number>;
};

const zero = (): Contas => ({ contactos: 0, comPedido: 0, aceites: 0, pagos: 0 });

export function canalDoCodigo(codigo: string | null): Canal {
  if (!codigo || !CODIGO_VALIDO.test(codigo)) return "sem";
  return codigo[0] as LetraDoCanal;
}

/** O nome da página de um código: «Página inicial»; A0 é a mensagem pronta do anúncio. */
export function nomeDaPagina(codigo: string): string {
  if (codigo === CODIGO_DO_ANUNCIO) return "Mensagem pronta do anúncio (sem página do site)";
  if ((codigo[0] === "I" || codigo[0] === "F") && codigo[1] === "0") return PAGINA_DAS_REDES;
  return PAGINAS[Number(codigo[1])] ?? PAGINAS[0];
}

const percentagem = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 100) : 0);

/**
 * O balanço de um período: os contactos NOVOS entre `inicio` e `agora`, por
 * canal, por página dentro do canal e por serviço — e, de cada um, quantos
 * fizeram pedido, aceitaram uma proposta e pagaram.
 *
 * O serviço de uma pessoa é o do primeiro pedido dela; sem pedido, o do
 * formulário (`servicoSemPedido`); sem nenhum, «Sem pedido».
 */
export function balancoDasOrigens(
  contactos: ReadonlyMap<string, OrigemDoContacto>,
  pedidos: readonly PedidoDoContacto[],
  inicio: Date,
  agora: Date,
  opcoes: { servicoSemPedido?: ReadonlyMap<string, string>; nomeDoServico?: (id: string) => string } = {},
): Balanco {
  const nomeServ = opcoes.nomeDoServico ?? ((id: string) => id);
  const pedidosDe = new Map<string, PedidoDoContacto[]>();
  for (const p of pedidos) {
    const l = pedidosDe.get(p.chave) ?? [];
    l.push(p);
    pedidosDe.set(p.chave, l);
  }

  const porCanal = new Map<Canal, Contas & { paginas: Map<string, Contas>; personas: Map<number, Contas> }>();
  const porServico = new Map<string, Contas & { g: number }>();
  const total = zero();
  const semCodigoPorOnde: Record<PorOnde, number> = { whatsapp: 0, pedido: 0, formulario: 0 };

  for (const [chave, o] of contactos) {
    const t = o.primeiroEm.getTime();
    if (t < inicio.getTime() || t > agora.getTime()) continue;
    const dele = (pedidosDe.get(chave) ?? []).slice().sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime());
    const conta: Contas = {
      contactos: 1,
      comPedido: dele.length > 0 ? 1 : 0,
      aceites: dele.some((p) => p.aceite) ? 1 : 0,
      pagos: dele.some((p) => p.pago) ? 1 : 0,
    };
    const somar = (a: Contas) => {
      a.contactos += conta.contactos;
      a.comPedido += conta.comPedido;
      a.aceites += conta.aceites;
      a.pagos += conta.pagos;
    };
    somar(total);

    /*
     * d242: a chamada do anúncio registada pela equipa («Veio por: Anúncio
     * Google») conta no canal Anúncio, numa linha à parte — o resto do que a
     * equipa escolhe fica por baixo de «Sem código», como o dito pelo cliente.
     */
    const ditoDoPedido = o.codigo ? undefined : dele.find((p) => p.veioPor || (p.dito && p.dito in CANAIS_DITOS));
    const anuncioPelaEquipa = !o.codigo && ditoDoPedido?.veioPor === "anuncio_google";
    const canal: Canal = anuncioPelaEquipa ? "A" : canalDoCodigo(o.codigo);
    const c = porCanal.get(canal) ?? { ...zero(), paginas: new Map<string, Contas>(), personas: new Map<number, Contas>() };
    somar(c);
    const persona = personaDoCodigo(o.codigo);
    if (persona != null) {
      const pe = c.personas.get(persona) ?? zero();
      somar(pe);
      c.personas.set(persona, pe);
    }
    if (canal !== "sem" && o.codigo) {
      const nome = nomeDaPagina(o.codigo);
      const pg = c.paginas.get(nome) ?? zero();
      somar(pg);
      c.paginas.set(nome, pg);
    } else if (anuncioPelaEquipa) {
      const pg = c.paginas.get(ANUNCIO_REGISTADO_PELA_EQUIPA) ?? zero();
      somar(pg);
      c.paginas.set(ANUNCIO_REGISTADO_PELA_EQUIPA, pg);
    } else {
      semCodigoPorOnde[o.porOnde] += 1;
      /*
       * d237: sem clique nem código, o que a pessoa disse à Vitória (d233) —
       * numa linha à parte, «dito pelo cliente», e nunca somado aos canais do
       * clique. Quem não disse fica «Não disse»: não se empurra para um canal.
       */
      const nome = ditoDoPedido?.veioPor ? nomeDoVeioPor(ditoDoPedido.veioPor) : nomeDoDito(ditoDoPedido?.dito ?? null);
      const pg = c.paginas.get(nome) ?? zero();
      somar(pg);
      c.paginas.set(nome, pg);
    }
    porCanal.set(canal, c);

    const servicoId = dele.find((p) => p.servico)?.servico ?? opcoes.servicoSemPedido?.get(chave) ?? null;
    const servico = servicoId ? nomeServ(servicoId) : "Sem pedido";
    const s = porServico.get(servico) ?? { ...zero(), g: 0 };
    somar(s);
    if (canal === "G") s.g += 1;
    porServico.set(servico, s);
  }

  const canais: LinhaDoCanal[] = ORDEM_DOS_CANAIS.map((canal) => {
    const c = porCanal.get(canal) ?? { ...zero(), paginas: new Map<string, Contas>(), personas: new Map<number, Contas>() };
    const personas = [...c.personas.entries()]
      .map(([persona, x]) => ({ ...x, persona, nome: nomeDaPersona(persona) }))
      .sort((a, b) => b.contactos - a.contactos || a.persona - b.persona);
    const paginas = [...c.paginas.entries()]
      .map(([nome, x]) => ({ ...x, nome, numero: numeroDoNome(nome) }))
      .sort((a, b) => b.contactos - a.contactos || b.pagos - a.pagos || a.numero - b.numero);
    return {
      canal,
      nome: NOME_DO_CANAL[canal],
      contactos: c.contactos,
      comPedido: c.comPedido,
      aceites: c.aceites,
      pagos: c.pagos,
      percentagem: percentagem(c.contactos, total.contactos),
      paginas,
      personas,
    };
  });

  const comContactos = new Set(canais.flatMap((c) => c.paginas.map((p) => p.numero)));
  const paginasSemContactos = Object.keys(PAGINAS)
    .map(Number)
    .filter((n) => n !== 0 && !comContactos.has(n))
    .sort((a, b) => a - b)
    .map((n) => PAGINAS[n]);

  const servicos: LinhaDoServico[] = [...porServico.entries()]
    .map(([servico, s]) => ({
      servico,
      contactos: s.contactos,
      comPedido: s.comPedido,
      aceites: s.aceites,
      pagos: s.pagos,
      organicoGoogle: percentagem(s.g, s.contactos),
    }))
    .sort((a, b) =>
      a.servico === "Sem pedido" ? 1 : b.servico === "Sem pedido" ? -1 : b.contactos - a.contactos || b.pagos - a.pagos,
    );

  const de = (canal: Canal) => canais.find((c) => c.canal === canal)?.contactos ?? 0;
  return {
    inicio: inicio.toISOString(),
    total,
    organicoGoogle: percentagem(de("G"), total.contactos),
    anuncio: percentagem(de("A"), total.contactos),
    semCodigo: percentagem(de("sem"), total.contactos),
    canais,
    paginasSemContactos,
    servicos,
    semCodigoPorOnde,
  };
}

/**
 * Um caminho do site com o número de página dado, para `codigoDeOrigem`:
 * o da entrada quando o há, senão um que dá o mesmo número.
 */
function caminhoDoNumero(numero: number, entrada: string | undefined): string {
  if (entrada) return entrada;
  const caminhos: Record<number, string> = {
    1: "/orcamento-recolha-lisboa",
    2: "/",
    3: "/simulador",
    4: "/precos",
    5: "/contactos",
    6: "/servicos",
    7: "/uma-cidade",
    8: "/blog",
    9: "/avaliacoes",
  };
  return caminhos[numero] ?? "/termos";
}

/** O nome da linha de um «sem código»: o canal dito pelo cliente, ou «Não disse». */
export function nomeDoDito(dito: string | null): string {
  return dito && dito in CANAIS_DITOS ? `Dito pelo cliente: ${CANAIS_DITOS[dito as CanalDito]}` : NAO_DISSE;
}
export const NAO_DISSE = "Não disse (nem código nem resposta à Vitória)";

/** O número de uma página pelo nome (A0 conta como 0). */
function numeroDoNome(nome: string): number {
  for (const [n, p] of Object.entries(PAGINAS)) if (p === nome) return Number(n);
  return 0;
}

