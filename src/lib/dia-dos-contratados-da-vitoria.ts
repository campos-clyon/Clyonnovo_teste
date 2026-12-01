/**
 * A VITÓRIA TRATA DO DIA DOS CONTRATADOS — d180 (01-12-2026, o dono e o CEO). PURO.
 *
 * *«Nos Contratados, a Vitória tem de mandar mensagem aos clientes com a data
 * atrasada ou sem data, e perguntar-lhes de novo se querem outra data. Nunca
 * falar em cancelar — o objectivo é o trabalho acontecer. Tem de ser esperta:
 * se o cliente já deu a data e só não foi registada, ou o parceiro pôs a data
 * errada, ela corrige e manda mensagem a tranquilizar o cliente.»*
 *
 * Constrói por cima do «trabalho sem dia» (d138, `trabalho-sem-dia.ts`): o
 * aviso e o lembrete ao parceiro continuam como estão; o que muda é o lado do
 * cliente. Três situações de um contratado por fazer:
 *
 *   · SEM DIA (ou só sem a hora): antes de escrever, a Vitória LÊ a conversa
 *     desde a contratação. Um dia e uma hora claros e por vir, ditos pelo
 *     cliente e não contrariados depois, gravam-se no trabalho (o mesmo
 *     caminho da equipa na Agenda: o parceiro é avisado) e o cliente recebe a
 *     confirmação. Sem isso, pede o dia, com gentileza: 1.ª a partir do 1.º
 *     dia depois da contratação, 2.ª dois dias depois, 3.ª três dias depois
 *     (dia 1, 3, 6); um dia depois da 3.ª sem dia marcado, passa à equipa.
 *   · DIA PASSADO sem «Está feito»: no dia seguinte ao marcado (a partir das
 *     11h, depois de o parceiro já ter sido perguntado), pergunta se correu
 *     tudo bem ou se quer outro dia. «Correu bem» → pede ao parceiro que
 *     marque «Está feito» (a Vitória NUNCA dá o trabalho por concluído — d176
 *     mostrou o custo de um concluído errado). Um dia novo → grava-se.
 *   · As respostas do cliente: dia e hora claros → grava e confirma; só o dia
 *     → pergunta a hora; «ainda não sei» → «sem problema» (o ciclo continua);
 *     ambíguo → pede uma vez o dia certo, à segunda passa à equipa; o resto
 *     (perguntas, queixas, «não veio ninguém») → equipa.
 *
 * NUNCA as palavras «cancelar» nem «desistir» (um teste guarda-o). Quem diz
 * que já não quer segue o caminho que já existe (d93: um contratado vai à
 * equipa). Nunca muda um dia que o parceiro marcou entretanto: a gravação só
 * passa se o dia do trabalho ainda for o que estava quando ela leu.
 *
 * Uma mensagem automática por dia e por telefone (a regra comum da d85), só
 * na janela do cliente (d186: 9h–20h de Lisboa, nunca ao domingo — o que cai
 * ao domingo sai na segunda às 9h). Horas sempre de Lisboa.
 */

import { datasDitas, type DataDita } from "./datas-ditas";
import { semAcentos } from "./leitor-da-recolha";
import { diaEmLisboa, instanteDaBase, instanteEmLisboa, pecasEmLisboa, somarDiasAoDia } from "./hora-de-lisboa";
import { eDomingoEmLisboa, naJanelaDoClienteAutomatica } from "./janela-de-contacto";
import { servicoEmPalavras } from "./servico-em-palavras";
import { TELEFONE_DA_CLYON_NACIONAL } from "./telefone-da-clyon";
import { oQueFaltaMarcar, contratadoEm, diasDesde, type FaltaMarcar } from "./trabalho-sem-dia";

type Data = string | Date | null | undefined;
const HORA_MS = 3_600_000;
const DIA_MS = 86_400_000;

/* ── Os prazos ──────────────────────────────────────────────────────────── */

/** A 1.ª pergunta do dia: a partir do 1.º dia depois da contratação (o parceiro teve o dia 0). */
export const DIAS_ATE_A_PRIMEIRA = 1;
/** Dias de Lisboa entre a 1.ª e a 2.ª (dia 1 → dia 3). */
export const DIAS_ATE_A_SEGUNDA = 2;
/** Dias de Lisboa entre a 2.ª e a 3.ª (dia 3 → dia 6). */
export const DIAS_ATE_A_TERCEIRA = 3;
/** Dias depois da 3.ª, sem dia marcado, até passar à equipa. */
export const DIAS_ATE_A_EQUIPA = 1;
/** O dia passado pergunta-se no dia seguinte ao marcado, a partir desta hora de Lisboa (o parceiro foi perguntado na véspera). */
export const HORA_DO_DIA_PASSADO = 11;
/** Um dia marcado há mais do que isto já não leva a pergunta (está na Mesa, com a equipa). */
export const DIAS_NO_MAXIMO_DO_DIA_PASSADO = 10;
/** Um dia dito pelo cliente tem de ficar pelo menos isto à frente (o parceiro tem de o saber a tempo). */
export const HORAS_NO_MINIMO_A_FRENTE = 3;
/** E não mais longe do que isto (um engano no mês). */
export const DIAS_NO_MAXIMO_A_FRENTE = 120;
/** Uma hora fora disto não se grava sem confirmar (é engano ou é madrugada). */
export const HORAS_DE_TRABALHO = Object.freeze({ primeira: 7, ultima: 21 });
/** Durante quanto tempo uma resposta do cliente conta como resposta à Vitória. */
export const DIAS_PARA_RESPONDER = 7;

