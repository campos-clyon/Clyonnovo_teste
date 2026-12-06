/**
 * d234b (06-12-2026, CEO e dono) — COM A CONVERSA NUMA PESSOA, NADA AUTOMÁTICO.
 *
 * O #734: o cliente disse que já tinha contratado outra empresa, a Vitória
 * passou a conversa a uma pessoa (d73) — e no dia seguinte saiu «chegaram mais
 * 2 propostas», com os lembretes do orçamento ainda agendados. A entrega da
 * Vitória «soltava-se» ao fim de 2 h sem resposta da equipa (d123), e os
 * lembretes da validade saíam mesmo com a conversa entregue.
 *
 * Agora: enquanto a conversa está com uma pessoa, nada automático sai sobre os
 * pedidos desse número — nem propostas (novas, «chegou mais uma», a edição),
 * nem lembretes da validade (d62/d201), nem o seguimento (d83) — até a pessoa
 * a devolver à Vitória. O que uma pessoa faz à mão («Lembrar agora», «Enviar
 * pela CLYON») continua a sair: é ela a decidir.
 *
 * PURO.
 */
import { MOTIVO_DA_RESPOSTA_A_MAO } from "./prazo-da-volta-a-vitoria";
import { MARCA_DE_MAO } from "./rajada-do-whatsapp";
import { MOTIVO_DA_PAUSA } from "./sinais-da-equipa";

export const MOTIVO_DA_CONVERSA_NUMA_PESSOA =
  "a conversa está com uma pessoa da equipa — nada automático sai até a devolver à Vitória (d234b)";

/** Um envio AUTOMÁTICO a este número pode sair? Com a conversa entregue a uma pessoa, não; à mão, sim. Pura. */
export function oAutomaticoPodeSair(conversaEntregue: boolean, opcoes: { manual?: boolean } = {}): boolean {
  if (opcoes.manual) return true;
  return !conversaEntregue;
}

/* ── d234c (06-12-2026, dono: «Não, lembretes seguem») ──────────────────── */

/**
 * d234c — NEM TODA A ENTREGA TRAVA O AUTOMÁTICO.
 *
 * Quando a equipa manda um orçamento (ou escreve) pelo telemóvel, a ponte
 * pode marcar a conversa como «com uma pessoa» — a resposta à mão
 * (`MOTIVO_DA_RESPOSTA_A_MAO`) ou o «*» solto no texto (`MOTIVO_DA_PAUSA`,
 * d116). Essa entrega NÃO trava os lembretes da validade, o seguimento nem as
 * propostas novas: os lembretes desse cliente seguem.
 *
 * A entrega a sério continua a travar tudo (o #734): a Vitória passou a
 * conversa à equipa (`quem = "vitoria"`: pediu uma pessoa, queixa,
 * desistência, um limite dela — d73), ou a equipa carregou em «Assumir» /
 * ficou com a conversa por uma razão (o motivo dessa razão).
 *
 * As entregas antigas sem motivo nem quem: só não travam se a última mensagem
 * nossa no fio for um orçamento mandado à mão.
 *
 * PURO.
 */

/** O que a Mesa diz quando os lembretes estão parados por uma entrega a sério. */
export const PARADO_COM_UMA_PESSOA = "parado: conversa com uma pessoa";

/** Os motivos que a equipa deixa só por ESCREVER (no telemóvel, ou com o «*») — a entrega que não trava. */
export const MOTIVOS_DA_EQUIPA_A_ESCREVER: readonly string[] = [MOTIVO_DA_RESPOSTA_A_MAO, MOTIVO_DA_PAUSA];

const plano = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim().toLowerCase();

/** A entrega foi feita só porque a equipa escreveu (a resposta à mão, o «*»)? As da Vitória nunca. Pura. */
export function entregaSoPorEscrever(e: { motivo: string | null | undefined; quem?: string | null }): boolean {
  if (e.quem === "vitoria") return false;
  const m = plano(e.motivo);
  return m !== "" && MOTIVOS_DA_EQUIPA_A_ESCREVER.some((x) => plano(x) === m);
}

/** Uma mensagem nossa, escrita à mão, que é um orçamento (um valor em euros, ou a palavra). Pura. */
export function eOrcamentoAMao(texto: string | null | undefined): boolean {
  const t = String(texto ?? "").trim();
  if (!t.startsWith(MARCA_DE_MAO)) return false;
  const corpo = t.slice(MARCA_DE_MAO.length).toLowerCase();
  return /\d\s*(?:[.,]\d+)?\s*(?:€|eur\b|euros?\b)/.test(corpo) || /€\s*\d/.test(corpo) || /\b(?:orçamento|orcamento|proposta)/.test(corpo);
}

/** A última mensagem que saiu para o cliente (nossa), do fio por ordem; ou null. Pura. */
export function ultimaNossa(fio: ReadonlyArray<{ direccao: string; texto: string }> | null | undefined): string | null {
  if (!fio) return null;
  for (let i = fio.length - 1; i >= 0; i--) if (fio[i].direccao === "out") return fio[i].texto;
  return null;
}

/**
 * ESTA ENTREGA TRAVA O AUTOMÁTICO (propostas, lembretes da validade,
 * seguimento)? null = sem entrega em vigor → não. Pura.
 */
export function aEntregaTravaOAutomatico(
  e: { motivo: string | null | undefined; quem?: string | null; ultimaNossa?: string | null } | null | undefined,
): boolean {
  if (!e) return false;
  if (e.quem === "vitoria") return true;
  if (entregaSoPorEscrever(e)) return false;
  // As antigas sem motivo nem quem: só um orçamento mandado à mão como última palavra nossa as solta.
  if (plano(e.motivo) === "" && (e.quem == null || e.quem === "pessoa")) return !eOrcamentoAMao(e.ultimaNossa);
  return true;
}
