/**
 * A JANELA E O PASSO A PASSO DA APP CLYON PRO — d156 (29-11-2026, pedida pelo
 * dono e aprovada com o CEO).
 *
 * Os parceiros que ainda vêem e aceitam pedidos no painel do site têm de passar
 * para a app CLYON Pro: no próximo ano o painel do site deixa de receber os
 * pedidos (a mesma frase do aviso d134, `FRASE_DA_DESCONTINUACAO`). Muitos têm
 * 50–70 anos, por isso tudo é curto, em letra grande, um passo de cada vez.
 *
 * - A JANELA aparece no painel a cada sessão nova e, com a sessão aberta, no
 *   máximo uma vez por dia (de Lisboa). Não aparece a quem usa a app — a mesma
 *   regra do quadro «Quem conta para os 12» do backoffice (`estadoDeUso`:
 *   abriu a app nos últimos 14 dias) —, nem no iPhone, onde a app ainda não
 *   existe (`IPHONE_USA_O_PAINEL`).
 * - O PASSO A PASSO (/app-pro/passo-a-passo) tem os mesmos passos que o email
 *   «Enviar estes passos para o meu email» e o PDF (a própria página, impressa).
 *   Um texto, três saídas: os passos estão só aqui.
 *
 * O link é o do teste fechado da CLYON Pro (`LINK_DO_TESTE_DA_APP_PRO`), o
 * mesmo do aviso d134 e da /app-pro. O «Link do programa da app» das Configs é
 * o da app de CLIENTE (`linkDeAdesaoDaAppDeCliente`): não serve aqui.
 *
 * Só regras puras e textos; a rota do email está em
 * `src/app/api/profissionais/passos-da-app/route.ts`.
 */

import { LINK_DO_TESTE_DA_APP_PRO } from "./links-da-app";
import { WHATSAPP_DA_CLYON } from "./telefone-da-clyon";
import { FRASE_DA_DESCONTINUACAO } from "./aviso-da-app-pro";
import { IPHONE_USA_O_PAINEL } from "./textos-aos-parceiros";
import { diaEmLisboa } from "./hora-de-lisboa";
import { estadoDeUso } from "./quem-conta-para-os-12";

/** Onde vivem os passos (sem sessão: abre a qualquer pessoa). */
export const CAMINHO_DOS_PASSOS = "/app-pro/passo-a-passo";
export const ENDERECO_DOS_PASSOS = `https://clyon.pt${CAMINHO_DOS_PASSOS}`;

/** «Instalar a app agora»: a página da Play no navegador (https, nunca market://). */
export const LINK_PARA_INSTALAR = LINK_DO_TESTE_DA_APP_PRO;

/** A janela do painel (texto aprovado pelo dono a 29-11-2026). */
export const JANELA_DA_APP_PRO = {
  titulo: "A CLYON Pro passa a ser só na app",
  texto:
    "Por pouco tempo ainda pode usar o site. No próximo ano, os pedidos só chegam pela app CLYON Pro. Instale-a hoje: é grátis e demora poucos minutos.",
  instalar: "Instalar a app agora",
  passoAPasso: "Como instalar, passo a passo",
  maisTarde: "Lembrar mais tarde",
} as const;

/** A ligação fixa no topo do painel, enquanto ele não usa a app. */
export const LIGACAO_FIXA = "Como instalar a app";

/** O texto pré-escrito do «Pedir ajuda pelo WhatsApp». */
export const TEXTO_DO_PEDIDO_DE_AJUDA = "Olá! Preciso de ajuda para instalar a app CLYON Pro.";
export const WHATSAPP_DA_AJUDA = `${WHATSAPP_DA_CLYON}?text=${encodeURIComponent(TEXTO_DO_PEDIDO_DE_AJUDA)}`;

export type PassoDaApp = {
  titulo: string;
  frases: string[];
  /** Um botão no passo (abre noutra aba quando é da Play). */
  botao?: { rotulo: string; href: string; foraDoSite: boolean };
};

/** Os passos, por ordem. A página, o PDF e o email lêem daqui. */
export const PASSOS_DA_APP_PRO: PassoDaApp[] = [
  {
    titulo: "Pegue no seu telemóvel Android",
    frases: [
      "A app CLYON Pro instala-se no telemóvel onde quer receber os pedidos.",
      "Faça estes passos nesse telemóvel, com calma. Pode voltar a esta página sempre que quiser.",
    ],
  },
  {
    titulo: "Veja qual é o Gmail da Play Store",
    frases: [
      "Abra a Play Store (o triângulo colorido).",
      "Toque na sua fotografia, ou na letra, no canto de cima, à direita.",
      "Por baixo do seu nome aparece um email acabado em @gmail.com. É esse o Gmail da Play Store.",
      "Se ainda não nos mandou esse Gmail, mande-o agora: só com ele na nossa lista a Play deixa instalar a app.",
    ],
    botao: { rotulo: "Mandar o meu Gmail à CLYON", href: "/app-pro?passo=2", foraDoSite: false },
  },
  {
    titulo: "Carregue em «Tornar-se testador»",
    frases: [
      "Carregue no botão abaixo. Abre a página da CLYON Pro na Google Play.",
      "Carregue em «Tornar-se testador».",
      "Se a página disser que não tem acesso, o seu Gmail ainda não está na lista: mande-nos o Gmail (passo 2) e avisamos quando estiver.",
    ],
    botao: { rotulo: "Abrir a página da app", href: LINK_DO_TESTE_DA_APP_PRO, foraDoSite: true },
  },
  {
    titulo: "Instale a app",
    frases: [
      "Na mesma página, carregue em «Transferir da Google Play».",
      "Abre a Play Store na CLYON Pro. Carregue em «Instalar» e espere que acabe.",
    ],
  },
  {
    titulo: "Abra a app e entre",
    frases: [
      "Abra a app CLYON Pro.",
      "Entre com o mesmo email e a mesma palavra-passe do site.",
      "Aceite as notificações: é assim que os pedidos novos lhe chegam a tempo.",
    ],
  },
];