/* ── A situação de um contratado ────────────────────────────────────────── */

export type Situacao = "sem_dia" | "sem_hora" | "dia_passado";

export type ContratadoParaAVitoria = {
  negociacaoId: number;
  pedidoId: number;
  dataCombinada: Data;
  contratadaEm?: Data;
  atribuidaEm?: Data;
  criadaEm?: Data;
  /** Já tem «Está feito» (ou confirmado, ou pago). */
  feito?: boolean;
};

/**
 * EM QUE SITUAÇÃO ESTÁ? «sem_dia», «sem_hora» (o dia sem a hora: meia-noite
 * de Lisboa) ou «dia_passado» (o dia marcado já passou — dias de calendário de
 * Lisboa, ontem ou antes — sem «Está feito»). null = tem dia e hora por vir.
 */
export function situacaoDoContratado(t: ContratadoParaAVitoria, agora: Date): Situacao | null {
  if (t.feito) return null;
  const marcado = instanteDaBase(t.dataCombinada ?? null);
  if (marcado && diaEmLisboa(marcado) < diaEmLisboa(agora)) return "dia_passado";
  const falta: FaltaMarcar | null = oQueFaltaMarcar(t.dataCombinada);
  if (falta === "dia") return "sem_dia";
  if (falta === "hora") return "sem_hora";
  return null;
}

/** A chave da situação, por negociação: o «sem dia» é um; cada dia passado é o seu (um reagendado que volta a passar pergunta outra vez). */
export function chaveDaSituacao(s: Situacao, dataCombinada: Data): string {
  if (s !== "dia_passado") return "sem_dia";
  const d = instanteDaBase(dataCombinada ?? null);
  return d ? `passado:${d.toISOString().slice(0, 16)}` : "passado";
}

/* ── Ler o dia que o cliente diz ────────────────────────────────────────── */

export type DiaDito =
  | { tipo: "dia_e_hora"; em: Date; dia: string; hora: string }
  | { tipo: "so_dia"; dia: string }
  | { tipo: "so_hora"; hora: number; minuto: number }
  | { tipo: "ainda_nao_sabe" }
  | { tipo: "passado" }
  | { tipo: "ambiguo"; porque: string }
  | { tipo: "nada" };

const plano = (t: string) => semAcentos(String(t ?? "")).replace(/\s+/g, " ").trim();

/** «para a semana», «um dia destes», «no início do mês» — quando, mas sem dia. */
const SEM_DIA_CERTO =
  /\b(para a semana|pra semana|proxima semana|semana que vem|na outra semana|fim de semana|fim-de-semana|mes que vem|proximo mes|inicio do mes|fim do mes|um dia destes|qualquer dia|quando der|quando puder|o mais rapido|o quanto antes|brevemente|em breve|logo que possivel|depois do natal|depois das festas|no ano novo|em janeiro)\b/;
/** «ainda não sei», «depois digo» — não tem o dia, e di-lo. */
const AINDA_NAO_SABE =
  /\b(ainda nao sei|nao sei ainda|ainda nao tenho|ainda nao (?:decidi|combinei|defini|vi)|depois (?:digo|aviso|falo|confirmo|combino|marco)|mais tarde (?:digo|aviso|confirmo)|vou ver e (?:digo|aviso|confirmo)|logo (?:digo|aviso|se ve)|aviso depois|digo depois|confirmo depois|ainda estou a ver|estou a ver (?:o dia|a data|quando))\b/;
/** «não posso sábado», «sexta não dá» — a negação perto de um dia. */
const NEGA_UM_DIA = /\b(nao (?:posso|da|consigo|vai dar|estou|estarei|vou estar|pode ser)|nao dara|impossivel)\b/;

/**
 * A HORA NUMA FRASE. Só com marca — «às 10», «10h», «10:30», «pelas 9h» —
 * nunca um número solto (que é uma quantidade ou um andar). Com «depois das»,
 * «antes das», «até às», «a partir das», «entre … e …», ou «das 9 às 11», a
 * hora é vaga: `vaga: true`. «meio-dia» é 12:00.
 */
export function horaNaFrase(texto: string): { hora: number; minuto: number; vaga: boolean } | null {
  const t = plano(texto).replace(/\bmeio[- ]dia(?: e meia)?\b/g, (m) => (/meia$/.test(m) ? "as 12h30" : "as 12h"));
  const vaga = /\b(depois das?|antes das?|ate as?|a partir das?|entre as?|por volta das?|cerca das?|mais ou menos)\s+\d/.test(t) || /\bdas \d{1,2}(?:[:h]\d{0,2})?\s*(?:h\s*)?(?:as|-|a)\s*\d/.test(t);
  // «às 10», «as 10h30», «pelas 9», «10h», «10:30», «10h30», «10 horas».
  const m =
    t.match(/\b(?:as|pelas)\s+(\d{1,2})(?:\s*(?:h|:)\s*(\d{2})?|\s*horas?)?(?![\d/.-])/) ??
    t.match(/(?<![\d/.:-])(\d{1,2})\s*(?:h|:)\s*(\d{2})?(?!\d)(?!\s*(?:m3|kg|metros?))/) ??
    t.match(/(?<![\d/.:-])(\d{1,2})\s+horas?\b/);
  if (!m) return null;
  const hora = Number(m[1]);
  const minuto = Number(m[2] ?? 0);
  if (!Number.isInteger(hora) || hora < 0 || hora > 23 || minuto < 0 || minuto > 59) return null;
  // «às 10» sem h nem dois pontos só conta se o número parece uma hora (7–21), e não «a 3 pessoas».
  const comMarca = /h|:|hora/.test(m[0]);
  if (!comMarca && !/^(?:as|pelas)\s/.test(m[0])) return null;
  return { hora, minuto, vaga };
}

