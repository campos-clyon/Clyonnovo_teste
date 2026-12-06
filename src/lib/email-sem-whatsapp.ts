/**
 * O SEGUNDO CAMINHO: O EMAIL — d229 (CEO e dono, 05-12-2026). PURO.
 *
 * «Temos que abrir um segundo caminho para enviar mensagens, via e-mail,
 * porque essas pessoas não tinham o WhatsApp.» — o dono. O #731, o #724 e o
 * #719 ficaram com mensagens presas na fila da ponte: os números não estavam
 * no WhatsApp, e o site não tinha outra maneira de lhes falar.
 *
 * Uma mensagem automática ao cliente que não pode sair pelo WhatsApp segue
 * pelo email do pedido, se ele existir:
 *   (a) a ponte diz que o número não está no WhatsApp (`semWhatsApp`, d225);
 *   (b) a mensagem passou às «Atrasadas na fila» (2 h na hora de falar sem sair);
 *   (c) o pedido não tem telemóvel (as propostas, d88).
 *
 * O texto é o mesmo da mensagem, com a formatação do WhatsApp (o *negrito*, os
 * números em tecla 1️⃣) passada a um email limpo, a ligação do pedido para ver
 * e escolher as propostas no site, e o contacto da CLYON. As propostas do
 * mesmo pedido vão numa só mensagem, com a lista inteira (como a d225 faz).
 *
 * As regras das mensagens automáticas ao cliente valem aqui (d186): das 9h às
 * 20h de Lisboa, nunca ao domingo; um lembrete por dia. O que a equipa manda
 * à mão (o botão das atrasadas, o «Escrever ao cliente por email») é decisão
 * de uma pessoa e sai quando ela carrega.
 *
 * A regra mora aqui; a base e o envio em `email-sem-whatsapp-na-base.ts`.
 */

import { horaDeFalarAoCliente } from "./assistente-interruptores";
import { eMensagemDasPropostas } from "./entrega-das-propostas";
import { escaparHtml } from "./escapar-html";
import { ATENDIMENTO_POR_EXTENSO } from "./horario-de-atendimento";
import { TELEFONE_DA_CLYON_LEGIVEL } from "./telefone-da-clyon";

/** O que fica no histórico do pedido quando uma mensagem segue por email. */
export const HISTORICO_POR_EMAIL = "Enviado por email (sem WhatsApp)";
/** O porquê na linha da fila do WhatsApp: saiu da fila, entregue pelo email. */
export const PORQUE_POR_EMAIL = "enviada por email (sem WhatsApp) (d229)";
/** As linhas da Mesa. */
export const SEM_WHATSAPP_COM_EMAIL = "Sem WhatsApp — as mensagens seguem por email";
export const SEM_WHATSAPP_SEM_EMAIL = "Sem WhatsApp e sem email — ligar ao cliente";
export const SEM_TELEMOVEL_NEM_EMAIL = "Sem telemóvel nem email — não há como escrever ao cliente";
/** O remetente de sempre (o domínio com SPF e DKIM dos outros emails). */
export const REMETENTE_DOS_EMAILS = "CLYON <noreply@clyon.pt>";
/** O texto livre da equipa: nem vazio, nem um romance. */
export const MINIMO_DO_TEXTO_LIVRE = 3;
export const MAXIMO_DO_TEXTO_LIVRE = 4000;

export type TipoDoEmail = "propostas" | "lembrete" | "livre";

