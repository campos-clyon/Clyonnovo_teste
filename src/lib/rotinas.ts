/**
 * AS ROTINAS DA VERCEL — e se cada uma está viva. 27-10-2026 (decisão d7).
 *
 * Seis das sete rotinas só escreviam no registo quando mexiam em alguma
 * coisa: «não houve nada a fazer» e «morreu ou rebentou» pareciam iguais no
 * backoffice. Agora cada passagem fica carimbada em `passagensDasRotinas`
 * (`carimbarPassagem`, em `licoes-da-vitoria-na-base.ts`), também quando não
 * há nada e quando rebenta, e o painel «Rotinas» (Configs, só administrador)
 * mostra a última de cada uma.
 *
 * Este ficheiro é PURO: a lista das rotinas e a regra do vermelho. Há um
 * teste que compara a lista com o `vercel.json` e com as pastas de
 * `src/app/api/cron` — uma rotina nova tem de vir cá dizer de quanto em
 * quanto tempo corre.
 */

import { pecasEmLisboa } from "./hora-de-lisboa";

export type Rotina = {
  /** O nome da pasta em `src/app/api/cron` — é com ele que a passagem se carimba. */
  nome: string;
  /** O que faz, dito para quem lê o painel. */
  titulo: string;
  /** O horário do `vercel.json`, igual letra a letra. */
  horario: string;
  /** De quanto em quanto tempo corre, em minutos. */
  intervaloMin: number;
  /**
   * d34 (01-12-2026): um PASSO de outra rotina, com carimbo próprio (o que
   * rebenta no fim da passagem do assistente fica a vermelho com o seu nome).
   * Não tem entrada no `vercel.json` — corre dentro da rotina que nomeia.
   */
  passoDe?: string;
};

