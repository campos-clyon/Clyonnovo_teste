/**
 * O DIA DO PARCEIRO NA ESCOLHA DO CLIENTE — d241 (06-12-2026). PURO.
 *
 * O parceiro disse na proposta em que dias pode ir (`dias-da-proposta.ts`).
 * Quando o cliente escolhe a proposta e diz um desses dias («fico com a da
 * Recolhas Tejo, terça de manhã»), o parceiro JÁ DISSE que podia: o dia segue
 * no fecho que fica à espera do SIM (o mesmo caminho da d131/d136,
 * `diaCombinado`), e com o SIM grava-se como `dataCombinada` (a Agenda, a app
 * Pro, o «Já está feito») e como a data do pedido.
 *
 * Um dia que NÃO é dos dele não se grava por aqui: segue o caminho de sempre
 * (perguntar ao parceiro, d97/d136, ou a Vitória dos contratados, d180/d235).
 * E se o cliente não disse dia nenhum, não se escolhe um por ele (F5: o fecho
 * leva o dia que o cliente escolheu, nunca um que ninguém escolheu).
 */

import { datasDitas } from "./datas-ditas";
import { diaEmLisboa } from "./hora-de-lisboa";
import { diaPorExtenso, instanteDoDia, type DiaDoParceiro } from "./dias-da-proposta";
import { interpretarQuando } from "./whatsapp-recolha";

export type DiaEscolhido = { em: string; dito: string };

/** O cliente escreveu uma hora («às 10h», «10:30», «10h30»)? */
const HORA_DITA = /\b([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)?\b/i;

/**
 * O DIA DO PARCEIRO QUE O CLIENTE ESCOLHEU, ou null. A hora é a que o
 * parceiro disse (ou o início do período dele: manhã 9h, tarde 14h); se o
 * cliente disse uma hora nesse mesmo dia, vale a dele.
 */
export function diaDoParceiroEscolhido(
  textoDoCliente: string | null | undefined,
  dias: readonly DiaDoParceiro[],
  agora: Date,
): DiaEscolhido | null {
  const texto = String(textoDoCliente ?? "").trim();
  if (!texto || dias.length === 0) return null;
  const ditos = datasDitas(texto, agora).filter((d) => d.papel === "preferida").map((d) => d.dia);
  if (ditos.length === 0) return null;
  const dele = dias.find((d) => ditos.includes(d.dia));
  if (!dele) return null;
  let em = instanteDoDia(dele);
  let dito = diaPorExtenso(dele);
  if (HORA_DITA.test(texto)) {
    const r = interpretarQuando(texto, agora).data;
    if (r && diaEmLisboa(r) === dele.dia) {
      em = r;
      dito = texto.slice(0, 200);
    }
  }
  if (!em || em.getTime() <= agora.getTime()) return null;
  return { em: em.toISOString(), dito };
}

/**
 * O «QUANDO?» JÁ TEM RESPOSTA NESTA PROPOSTA? — d241. Sim, se o parceiro disse
 * dias na proposta e o cliente perguntou em geral («quando podem?»), ou
 * perguntou por um dia que é um dos dele. Se perguntou por outro dia, não: aí
 * pergunta-se ao parceiro (d136), como antes. Com um limite («até sexta»),
 * serve um dia dele até lá.
 */
export function oParceiroJaDisseODia(dias: readonly DiaDoParceiro[], quando: string | null | undefined, agora: Date): boolean {
  if (dias.length === 0) return false;
  const ditas = datasDitas(String(quando ?? ""), agora);
  const pedidos = ditas.filter((d) => d.papel === "preferida").map((d) => d.dia);
  if (pedidos.length > 0) return dias.some((d) => pedidos.includes(d.dia));
  // «Tenho de o tirar até sexta»: serve um dia dele até ao limite.
  const limites = ditas.filter((d) => d.papel === "limite").map((d) => d.dia).sort();
  if (limites.length > 0) return dias.some((d) => d.dia <= limites[limites.length - 1]);
  return true;
}