/** O pedido de que a mensagem fala — o primeiro `#N` do texto, ou null. */
export function pedidoDoTexto(texto: string | null | undefined): number | null {
  const m = /#(\d{1,9})(?!\d)/.exec(String(texto ?? ""));
  const n = m ? Number(m[1]) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** As propostas (a lista em números de tecla) ou outra mensagem automática (um lembrete). */
export function tipoDaMensagemDaFila(texto: string, pedidoId: number | null): "propostas" | "lembrete" {
  return pedidoId != null && eMensagemDasPropostas(texto, pedidoId) ? "propostas" : "lembrete";
}

const TEM_O_PRIMEIRO = /1️?⃣/u;

/**
 * AS PROPOSTAS NUMA SÓ MENSAGEM — como a d225. As mensagens das propostas
 * deste pedido que não chegaram, pela ordem em que entraram na fila: a lista
 * inteira mais recente (a que tem o 1️⃣) e as linhas curtas que vieram depois
 * dela («Chegou mais uma proposta: 4️⃣ …»). As listas mais antigas ficam de
 * fora — a mais recente já as tem.
 */
export function juntarAsPropostas(linhas: ReadonlyArray<{ id: number; texto: string }>): string {
  const ordenadas = [...linhas].filter((l) => String(l.texto ?? "").trim()).sort((a, b) => a.id - b.id);
  if (ordenadas.length === 0) return "";
  let desde = 0;
  ordenadas.forEach((l, i) => {
    if (TEM_O_PRIMEIRO.test(l.texto)) desde = i;
  });
  return ordenadas
    .slice(desde)
    .map((l) => l.texto.trim())
    .join("\n\n");
}

/* ── O texto do WhatsApp passado a email ──────────────────────────────────── */

const TECLA = /(\d)️?⃣/gu;
const DEZ = /\u{1F51F}/gu;
// Os emojis de enfeite (👋 ⏳ ✅ 📍…), o selector de variação e o «juntar» que os cola.
const ENFEITE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]️?|‍|️/gu;

/** As linhas sem os números em tecla e sem os enfeites — comum ao texto e ao HTML. */
function limparLinhas(texto: string): string[] {
  return String(texto ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(DEZ, "10.")
    .replace(TECLA, "$1.")
    .replace(ENFEITE, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]{2,}/g, " ").trim());
}

/** Junta as linhas em blocos (as linhas em branco separam), sem brancos seguidos. */
function blocos(linhas: string[]): string[][] {
  const out: string[][] = [];
  let atual: string[] = [];
  for (const l of linhas) {
    if (!l) {
      if (atual.length > 0) out.push(atual);
      atual = [];
    } else atual.push(l);
  }
  if (atual.length > 0) out.push(atual);
  return out;
}

/** O texto simples: sem os asteriscos, os traços de sublinhado e os tis do WhatsApp. */
function semMarcas(l: string): string {
  return l
    .replace(/```([\s\S]*?)```/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s.,!?;:)])/g, "$1$2")
    .replace(/(^|[\s(])~([^~\n]+)~(?=$|[\s.,!?;:)])/g, "$1$2");
}

/** Uma linha em HTML: escapada primeiro, depois o negrito, o itálico, o riscado e as ligações. */
function linhaEmHtml(l: string): string {
  return escaparHtml(l)
    .replace(/```([\s\S]*?)```/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s.,!?;:)])/g, "$1<em>$2</em>")
    .replace(/(^|[\s(])~([^~\n]+)~(?=$|[\s.,!?;:)])/g, "$1<s>$2</s>")
    .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" style="color:#0e7490">$1</a>');
}

/**
 * A MENSAGEM DO WHATSAPP, COMO EMAIL. `texto` para a versão simples (e para
 * os testes), `html` para o corpo. O negrito (*…*) passa a <strong>, os
 * números em tecla (1️⃣) a «1.», os emojis de enfeite saem, e o texto vem
 * escapado (nada do que lá está vira HTML).
 */
export function whatsappParaEmail(texto: string): { texto: string; html: string } {
  const b = blocos(limparLinhas(texto));
  return {
    texto: b.map((linhas) => linhas.map(semMarcas).join("\n")).join("\n\n"),
    html: b
      .map(
        (linhas) =>
          `<p style="margin:0 0 14px;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0f172a">${linhas.map(linhaEmHtml).join("<br>")}</p>`,
      )
      .join(""),
  };
}

