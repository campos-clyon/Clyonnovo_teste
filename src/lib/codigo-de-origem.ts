import type { OrigemDaVisita } from "@/lib/origem-da-visita";
import { WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";

/*
 * DE ONDE VEIO QUEM ESCREVEU NO WHATSAPP — 22-10-2026.
 *
 * «Só de todos esses exemplos, só uma diz que veio do Google. Vamos tentar
 * colocar uma forma bem subtil de dizer a origem, nem que seja em números»
 * — o dono. Os botões do site abriam o WhatsApp com «Olá! Gostava de pedir
 * um orçamento à CLYON.», igual em todo o lado.
 *
 * Agora a mensagem leva no fim um código curto, «(A1)»: a LETRA diz por onde
 * a pessoa chegou ao site, o NÚMERO diz em que página carregou no WhatsApp.
 * A Vitória tira-o antes de ler (`separarCodigoDeOrigem`), para não o tomar
 * por um andar ou uma quantidade; na conversa guardada fica, para se ver.
 */

export const CANAIS = {
  A: "Anúncio do Google",
  G: "Pesquisa no Google (sem anúncio)",
  F: "Facebook",
  I: "Instagram",
  O: "Outro site",
  D: "Direto (escreveu clyon.pt ou já conhecia)",
} as const;
export type LetraDoCanal = keyof typeof CANAIS;

export const PAGINAS: Record<number, string> = {
  1: "Página do anúncio (orçamento de recolha em Lisboa)",
  2: "Página inicial",
  3: "Simulador",
  4: "Preços",
  5: "Contactos",
  6: "Página de um serviço (móveis, sofás, entulho, mudanças…)",
  7: "Página de uma cidade (ex.: recolha de móveis em Almada)",
  8: "Guias, blog e perguntas",
  9: "Avaliações, como funciona, sobre nós",
  0: "Outra página",
};

/** As pastas do site que são páginas de serviço. O resto de fora destas listas é cidade. */
const SERVICOS = new Set([
  "servicos",
  "recolha-de-armarios",
  "recolha-de-camas",
  "recolha-de-eletrodomesticos",
  "recolha-de-entulho",
  "recolha-de-monos",
  "recolha-de-monos-amadora",
  "recolha-de-moveis",
  "recolha-de-moveis-urgente",
  "recolha-de-sofas",
  "recolha-gratuita-de-moveis-usados",
  "retirar-moveis-velhos",
  "esvaziamento-casas",
  "esvaziamento-de-casas",
  "esvaziamento-de-casas-amadora",
  "esvaziamento-de-armazens-e-escritorios",
  "limpeza-de-quintais",
  "mudancas",
  "mudancas-de-escritorio",
  "pequenas-mudancas",
  "transporte-de-moveis",
  "empresas",
]);
const GUIAS = new Set(["blog", "faq", "quanto-custa"]);
const SOBRE = new Set(["avaliacoes", "como-funciona", "sobre-nos", "trabalhos", "regioes"]);
/** Pastas que não são de serviço nem de cidade. */
const OUTRAS = new Set([
  "admin", "api", "auth", "conta", "cookies", "en", "entrar", "orcamento", "pedido", "plataforma",
  "privacidade", "profissionais", "quero-ser-parceiro", "termos",
]);

export function numeroDaPagina(caminho: string): number {
  const primeira = caminho.split(/[?#]/)[0].split("/").filter(Boolean)[0] ?? "";
  if (primeira === "") return 2;
  if (primeira === "orcamento-recolha-lisboa") return 1;
  if (primeira === "simulador") return 3;
  if (primeira === "precos") return 4;
  if (primeira === "contactos") return 5;
  if (SERVICOS.has(primeira)) return 6;
  if (GUIAS.has(primeira) || primeira.startsWith("quanto-custa")) return 8;
  if (SOBRE.has(primeira)) return 9;
  if (OUTRAS.has(primeira)) return 0;
  // O que sobra cai no [...slug]: as páginas de serviço por cidade.
  return 7;
}

/*
 * DE ONDE VEIO, SITE A SITE — d237 (06-12-2026, CEO e dono).
 *
 * «Não acredito no que temos» — o dono. Seguidos os pedidos desde 1/11, a
 * letra enganava-se em quatro sítios:
 *
 *  1. Um clique no anúncio sem o «Aceitar» perdia o gclid (`origemDaVisita`
 *     tira-o) e a origem ficava só com a página de entrada: contava como
 *     «Directo». Uma origem com a entrada mas sem UTM nem site que a mandou
 *     com pesquisa só nasce de um endereço com o gclid (`origemDaEntrada`):
 *     é anúncio.
 *  2. Os outros motores de pesquisa (Bing, DuckDuckGo, Brave, Ecosia…)
 *     contavam como «Outro site». São pesquisa orgânica, como o Google.
 *  3. O Gmail (`com.google.android.gm`) e o Gemini contavam como pesquisa
 *     no Google por terem «google» no nome. O email é quem já nos conhecia
 *     (D); o Gemini é um assistente de IA, como o ChatGPT (O).
 *  4. A ligação aberta dentro do WhatsApp (`l.wl.co`), o pagamento que
 *     devolve ao site e as páginas de ensaio (vercel.app) contavam como
 *     «Outro site». É quem já estava em contacto connosco: D.
 */
/** Os motores de pesquisa além do Google. */
const OUTROS_MOTORES = /(^|\.)(bing|duckduckgo|brave|ecosia|yahoo|yandex|qwant|startpage|baidu)\./;
/**
 * Assistentes de IA: um site de fora (O), mesmo com «google» no nome. Cada um
 * com o nome que o backoffice escreve — «Outro site · ChatGPT» (d243,
 * 06-12-2026: juntaram-se o DeepSeek, a Meta AI, o copilot.com, o
 * chat.openai.com, o Grok, o You.com, o Phind, o Poe, o Mistral e o Bard).
 */
export const NOMES_DOS_ASSISTENTES_DE_IA: ReadonlyArray<readonly [dominio: string, nome: string]> = [
  ["chatgpt.com", "ChatGPT"],
  ["chat.openai.com", "ChatGPT"],
  ["openai.com", "ChatGPT"],
  ["perplexity.ai", "Perplexity"],
  ["gemini.google.com", "Gemini"],
  ["bard.google.com", "Gemini"],
  ["copilot.microsoft.com", "Copilot"],
  ["copilot.com", "Copilot"],
  ["claude.ai", "Claude"],
  ["chat.deepseek.com", "DeepSeek"],
  ["deepseek.com", "DeepSeek"],
  ["meta.ai", "Meta AI"],
  ["grok.com", "Grok"],
  ["x.ai", "Grok"],
  ["you.com", "You.com"],
  ["phind.com", "Phind"],
  ["poe.com", "Poe"],
  ["chat.mistral.ai", "Mistral"],
  ["mistral.ai", "Mistral"],
];

/** O nome do assistente de IA deste site («chat.deepseek.com» → «DeepSeek»), ou null. */
export function nomeDoAssistenteDeIA(site: string | null | undefined): string | null {
  const host = (site ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split(/[/?#:]/)[0]
    .replace(/^www\./, "");
  if (!host) return null;
  for (const [dominio, nome] of NOMES_DOS_ASSISTENTES_DE_IA) {
    if (host === dominio || host.endsWith(`.${dominio}`)) return nome;
  }
  return null;
}

/** Quem já estava em contacto connosco: o email, o WhatsApp, o pagamento, as páginas de ensaio. */
const JA_EM_CONTACTO =
  /(^|\.)(com\.google\.android\.gm|mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com|l\.wl\.co|wa\.me|whatsapp\.com|eupago\.pt|vercel\.app)$/;

/** Um clique num anúncio a quem se tirou o gclid (o ponto 1 acima). */
export function eAnuncioSemGclid(origem: OrigemDaVisita | null): boolean {
  if (!origem || origem.gclid) return false;
  return Boolean(origem.entrada) && !origem.utm_source && !origem.utm_medium && !origem.utm_campaign;
}

export function letraDoCanal(origem: OrigemDaVisita | null): LetraDoCanal {
  if (!origem) return "D";
  const fonte = (origem.utm_source ?? "").toLowerCase().replace(/^www\./, "");
  const meio = (origem.utm_medium ?? "").toLowerCase();
  if (origem.gclid || /^(cpc|ppc|paid|paidsearch|ads?)$/.test(meio)) {
    if (/facebook|fb|meta/.test(fonte)) return "F";
    if (/instagram|ig/.test(fonte)) return "I";
    return "A";
  }
  if (eAnuncioSemGclid(origem)) return "A";
  if (/instagram/.test(fonte) || fonte === "ig") return "I";
  if (/facebook/.test(fonte) || fonte === "fb") return "F";
  if (nomeDoAssistenteDeIA(fonte)) return "O";
  if (JA_EM_CONTACTO.test(fonte)) return "D";
  if (/google/.test(fonte)) return "G";
  if (OUTROS_MOTORES.test(fonte) || fonte === "bing" || fonte === "duckduckgo") return "G";
  if (fonte) return "O";
  return "D";
}

export function codigoDeOrigem(origem: OrigemDaVisita | null, caminho: string): string {
  const letra = letraDoCanal(origem);
  const base = `${letra}${numeroDaPagina(caminho)}`;
  // d232: quem veio de um post do Instagram ou do Facebook com a campanha de
  // uma persona («sofa-dez26») leva também o dígito dela — «(I3.1)».
  const persona = letra === "I" || letra === "F" ? personaDaCampanha(origem?.utm_campaign) : null;
  return persona ? `${base}.${persona}` : base;
}

/*
 * AS REDES SOCIAIS E AS PERSONAS — 06-12-2026 (d232, CEO e dono).
 *
 * O link do WhatsApp da bio do Instagram e do botão da página do Facebook não
 * passa pelo site — como a mensagem pronta do anúncio (A0, d67): acaba em
 * «(I0)» ou «(F0)», I/F de Instagram/Facebook, 0 de «sem página do site».
 * Um dígito a seguir ao ponto diz a persona do post de onde veio:
 * «(I0.1)» sofá novo, «(I0.2)» mudança de Janeiro, «(I0.3)» casa do familiar,
 * «(I0.4)» senhorio ou alojamento local. Sem ponto, é a bio ou o botão.
 *
 * No site, quem chega de um post traz `utm_source=instagram|facebook`,
 * `utm_medium=social`, `utm_campaign=<persona>-<mês>` («sofa-dez26») e
 * `utm_content=<data do post>`: o botão do WhatsApp do site dá «(I3.1)» — a
 * letra, a página, a persona — e o pedido do simulador guarda a campanha na
 * origem da visita, como já guardava a do anúncio.
 */
export const PERSONAS: Record<number, string> = {
  1: "Sofá novo (o móvel velho fica)",
  2: "Mudança de Janeiro",
  3: "Casa do familiar (esvaziamento)",
  4: "Senhorio ou alojamento local",
};

/** O começo de `utm_campaign` de cada persona: «sofa-dez26» → 1. */
const CAMPANHAS_DAS_PERSONAS: Array<[RegExp, number]> = [
  [/^sofa/, 1],
  [/^mudanca/, 2],
  [/^familiar/, 3],
  [/^(senhorio|empresas|al)(-|$)/, 4],
];

/** A persona de uma campanha das redes («mudanca-jan27» → 2), ou null. */
export function personaDaCampanha(campanha: string | null | undefined): number | null {
  const c = (campanha ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (!c) return null;
  for (const [forma, n] of CAMPANHAS_DAS_PERSONAS) if (forma.test(c)) return n;
  return null;
}

/** A persona de um código («I0.2» → 2), ou null. */
export function personaDoCodigo(codigo: string | null | undefined): number | null {
  const m = (codigo ?? "").match(/^[AGFIOD]\d\.(\d)$/);
  return m ? Number(m[1]) : null;
}

/** O nome de uma persona, ou «Persona N» se o número ainda não tiver nome. */
export function nomeDaPersona(n: number): string {
  return PERSONAS[n] ?? `Persona ${n}`;
}

export const CODIGO_DO_INSTAGRAM = "I0";
export const CODIGO_DO_FACEBOOK = "F0";

/** A mensagem pronta do link do WhatsApp de cada rede — curta, como a do anúncio. */
export function mensagemProntaDasRedes(rede: "instagram" | "facebook", persona?: number): string {
  const nome = rede === "instagram" ? "Instagram" : "Facebook";
  const codigo = rede === "instagram" ? CODIGO_DO_INSTAGRAM : CODIGO_DO_FACEBOOK;
  return `Olá! Vi a CLYON no ${nome} e quero um orçamento. Vou enviar fotos. (${codigo}${persona ? `.${persona}` : ""})`;
}

/** O link `wa.me` com a mensagem pronta de uma rede (e da persona, se houver). */
export function linkDoWhatsAppDasRedes(rede: "instagram" | "facebook", persona?: number): string {
  return `${WHATSAPP_DA_CLYON}?text=${encodeURIComponent(mensagemProntaDasRedes(rede, persona))}`;
}

/** As campanhas de cada persona, para os links dos posts: «sofa», «mudanca», «familiar», «senhorio». */
export const CAMPANHA_DA_PERSONA: Record<number, string> = { 1: "sofa", 2: "mudanca", 3: "familiar", 4: "senhorio" };

/**
 * O link do site para um post ou para a bio, com as UTM das redes.
 * `mes` é o da campanha («dez26»); `data` a do post («2026-12-09»). Sem
 * persona, a campanha é «bio».
 */
export function linkDoSiteParaAsRedes(o: {
  rede: "instagram" | "facebook";
  pagina?: string;
  persona?: number;
  mes?: string;
  data?: string;
}): string {
  const url = new URL(o.pagina ?? "/simulador", "https://clyon.pt");
  url.searchParams.set("utm_source", o.rede);
  url.searchParams.set("utm_medium", "social");
  const campanha = o.persona ? CAMPANHA_DA_PERSONA[o.persona] ?? "geral" : "bio";
  url.searchParams.set("utm_campaign", o.mes && o.persona ? `${campanha}-${o.mes}` : campanha);
  if (o.data) url.searchParams.set("utm_content", o.data);
  return url.toString();
}

/** Os links prontos para o Marketing pôr nas contas (bio, botão, stories). */
export const LINKS_DAS_REDES = {
  whatsappInstagram: linkDoWhatsAppDasRedes("instagram"),
  whatsappFacebook: linkDoWhatsAppDasRedes("facebook"),
  whatsappInstagramPorPersona: Object.fromEntries(
    Object.keys(PERSONAS).map((n) => [Number(n), linkDoWhatsAppDasRedes("instagram", Number(n))]),
  ) as Record<number, string>,
  whatsappFacebookPorPersona: Object.fromEntries(
    Object.keys(PERSONAS).map((n) => [Number(n), linkDoWhatsAppDasRedes("facebook", Number(n))]),
  ) as Record<number, string>,
  siteBioInstagram: linkDoSiteParaAsRedes({ rede: "instagram" }),
  siteBotaoFacebook: linkDoSiteParaAsRedes({ rede: "facebook" }),
} as const;

/** O código no texto: «(A1)», e desde d232 também «(I0.2)». */
const CODIGO = /\s*\(([AGFIOD])(\d)(?:\.(\d))?\)/;

/** O texto com o código no fim — trocando o que lá estiver, se já houver um. */
export function comCodigoDeOrigem(texto: string, codigo: string): string {
  return `${texto.replace(CODIGO, "").trimEnd()} (${codigo})`;
}

/** Tira o código do texto, para a Vitória ler só o que a pessoa escreveu. */
export function separarCodigoDeOrigem(texto: string): { texto: string; codigo: string | null } {
  const m = texto.match(CODIGO);
  if (!m) return { texto, codigo: null };
  return { texto: texto.replace(CODIGO, "").trim(), codigo: `${m[1]}${m[2]}${m[3] ? `.${m[3]}` : ""}` };
}

/*
 * A MENSAGEM PRONTA DO ANÚNCIO — 17-11-2026 (d67).
 *
 * O botão de WhatsApp do anúncio do Google Ads (o recurso de mensagem) abre
 * a conversa com uma frase escrita no Ads, que não passa pelo site e por isso
 * não levava código: a conversa contava como «escrita à mão». A mensagem
 * pronta passa a acabar em «(A0)» — A de anúncio, 0 de «sem página do site» —
 * e, para quem ainda abra a frase antiga, a frase de abertura sem código
 * («Encontrei-vos no Google…») também se lê como Google Ads. Com código, vale
 * o código: a página do anúncio usa a mesma frase e junta o seu (A1, G1).
 * Um clique de quem veio do anúncio numa página sem número (0) também dá A0
 * — é Google Ads na mesma.
 */
export const CODIGO_DO_ANUNCIO = "A0";
export const ORIGEM_DO_ANUNCIO = "Google Ads · mensagem pronta do anúncio (WhatsApp)";
/** A mensagem pronta que o recurso de mensagem do anúncio deve ter no Google Ads. */
export const MENSAGEM_PRONTA_DO_ANUNCIO = `Olá! Encontrei-vos no Google e quero um orçamento de recolha. Vou enviar fotos. (${CODIGO_DO_ANUNCIO})`;

/** «Encontrei-vos no Google», com ou sem hífen, em maiúsculas ou minúsculas. */
export function eAFraseDoAnuncio(texto: string): boolean {
  return /encontrei[\s-]*vos\s+no\s+google/i.test(texto);
}

/**
 * A origem de uma conversa: o código da primeira mensagem do cliente que o
 * traga, ou a frase do anúncio sem código (A0, d67). Sem nenhum, a pessoa
 * escreveu à mão — não veio de um botão do site nem do anúncio.
 */
export function origemDaConversa(mensagens: Array<{ direccao: string; texto: string }>): string | null {
  for (const m of mensagens) {
    if (m.direccao !== "in") continue;
    const { codigo } = separarCodigoDeOrigem(m.texto);
    if (codigo) return codigo;
    if (eAFraseDoAnuncio(m.texto)) return CODIGO_DO_ANUNCIO;
  }
  return null;
}

/** «A1» → «Anúncio do Google · Página do anúncio (…)»; «A0» → «Google Ads · mensagem pronta…». */
export function lerCodigoDeOrigem(codigo: string): string | null {
  const m = codigo.match(/^([AGFIOD])(\d)(?:\.(\d))?$/);
  if (!m) return null;
  if (codigo === CODIGO_DO_ANUNCIO) return ORIGEM_DO_ANUNCIO;
  const persona = m[3] ? ` · ${nomeDaPersona(Number(m[3]))}` : "";
  if ((m[1] === "I" || m[1] === "F") && m[2] === "0") return `${CANAIS[m[1] as LetraDoCanal]} · ${PAGINA_DAS_REDES}${persona}`;
  return `${CANAIS[m[1] as LetraDoCanal]} · ${PAGINAS[Number(m[2])]}${persona}`;
}

/** O que é a «página 0» de um I0/F0: o link da conta, que não passa pelo site. */
export const PAGINA_DAS_REDES = "Ligação da conta (bio, botão ou stories), sem página do site";
