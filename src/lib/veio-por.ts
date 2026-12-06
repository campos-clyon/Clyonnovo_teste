import { CANAIS_DITOS, origemDitaPorExtenso, type CanalDito, type OrigemDita } from "./como-nos-encontrou";

/*
 * «VEIO POR» — d242 (CEO e dono, 06-12-2026).
 *
 * Os pedidos que a equipa regista no backoffice («Registar pedido do WhatsApp
 * ou telefone», «Criar pedido») entravam todos em «Sem código» — incluindo as
 * chamadas que vieram do anúncio do Google. Quem atende pergunta «como nos
 * encontrou?» ao telefone; a resposta escolhe-se aqui e grava-se pelo mesmo
 * caminho da origem que o cliente diz à Vitória (d233): `origemDita` no
 * rawOrderJson, com `via: "equipa"` e a escolha em `veioPor`.
 *
 * NUNCA SOBRESCREVE: um pedido com código do WhatsApp ou com a visita ao site
 * (o clique) fica com essa origem; o que o cliente disse à Vitória também fica
 * (são as palavras dele). A equipa só escreve por cima do que a própria equipa
 * escolheu — é assim que se corrige depois, no «Editar» do pedido.
 *
 * «Não sei» não grava nada (e apaga uma escolha anterior da equipa): o pedido
 * fica sem origem, e a Vitória ainda pode perguntar.
 *
 * NO BALANÇO («De onde vêm os clientes»), lido pela regra da d237: o que é dito
 * fica à parte do clique, por baixo de «Sem código», como «Registado pela
 * equipa: …». A única excepção é «Anúncio Google»: a chamada do anúncio É o
 * anúncio (a extensão de chamada não deixa clique no site), e contá-la fora
 * dele escondia o que o anúncio dá. Conta no canal Anúncio, numa linha própria
 * marcada «registado pela equipa» — separada das páginas do clique.
 */

export const OPCOES_VEIO_POR = {
  anuncio_google: "Anúncio Google",
  google_pesquisa: "Google (pesquisa)",
  google_maps: "Google Maps / perfil",
  instagram: "Instagram",
  facebook: "Facebook",
  recomendacao: "Recomendação",
  ja_cliente: "Já era cliente",
  ia: "ChatGPT / IA",
  outro: "Outro",
  nao_sei: "Não sei",
} as const;
export type VeioPor = keyof typeof OPCOES_VEIO_POR;

/** O canal dito (o da Vitória, d233) de cada escolha — para quem só lê `origemDita.canal`. */
const CANAL_DE: Record<Exclude<VeioPor, "nao_sei">, CanalDito> = {
  anuncio_google: "google",
  google_pesquisa: "google",
  google_maps: "google",
  instagram: "instagram",
  facebook: "facebook",
  recomendacao: "recomendacao",
  ja_cliente: "outro",
  ia: "outro",
  outro: "outro",
};

export function eVeioPor(v: unknown): v is VeioPor {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(OPCOES_VEIO_POR, v);
}

/** A origem dita gravada pela equipa. */
export type OrigemDitaPelaEquipa = OrigemDita & { via: "equipa"; veioPor: Exclude<VeioPor, "nao_sei"> };

const tem = (v: unknown) =>
  v != null && v !== "" && !(typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);

/** O pedido já tem a origem do clique ou do código (que nunca se muda). */
export function temOrigemDoClique(raw: Record<string, unknown> | null | undefined): boolean {
  return !!raw && (tem(raw.codigoDeOrigem) || tem(raw.origemDaVisita));
}

/** A escolha da equipa gravada no pedido, ou null. */
export function veioPorDoPedido(raw: Record<string, unknown> | null | undefined): Exclude<VeioPor, "nao_sei"> | null {
  const o = raw?.origemDita as { via?: unknown; veioPor?: unknown } | undefined;
  if (!o || typeof o !== "object" || o.via !== "equipa" || !eVeioPor(o.veioPor) || o.veioPor === "nao_sei") return null;
  return o.veioPor;
}

/**
 * O que o formulário mostra no lugar da escolha quando ela já não é da equipa:
 * «Clique / código: …» ou «Dito pelo cliente à Vitória: …». null = a equipa escolhe.
 */
export function origemQueNaoSeMuda(raw: Record<string, unknown> | null | undefined): "clique" | "cliente" | null {
  if (!raw) return null;
  if (temOrigemDoClique(raw)) return "clique";
  if (tem(raw.origemDita) && veioPorDoPedido(raw) == null) return "cliente";
  return null;
}

/**
 * APLICA A ESCOLHA ao rawOrderJson (muda-o no sítio). Devolve se mudou.
 * `undefined` (o campo não veio) não mexe em nada.
 */
export function aplicarVeioPor(raw: Record<string, unknown>, escolha: unknown, agora: Date): boolean {
  if (escolha === undefined || escolha === null || escolha === "") return false;
  if (!eVeioPor(escolha)) return false;
  if (origemQueNaoSeMuda(raw) != null) return false;
  const antes = veioPorDoPedido(raw);
  if (escolha === "nao_sei") {
    if (antes == null) return false;
    delete raw.origemDita;
    return true;
  }
  if (antes === escolha) return false;
  const origem: OrigemDitaPelaEquipa = {
    canal: CANAL_DE[escolha],
    palavras: OPCOES_VEIO_POR[escolha],
    em: agora.toISOString(),
    via: "equipa",
    veioPor: escolha,
  };
  raw.origemDita = origem;
  return true;
}

/** A linha do histórico: «Veio por (registado pela equipa): Instagram.» */
export function linhaDoHistoricoDoVeioPor(raw: Record<string, unknown>): string {
  const v = veioPorDoPedido(raw);
  return v ? `Veio por (registado pela equipa): ${OPCOES_VEIO_POR[v]}.` : "Veio por (registado pela equipa): apagado — não se sabe.";
}

/** O canal dito por extenso, para o cartão do pedido: o da equipa marcado como tal, ou o do cliente (d237). */
export function origemDitaNoCartao(raw: Record<string, unknown> | null | undefined): string | null {
  const v = veioPorDoPedido(raw);
  if (v) return `${OPCOES_VEIO_POR[v]} (registado pela equipa)`;
  return origemDitaPorExtenso(raw);
}

/** A linha do balanço de um «sem código» registado pela equipa. */
export function nomeDoVeioPor(v: string): string {
  return `Registado pela equipa: ${eVeioPor(v) ? OPCOES_VEIO_POR[v] : CANAIS_DITOS.outro}`;
}

/** A linha do canal Anúncio para as chamadas do anúncio registadas pela equipa. */
export const ANUNCIO_REGISTADO_PELA_EQUIPA = "Chamada ou mensagem do anúncio (registado pela equipa)";