/* ── O email inteiro ─────────────────────────────────────────────────────── */

/** O assunto, sempre com o n.º do pedido. */
export function assuntoDoEmail(pedidoId: number, tipo: TipoDoEmail): string {
  if (tipo === "propostas") return `Pedido #${pedidoId} — as propostas dos parceiros`;
  return `Pedido #${pedidoId} — mensagem da CLYON`;
}

/** A frase de abertura: a mensagem ia pelo WhatsApp e não chegou (a do texto livre não a leva). */
export const ABERTURA_SEM_WHATSAPP = "Tentámos enviar-lhe esta mensagem pelo WhatsApp, mas não chegou. Segue por email.";

/**
 * d233 — NO EMAIL NÃO SE «RESPONDE COM O NÚMERO»: quem responde a um email
 * não escolhe nada (a escolha lê-se no WhatsApp). A linha que o pede sai e
 * entra a chamada à acção com a ligação do pedido (chamadaDoPedido).
 */
const PEDE_O_NUMERO = /responda\s+com\s+o\s+n[úu]mero|qual\s+quer\s+escolher/i;
export function semAInstrucaoDoNumero(texto: string): string {
  return String(texto ?? "")
    .split("\n")
    .filter((l) => !PEDE_O_NUMERO.test(l))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** A ligação ao pedido, com a frase que a apresenta. */
export function chamadaDoPedido(tipo: TipoDoEmail): { frase: string; botao: string } {
  return tipo === "propostas"
    ? { frase: "Veja e escolha as propostas no seu pedido, no site da CLYON:", botao: "Ver as propostas" }
    : { frase: "O seu pedido, no site da CLYON:", botao: "Abrir o pedido" };
}

/** O contacto da CLYON no fim — é um email transaccional (sem «cancelar subscrição»), mas diz onde nos encontrar. */
export const RODAPE_DO_EMAIL = `Pode responder a este email ou ligar-nos para o ${TELEFONE_DA_CLYON_LEGIVEL}, ${ATENDIMENTO_POR_EXTENSO}. CLYON · geral@clyon.pt · clyon.pt`;

export type EmailMontado = { assunto: string; texto: string; html: string };

/**
 * O EMAIL AO CLIENTE: a abertura (só quando ia pelo WhatsApp), a mensagem
 * passada a email, a ligação do pedido e o rodapé com o contacto.
 */
export function montarOEmail(p: {
  pedidoId: number;
  tipo: TipoDoEmail;
  mensagem: string;
  /** A ligação do pedido (o link com token, ou a conta). Sem ela, o email sai sem botão. */
  ligacao: string | null;
  /** A mensagem não ia pelo WhatsApp (o pedido sem telemóvel): sem a frase de abertura. */
  semAbertura?: boolean;
}): EmailMontado {
  const corpo = whatsappParaEmail(semAInstrucaoDoNumero(p.mensagem));
  const abertura = p.tipo === "livre" || p.semAbertura ? null : ABERTURA_SEM_WHATSAPP;
  const chamada = chamadaDoPedido(p.tipo);
  const estiloP = "margin:0 0 14px;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0f172a";
  const html = [
    abertura ? `<p style="${estiloP};color:#475569">${escaparHtml(abertura)}</p>` : "",
    corpo.html,
    p.ligacao
      ? `<p style="${estiloP}">${escaparHtml(chamada.frase)}</p>` +
        `<p style="margin:0 0 18px"><a href="${escaparHtml(p.ligacao)}" style="display:inline-block;background:#0e7490;color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:10px 18px;border-radius:8px">${escaparHtml(chamada.botao)}</a></p>`
      : "",
    `<p style="margin:18px 0 0;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#64748b">${escaparHtml(RODAPE_DO_EMAIL)}</p>`,
  ].join("");
  const texto = [abertura, corpo.texto, p.ligacao ? `${chamada.frase}\n${p.ligacao}` : null, RODAPE_DO_EMAIL]
    .filter((x): x is string => Boolean(x))
    .join("\n\n");
  return { assunto: assuntoDoEmail(p.pedidoId, p.tipo), texto, html };
}

/* ── Quando sai sozinho ──────────────────────────────────────────────────── */

export type DecisaoDoEmailAutomatico = { sai: true } | { sai: false; porque: string; maisTarde: boolean };

/**
 * O EMAIL AUTOMÁTICO SAI AGORA? A regra das mensagens automáticas ao cliente
 * (d186): das 9h às 20h de Lisboa, nunca ao domingo; um lembrete por dia; sem
 * email não há segundo caminho (a Mesa diz «ligar»); o pedido fechado, ou com
 * o parceiro já contratado, já não precisa das propostas.
 */
export function decidirOEmailAutomatico(p: {
  tipo: "propostas" | "lembrete";
  temEmail: boolean;
  pedidoFechado: boolean;
  parceiroContratado: boolean;
  /** Os lembretes que já seguiram hoje por email para este pedido. */
  lembretesHoje: number;
  agora: Date;
}): DecisaoDoEmailAutomatico {
  if (!p.temEmail) return { sai: false, porque: "sem email — ligar ao cliente", maisTarde: false };
  if (p.pedidoFechado) return { sai: false, porque: "o pedido já fechou", maisTarde: false };
  if (p.tipo === "propostas" && p.parceiroContratado) return { sai: false, porque: "já tem parceiro contratado", maisTarde: false };
  if (!horaDeFalarAoCliente(p.agora)) return { sai: false, porque: "fora das 9h–20h de Lisboa, ou domingo", maisTarde: true };
  if (p.tipo === "lembrete" && p.lembretesHoje >= 1) return { sai: false, porque: "já seguiu hoje um lembrete por email", maisTarde: true };
  return { sai: true };
}

/* ── A Mesa e o botão ────────────────────────────────────────────────────── */

/** A linha da Mesa: o cliente sem WhatsApp (ou sem telemóvel), e se as mensagens seguem por email. Ou null. */
export function linhaSemWhatsApp(p: { temTelemovel: boolean; semWhatsApp: boolean; temEmail: boolean }): string | null {
  if (p.temTelemovel && !p.semWhatsApp) return null;
  if (p.temEmail) return SEM_WHATSAPP_COM_EMAIL;
  return p.temTelemovel ? SEM_WHATSAPP_SEM_EMAIL : SEM_TELEMOVEL_NEM_EMAIL;
}

/** O email tem cara de email? (o do pedido, não um que venha de fora). */
export function temEmail(email: string | null | undefined): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? "").trim());
}

/** O «Enviar por email» das atrasadas: só com email no pedido. */
export function mostrarEnviarPorEmail(a: { pedidoId: number | null; emailMascarado: string | null }): boolean {
  return a.pedidoId != null && Boolean(a.emailMascarado);
}

/**
 * QUAIS SEGUEM JUNTAS — o botão de uma atrasada das propostas leva as outras
 * atrasadas das propostas do mesmo pedido (um só email com a lista toda); um
 * lembrete vai sozinho.
 */
export function asQueSeguemJuntas<T extends { id: number; pedidoId: number | null; tipo: "propostas" | "lembrete" }>(
  escolhida: T,
  todas: readonly T[],
): T[] {
  if (escolhida.tipo !== "propostas" || escolhida.pedidoId == null) return [escolhida];
  return todas.filter((t) => t.tipo === "propostas" && t.pedidoId === escolhida.pedidoId);
}

/** O texto livre da equipa, limpo — ou null se não serve. */
export function textoLivre(t: unknown): string | null {
  const s = String(t ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (s.length < MINIMO_DO_TEXTO_LIVRE || s.length > MAXIMO_DO_TEXTO_LIVRE) return null;
  return s;
}