/**
 * O DIA QUE O CLIENTE DISSE NESTA MENSAGEM. A leitura é estrita de propósito:
 * só um dia (não «sexta ou sábado»), dito como preferência (não «até sexta»),
 * sem negação, e — para gravar — com uma hora certa, pelo menos
 * `HORAS_NO_MINIMO_A_FRENTE` à frente e dentro das horas de trabalho. Tudo o
 * resto pergunta-se (ou passa à equipa), nunca se adivinha.
 */
export function lerODiaDoCliente(texto: string | null | undefined, agora: Date): DiaDito {
  const t = plano(String(texto ?? ""));
  if (!t) return { tipo: "nada" };
  if (AINDA_NAO_SABE.test(t)) return { tipo: "ainda_nao_sabe" };
  const datas: DataDita[] = datasDitas(String(texto ?? ""), agora);
  const hora = horaNaFrase(t);
  if (datas.length === 0) {
    if (SEM_DIA_CERTO.test(t)) return { tipo: "ambiguo", porque: "sem dia certo" };
    if (/\bontem\b|\banteontem\b/.test(t)) return { tipo: "passado" };
    if (hora && !hora.vaga) return { tipo: "so_hora", hora: hora.hora, minuto: hora.minuto };
    if (hora?.vaga || /\b(de manha|a tarde|ao fim do dia|a noite)\b/.test(t)) return { tipo: "ambiguo", porque: "só a parte do dia" };
    return { tipo: "nada" };
  }
  if (datas.length > 1) return { tipo: "ambiguo", porque: "mais do que um dia" };
  const d = datas[0];
  if (d.papel === "limite") return { tipo: "ambiguo", porque: "um prazo, não um dia" };
  if (NEGA_UM_DIA.test(t)) return { tipo: "ambiguo", porque: "um dia negado" };
  if (SEM_DIA_CERTO.test(t) && d.tipo === "semana") return { tipo: "ambiguo", porque: "sem dia certo" };
  const hoje = diaEmLisboa(agora);
  if (d.dia < hoje) return { tipo: "passado" };
  if (d.dia > somarDiasAoDia(hoje, DIAS_NO_MAXIMO_A_FRENTE)) return { tipo: "ambiguo", porque: "longe demais" };
  if (!hora) return { tipo: "so_dia", dia: d.dia };
  if (hora.vaga) return { tipo: "ambiguo", porque: "hora vaga" };
  return comADataEAHora(d.dia, hora.hora, hora.minuto, agora);
}

