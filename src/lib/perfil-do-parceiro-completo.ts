import type { DadoParaReceber } from "./dados-para-receber";
import { confirmacoesEmFalta } from "./parceiro-verificado";
import { normalizarCategorias } from "./service-categories";

/**
 * O VISTO DE CADA PARCEIRO NA LISTA DOS INSCRITOS — d172 (CEO e dono, 30-11-2026).
 *
 * Backoffice → Profissionais → Inscritos: cada parceiro numa linha fechada,
 * com um visto à frente do nome:
 *   · VERDE — perfil completo: preencheu tudo o que é dele E a equipa fez as
 *     três confirmações (NIF, identidade, contacto);
 *   · AMARELO — começou, mas falta alguma coisa (dele ou da equipa);
 *   · VERMELHO — ainda nem começou: sem NIF e sem nenhum dos dados para receber.
 *
 * O QUE É DELE PREENCHER, só com o que a base já guarda (nada de novo):
 *   · o NIF;
 *   · por onde receber — o IBAN com o titular, ou o MB WAY (basta um, d1 de
 *     18-11-2026, a mesma regra de `temPorOndeReceber`);
 *   · o regime de IVA confirmado (quando a lista dos dados o pede);
 *   · pelo menos uma categoria;
 *   · a zona — a cidade, o ponto da base no mapa e o raio.
 * O QUE É DA EQUIPA: as três confirmações (`confirmacoesEmFalta`).
 *
 * «POR APROVAR» (o filtro) é só quem está pendente e já preencheu tudo o que
 * é dele: as confirmações da equipa são o passo de quem aprova, e não tiram
 * ninguém da fila. Quem não preencheu não aparece lá.
 *
 * Pura: o painel e os testes (`perfil-do-parceiro-completo.test.ts`) fazem a
 * mesma pergunta.
 */

export type VistoDoPerfil = "completo" | "incompleto" | "nao_comecou";

export type ParceiroParaOVisto = {
  estado?: unknown;
  nif?: unknown;
  city?: unknown;
  raioKm?: unknown;
  baseLat?: unknown;
  baseLng?: unknown;
  /** O JSON gravado em `providers.categorias`, ou já a lista. */
  categorias?: unknown;
  /** O resumo da rota (`resumoDosDadosParaReceber`): quantos tem e o que falta. */
  dadosParaReceber?: { tem: number; falta: DadoParaReceber[] } | null;
  nifConfirmadoEm?: unknown;
  identidadeConfirmadaEm?: unknown;
  contactoConfirmadoEm?: unknown;
};

export const ROTULOS_DO_VISTO: Record<VistoDoPerfil, string> = {
  completo: "Perfil completo",
  incompleto: "Perfil incompleto",
  nao_comecou: "Ainda não começou o perfil",
};

function preenchido(v: unknown): boolean {
  return typeof v === "string" ? v.trim() !== "" : v != null && v !== false;
}

function numero(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function listaDeCategorias(v: unknown): string[] {
  if (Array.isArray(v)) return normalizarCategorias(v.filter((x): x is string => typeof x === "string"));
  if (typeof v !== "string" || !v.trim()) return [];
  try {
    const l = JSON.parse(v);
    return Array.isArray(l) ? normalizarCategorias(l.filter((x): x is string => typeof x === "string")) : [];
  } catch {
    return [];
  }
}

/** O que falta ao PARCEIRO preencher, em palavras (vazio = preencheu tudo). */
export function oQueFaltaAoParceiro(p: ParceiroParaOVisto): string[] {
  const falta: string[] = [];
  if (!preenchido(p.nif)) falta.push("o NIF");
  const dados = p.dadosParaReceber?.falta ?? ["iban", "titular", "mbway", "regime"];
  const temIbanComTitular = !dados.includes("iban") && !dados.includes("titular");
  const temMbway = !dados.includes("mbway");
  if (!temIbanComTitular && !temMbway) falta.push("o IBAN com o titular, ou o MB WAY");
  if (dados.includes("regime")) falta.push("o regime de IVA");
  if (listaDeCategorias(p.categorias).length === 0) falta.push("as categorias");
  const lat = numero(p.baseLat);
  const lng = numero(p.baseLng);
  const raio = numero(p.raioKm);
  if (!preenchido(p.city) || lat == null || lng == null || raio == null || raio <= 0) falta.push("a zona");
  return falta;
}

/** O que falta à EQUIPA: as três confirmações, pelos rótulos («NIF», «Identidade», «Contacto»). */
export function oQueFaltaAEquipa(p: ParceiroParaOVisto): string[] {
  return confirmacoesEmFalta(p as Record<string, unknown>);
}

/** Ainda não começou: sem NIF e sem nenhum dos dados para receber. */
export function aindaNaoComecou(p: ParceiroParaOVisto): boolean {
  return !preenchido(p.nif) && (p.dadosParaReceber?.tem ?? 0) === 0;
}

/** O visto da linha. */
export function vistoDoPerfil(p: ParceiroParaOVisto): VistoDoPerfil {
  if (aindaNaoComecou(p)) return "nao_comecou";
  return oQueFaltaAoParceiro(p).length === 0 && oQueFaltaAEquipa(p).length === 0 ? "completo" : "incompleto";
}

/** O filtro «Por aprovar»: pendente E já preencheu tudo o que é dele. */
export function estaPorAprovar(p: ParceiroParaOVisto): boolean {
  return p.estado === "pendente" && oQueFaltaAoParceiro(p).length === 0;
}

/** A frase do visto, para o `title` da linha: o que falta, de quem. */
export function fraseDoVisto(p: ParceiroParaOVisto): string {
  const v = vistoDoPerfil(p);
  if (v === "completo") return ROTULOS_DO_VISTO.completo;
  const dele = oQueFaltaAoParceiro(p);
  const equipa = oQueFaltaAEquipa(p);
  const partes = [
    dele.length > 0 ? `falta ao parceiro: ${dele.join(", ")}` : null,
    equipa.length > 0 ? `falta confirmar: ${equipa.join(", ")}` : null,
  ].filter(Boolean);
  return `${ROTULOS_DO_VISTO[v]} — ${partes.join("; ")}`;
}
