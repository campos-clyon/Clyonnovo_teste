/**
 * O AVISO A TODOS OS PROFISSIONAIS — d11 (15-11-2026).
 *
 * Uma ferramenta do backoffice (só o administrador) para avisar todos os
 * profissionais aprovados do modelo de 15-11: um email (pelo Resend, como os
 * outros) e uma mensagem de WhatsApp (pela ponte, pela fila de sempre). Este
 * ficheiro é PURO — as regras, os textos de partida e a conta do HTML. A base
 * está em `aviso-aos-profissionais-na-base.ts`; o motor, que decide o que sai
 * em cada passagem, em `aviso-aos-profissionais-motor.ts`.
 *
 * As regras que não se passam:
 *  - só os APROVADOS e activos, nunca uma conta de teste (`contaDeTeste` ou o
 *    nome com «teste», como o Fred Teste), nunca a conta da casa (`isClyon`);
 *  - cada profissional recebe o aviso de cada campanha uma só vez por canal,
 *    mesmo que se carregue duas vezes em «Enviar» (a chave única da tabela;
 *    uma chave por campanha desde a d165, 30-11-2026);
 *  - o WhatsApp sai um de cada vez, com 20 a 45 s ao acaso entre mensagens, e
 *    só das 9h às 20h de Lisboa; fora disso fica na fila para as 9h;
 *  - nada sai sem o administrador escrever ENVIAR, e «Parar» pára.
 */

import { FATURA_UNICA_DESDE_CURTA, FATURA_UNICA_DESDE_DIA_E_MES, FATURA_UNICA_DESDE_POR_EXTENSO } from "./taxas-plataforma";
import { JANELA_DE_CONTACTO } from "./janela-de-contacto";
import { e } from "./escapar-html";

/*
 * UMA CHAVE POR CAMPANHA — d165 (30-11-2026). Cada aviso novo é uma campanha
 * com a sua chave: a chave única da tabela é (chave, profissional, canal), por
 * isso quem já recebeu o aviso de uma campanha recebe o da seguinte, e dentro
 * da mesma campanha ninguém recebe duas vezes. Uma versão nova do texto NÃO é
 * uma campanha nova: não volta a enviar a quem já recebeu. Os registos das
 * campanhas anteriores ficam na base como estão e só contam para a sua chave.
 */
export const CAMPANHA_EM_VIGOR = { chave: "faturacao-15-12", nome: `A faturação muda a ${FATURA_UNICA_DESDE_CURTA}` } as const;
export const CAMPANHAS_ANTERIORES = [{ chave: "novo-modelo-15-11", nome: "O novo modelo de 15/11" }] as const;

/** A chave da campanha em vigor — o que todas as consultas da base usam. */
export const CHAVE_DO_AVISO: string = CAMPANHA_EM_VIGOR.chave;

/** O título do interruptor nas Configs — o nome que o dono confirma. */
export const NOME_DO_INTERRUPTOR_DO_AVISO = "Mostrar o aviso do novo modelo";

/** A página fixa do «Saber mais», para onde o WhatsApp e a faixa do painel ligam. */
export const CAMINHO_DO_SABER_MAIS = "/profissionais/novo-modelo";

export const JANELA_DO_WHATSAPP = { das: JANELA_DE_CONTACTO.abre, as: JANELA_DE_CONTACTO.fecha } as const;
export const INTERVALO_DO_WHATSAPP_S = { min: 20, max: 45 } as const;
/** O Resend aceita 2 pedidos por segundo; com folga. */
export const ESPERA_ENTRE_EMAILS_MS = 600;

export type Canal = "email" | "whatsapp";
export const CANAIS: readonly Canal[] = ["email", "whatsapp"];

export type EstadoDoDestinatario = "pendente" | "a_enviar" | "enviado" | "falhou" | "parado";

/* ── Os destinatários ─────────────────────────────────────────────────────── */

export type ProfissionalParaOAviso = {
  id: number;
  nome: string | null;
  email: string | null;
  telefone: string | null;
  estado: string | null;
  isActive: number | boolean | null;
  isClyon: number | boolean | null;
  contaDeTeste: number | boolean | null;
};

const verdade = (v: number | boolean | null | undefined) => v === true || Number(v) === 1;

/** O mesmo critério do resto do site (`eContaDeTeste`): «teste» no nome. */
export function nomeDeTeste(nome: string | null | undefined): boolean {
  return typeof nome === "string" && /\bteste?\b/i.test(nome);
}

export function eDestinatarioDoAviso(p: ProfissionalParaOAviso): boolean {
  if (p.estado !== "aprovado") return false;
  if (!verdade(p.isActive)) return false;
  if (verdade(p.isClyon)) return false;
  if (verdade(p.contaDeTeste) || nomeDeTeste(p.nome)) return false;
  return true;
}