/** O dia e a hora juntos, com as guardas de gravar. */
export function comADataEAHora(dia: string, hora: number, minuto: number, agora: Date): DiaDito {
  if (hora < HORAS_DE_TRABALHO.primeira || hora > HORAS_DE_TRABALHO.ultima) return { tipo: "ambiguo", porque: "hora fora das horas de trabalho" };
  const hh = `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;
  const em = instanteEmLisboa(`${dia}T${hh}`);
  if (!em) return { tipo: "ambiguo", porque: "data inválida" };
  if (em.getTime() < agora.getTime()) return { tipo: "passado" };
  if (em.getTime() - agora.getTime() < HORAS_NO_MINIMO_A_FRENTE * HORA_MS) return { tipo: "ambiguo", porque: "muito em cima" };
  return { tipo: "dia_e_hora", em, dia, hora: hh };
}

/* ── «Correu bem» ───────────────────────────────────────────────────────── */

/** O cliente diz que o trabalho já foi feito / correu bem. Com uma negação, não. */
export function correuBem(texto: string | null | undefined): boolean {
  const t = plano(String(texto ?? ""));
  if (!t) return false;
  if (/\b(nao|nunca|ninguem|ainda nao|falta|faltou|faltam)\b/.test(t)) return false;
  return /\b(correu (?:tudo )?(?:bem|otimo|optimo|muito bem|perfeito|5 estrelas|impecavel)|(?:ja )?(?:foi|esta|ficou) (?:tudo )?(?:feito|tratado|resolvido|levado|recolhido|concluido)|ja (?:vieram|veio|levaram|recolheram|fizeram|fez|tiraram|esvaziaram|trataram)|tudo (?:certo|ok|okay|otimo|perfeito|correu bem)|sim,? (?:correu|foi|ficou))\b/.test(t);
}

/* ── O que fazer na passagem ────────────────────────────────────────────── */

/** O que já se fez a este contratado (a linha de `vitoriaDiaDosContratados`). */
export type EstadoDaVitoria = {
  tentativa1Em?: Data;
  tentativa2Em?: Data;
  tentativa3Em?: Data;
  passadoEm?: Data;
  equipaEm?: Data;
  diaGravadoEm?: Data;
  paradoEm?: Data;
  /** A equipa carregou em «Mandar já»: a próxima sai sem esperar pelo prazo. */
  mandarJaEm?: Data;
  /** A última vez que o cliente respondeu a uma mensagem desta rotina. */
  respondidoEm?: Data;
};

export type AccaoDaPassagem =
  | { tipo: "pedir"; tentativa: 1 | 2 | 3 }
  | { tipo: "dia_passado" }
  | { tipo: "equipa"; motivo: string }
  | { tipo: "nada"; porque: string };

const dataDe = (v: Data) => instanteDaBase(v ?? null);
/** d186: ao cliente, das 9h às 20h e nunca ao domingo (sai na segunda às 9h). */
const foraDaJanela = (agora: Date) => (eDomingoEmLisboa(agora) ? "domingo: ao cliente só de segunda a sábado (sai na segunda às 9h)" : "fora da janela de contacto");
const diasDeLisboaEntre = (a: Date, b: Date) => diasDesde(a, b);

/**
 * A DECISÃO DE UMA PASSAGEM para um contratado, sem a leitura da conversa
 * (essa vem antes, e pode gravar o dia sem perguntar nada). Pura: a janela,
 * os prazos, o «parar» e o «mandar já» da equipa.
 */
export function oQueFazerNaPassagem(
  t: ContratadoParaAVitoria,
  e: EstadoDaVitoria | null | undefined,
  agora: Date,
  /** `ignorarAHora`: o ensaio da Mesa diz o passo seguinte mesmo fora de horas (sai quando a janela abrir). */
  extra: { clientePedidoPeloParceiro?: boolean; ignorarAHora?: boolean } = {},
): AccaoDaPassagem {
  const s = situacaoDoContratado(t, agora);
  if (!s) return { tipo: "nada", porque: "tem dia e hora por vir" };
  const et = e ?? {};
  if (dataDe(et.paradoEm)) return { tipo: "nada", porque: "parado pela equipa" };
  if (dataDe(et.equipaEm)) return { tipo: "nada", porque: "já está com a equipa" };
  const mandarJa = dataDe(et.mandarJaEm) != null;

  if (s === "dia_passado") {
    if (dataDe(et.passadoEm)) return { tipo: "nada", porque: "já perguntou se correu bem" };
    const marcado = dataDe(t.dataCombinada) as Date;
    const dias = diasDeLisboaEntre(marcado, agora);
    if (dias > DIAS_NO_MAXIMO_DO_DIA_PASSADO && !mandarJa) return { tipo: "nada", porque: `o dia passou há ${dias} dias (fica com a equipa)` };
    // As 11h são do dia a seguir ao marcado (o parceiro teve a manhã); se esse dia foi domingo, sai na segunda às 9h.
    if (!extra.ignorarAHora && !mandarJa && dias <= 1 && pecasEmLisboa(agora).hora < HORA_DO_DIA_PASSADO) return { tipo: "nada", porque: `pergunta a partir das ${HORA_DO_DIA_PASSADO}h` };
    if (!extra.ignorarAHora && !naJanelaDoClienteAutomatica(agora)) return { tipo: "nada", porque: foraDaJanela(agora) };
    return { tipo: "dia_passado" };
  }

  // Sem dia (ou sem a hora).
  const desde = contratadoEm(t) ?? agora;
  const dias = diasDeLisboaEntre(desde, agora);
  const t1 = dataDe(et.tentativa1Em);
  const t2 = dataDe(et.tentativa2Em);
  const t3 = dataDe(et.tentativa3Em);
  if (t3) {
    if (diasDeLisboaEntre(t3, agora) >= DIAS_ATE_A_EQUIPA) {
      return { tipo: "equipa", motivo: `A Vitória pediu o dia 3 vezes e o trabalho #${t.pedidoId} continua sem dia — falar com o cliente` };
    }
    return { tipo: "nada", porque: "à espera da resposta à 3.ª" };
  }
  if (!extra.ignorarAHora && !naJanelaDoClienteAutomatica(agora)) return { tipo: "nada", porque: foraDaJanela(agora) };
  const hoje = diaEmLisboa(agora);
  const ultima = t2 ?? t1;
  if (ultima && diaEmLisboa(ultima) === hoje) return { tipo: "nada", porque: "já escreveu hoje" };
  if (!t1) {
    if (mandarJa || extra.clientePedidoPeloParceiro || dias >= DIAS_ATE_A_PRIMEIRA) return { tipo: "pedir", tentativa: 1 };
    return { tipo: "nada", porque: "o parceiro ainda tem o dia da contratação" };
  }
  if (!t2) {
    if (mandarJa || diasDeLisboaEntre(t1, agora) >= DIAS_ATE_A_SEGUNDA) return { tipo: "pedir", tentativa: 2 };
    return { tipo: "nada", porque: "à espera da resposta à 1.ª" };
  }
  if (mandarJa || diasDeLisboaEntre(t2, agora) >= DIAS_ATE_A_TERCEIRA) return { tipo: "pedir", tentativa: 3 };
  return { tipo: "nada", porque: "à espera da resposta à 2.ª" };
}

/* ── Ler a conversa antes de escrever ───────────────────────────────────── */

export type MensagemDaConversa = { direccao: string; texto: string; em: Date };

export type DiaNaConversa =
  | { tipo: "claro"; em: Date; dito: string; ditoEm: Date; porQuem: "cliente" | "equipa" }
  | { tipo: "nada" };

/** «fica marcada para», «ficou agendado para», «Marcado:» — uma mensagem nossa a anunciar o dia. */
const ANUNCIA_O_DIA = /\b(?:fica|ficou|esta|estao|ficam) (?:entao )?(?:marcad|agendad)[oa]s?\b|\b(?:marcad|agendad)[oa]s? para\b|^marcado:/;

/**
 * O DIA QUE NÓS ANUNCIÁMOS AO CLIENTE (a equipa à mão, ou a Vitória): a frase
 * que diz «fica marcada para quarta-feira, 9 de dezembro, às 09:00». Lida só
 * nessa frase (o resto da mensagem pode falar de prazos e preços). O caso do
 * #694, 01-12-2026: a equipa marcou-o com o cliente na conversa e ninguém o
 * pôs na Agenda.
 */