/** Se a Play disser «Este item não está disponível no seu país». */
export const NAO_DISPONIVEL_NO_PAIS = {
  titulo: "Apareceu «Este item não está disponível no seu país»?",
  frases: [
    "Não tem nada a ver com o país.",
    "Quer dizer que ainda não carregou em «Tornar-se testador» (passo 3), ou que a Play Store está aberta com outra conta Google.",
    "Veja o Gmail da Play Store (passo 2), faça o passo 3 com essa conta e tente outra vez.",
    "Se continuar, peça-nos ajuda pelo WhatsApp.",
  ],
} as const;

/** A abertura da página (a frase do aviso d134). */
export const ABERTURA_DOS_PASSOS = FRASE_DA_DESCONTINUACAO;

/** O iPhone ainda não tem a app. */
export const NO_IPHONE = IPHONE_USA_O_PAINEL;

/** O assunto e o texto do email «Enviar estes passos para o meu email». */
export const ASSUNTO_DO_EMAIL_DOS_PASSOS = "Os passos para instalar a app CLYON Pro";

export function textoDoEmailDosPassos(): string {
  const blocos: string[] = ["Olá!", `Aqui estão os passos para instalar a app CLYON Pro. ${ABERTURA_DOS_PASSOS}`];
  PASSOS_DA_APP_PRO.forEach((p, i) => {
    const linhas = [`${i + 1}. ${p.titulo}`, ...p.frases];
    blocos.push(linhas.join("\n"));
    // O link do teste vai sozinho num parágrafo, para o email o pôr como ligação.
    if (p.botao?.foraDoSite) blocos.push(p.botao.href);
  });
  blocos.push([NAO_DISPONIVEL_NO_PAIS.titulo, ...NAO_DISPONIVEL_NO_PAIS.frases].join("\n"));
  blocos.push("Os mesmos passos, sempre à mão:", ENDERECO_DOS_PASSOS);
  blocos.push("Precisa de ajuda? Fale connosco pelo WhatsApp:", WHATSAPP_DA_AJUDA);
  blocos.push("A equipa da CLYON");
  return blocos.join("\n\n");
}

/* ── A janela: quando aparece ───────────────────────────────────────────── */

/** O iPhone (e o iPad) não têm a CLYON Pro: no painel não se pede para instalar. */
export function eIPhone(agenteDoNavegador: string | null | undefined): boolean {
  return /iPhone|iPad|iPod/i.test(agenteDoNavegador ?? "");
}

/** Usa a app: abriu-a nos últimos 14 dias (o «Usa» do backoffice). */
export function usaAAppPro(abertaEm: Date | null, agora: Date): boolean {
  return estadoDeUso(abertaEm, agora) === "usa";
}

/** O que fica no telemóvel depois de a janela aparecer: a sessão e o dia (de Lisboa). */
export type MarcaDaJanela = { sessao: string; dia: string };

export const CHAVE_DA_JANELA = "clyon_janela_app_pro";

/** A sessão, como se guarda: o instante em que foi emitida (`iat`), ou «sem» nos tokens antigos. */
export function idDaSessao(emitidoEm: number | null | undefined): string {
  return typeof emitidoEm === "number" && Number.isFinite(emitidoEm) ? String(emitidoEm) : "sem";
}

export function marcaDaJanela(emitidoEm: number | null | undefined, agora: Date): MarcaDaJanela {
  return { sessao: idDaSessao(emitidoEm), dia: diaEmLisboa(agora) };
}

export function lerMarcaDaJanela(texto: string | null | undefined): MarcaDaJanela | null {
  if (!texto) return null;
  try {
    const m = JSON.parse(texto) as Partial<MarcaDaJanela>;
    return typeof m.sessao === "string" && typeof m.dia === "string" ? { sessao: m.sessao, dia: m.dia } : null;
  } catch {
    return null;
  }
}

/**
 * Mostra-se a janela? Só a quem não usa a app e não está num iPhone, e só se
 * esta sessão ainda não a viu hoje: uma entrada nova (outra sessão) ou um dia
 * novo voltam a mostrá-la.
 */
export function deveMostrarAJanela(p: {
  usaAApp: boolean;
  iPhone: boolean;
  agora: MarcaDaJanela;
  guardada: MarcaDaJanela | null;
}): boolean {
  if (p.usaAApp || p.iPhone) return false;
  if (!p.guardada) return true;
  return p.guardada.sessao !== p.agora.sessao || p.guardada.dia !== p.agora.dia;
}

/** A ligação fixa «Como instalar a app»: enquanto não usar a app (e fora do iPhone). */
export function mostraALigacaoFixa(p: { usaAApp: boolean; iPhone: boolean }): boolean {
  return !p.usaAApp && !p.iPhone;
}