export function emailValido(email: string | null | undefined): string | null {
  if (typeof email !== "string") return null;
  const limpo = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(limpo) ? limpo : null;
}

/**
 * Só telemóveis portugueses (9 dígitos a começar por 9). Igual a
 * `telemovelParaWhatsApp`: um fixo sem indicativo chegava a outra pessoa.
 */
export function telemovelDoAviso(telefone: string | null | undefined): string | null {
  if (typeof telefone !== "string") return null;
  const d = telefone.replace(/\D/g, "");
  if (/^9\d{8}$/.test(d)) return `351${d}`;
  if (/^3519\d{8}$/.test(d)) return d;
  if (/^003519\d{8}$/.test(d)) return d.slice(2);
  return null;
}

export type ContagemDosDestinatarios = {
  total: number;
  comEmail: number;
  comWhatsApp: number;
  semContacto: number;
  ids: number[];
};

export function contarDestinatarios(lista: ProfissionalParaOAviso[]): ContagemDosDestinatarios {
  const bons = lista.filter(eDestinatarioDoAviso);
  return {
    total: bons.length,
    comEmail: bons.filter((p) => emailValido(p.email)).length,
    comWhatsApp: bons.filter((p) => telemovelDoAviso(p.telefone)).length,
    semContacto: bons.filter((p) => !emailValido(p.email) && !telemovelDoAviso(p.telefone)).length,
    ids: bons.map((p) => p.id).sort((a, b) => a - b),
  };
}

/* ── A janela e o intervalo do WhatsApp ──────────────────────────────────── */

export function horaEmLisboa(agora: Date): number {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", hourCycle: "h23" }).format(agora),
  );
  return Number.isFinite(h) ? h : -1;
}

/** Na janela de contacto (9h00 às 19h59 de Lisboa), seja qual for o fuso de quem corre isto. */
export function dentroDaJanelaDoWhatsApp(agora: Date): boolean {
  const h = horaEmLisboa(agora);
  return h >= JANELA_DO_WHATSAPP.das && h < JANELA_DO_WHATSAPP.as;
}

/** 20 a 45 s, ao acaso (`aleatorio` em [0, 1)). */
export function intervaloAoAcaso(aleatorio: number = Math.random()): number {
  const r = Math.min(Math.max(Number.isFinite(aleatorio) ? aleatorio : 0, 0), 0.999999);
  const { min, max } = INTERVALO_DO_WHATSAPP_S;
  return min + Math.floor(r * (max - min + 1));
}

/* ── Os textos ───────────────────────────────────────────────────────────── */

export type ConteudoDoAviso = {
  titulo: string;
  textoEmail: string;
  textoWhatsApp: string;
};

export const LIMITES_DO_CONTEUDO = { titulo: 140, textoEmail: 12000, textoWhatsApp: 3500 } as const;

export function validarConteudo(c: Partial<Record<keyof ConteudoDoAviso, unknown>>): ConteudoDoAviso | string {
  const titulo = typeof c.titulo === "string" ? c.titulo.trim() : "";
  const textoEmail = typeof c.textoEmail === "string" ? c.textoEmail.replace(/\r\n/g, "\n").trim() : "";
  const textoWhatsApp = typeof c.textoWhatsApp === "string" ? c.textoWhatsApp.replace(/\r\n/g, "\n").trim() : "";
  if (!titulo) return "Falta o título.";
  if (!textoEmail) return "Falta o texto do email.";
  if (!textoWhatsApp) return "Falta o texto do WhatsApp.";
  if (titulo.length > LIMITES_DO_CONTEUDO.titulo) return `O título tem mais de ${LIMITES_DO_CONTEUDO.titulo} caracteres.`;
  if (textoEmail.length > LIMITES_DO_CONTEUDO.textoEmail) return "O texto do email é comprido de mais.";
  if (textoWhatsApp.length > LIMITES_DO_CONTEUDO.textoWhatsApp) return "O texto do WhatsApp é comprido de mais.";
  return { titulo, textoEmail, textoWhatsApp };
}

/** `{nome}` é o primeiro nome; sem nome, sai a palavra e o espaço antes dela. */
export function comONome(texto: string, nome: string | null | undefined): string {
  const primeiro = (nome ?? "").trim().split(/\s+/)[0] ?? "";
  if (!primeiro) return texto.replace(/[ \t]*\{nome\}/g, "");
  return texto.replace(/\{nome\}/g, primeiro);
}