export function diaAnunciadoPorNos(texto: string, em: Date): DiaDito {
  const frases = String(texto ?? "").split(/(?<=[.!?])\s+|\n+/);
  for (const f of frases) {
    if (!ANUNCIA_O_DIA.test(plano(f))) continue;
    const lido = lerODiaDoCliente(f, em);
    if (lido.tipo !== "nada") return lido;
  }
  return { tipo: "nada" };
}

/**
 * O DIA QUE JÁ FICOU DITO NA CONVERSA E NINGUÉM GRAVOU. Lê o fio desde
 * `desde` (a contratação, ou a última mudança do dia, a que for mais
 * recente): as mensagens do cliente que dão um dia, e as nossas que o
 * anunciam («fica marcada para…»). A ÚLTIMA manda. Só serve se for clara (um
 * dia e uma hora certos, por vir) e se nada a contraria depois — nenhuma
 * mensagem nossa a falar de outro dia, e nenhuma dele a dizer outra coisa
 * sobre o dia. Na dúvida, nada: pergunta-se.
 */
export function diaNaConversa(mensagens: readonly MensagemDaConversa[], desde: Date, agora: Date): DiaNaConversa {
  // As nossas contam desde 24 h antes: a equipa anuncia o dia ao cliente e só depois carrega em «Escolher».
  const desdeAsNossas = desde.getTime() - 24 * HORA_MS;
  const depois = mensagens
    .filter((m) => m.em.getTime() >= (m.direccao === "in" ? desde.getTime() : desdeAsNossas))
    .sort((a, b) => a.em.getTime() - b.em.getTime());
  let escolhida: { m: MensagemDaConversa; d: DiaDito; i: number } | null = null;
  for (const [i, m] of depois.entries()) {
    const lido = m.direccao === "in" ? lerODiaDoCliente(m.texto, m.em) : diaAnunciadoPorNos(m.texto, m.em);
    if (lido.tipo === "nada") continue;
    escolhida = { m, d: lido, i };
  }
  if (!escolhida || escolhida.d.tipo !== "dia_e_hora") return { tipo: "nada" };
  // Relida HOJE: «sábado» dito na quinta é o sábado dessa semana, que pode já ter passado.
  const em = escolhida.d.em;
  const diaDito = escolhida.d.dia;
  if (em.getTime() - agora.getTime() < HORAS_NO_MINIMO_A_FRENTE * HORA_MS) return { tipo: "nada" };
  // Depois dela: nenhuma mensagem nossa com outro dia, e nada dele que mexa no dia.
  for (const m of depois.slice(escolhida.i + 1)) {
    if (m.direccao === "out") {
      const outras = datasDitas(m.texto, m.em).filter((x) => x.dia !== diaDito);
      if (outras.length > 0) return { tipo: "nada" };
    } else if (NEGA_UM_DIA.test(plano(m.texto)) || AINDA_NAO_SABE.test(plano(m.texto))) {
      return { tipo: "nada" };
    }
  }
  return { tipo: "claro", em, dito: escolhida.m.texto.slice(0, 200), ditoEm: escolhida.m.em, porQuem: escolhida.m.direccao === "in" ? "cliente" : "equipa" };
}

/* ── A resposta do cliente ──────────────────────────────────────────────── */

export type RespostaAVitoria =
  | { tipo: "silencio" }
  | { tipo: "gravar"; em: Date }
  | { tipo: "pedir_hora"; dia: string }
  | { tipo: "esclarecer" }
  | { tipo: "sem_problema" }
  | { tipo: "dia_ja_passou" }
  | { tipo: "correu_bem" }
  | { tipo: "equipa"; motivo: string };

/** O que a Vitória sabe da conversa quando o cliente responde. */
export type ContextoDaResposta = {
  pedidoId: number;
  situacao: Situacao;
  /** O dia que ele já disse, à espera da hora («Sábado fica anotado. A que horas?»). */
  diaPendente?: string | null;
  /** O dia do trabalho, quando só falta a hora. */
  diaDoTrabalho?: string | null;
  /** Já pediu uma vez «o dia e a hora certos»: à segunda dúvida, equipa. */
  jaEsclareceu?: boolean;
};

const OBRIGADO =
  /^(ok|okay|okey|oki|obrigad[oa]s?|obg|brigad[oa]|muito|mt|mto|certo|combinado|perfeito|otimo|optimo|beleza|sim|esta|ta|bem|fica|entao|de|nada|recebido|visto|boa|top|joia|show|bom|dia|tarde|noite)$/;

/** «ok», «obrigada!», «👍» — um obrigado, que não pede resposta. */
export function soAgradece(texto: string): boolean {
  const limpo = plano(texto)
    .replace(/[\p{Extended_Pictographic}\p{Cf}]/gu, " ")
    .replace(/[.,;:!]+/g, " ")
    .trim();
  if (!limpo) return true;
  if (limpo.length > 40 || limpo.includes("?")) return false;
  return limpo.split(/\s+/).every((p) => OBRIGADO.test(p));
}

/**
 * A RESPOSTA DELE, LIDA. Pura. O dia e a hora gravam; só o dia pede a hora;
 * só a hora junta-se ao dia que já se sabe; «ainda não sei» é um «sem
 * problema»; o ambíguo pede uma vez, e à segunda vai à equipa; o resto vai à
 * equipa com o que ele escreveu no motivo (o cartão da conversa).
 */