export const ROTINAS: readonly Rotina[] = [
  { nome: "assistente", titulo: "Passagem do assistente (avisos e lembretes)", horario: "*/10 * * * *", intervaloMin: 10 },
  // d34 (01-12-2026): os passos do fim da passagem do assistente, cada um com o seu carimbo.
  { nome: "assistente-d23", titulo: "Assistente: avisos à equipa do que está parado", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d140", titulo: "Assistente: avisos de resposta no pedido (Suporte)", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d69", titulo: "Assistente: a rua depois do aceite", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d97", titulo: "Assistente: pergunta ao parceiro sem resposta", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d180", titulo: "Assistente: o dia dos contratados (limite de 45 s)", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d138", titulo: "Assistente: trabalhos sem dia", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d149", titulo: "Assistente: avisos do dia do trabalho", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d159", titulo: "Assistente: trabalhos sobrepostos", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d159-cliente", titulo: "Assistente: lembrete do dia ao cliente", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "assistente-d112", titulo: "Assistente: conversas que voltaram à Vitória (limite de 45 s)", horario: "*/10 * * * *", intervaloMin: 10, passoDe: "assistente" },
  { nome: "ler-conversas", titulo: "A Vitória lê as conversas paradas", horario: "*/15 * * * *", intervaloMin: 15 },
  { nome: "alcancar-pedidos", titulo: "Pedidos abertos voltam a procurar profissionais", horario: "15 * * * *", intervaloMin: 60 },
  { nome: "conferir-pagamentos", titulo: "Conferência dos pagamentos no euPago", horario: "45 * * * *", intervaloMin: 60 },
  // 28-10-2026 (d12): 72 h depois de o preço ir ao cliente sem resposta, o Trabalho CLYON vai para os Arquivados.
  { nome: "trabalhos-clyon-sem-resposta", titulo: "Trabalhos CLYON sem resposta do cliente vão para os Arquivados", horario: "50 * * * *", intervaloMin: 60 },
  // 11-11-2026: a folha da mudança sem resposta do cliente — lembretes às 2 h e 24 h, Mesa às 48 h.
  { nome: "folhas-da-mudanca", titulo: "Folhas da mudança: lembretes ao cliente e Mesa", horario: "25 * * * *", intervaloMin: 60 },
  // 03-12-2026 (d203): os avisos de um cancelamento que ficaram para as 9h (o cliente, fora da janela) ou que falharam.
  { nome: "fila-dos-cancelamentos", titulo: "Cancelamentos: avisos ao cliente e ao parceiro que ficaram na fila", horario: "4,14,24,34,44,54 * * * *", intervaloMin: 10 },
  // 11-11-2026 (d6): os escolhidos de uma mudança que não responderam em 3 h — o cliente é avisado uma vez, entre as 9h e as 20h.
  { nome: "escolhidos-sem-resposta", titulo: "Mudanças: escolhidos sem resposta, aviso ao cliente", horario: "5 * * * *", intervaloMin: 60 },
  // 13-11-2026 (d15): «O trabalho já foi feito?» por email, 48 h depois da data sem «Está feito» — só com o interruptor das Configs ligado.
  { nome: "fecho-do-modelo-novo", titulo: "Modelo novo: «O trabalho já foi feito?» por email (interruptor nas Configs)", horario: "35 * * * *", intervaloMin: 60 },
  // 18-11-2026 (d62): o orçamento vale 3 dias — lembrete no D+1, último aviso no D+3, fecho no D+4 às 18h (9h–20h; interruptor nas Configs).
  { nome: "validade-dos-orcamentos", titulo: "Validade dos orçamentos: lembretes e fecho de «A aguardar cliente» (interruptor nas Configs)", horario: "0 * * * *", intervaloMin: 60 },
  { nome: "libertar-por-prazo", titulo: "Trabalhos libertados por prazo", horario: "0 4 * * *", intervaloMin: 24 * 60 },
  { nome: "purgar-pedidos", titulo: "Purga dos pedidos antigos", horario: "30 4 * * *", intervaloMin: 24 * 60 },
  { nome: "licoes-da-vitoria", titulo: "Lições da Vitória", horario: "20 5 * * *", intervaloMin: 24 * 60 },
  // 17-11-2026 (d59): o lembrete único da app de cliente, 3 dias depois do convite — desligado até os textos estarem aprovados.
  { nome: "lembrete-da-app", titulo: "App de cliente: lembrete a quem foi convidado e não aderiu (desligado por omissão)", horario: "0 10 * * *", intervaloMin: 24 * 60 },
  // 19-11-2026 (d71), no ritmo da d88 (23-11-2026): o «Pedir o que falta» sozinho, 30 min depois de o pedido entrar, repetido no dia seguinte (3 no máximo), arquivo no dia a seguir à 3.ª (9h–20h; interruptor nas Configs).
  { nome: "lembretes-do-que-falta", titulo: "Pedir o que falta sozinho: os «Orçamentos novos» incompletos, 9h–20h de Lisboa (interruptor nas Configs)", horario: "7,22,37,52 * * * *", intervaloMin: 15 },
  // 21-11-2026 (d83): o seguimento do cliente que a equipa marcou na Mesa — 3 mensagens à mesma hora, arquivo no 4.º dia (9h–20h; interruptor de emergência nas Configs).
  { nome: "seguimento-do-cliente", titulo: "Seguimento do cliente: as mensagens marcadas na Mesa e o fecho ao 4.º dia (interruptor nas Configs)", horario: "*/15 * * * *", intervaloMin: 15 },
  // 22-11-2026 (d87): os pedidos completos pela Vitória fora das 9h–20h saem às 9h00; os envios a meio passam à equipa (interruptor de emergência nas Configs).
  // 23-11-2026 (d88): a mesma rotina manda também os «Orçamentos novos» completos de todas as origens (10 min de espera, no máximo 5 envios por passagem).
  { nome: "envio-aos-parceiros", titulo: "Envio automático aos parceiros: os «Orçamentos novos» completos de todas as origens e a fila das 9h00 (interruptor nas Configs)", horario: "*/15 * * * *", intervaloMin: 15 },
  // 23-11-2026 (d88): as propostas dos parceiros vão ao cliente sozinhas, assim que chega a 1.ª proposta (9h–20h; interruptor nas Configs, ligado por omissão).
  { nome: "propostas-ao-cliente", titulo: "Propostas ao cliente: o orçamento sai sozinho pela Vitória (interruptor nas Configs)", horario: "2,17,32,47 * * * *", intervaloMin: 15 },
  // 24-11-2026 (d102 (a)): o pedido sem propostas 24 h depois de seguir para os parceiros, ou «sem parceiros na zona» — a Vitória avisa o cliente uma vez (9h–20h).
  { nome: "pedidos-sem-propostas", titulo: "Pedidos sem propostas: a Vitória avisa o cliente uma vez (9h–20h de Lisboa)", horario: "12,27,42,57 * * * *", intervaloMin: 15 },
  // 03-12-2026 (d197): os ensaios do carteiro — escrevem o que fariam (valor único sozinho, …) e não enviam nada.
  { nome: "ensaios-do-carteiro", titulo: "Ensaios do carteiro (d197): o que as automações novas fariam — nada sai para clientes nem parceiros", horario: "7,22,37,52 * * * *", intervaloMin: 15 },
  { nome: "weekly-digest", titulo: "Resumo semanal por email", horario: "0 9 * * 1", intervaloMin: 7 * 24 * 60 },
];

/** A última passagem de uma rotina, como a base a devolve (idades no relógio da base). */
export type UltimaPassagem = {
  rotina: string;
  ok: boolean;
  motivo: string | null;
  /** Há quantos segundos começou. */
  haSegundos: number;
  /** Quanto durou, em segundos — `null` se não acabou. */
  durouS: number | null;
};