/** O texto liga para o «Saber mais»? (a página só existe com o interruptor ligado). */
export function ligaAoSaberMais(c: Pick<ConteudoDoAviso, "textoEmail" | "textoWhatsApp">): boolean {
  return c.textoEmail.includes(CAMINHO_DO_SABER_MAIS) || c.textoWhatsApp.includes(CAMINHO_DO_SABER_MAIS);
}

/*
 * O FORMATO DO TEXTO DO EMAIL — simples, para quem escreve no backoffice:
 *   uma linha em branco separa parágrafos;
 *   «### Título» é um subtítulo;
 *   linhas a começar por «- » são uma lista; por «1. » uma lista numerada;
 *   **assim** fica a negrito; os endereços https:// ficam ligações.
 * O HTML é feito AQUI, com tudo escapado: o texto nunca entra cru na página.
 */
export type Bloco =
  | { tipo: "subtitulo"; texto: string }
  | { tipo: "paragrafo"; linhas: string[] }
  | { tipo: "lista"; numerada: boolean; itens: string[] };

export function blocosDoTexto(texto: string): Bloco[] {
  const blocos: Bloco[] = [];
  const grupos = texto.replace(/\r\n/g, "\n").split(/\n\s*\n/);
  for (const g of grupos) {
    const linhas = g.split("\n").map((l) => l.trim()).filter(Boolean);
    if (linhas.length === 0) continue;
    let paragrafo: string[] = [];
    let lista: { numerada: boolean; itens: string[] } | null = null;
    const fecharParagrafo = () => {
      if (paragrafo.length) blocos.push({ tipo: "paragrafo", linhas: paragrafo });
      paragrafo = [];
    };
    const fecharLista = () => {
      if (lista) blocos.push({ tipo: "lista", numerada: lista.numerada, itens: lista.itens });
      lista = null;
    };
    for (const l of linhas) {
      const sub = /^#{2,3}\s+(.+)$/.exec(l);
      const ponto = /^[-•]\s+(.+)$/.exec(l);
      const numero = /^\d+[.)]\s+(.+)$/.exec(l);
      if (sub) {
        fecharParagrafo();
        fecharLista();
        blocos.push({ tipo: "subtitulo", texto: sub[1] });
      } else if (ponto || numero) {
        fecharParagrafo();
        const numerada = Boolean(numero);
        if (lista && lista.numerada !== numerada) fecharLista();
        if (!lista) lista = { numerada, itens: [] };
        lista.itens.push((ponto ?? numero)![1]);
      } else {
        fecharLista();
        paragrafo.push(l);
      }
    }
    fecharParagrafo();
    fecharLista();
  }
  return blocos;
}

/** Os pedaços de uma linha: texto, negrito e ligações. Para o HTML e para a página. */
export type Pedaco = { tipo: "texto" | "negrito"; texto: string } | { tipo: "ligacao"; texto: string; url: string };