export function respostaDoCliente(texto: string, ctx: ContextoDaResposta, agora: Date): RespostaAVitoria {
  if (soAgradece(texto)) {
    // «Correu tudo bem?» — «Sim!»: no dia passado, o sim é a resposta.
    if (ctx.situacao === "dia_passado" && /\b(sim|yes|claro|bem|certo|perfeito|otimo|optimo)\b/.test(plano(texto))) return { tipo: "correu_bem" };
    return { tipo: "silencio" };
  }
  const p = ctx.pedidoId;
  const curto = texto.replace(/\s+/g, " ").trim().slice(0, 120);
  const dito = lerODiaDoCliente(texto, agora);
  if (ctx.situacao === "dia_passado" && dito.tipo !== "dia_e_hora" && dito.tipo !== "so_dia" && correuBem(texto)) {
    return { tipo: "correu_bem" };
  }
  switch (dito.tipo) {
    case "dia_e_hora":
      return { tipo: "gravar", em: dito.em };
    case "so_dia":
      return { tipo: "pedir_hora", dia: dito.dia };
    case "so_hora": {
      const dia = ctx.diaPendente ?? (ctx.situacao === "sem_hora" ? ctx.diaDoTrabalho : null);
      if (!dia) return ctx.jaEsclareceu ? { tipo: "equipa", motivo: `Pedido #${p}: deu a hora mas não o dia («${curto}») — combinar o dia` } : { tipo: "esclarecer" };
      const junto = comADataEAHora(dia, dito.hora, dito.minuto, agora);
      if (junto.tipo === "dia_e_hora") return { tipo: "gravar", em: junto.em };
      if (junto.tipo === "passado") return { tipo: "dia_ja_passou" };
      return ctx.jaEsclareceu ? { tipo: "equipa", motivo: `Pedido #${p}: o dia não ficou claro («${curto}») — combinar o dia` } : { tipo: "esclarecer" };
    }
    case "ainda_nao_sabe":
      return { tipo: "sem_problema" };
    case "passado":
      return ctx.jaEsclareceu ? { tipo: "equipa", motivo: `Pedido #${p}: o dia não ficou claro («${curto}») — combinar o dia` } : { tipo: "dia_ja_passou" };
    case "ambiguo":
      if (dito.porque === "muito em cima") return { tipo: "equipa", motivo: `Pedido #${p}: o cliente quer o trabalho muito em cima («${curto}») — combinar com o parceiro já` };
      return ctx.jaEsclareceu ? { tipo: "equipa", motivo: `Pedido #${p}: o dia não ficou claro («${curto}») — combinar o dia` } : { tipo: "esclarecer" };
    default:
      return {
        tipo: "equipa",
        motivo:
          ctx.situacao === "dia_passado"
            ? `Pedido #${p}: respondeu à pergunta do dia passado («${curto}») — ver com o cliente e o parceiro`
            : `Pedido #${p}: respondeu ao pedido do dia («${curto}») — responder`,
      };
  }
}

/* ── Os textos ──────────────────────────────────────────────────────────── */

const DIAS_DA_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** «sábado, 5/12» — o dia de Lisboa. */
export function diaPorExtenso(d: Date): string {
  const p = pecasEmLisboa(d);
  return `${DIAS_DA_SEMANA[p.diaDaSemana]}, ${p.dia}/${p.mes}`;
}

/** «sábado, 5/12» a partir de «AAAA-MM-DD». */
export function diaPorExtensoDoDia(dia: string): string {
  const em = instanteEmLisboa(`${dia}T12:00`) as Date;
  return diaPorExtenso(em);
}

/** «10:00» em Lisboa, ou null à meia-noite (um dia sem hora). */
export function horaPorExtenso(d: Date): string | null {
  const p = pecasEmLisboa(d);
  if (p.hora === 0 && p.minuto === 0) return null;
  return `${String(p.hora).padStart(2, "0")}:${String(p.minuto).padStart(2, "0")}`;
}

/** «sábado, 5/12, às 10:00» (ou só o dia, sem hora). */
export function quandoPorExtenso(d: Date): string {
  const h = horaPorExtenso(d);
  return h ? `${diaPorExtenso(d)}, às ${h}` : diaPorExtenso(d);
}