export type EstadoDaRotina = {
  rotina: Rotina;
  ultima: UltimaPassagem | null;
  /** Vermelha: falhou na última, ou passou mais de 2× o intervalo sem passar. */
  vermelha: boolean;
  porque: string;
};

/**
 * A REGRA DO VERMELHO. Pura.
 *
 * · a última passagem falhou → vermelha, com o motivo;
 * · a última começou há mais de 2× o intervalo → vermelha («não passa há…»);
 * · nunca passou: só é vermelha se os carimbos já existem há mais de 2× o
 *   intervalo dela (`carimbosHaSegundos`, a idade da passagem mais antiga de
 *   todas). Logo a seguir à publicação o resumo semanal ainda não teve
 *   ocasião de correr, e não é uma avaria.
 */
export function estadoDaRotina(
  rotina: Rotina,
  ultima: UltimaPassagem | null,
  carimbosHaSegundos: number | null,
): EstadoDaRotina {
  const limiteS = 2 * rotina.intervaloMin * 60;
  if (!ultima) {
    const vermelha = carimbosHaSegundos != null && carimbosHaSegundos > limiteS;
    return {
      rotina,
      ultima: null,
      vermelha,
      porque: vermelha ? `não passou desde que as passagens se registam (${haQuantoTempo(carimbosHaSegundos ?? 0)})` : "ainda não passou",
    };
  }
  if (!ultima.ok) {
    return { rotina, ultima, vermelha: true, porque: `falhou: ${ultima.motivo ?? "sem motivo registado"}` };
  }
  if (ultima.haSegundos > limiteS) {
    return { rotina, ultima, vermelha: true, porque: `não passa há ${haQuantoTempo(ultima.haSegundos)}` };
  }
  return { rotina, ultima, vermelha: false, porque: ultima.motivo ? `ok — ${ultima.motivo}` : "ok" };
}

/** O estado de todas, pela ordem da lista. */
export function estadoDasRotinas(
  ultimas: UltimaPassagem[],
  carimbosHaSegundos: number | null,
): EstadoDaRotina[] {
  const porNome = new Map(ultimas.map((u) => [u.rotina, u]));
  return ROTINAS.map((r) => estadoDaRotina(r, porNome.get(r.nome) ?? null, carimbosHaSegundos));
}

/** Quantas estão vermelhas — o número do selo. */
export function contarVermelhas(estados: EstadoDaRotina[]): number {
  return estados.filter((e) => e.vermelha).length;
}

export function haQuantoTempo(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  if (s < 90) return `${s} s`;
  const min = Math.round(s / 60);
  if (min < 90) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} dias`;
}

/* ── A ponte do WhatsApp calada — 01-12-2026 (decisão d33) ───────────────── */

/** A ponte conta como calada passados 5 min sem carimbo (`ponteVistaEm`). */
export const PONTE_CALADA_SEGUNDOS = 5 * 60;
/** Só se vigia entre as 8h (inclusive) e as 23h (exclusive) de Lisboa. */
export const PONTE_JANELA_DE_HORA = 8;
export const PONTE_JANELA_ATE_HORA = 23;
/** A ponte «voltou» quando o carimbo tem menos de 1 min — o que re-arma o email. */
export const PONTE_VOLTOU_SEGUNDOS = 60;

/** Dentro da janela das 8h às 23h de Lisboa? */
export function dentroDaJanelaDaPonte(agora: Date): boolean {
  const { hora } = pecasEmLisboa(agora);
  return hora >= PONTE_JANELA_DE_HORA && hora < PONTE_JANELA_ATE_HORA;
}

/**
 * Avaria da ponte: calada há mais de 5 min DENTRO da janela. Sem carimbo
 * (`null`, nunca veio) não é avaria — não há ponte ainda. Pura.
 */
export function ponteEmAvaria(haSegundos: number | null, agora: Date): boolean {
  return haSegundos != null && haSegundos > PONTE_CALADA_SEGUNDOS && dentroDaJanelaDaPonte(agora);
}

/**
 * A RÉGUA DO AVISO. Um email ao dono por avaria, nunca por WhatsApp:
 *  · avaria e ainda sem aviso nesta avaria → «enviar»;
 *  · a ponte voltou (carimbo com menos de 1 min) e havia aviso → «rearmar»;
 *  · o resto (já avisada, fora da janela, a meio caminho) → «nada».
 */
export function decidirAvisoDaPonte(p: {
  haSegundos: number | null;
  agora: Date;
  jaAvisada: boolean;
}): "enviar" | "rearmar" | "nada" {
  if (ponteEmAvaria(p.haSegundos, p.agora)) return p.jaAvisada ? "nada" : "enviar";
  if (p.jaAvisada && p.haSegundos != null && p.haSegundos <= PONTE_VOLTOU_SEGUNDOS) return "rearmar";
  return "nada";
}