export function pedacosDaLinha(linha: string): Pedaco[] {
  const pedacos: Pedaco[] = [];
  const re = /\*\*(.+?)\*\*|(https:\/\/[^\s<>"')]+[^\s<>"').,;:!?])/g;
  let i = 0;
  for (let m = re.exec(linha); m; m = re.exec(linha)) {
    if (m.index > i) pedacos.push({ tipo: "texto", texto: linha.slice(i, m.index) });
    if (m[1] != null) pedacos.push({ tipo: "negrito", texto: m[1] });
    else pedacos.push({ tipo: "ligacao", texto: m[2], url: m[2] });
    i = m.index + m[0].length;
  }
  if (i < linha.length) pedacos.push({ tipo: "texto", texto: linha.slice(i) });
  return pedacos;
}

function linhaEmHtml(linha: string): string {
  return pedacosDaLinha(linha)
    .map((p) =>
      p.tipo === "negrito"
        ? `<strong style="color:#0B1929;">${e(p.texto)}</strong>`
        : p.tipo === "ligacao"
          ? `<a href="${e(p.url)}" style="color:#007A8C;">${e(p.texto)}</a>`
          : e(p.texto),
    )
    .join("");
}

export function corpoEmHtml(texto: string): string {
  return blocosDoTexto(texto)
    .map((b) => {
      if (b.tipo === "subtitulo") {
        return `<h2 style="margin:24px 0 10px;font-size:17px;color:#0B1929;">${linhaEmHtml(b.texto)}</h2>`;
      }
      if (b.tipo === "lista") {
        const etiqueta = b.numerada ? "ol" : "ul";
        const itens = b.itens
          .map((i) => `<li style="margin:0 0 8px;">${linhaEmHtml(i)}</li>`)
          .join("");
        return `<${etiqueta} style="margin:0 0 16px;padding-left:22px;font-size:15px;line-height:1.6;color:#475569;">${itens}</${etiqueta}>`;
      }
      return `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#475569;">${b.linhas
        .map(linhaEmHtml)
        .join("<br>")}</p>`;
    })
    .join("\n");
}

/** O texto simples do email (a parte `text`), sem os asteriscos. */
export function corpoEmTexto(texto: string): string {
  return texto.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{2,3}\s+/gm, "");
}

export function htmlDoEmailDoAviso(p: {
  titulo: string;
  texto: string;
  urlDoPerfil: string;
}): string {
  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${e(p.titulo)}</title></head>
<body style="margin:0;padding:0;background:#f4f7fa;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fa;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;max-width:600px;width:100%;">

        <tr><td style="background:#00B4CC;padding:24px 32px;">
          <div style="color:#ffffff;font-size:20px;font-weight:700;">CLYON</div>
        </td></tr>

        <tr><td style="padding:32px;">
          <h1 style="margin:0 0 16px;font-size:22px;color:#0B1929;">${e(p.titulo)}</h1>
          ${corpoEmHtml(p.texto)}
          <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
            <tr><td align="center">
              <a href="${e(p.urlDoPerfil)}" style="display:inline-block;background:#00B4CC;color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:10px;font-size:15px;font-weight:600;">
                Completar o perfil
              </a>
            </td></tr>
          </table>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/* ── O texto aprovado da campanha em vigor (d165, 30-11-2026: o dono aprovou, letra a letra) ─ */

export const ASSUNTO_DO_AVISO = `CLYON — a faturação muda a ${FATURA_UNICA_DESDE_DIA_E_MES}`;

/*
 * O texto que o dono aprovou para a campanha «faturacao-15-12». A única
 * mudança ao aprovado: os Termos novos ainda não estão publicados, por isso
 * «vão estar no painel e na app antes de 15/12» (d165).
 */
export function rascunhoDoAviso(_urlDoSite?: string): ConteudoDoAviso {
  return {
    titulo: ASSUNTO_DO_AVISO,
    textoEmail: [
      "Olá,",
      `A partir de ${FATURA_UNICA_DESDE_POR_EXTENSO}, nos trabalhos contratados a partir desse dia, a faturação fica mais simples para o cliente:`,
      [
        "- O cliente recebe uma só fatura, a sua, pelo valor total da proposta — com IVA ou isenta, conforme o seu regime.",
        "- A CLYON passa-lhe a si a fatura da taxa da plataforma, sem IVA (a CLYON está isenta ao abrigo do art. 53.º do CIVA).",
        "- Passa à CLYON só a taxa da plataforma, sem IVA, pela referência Multibanco que já recebe.",
      ].join("\n"),
      `O que fica para si em cada trabalho não muda. Os trabalhos contratados antes de ${FATURA_UNICA_DESDE_CURTA} seguem as regras de hoje até ao fim.`,
      "Uma atenção: como passa a faturar o valor total do trabalho, o volume que fatura por ano sobe. Se está isento de IVA (art. 53.º), confirme com o seu contabilista o limite de 15 000 € por ano.",
      `Os Termos e Condições novos vão estar no painel e na app CLYON Pro antes de ${FATURA_UNICA_DESDE_CURTA}. Ao continuar a aceitar trabalhos a partir de ${FATURA_UNICA_DESDE_CURTA}, aceita-os. Se tiver dúvidas ou não concordar, responda a este email antes dessa data.`,
      "Obrigado,\nEquipa CLYON",
    ].join("\n\n"),
    textoWhatsApp: [
      `CLYON · Muda a faturação a partir de ${FATURA_UNICA_DESDE_CURTA}`,
      `Nos trabalhos contratados a partir de ${FATURA_UNICA_DESDE_POR_EXTENSO}:`,
      [
        "1. Passa ao cliente uma só fatura, pelo valor total da proposta, com IVA ou isenta, conforme o seu regime.",
        "2. A CLYON passa-lhe a si a fatura da taxa da plataforma, sem IVA (a CLYON está isenta, art. 53.º do CIVA).",
        "3. Passa à CLYON só a taxa da plataforma, sem IVA, pela referência de sempre.",
      ].join("\n"),
      `O que fica para si em cada trabalho não muda. Os trabalhos contratados antes de ${FATURA_UNICA_DESDE_CURTA} seguem como estão.`,
      "Atenção: como passa a faturar o valor total, o que fatura por ano sobe. Se está isento de IVA, confirme com o seu contabilista o limite de 15 000 € por ano.",
      `Os Termos e Condições novos vão estar no painel e na app antes de ${FATURA_UNICA_DESDE_CURTA}. Dúvidas? Responda a esta mensagem.`,
    ].join("\n\n"),
  };
}