/** O primeiro nome, ou null (um nome de teste, vazio ou estranho não se diz). */
export function primeiroNome(nome: string | null | undefined): string | null {
  const p = String(nome ?? "").trim().split(/\s+/)[0] ?? "";
  if (!p || /[!?.@\d]/.test(p) || p.length > 30 || p.length < 2) return null;
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

/** O que a mensagem precisa de saber do trabalho. */
export type QuemNoTexto = { pedidoId: number; servico: string | null; parceiro: string | null; cliente: string | null };

const ola = (q: QuemNoTexto) => {
  const n = primeiroNome(q.cliente);
  return n ? `Olá, ${n}!` : "Olá!";
};
const comNome = (q: QuemNoTexto, depois: string) => {
  const n = primeiroNome(q.cliente);
  return n ? `${depois}, ${n}` : depois;
};
const servico = (q: QuemNoTexto) => (q.servico && q.servico !== "outro" ? ` (${servicoEmPalavras(q.servico)})` : "");
/*
 * O PARCEIRO NA FRASE, com a contracção certa (d180 v2, 01-12-2026): a
 * primeira versão escrevia `a ${«o parceiro X»}` e `de ${…}` — saiu «pedir a o
 * parceiro» e «agenda de o parceiro». Cada preposição tem a sua função.
 * O nome perde o ponto final («… Lda.»): a frase põe o seu, sem «Lda..».
 */
const nomeDoParceiro = (q: QuemNoTexto) =>
  String(q.parceiro ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*\.+$/, "");
/** «o parceiro X» (ou só «o parceiro»). */
export const oParceiro = (q: QuemNoTexto) => {
  const p = nomeDoParceiro(q);
  return p ? `o parceiro ${p}` : "o parceiro";
};
/** «ao parceiro X». */
export const aoParceiro = (q: QuemNoTexto) => {
  const p = nomeDoParceiro(q);
  return p ? `ao parceiro ${p}` : "ao parceiro";
};
/** «do parceiro X». */
export const doParceiro = (q: QuemNoTexto) => {
  const p = nomeDoParceiro(q);
  return p ? `do parceiro ${p}` : "do parceiro";
};
/** «com o parceiro X». */
export const comOParceiro = (q: QuemNoTexto) => `com ${oParceiro(q)}`;

/** A apresentação, na primeira mensagem que ela começa (d85: nunca se faz passar por uma pessoa). */
export const APRESENTACAO = "Aqui é a Vitória, a assistente automática da CLYON.";

/*
 * d180 v2: ela grava o dia e avisa o parceiro, mas não o pode prometer por ele
 * — «eu confirmo com o parceiro», nunca «eu marco». E sem escassez a fingir
 * («guardar o seu lugar na agenda»): o trabalho já é dele; a 2.ª só diz o que
 * falta, com gentileza.
 */

/** As três mensagens que pedem o dia. */
export function textoDoPedidoDoDia(tentativa: 1 | 2 | 3, q: QuemNoTexto, falta: "dia" | "hora" = "dia", diaDoTrabalho: Date | null = null): string {
  const id = q.pedidoId;
  if (falta === "hora" && diaDoTrabalho) {
    const dia = diaPorExtenso(diaDoTrabalho);
    if (tentativa === 1) return `${ola(q)} ${APRESENTACAO} O seu pedido #${id}${servico(q)} está marcado ${comOParceiro(q)} para ${dia}. Só falta a hora. A que horas lhe dá mais jeito? Diga-me e eu confirmo com o parceiro.`;
    if (tentativa === 2) return `${ola(q)} Ainda não tenho a hora do seu pedido #${id} ${comOParceiro(q)}, para ${dia}. Diga-me só a hora que prefere. Basta algo como «às 10h».`;
    return `${ola(q)} Continuo com o pedido #${id}${servico(q)} reservado para si, para ${dia}. Assim que me disser a hora, confirmo ${comOParceiro(q)}. Se for mais fácil, pode também ligar-nos: ${TELEFONE_DA_CLYON_NACIONAL}.`;
  }
  if (tentativa === 1) return `${ola(q)} ${APRESENTACAO} O seu pedido #${id}${servico(q)} está reservado ${comOParceiro(q)}. Só falta escolher o dia. Que dia e hora lhe dão mais jeito? Pode ser esta semana ou mais à frente: diga-me e eu confirmo com o parceiro.`;
  if (tentativa === 2) return `${ola(q)} Ainda não tenho o dia do seu pedido #${id} ${comOParceiro(q)}. Diga-me só o dia e a hora que prefere. Basta algo como «sábado às 10h».`;
  return `${ola(q)} Continuo com o pedido #${id}${servico(q)} reservado para si. Assim que me disser o dia e a hora, confirmo ${comOParceiro(q)}. Se for mais fácil, pode também ligar-nos: ${TELEFONE_DA_CLYON_NACIONAL}.`;
}

/** A pergunta do dia passado. */
export function textoDoDiaPassado(q: QuemNoTexto, marcado: Date): string {
  return `${ola(q)} ${APRESENTACAO} O pedido #${q.pedidoId}${servico(q)} estava marcado para ${quandoPorExtenso(marcado)}. Correu tudo bem? Se o dia não deu jeito, diga-me o novo dia e hora e eu confirmo com o parceiro.`;
}

/** A frase do lembrete que já existe (d159: 2 h antes, ou na véspera às 20h). */
export const FRASE_DO_LEMBRETE = "Perto da data, envio-lhe um lembrete.";

/** O dia fica gravado e o parceiro avisado — mas pode não poder (d180 v2). */
export const SE_O_PARCEIRO_NAO_PUDER = "Se o parceiro não puder nesse dia, falamos consigo.";

/** A confirmação, depois de gravar o dia que ele disse agora. */
export function textoDaConfirmacao(q: QuemNoTexto, em: Date): string {
  return `${comNome(q, "Obrigada")}! O pedido #${q.pedidoId} ficou marcado para ${quandoPorExtenso(em)}, e ${oParceiro(q)} já foi avisado. ${SE_O_PARCEIRO_NAO_PUDER} ${FRASE_DO_LEMBRETE}`;
}

/** A confirmação de um dia que ele já tinha dito e ninguém gravou (a Vitória escreve primeiro). */
export function textoDaConfirmacaoDaConversa(q: QuemNoTexto, em: Date): string {
  return `${ola(q)} ${APRESENTACAO} O pedido #${q.pedidoId}${servico(q)} ficou marcado para ${quandoPorExtenso(em)}, como ficou combinado, e ${oParceiro(q)} já foi avisado. ${SE_O_PARCEIRO_NAO_PUDER} ${FRASE_DO_LEMBRETE}`;
}

/** Só o dia: pergunta a hora. */
export function textoDaHora(q: QuemNoTexto, dia: string): string {
  const d = diaPorExtensoDoDia(dia);
  return `${comNome(q, "Obrigada")}! ${d.charAt(0).toUpperCase()}${d.slice(1)} fica anotado. A que horas lhe dá mais jeito? Por exemplo, «às 10h».`;
}

/** Ambíguo: pede o dia certo, uma vez. */
export function textoDoEsclarecimento(q: QuemNoTexto): string {
  return `${comNome(q, "Obrigada")}! Para confirmar sem enganos com o parceiro, diga-me o dia e a hora certos, por exemplo «terça, 8/12, às 10h».`;
}

/** O dia que ele disse já passou. */
export function textoDoDiaQueJaPassou(q: QuemNoTexto): string {
  return `${comNome(q, "Peço desculpa")}, mas esse dia já passou. Que outro dia e hora lhe dão jeito?`;
}

/** «Ainda não sei» — sem pressa (o ciclo continua). */
export function textoSemProblema(q: QuemNoTexto): string {
  return `${comNome(q, "Sem problema")}! Quando souber o dia, é só dizer-me por aqui e eu confirmo com o parceiro.`;
}

/** «Correu bem» — e o parceiro é que dá o trabalho por concluído. */
export function textoDoCorreuBem(q: QuemNoTexto): string {
  return `${comNome(q, "Que bom")}! Obrigada por nos dizer. Vou pedir ${aoParceiro(q)} que dê o trabalho por concluído na plataforma.`;
}

/** Ao parceiro, quando o cliente diz que correu bem. */
export function textoAoParceiroDoCorreuBem(pedidoId: number): string {
  return `CLYON · O cliente do pedido #${pedidoId} diz que o trabalho correu bem. Marque «Está feito» na app, com as fotografias.`;
}

/**
 * AS MENSAGENS DESTA ROTINA, RECONHECIDAS — para saber que a resposta do
 * cliente é a ela. Pelas frases que só ela diz (o fio guarda o texto em
 * português, mesmo quando saiu traduzido), e o pedido pelo «#N». Também a
 * pergunta da d138 quando o parceiro não consegue contactar o cliente.
 */
const MARCAS_DAS_MENSAGENS = [
  "Só falta escolher o dia",
  "Só falta a hora",
  // d180 v2: a 2.ª tentativa, sem a escassez («Para guardar o seu lugar na agenda», a de antes, fica para as que já saíram).
  "Ainda não tenho o dia do seu pedido",
  "Ainda não tenho a hora do seu pedido",
  "Para guardar o seu lugar na agenda",
  "reservado para si",
  "Correu tudo bem? Se o dia não deu jeito",
  "fica anotado. A que horas lhe dá mais jeito",
  "Para confirmar sem enganos com o parceiro",
  "Para marcar sem enganos com o parceiro",
  "mas esse dia já passou",
  "Quando souber o dia, é só dizer-me",
  "ainda não conseguiu falar consigo para combinar o dia",
];

/** O pedido de uma mensagem desta rotina (que espera resposta), ou null. */
export function pedidoDaMensagemDoDia(texto: string | null | undefined): number | null {
  const t = String(texto ?? "").replace(/[«»"]/g, "");
  if (!MARCAS_DAS_MENSAGENS.some((m) => t.includes(m.replace(/[«»"]/g, "")))) return null;
  const m = t.match(/pedido #(\d{1,9})/);
  return m ? Number(m[1]) : null;
}

/** As que pedem a hora (o dia já foi dito): o dia fica em `diaPendente`. */
export function pedeAHora(texto: string | null | undefined): boolean {
  return String(texto ?? "").includes("fica anotado. A que horas lhe dá mais jeito");
}

/* ── A linha na Mesa ────────────────────────────────────────────────────── */

const ddmm = (v: Data) => {
  const d = dataDe(v);
  if (!d) return "";
  const p = pecasEmLisboa(d);
  return `${String(p.dia).padStart(2, "0")}/${String(p.mes).padStart(2, "0")}`;
};

/** O que a Vitória fez a este contratado, numa linha («Vitória pediu o dia a 02/12 · 2.ª a 04/12»). Vazio se nada. */
export function linhaNaMesa(e: EstadoDaVitoria & { diaGravado?: Data }): string {
  const partes: string[] = [];
  if (dataDe(e.tentativa1Em)) partes.push(`Vitória pediu o dia a ${ddmm(e.tentativa1Em)}`);
  if (dataDe(e.tentativa2Em)) partes.push(`2.ª a ${ddmm(e.tentativa2Em)}`);
  if (dataDe(e.tentativa3Em)) partes.push(`3.ª a ${ddmm(e.tentativa3Em)}`);
  if (dataDe(e.passadoEm)) partes.push(`Vitória perguntou se correu bem a ${ddmm(e.passadoEm)}`);
  if (dataDe(e.respondidoEm)) partes.push(`o cliente respondeu a ${ddmm(e.respondidoEm)}`);
  if (dataDe(e.diaGravadoEm)) {
    const g = dataDe(e.diaGravado);
    partes.push(`Dia marcado pela Vitória a ${ddmm(e.diaGravadoEm)}${g ? ` (${quandoPorExtenso(g)})` : ""}`);
  }
  if (dataDe(e.equipaEm)) partes.push(`passou à equipa a ${ddmm(e.equipaEm)}`);
  if (dataDe(e.paradoEm)) partes.push(`parado pela equipa a ${ddmm(e.paradoEm)}`);
  return partes.join(" · ");
}

/** Horas desde uma data (para os prazos das respostas). */
export function horasDesde(v: Data, agora: Date): number | null {
  const d = dataDe(v);
  return d ? (agora.getTime() - d.getTime()) / HORA_MS : null;
}

/** Ainda conta como resposta? A última mensagem desta rotina saiu há menos de `DIAS_PARA_RESPONDER`. */
export function aindaContaComoResposta(ultimaEm: Data, agora: Date): boolean {
  const d = dataDe(ultimaEm);
  return d != null && agora.getTime() - d.getTime() <= DIAS_PARA_RESPONDER * DIA_MS;
}
