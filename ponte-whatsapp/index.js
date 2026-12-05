/**
 * A PONTE DO WHATSAPP — o WhatsApp Web do número da CLYON, num Chrome sem
 * janela, a falar com o cérebro do site.
 *
 * "Quero fazer como no Winapp: o WhatsApp não oficial dentro da plataforma."
 * É a mesma cadeia — whatsapp-web.js a conduzir um Chromium por Puppeteer,
 * LocalAuth a guardar o emparelhamento, a versão da página do WhatsApp
 * controlada — só que a correr num servidor (Railway) em vez de num PC em
 * casa, e a falar com o site pelo protocolo que a rota /api/whatsapp/ponte
 * já tinha:
 *
 *   POST  {telefone, texto}                — chegou uma mensagem; devolve {meu, paraEnviar}
 *   POST  {telefone, foto: {base64, mime}} — chegou uma fotografia
 *   GET                                    — o que está na fila por enviar
 *   PATCH {ids}                            — estas saíram mesmo
 *   POST  {telefone, accao: "interromper"} — o dono respondeu à mão
 *
 * Tudo com `Authorization: Bearer <PONTE_WHATSAPP_SEGREDO>`, o mesmo segredo
 * nas variáveis do Vercel e daqui. Sem ele, o site responde 503.
 *
 * O QUE ISTO É E NÃO É: do lado da Meta é um telemóvel com o WhatsApp Web
 * aberto — indistinguível de um portátil. Não é a API oficial; a automação
 * viola os termos e o número pode ser bloqueado. Usar num número dedicado. A
 * saída definitiva é a API oficial, que o site já suporta (WHATSAPP_TOKEN).
 *
 * VARIÁVEIS:
 *   SITE_URL                — https://clyon.pt
 *   PONTE_WHATSAPP_SEGREDO  — o segredo partilhado com o site (obrigatório)
 *   PONTE_NUMERO            — 351931632622: com isto, emparelha-se por CÓDIGO
 *                             (mais fácil de ler nos logs do que um QR)
 *   VERSAO_DA_PAGINA        — vazio = o WhatsApp Web ao vivo, sem cache de
 *                             versão (desde 24-11-2026). Quando a Meta mexe na
 *                             página e a biblioteca deixa de a conhecer (o
 *                             texto anda, as fotos param), fixa-se aqui uma
 *                             versão anterior que funcione.
 *   CHROME_PATH             — o Chromium (/usr/bin/chromium na imagem)
 *   INTERVALO_MS            — de quanto em quanto tempo vai buscar a fila (5000)
 *   PASTA_DA_SESSAO         — onde guarda o emparelhamento (volume no Railway)
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { execFileSync } from "node:child_process";
import pkg from "whatsapp-web.js";
import qrcode from "qrcode-terminal";
import { deveSairAgora, CODIGO_DA_SAIDA_DIARIA } from "./saida-diaria.js";
import { editarMensagem, EdicaoQueNaoSaiu, corpoDaConfirmacao } from "./editar-mensagem.js";
import { enviarComOLid, NumeroSemWhatsApp } from "./numero-sem-lid.js";

const { Client, LocalAuth, MessageMedia } = pkg;

const SITE = (process.env.SITE_URL ?? "https://clyon.pt").replace(/\/+$/, "");
const SEGREDO = process.env.PONTE_WHATSAPP_SEGREDO ?? "";
const NUMERO = (process.env.PONTE_NUMERO ?? "").replace(/\D/g, "");
const INTERVALO = Math.max(2000, Number(process.env.INTERVALO_MS ?? 5000));
const PASTA = process.env.PASTA_DA_SESSAO ?? "./auth";
const VERSAO_FIXA = (process.env.VERSAO_DA_PAGINA ?? "").trim();
const CHROME = process.env.CHROME_PATH ?? "/usr/bin/chromium";

const VERSOES = "https://raw.githubusercontent.com/wppconnect-team/wa-version/main";

if (!SEGREDO) {
  console.error("[ponte] Falta PONTE_WHATSAPP_SEGREDO — sem ele o site recusa a ponte (401).");
  process.exit(1);
}

const log = (...a) => console.log(new Date().toISOString(), "[ponte]", ...a);

/*
 * UM ERRO SEM DONO NÃO MATA A PONTE A MEIO DE EMPARELHAR — 24-11-2026.
 *
 * A biblioteca volta a correr o `inject` em cada navegação da página
 * (framenavigated) sem apanhar o erro; no Node 22 um erro assim termina o
 * processo — e, se for logo depois de o telemóvel aceitar o código, leva o
 * emparelhamento com ele. Escreve-se e segue: os guardas de baixo (o pulso,
 * «emparelhada e nunca pronta») continuam a sair quando é mesmo avaria.
 */
process.on("unhandledRejection", (e) => {
  log("erro sem dono (a ponte continua):", e?.stack ?? e?.message ?? e);
});

/*
 * QUE VERSÃO ESTÁ A CORRER — 23-10-2026.
 *
 * Durante a avaria do Railway de 21-10-2026 dois commits da ponte não
 * chegaram a ser construídos, e passou-se um dia sem se saber que a ponte
 * activa era a de antes: nada nos registos o dizia. Agora a primeira linha
 * diz o commit (o Railway põe-no em RAILWAY_GIT_COMMIT_SHA) e a versão do
 * whatsapp-web.js que o `npm install` trouxe — é ela que muda quando as
 * fotografias deixam de descarregar.
 */
function versaoDaBiblioteca() {
  try {
    const caminho = path.join(process.cwd(), "node_modules", "whatsapp-web.js", "package.json");
    return JSON.parse(fs.readFileSync(caminho, "utf8")).version ?? "?";
  } catch {
    return "?";
  }
}
log(
  "código",
  (process.env.RAILWAY_GIT_COMMIT_SHA ?? "sem commit").slice(0, 8),
  "· whatsapp-web.js",
  versaoDaBiblioteca(),
);

/**
 * UMA PORTA À ESCUTA — e o que ela resolve, que não é o que parece.
 *
 * A ponte nunca recebeu um pedido: só faz pedidos para fora. Isso deixa-a
 * sem nenhuma forma de alguém lhe perguntar «estás viva?» a não ser ir ao
 * painel do site ver a hora do último carimbo — que é precisamente o sinal
 * que falha quando ela adormece. Quem quer saber tem de perguntar à vítima.
 *
 * ⚠️ ISTO NÃO IMPEDE O RAILWAY DE A ADORMECER, e é melhor não acreditar que
 * impede. O *App Sleeping* adormece por falta de tráfego A ENTRAR, e ter uma
 * porta aberta não faz entrar tráfego nenhum. Essa definição desliga-se no
 * painel do Railway, em Settings, e não se resolve com código.
 *
 * O que isto dá é três coisas reais:
 *   · perguntar-lhe o estado de fora, sem depender do site;
 *   · um caminho para o Railway confirmar a saúde no arranque, se se quiser;
 *   · um alvo para um ping de fora, que É tráfego a entrar — e esse mantém-na
 *     acordada mesmo com o adormecer ligado.
 *
 * Abre-se ANTES do Chromium de propósito: o Chromium demora um minuto a
 * levantar-se, e uma porta que só abre ao fim de um minuto é uma porta que o
 * Railway já deu por fechada.
 */
const PORTA = Number(process.env.PORT ?? 8080);

/** Preenchido pelo resto do ficheiro. É o que a porta conta a quem pergunta. */
const saude = {
  arrancouEm: new Date().toISOString(),
  ligado: () => false,
  ultimaRondaBoa: () => 0,
  despachoPresoHa: () => 0,
  emparelhadaSemFicarProntaHa: () => 0,
};

/**
 * AS FOTOGRAFIAS QUE NÃO DESCARREGARAM — 15-11-2026 (decisão d34). Uma conta
 * simples dos últimos 7 dias, para a porta (`/`) a mostrar: é o sinal de que a
 * página do WhatsApp Web mudou e as fotografias se estão a perder. Vive na
 * memória — um reinício recomeça-a; a conta certa está no fio do site (a marca
 * «[fotografia não descarregada]»).
 */
const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;
const imagensQueFalharam = [];
function contarImagemQueFalhou(agora = Date.now()) {
  imagensQueFalharam.push(agora);
  while (imagensQueFalharam.length > 0 && agora - imagensQueFalharam[0] > SEMANA_MS) imagensQueFalharam.shift();
}
function imagensQueFalharamNaSemana(agora = Date.now()) {
  return imagensQueFalharam.filter((t) => agora - t <= SEMANA_MS).length;
}

/**
 * A FOTOGRAFIA TENTA-SE TRÊS VEZES — 17-11-2026 (decisão d57).
 *
 * Uma fotografia que não descarrega à primeira descarrega muitas vezes à
 * segunda: o WhatsApp Web ainda a está a buscar ao telemóvel. Antes, à
 * primeira falha ia logo a marca de «não descarregada», e a Vitória pedia ao
 * cliente para a reenviar — uma fotografia que tinha chegado. Agora espera-se
 * um pouco (1,5 s e depois 4 s) e só à terceira falha se dá por perdida. E o
 * registo diz o tipo do ficheiro e a versão da página, para se saber se foi a
 * página do WhatsApp Web que mudou.
 */
const ESPERAS_DA_FOTOGRAFIA_MS = [1500, 4000];
let versaoDaPaginaCarregada = null;

/**
 * A FOTOGRAFIA DESCARREGADA À NOSSA MANEIRA — 18-11-2026.
 *
 * A 18-11 TODAS as fotografias falhavam, com um erro de uma letra («r») nos
 * registos. A causa é da biblioteca: o `Message.downloadMedia()` da
 * whatsapp-web.js 1.34.7 chama o `downloadAndMaybeDecrypt` da página SEM o
 * `mimetype`; a página nova do WhatsApp Web toma-o por
 * «application/octet-stream» e recusa-o para uma imagem
 * («InvalidMediaFileType»). Só se via quando a fotografia não estava já em
 * cache — ou seja, quase sempre (whatsapp-web.js, issue 201908; ainda sem
 * versão que o corrija).
 *
 * Aqui faz-se a mesma conta que a biblioteca, COM o `mimetype`, sem mexer
 * no node_modules. Devolve {data, mimetype} ou {erro} — o erro por extenso
 * (nome e mensagem), para o registo dizer mais do que uma letra. A
 * biblioteca fica como segunda tentativa (`descarregarComTentativas`).
 */
/**
 * O ID DA MENSAGEM, MESMO QUANDO A BIBLIOTECA NÃO O DÁ — d200 (03-12-2026).
 * A 03-12 todas as fotografias falharam com «sem página ou sem id», e depois
 * «r» na segunda tentativa: na página 2.3000.x do WhatsApp Web o `msg.id`
 * pode vir sem o `_serialized`. Vai-se buscar aos dados crus (`_data.id`), ou
 * monta-se com as três partes (fromMe_remote_id), como o WhatsApp o escreve.
 * Devolve também o id curto, para a página procurar a mensagem por ele.
 */
function idDaMensagem(msg) {
  const id = msg?.id ?? msg?._data?.id ?? null;
  const serializado = msg?.id?._serialized ?? msg?._data?.id?._serialized ?? null;
  const curto = id?.id ?? null;
  const remoto = typeof id?.remote === "string" ? id.remote : id?.remote?._serialized ?? null;
  const montado = !serializado && curto && remoto ? `${id.fromMe ? "true" : "false"}_${remoto}_${curto}` : null;
  return { completo: serializado ?? montado, curto };
}

async function descarregarPelaPagina(msg) {
  const pagina = client?.pupPage;
  const { completo, curto } = idDaMensagem(msg);
  if (!pagina) return { erro: "sem página" };
  if (!completo && !curto) return { erro: "sem id (nem em msg.id, nem em _data.id)" };
  return pagina
    .evaluate(async (msgId, idCurto) => {
      const porExtenso = (e) => [e?.name, e?.message, e?.status].filter(Boolean).join(" ") || String(e);
      try {
        const Colecoes = window.require("WAWebCollections");
        const m =
          (msgId && Colecoes.Msg.get(msgId)) ||
          (msgId && (await Colecoes.Msg.getMessagesById([msgId]))?.messages?.[0]) ||
          // Pelo id curto, entre as mensagens que a página já tem.
          (idCurto && (Colecoes.Msg.getModelsArray?.() ?? []).find((x) => x?.id?.id === idCurto));
        if (!m) return { erro: "mensagem não encontrada na página" };
        if (!m.directPath || !m.mediaKey) {
          // Ainda sem os dados do ficheiro: pede-se à página que os vá buscar.
          await m.downloadMedia?.({ downloadEvenIfExpensive: true, rmrReason: 1 }).catch(() => {});
        }
        if (!m.directPath) return { erro: `sem directPath (estado ${m.mediaData?.mediaStage ?? "?"})` };
        const qpl = {
          addAnnotations() {
            return this;
          },
          addPoint() {
            return this;
          },
        };
        const bytes = await window.require("WAWebDownloadManager").downloadManager.downloadAndMaybeDecrypt({
          directPath: m.directPath,
          encFilehash: m.encFilehash,
          filehash: m.filehash,
          mediaKey: m.mediaKey,
          mediaKeyTimestamp: m.mediaKeyTimestamp,
          type: m.type,
          mimetype: m.mimetype,
          signal: new AbortController().signal,
          downloadQpl: qpl,
        });
        const data = await window.WWebJS.arrayBufferToBase64Async(bytes);
        return data ? { data, mimetype: m.mimetype } : { erro: "vazio" };
      } catch (e) {
        return { erro: porExtenso(e) };
      }
    }, completo, curto)
    .catch((e) => ({ erro: e?.message ?? String(e) }));
}

async function descarregarComTentativas(msg, telefone) {
  for (let tentativa = 0; tentativa <= ESPERAS_DA_FOTOGRAFIA_MS.length; tentativa++) {
    // Primeiro a nossa (com o mimetype), depois a da biblioteca — ver `descarregarPelaPagina`.
    const nossa = await descarregarPelaPagina(msg);
    if (nossa?.data) {
      if (tentativa > 0) log("foto de", telefone, "descarregou à tentativa", tentativa + 1);
      return nossa;
    }
    log("foto de", telefone, "— tentativa", tentativa + 1, "pela página falhou:", nossa?.erro ?? "?");
    const media = await msg.downloadMedia().catch((e) => {
      log("foto de", telefone, "— tentativa", tentativa + 1, "falhou:", e?.message ?? e);
      return null;
    });
    if (media?.data) {
      if (tentativa > 0) log("foto de", telefone, "descarregou à tentativa", tentativa + 1);
      return media;
    }
    if (tentativa < ESPERAS_DA_FOTOGRAFIA_MS.length) {
      await new Promise((r) => setTimeout(r, ESPERAS_DA_FOTOGRAFIA_MS[tentativa]));
    }
  }
  log(
    "foto de", telefone, "sem bytes depois de", ESPERAS_DA_FOTOGRAFIA_MS.length + 1, "tentativas —",
    "tipo:", msg.type, "ficheiro:", msg._data?.mimetype ?? "?",
    "página do WhatsApp Web:", versaoDaPaginaCarregada ?? "a da biblioteca",
  );
  return null;
}

http
  .createServer((req, res) => {
    const agora = Date.now();
    const boa = saude.ultimaRondaBoa();
    const preso = saude.despachoPresoHa();
    const corpo = {
      ok: saude.ligado() && boa > 0 && agora - boa < 60_000 && preso < 60_000,
      ligadoAoWhatsApp: saude.ligado(),
      arrancouEm: saude.arrancouEm,
      segundosDesdeAUltimaRonda: boa > 0 ? Math.round((agora - boa) / 1000) : null,
      despachoPresoHaSegundos: preso ? Math.round(preso / 1000) : null,
      emparelhadaSemFicarProntaHaSegundos: saude.emparelhadaSemFicarProntaHa()
        ? Math.round(saude.emparelhadaSemFicarProntaHa() / 1000)
        : null,
      imagensQueNaoDescarregaramNaSemana: imagensQueFalharamNaSemana(agora),
      ultimaImagemQueNaoDescarregou: imagensQueFalharam.length
        ? new Date(imagensQueFalharam[imagensQueFalharam.length - 1]).toISOString()
        : null,
    };
    /*
     * `/` RESPONDE SEMPRE 200, e `/pronto` é que julga.
     *
     * São duas perguntas diferentes e misturá-las custa caro: o Railway usa
     * a raiz para saber se o contentor subiu, e durante o arranque — abrir o
     * Chromium, emparelhar — esta ponte não está pronta e demora um minuto
     * ou mais. Um 503 aí é um deploy dado por falhado a meio de um arranque
     * que estava a correr bem.
     *
     * Quem quiser vigiar de fora se ela está MESMO a trabalhar pergunta ao
     * `/pronto`, e esse diz que não quando não está.
     */
    const julga = (req.url ?? "/").startsWith("/pronto");
    res.writeHead(julga && !corpo.ok ? 503 : 200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(corpo));
  })
  .on("error", (e) =>
    /*
     * A PORTA É UM LUXO, E A PONTE NÃO MORRE POR CAUSA DE UM LUXO.
     *
     * Sem isto, um `EADDRINUSE` — dois contentores a trocar de lugar, uma
     * porta herdada — era um erro não apanhado, e o processo morria. Um
     * servidor de diagnóstico que mata o que devia diagnosticar é a pior
     * troca possível.
     */
    log("não consegui abrir a porta", PORTA, "-", e.message, "— sigo sem ela"),
  )
  .listen(PORTA, () => log("à escuta na porta", PORTA, "— /  responde com o estado"));

// ── O site ─────────────────────────────────────────────────────────────────

/**
 * NENHUM PEDIDO AO SITE FICA PENDURADO PARA SEMPRE — 23-09-2026.
 *
 * O `fetch` não traz prazo nenhum. Um pedido que não responda deixa a ronda da
 * fila a meio, e a ronda tem uma tranca (`aBuscar`) que só se levanta no fim:
 * as rondas seguintes desistem em silêncio, a ponte deixa de carimbar a hora
 * no site, e não escreve uma linha a dizer porquê. Fica de pé, muda, e o
 * painel diz «a ponte não vem há 1 h» sem ninguém saber de quê.
 *
 * Trinta segundos é seis vezes o intervalo da ronda. Chega de sobra para um
 * arranque a frio do Vercel, e não chega para esconder um site que não
 * responde.
 */
const PRAZO_DO_PEDIDO_MS = 30_000;

/**
 * O maior áudio que se manda ao site, em base64 (uns 3 MB de som — muitos
 * minutos de nota de voz). Acima disto o Vercel recusa o corpo do pedido, e o
 * cliente não levava resposta nenhuma; assim leva «escreva, por favor».
 */
const AUDIO_MAXIMO_BASE64 = 4_000_000;

async function site(metodo, corpo) {
  const res = await fetch(`${SITE}/api/whatsapp/ponte`, {
    method: metodo,
    // d164: «sei enviar imagens» — só assim o site nos dá as linhas de imagem da fila.
    // d208: «sei editar» — só assim o site nos dá as edições da mensagem das propostas.
    headers: {
      Authorization: `Bearer ${SEGREDO}`,
      "Content-Type": "application/json",
      "X-Ponte-Imagens": "1",
      "X-Ponte-Edita": "1",
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(PRAZO_DO_PEDIDO_MS),
  });
  if (!res.ok) {
    const texto = await res.text().catch(() => "");
    throw new Error(`${metodo} ${res.status} ${texto.slice(0, 200)}`);
  }
  return res.json();
}

/**
 * O site está de pé e aceita-nos? Vale a pena perguntar ANTES de abrir o
 * Chromium: um 503 aqui é o Vercel sem o segredo, e um 401 é o segredo
 * trocado — dois enganos que de outra forma só apareceriam depois de
 * emparelhar o telemóvel, quando já ninguém percebe o que correu mal.
 */
async function confirmarOSite() {
  try {
    await site("GET");
    log("o site aceitou a ponte.");
    return true;
  } catch (e) {
    const m = String(e.message);
    if (m.includes(" 503 ")) {
      log("O SITE AINDA NÃO TEM O SEGREDO (503).");
      log("No Vercel › projecto clyon-site › Settings › Environment Variables:");
      log("  PONTE_WHATSAPP_SEGREDO = <o mesmo valor que puseste aqui>, em Production; depois Redeploy.");
    } else if (m.includes(" 401 ")) {
      log("O SEGREDO NÃO É O MESMO NOS DOIS LADOS (401). Compare o valor no Vercel e aqui.");
    } else {
      log("não consegui falar com", SITE, "-", m);
    }
    return false;
  }
}

// ── O WhatsApp ─────────────────────────────────────────────────────────────

/** Os ids das mensagens que NÓS enviámos — para não as tomar por respostas do dono. */
const enviadasPorMim = new Set();

/*
 * O QUE ESTAMOS A ENVIAR NESTE MOMENTO — e porque é que o id não chega.
 *
 * `enviadasPorMim` guarda o ID da mensagem. Mas o id só existe DEPOIS de o
 * `sendMessage` resolver, e o `message_create` dispara ANTES disso. Nessa
 * fresta, a ponte via a mensagem do PRÓPRIO assistente como "o dono respondeu
 * à mão" e entregava a conversa: o assistente respondia uma vez e ficava mudo
 * para sempre naquele número, sem nada nos registos a dizer porquê.
 *
 * Foi o que se viu a 10-09-2026: o número de um cliente (aqui, um fictício:
 * 351912345678 — o verdadeiro não fica escrito no código) tinha como última mensagem uma
 * SAÍDA às 14:17 e estava entregue a uma pessoa "desde 14:17" — calou-se com
 * a própria mensagem. Uma corrida, por isso às vezes passava e às vezes não;
 * do lado de fora parecia o assistente a "travar".
 *
 * A marca põe-se ANTES de enviar e vai pelo TEXTO, e não pelo número: entre o
 * que sai daqui e o que volta no evento pode haver um @lid pelo meio, e o
 * texto é a única coisa que não muda.
 */
const aEnviarAgora = new Map();
const chaveDoEnvio = (texto) => String(texto ?? "").trim();

function marcarAEnviar(chave) {
  aEnviarAgora.set(chave, (aEnviarAgora.get(chave) ?? 0) + 1);
}

function desmarcarAEnviar(chave) {
  const n = aEnviarAgora.get(chave);
  if (n == null) return;
  if (n <= 1) aEnviarAgora.delete(chave);
  else aEnviarAgora.set(chave, n - 1);
}

/**
 * O que o dono mandou à mão, em texto — 21-10-2026. A mensagem escrita tal e
 * qual; um anexo ou uma chamada, pelo que é (e a legenda, se a houver). O
 * site guarda-o no fio para saber que a conversa teve resposta.
 */
function textoDaMao(msg) {
  const t = String(msg.body ?? "").trim();
  const comLegenda = (marca) => (t ? `${marca} ${t}` : marca);
  switch (msg.type) {
    case "chat":
      return t.slice(0, 4000);
    case "image":
      return comLegenda("[imagem]");
    case "video":
      return comLegenda("[vídeo]");
    case "ptt":
    case "audio":
      return "[áudio]";
    case "document":
      return "[documento]";
    case "sticker":
      return "[autocolante]";
    case "call_log":
      return "[chamada]";
    // Estes só aparecem no retrato do telemóvel (23-10-2026) — ver `retratarOTelemovel`.
    case "location":
      return "[localização]";
    case "vcard":
    case "multi_vcard":
      return "[contacto]";
    case "revoked":
      return "[mensagem apagada]";
    case "ciphertext":
      return "[mensagem]";
    default:
      return t.slice(0, 4000);
  }
}

/** Consome uma marca. Devolve true se a mensagem que saiu era nossa. */
function eraNossa(texto) {
  const chave = chaveDoEnvio(texto);
  if (!chave || !aEnviarAgora.has(chave)) return false;
  desmarcarAEnviar(chave);
  return true;
}
let ligado = false;
saude.ligado = () => ligado;
let client = null;

function chatIdDe(telefone) {
  let d = String(telefone).replace(/\D/g, "");
  if (d.length === 9 && d.startsWith("9")) d = "351" + d;
  return `${d}@c.us`;
}

function telefoneDe(id) {
  if (typeof id !== "string" || !id.endsWith("@c.us")) return null;
  return id.split("@")[0];
}

/** Os dígitos de um identificador, venha ele como texto ou como objecto. */
function soDigitos(v) {
  if (v && typeof v === "object") v = v._serialized ?? v.user ?? "";
  return String(v ?? "").replace(/\D/g, "");
}

/**
 * O número do OUTRO LADO da conversa, seja qual for o feitio do identificador.
 *
 * O WhatsApp antigo dizia `351912345678@c.us` — o número estava à vista. O
 * novo identifica muitos contactos por `@lid`, um número interno que não é o
 * telefone de ninguém, e nas contas de empresa isso é a regra e não a
 * excepção.
 *
 * O outro lado, e não quem escreveu: numa mensagem que SAI, quem escreveu
 * somos nós, mas o número que interessa é o de quem a recebe. Confundir as
 * duas coisas custou caro — ver a nota da entrega em `message_create`.
 *
 * Devolve null só quando não há mesmo nada a fazer — e nesse caso quem chama
 * escreve nos registos, porque desistir em silêncio foi o que nos custou uma
 * tarde: as mensagens chegavam ao WhatsApp e a ponte não dizia uma palavra.
 */
async function telefoneDaMensagem(msg, bruto) {
  const directo = telefoneDe(bruto);
  if (directo) return directo;

  /*
   * O teste que separa um telefone de um @lid: um telefone tem entre 8 e 15
   * dígitos, e — isto é que importa — nunca é igual ao próprio @lid. Sem esta
   * segunda metade, aceitámos o 143207765696672 como se fosse um número, e a
   * resposta do assistente ficou endereçada a ninguém.
   */
  const oLid = soDigitos(bruto.split("@")[0]);
  const bom = (d) => d.length >= 8 && d.length <= 15 && d !== oLid;

  // 1. O WhatsApp novo manda o telefone de quem escreveu ao lado do @lid. Só
  //    serve nas que entram: numa que sai, quem escreveu somos nós.
  if (!msg.fromMe) {
    const doPacote = soDigitos(msg._data?.senderPn);
    if (bom(doPacote)) return doPacote;
  }

  // 2. A troca de @lid por telefone. Esta vale nos DOIS sentidos, porque o
  //    que se troca é o identificador da conversa, e a conversa é a mesma
  //    quer a mensagem entre quer saia.
  try {
    if (typeof client?.getContactLidAndPhone === "function") {
      const [par] = await client.getContactLidAndPhone([bruto]);
      const n = soDigitos(par?.pn);
      if (bom(n)) return n;
    }
  } catch (e) {
    log("a troca de @lid por telefone falhou para", bruto, "—", e.message);
  }

  // 3. O contacto. Às vezes traz o número; às vezes devolve o @lid outra vez.
  //    Também só nas que entram: `getContact` de uma que sai devolve-nos a nós.
  if (!msg.fromMe) {
    try {
      const contacto = await msg.getContact();
      const n = soDigitos(contacto?.number ?? contacto?.id?.user);
      if (bom(n)) return n;
    } catch (e) {
      log("não consegui ler o contacto de", bruto, "—", e.message);
    }
  }

  log("não sei tirar o telefone de", bruto, "— o pacote traz:", Object.keys(msg._data ?? {}).join(","));
  return null;
}

/**
 * A versão da página do WhatsApp Web a carregar — 24-11-2026: AO VIVO.
 *
 * Sem `VERSAO_DA_PAGINA` carrega-se o WhatsApp Web verdadeiro, ao vivo, sem
 * cache de versão (`webVersionCache: { type: "none" }`): a biblioteca não
 * intercepta nada. Antes ia-se buscar a versão actual ao repositório das
 * versões e servia-se o HTML guardado no lugar de https://web.whatsapp.com/.
 * Desde a rota /login (24-11), esse HTML é o de quem NÃO tem sessão: depois
 * de o telemóvel aceitar o código a página volta a /, recebia outra vez o
 * HTML guardado, e o emparelhamento nunca fechava («Não foi possível ligar o
 * dispositivo» no telemóvel, nada no registo).
 *
 * Com a variável posta, manda ela: é o botão de emergência para quando a
 * versão nova parte alguma coisa (cache remota dessa versão).
 */
async function versaoDaPagina() {
  return VERSAO_FIXA || null;
}

/**
 * O USER-AGENT DO CHROMIUM QUE CORRE — 24-11-2026.
 *
 * Por omissão a biblioteca diz que é um Chrome 101 num Mac, num motor que é
 * de 2026. Diz-se agora a verdade: o Chromium do contentor, em Linux, com a
 * versão dele. Se não se conseguir ler a versão, fica o da biblioteca.
 */
let agenteLido = null;
function agenteDoChromium() {
  if (agenteLido !== null) return agenteLido || undefined;
  agenteLido = "";
  try {
    const saida = execFileSync(CHROME, ["--version"], { timeout: 15_000, encoding: "utf8" });
    const principal = /(\d+)\.\d+\.\d+\.\d+/.exec(saida)?.[1];
    if (principal) {
      agenteLido =
        `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) ` +
        `Chrome/${principal}.0.0.0 Safari/537.36`;
    }
  } catch (e) {
    log("não li a versão do Chromium (fica o user-agent da biblioteca):", e.message);
  }
  return agenteLido || undefined;
}

/**
 * O QUE A PÁGINA FAZ ENQUANTO EMPARELHA — 24-11-2026.
 *
 * A 24-11 o telemóvel aceitava o código, ficava «A ligar…» e falhava, e o
 * registo não tinha nada além dos QR. Agora diz cada passo: a rota da página
 * quando muda (/login ↔ /), o estado da ligação e de que módulo vem
 * (WAWebSocketModel = a app inteira; BackendEventBus = a página de login), e
 * a versão da página ao vivo. Pára quando fica LIGADA ou quando o cliente
 * muda (novo arranque).
 *
 * Também guarda contra um `ready` que nunca chega: com a ligação CONNECTED na
 * app inteira, conta como emparelhada para o guarda de `emparelhadaDesde`
 * (10 min e sai, e o Railway levanta-a com a sessão do volume).
 */
function vigiarAPagina(este) {
  let pagina = null;
  let ultimo = "";
  const relogio = setInterval(async () => {
    if (client !== este || ligado || aSair) {
      clearInterval(relogio);
      return;
    }
    if (!pagina) {
      pagina = este.pupPage ?? null;
      if (!pagina) return;
      pagina.on("framenavigated", (f) => {
        if (f !== pagina.mainFrame()) return;
        let rota = f.url();
        try {
          rota = new URL(rota).pathname;
        } catch {
          /* fica o endereço como veio */
        }
        log("página: navegou para", rota);
      });
    }
    try {
      const v = await pagina.evaluate(() => {
        const modelo = window.require?.("WAWebSocketModel");
        const bus = window.require?.("WAWebBackendEventBus");
        return {
          rota: location.pathname,
          estado: modelo?.Socket?.state ?? bus?.BackendEventBus?.socketState ?? null,
          de: modelo?.Socket ? "WAWebSocketModel" : bus?.BackendEventBus ? "BackendEventBus" : "nenhum",
          versao: window.Debug?.VERSION ?? null,
        };
      });
      if (v.versao && v.versao !== versaoDaPaginaCarregada) {
        versaoDaPaginaCarregada = v.versao;
        log("página do WhatsApp Web ao vivo:", v.versao);
      }
      const agora = `${v.rota} ${v.estado} ${v.de}`;
      if (agora !== ultimo) {
        ultimo = agora;
        log("estado da ligação:", v.estado ?? "—", "· rota", v.rota, "· de", v.de);
      }
      if (v.estado === "CONNECTED" && v.de === "WAWebSocketModel" && !emparelhadaDesde && !ligado) {
        emparelhadaDesde = Date.now();
        log("ligação aberta na app inteira — à espera do «pronto» (prazo de", PRAZO_PARA_FICAR_PRONTA_MS / 60_000, "min)");
      }
    } catch {
      /* a página está a meio de uma navegação: a volta seguinte lê */
    }
  }, 3000);
  relogio.unref();
}

async function enviar(telefone, texto) {
  if (!client || !ligado) throw new Error("WhatsApp não está ligado");
  // A marca ANTES do envio: o `message_create` chega enquanto o `sendMessage`
  // ainda não resolveu, e é essa a fresta por onde o assistente se calava.
  const chave = chaveDoEnvio(texto);
  marcarAEnviar(chave);
  let m;
  try {
    // d225: «No LID for user» — pergunta-se o LID ao WhatsApp e tenta-se uma vez mais.
    m = await enviarComOLid(client, chatIdDe(telefone), () => client.sendMessage(chatIdDe(telefone), texto));
  } catch (e) {
    desmarcarAEnviar(chave);
    throw e;
  }
  if (m?.id?._serialized) enviadasPorMim.add(m.id._serialized);
  if (enviadasPorMim.size > 2000) {
    for (const id of [...enviadasPorMim].slice(0, 1000)) enviadasPorMim.delete(id);
  }
  /*
   * A marca cai passado um minuto. Se ficasse para sempre, o dia em que o
   * dono escrevesse à mão exactamente o mesmo texto que o assistente já
   * mandara, a entrega dele não disparava — e o erro trocava de lado.
   */
  const t = setTimeout(() => desmarcarAEnviar(chave), 60_000);
  if (typeof t.unref === "function") t.unref();
  // d208: o id do WhatsApp volta ao site — é por ele que a mensagem das propostas se edita.
  return m?.id?._serialized ?? null;
}

/*
 * A EDIÇÃO DA MENSAGEM DAS PROPOSTAS — d208 (03-12-2026). Com as mesmas
 * guardas do envio: a marca ANTES (se o WhatsApp Web devolver a edição como
 * uma mensagem nossa, não é «o dono respondeu à mão») e o id guardado. Ver
 * `editar-mensagem.js`.
 */
async function editar(waId, texto) {
  if (!client || !ligado) throw new Error("WhatsApp não está ligado");
  const chave = chaveDoEnvio(texto);
  marcarAEnviar(chave);
  let id;
  try {
    id = await editarMensagem(client, waId, texto);
  } finally {
    const t = setTimeout(() => desmarcarAEnviar(chave), 60_000);
    if (typeof t.unref === "function") t.unref();
  }
  if (id) enviadasPorMim.add(id);
  return id;
}

/*
 * UMA IMAGEM POR URL — d164 (30-11-2026): a viatura da proposta por carga,
 * logo a seguir ao texto. A ponte vai buscá-la ao site (só https, só imagem,
 * no máximo 5 MB, com prazo) e envia-a com a legenda, pelo mesmo caminho e com
 * as mesmas guardas do texto (a marca ANTES do envio, o id guardado).
 *
 * `ImagemQueNaoAbriu` é a imagem que nem se conseguiu ir buscar: não adianta
 * tentar outra vez — o site risca-a e regista porquê, e o texto já seguiu.
 * Um erro ao ENVIAR fica na fila, como o do texto.
 */
class ImagemQueNaoAbriu extends Error {}

const IMAGEM_MAXIMA_BYTES = 5_000_000;

/**
 * Imagens a sair neste momento sem legenda: o `message_create` delas traz o
 * corpo vazio e a marca pelo texto não as apanha — sem isto, a imagem da
 * própria ponte entregava a conversa a uma pessoa.
 */
let imagensSemLegendaAEnviar = 0;

/*
 * DE ONDE PODE VIR UMA IMAGEM — d189 (02-12-2026): só dos sítios da CLYON (o
 * site e o Vercel Blob público). A MESMA lista de src/lib/imagens-do-whatsapp.ts
 * (o teste d189 prende as duas iguais). Sem seguir redireccionamentos: um 302
 * para outro sítio anulava a lista.
 */
const ANFITRIOES_DAS_IMAGENS = ["clyon.pt", "www.clyon.pt"];
const SUFIXOS_DAS_IMAGENS = [".public.blob.vercel-storage.com"];

function imagemDeSitioPermitido(valor) {
  let u;
  try {
    u = new URL(String(valor ?? "").trim());
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  if (u.port && u.port !== "443") return false;
  if (u.username || u.password) return false;
  const host = u.hostname.toLowerCase();
  return (
    ANFITRIOES_DAS_IMAGENS.includes(host) ||
    SUFIXOS_DAS_IMAGENS.some((s) => host.endsWith(s) && host.length > s.length)
  );
}

async function buscarImagem(url) {
  if (!/^https:\/\//.test(String(url ?? ""))) throw new ImagemQueNaoAbriu("o endereço não é https");
  if (!imagemDeSitioPermitido(url)) throw new ImagemQueNaoAbriu("o endereço não é de um sítio da CLYON");
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(PRAZO_DO_PEDIDO_MS), redirect: "error" });
  } catch (e) {
    throw new ImagemQueNaoAbriu(`não descarregou (${e.message})`);
  }
  if (!res.ok) throw new ImagemQueNaoAbriu(`o site respondeu ${res.status}`);
  const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!/^image\/(png|jpe?g|webp)$/.test(mime)) throw new ImagemQueNaoAbriu(`não é imagem (${mime || "sem tipo"})`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length === 0 || bytes.length > IMAGEM_MAXIMA_BYTES) throw new ImagemQueNaoAbriu(`tamanho ${bytes.length} bytes`);
  const nome = decodeURIComponent(new URL(url).pathname.split("/").pop() || "imagem");
  return new MessageMedia(mime, bytes.toString("base64"), nome, bytes.length);
}

async function enviarImagem(telefone, url, legenda) {
  if (!client || !ligado) throw new Error("WhatsApp não está ligado");
  const media = await buscarImagem(url);
  const texto = String(legenda ?? "").trim();
  const chave = chaveDoEnvio(texto);
  if (chave) marcarAEnviar(chave);
  else imagensSemLegendaAEnviar++;
  let m;
  try {
    m = await enviarComOLid(client, chatIdDe(telefone), () =>
      client.sendMessage(chatIdDe(telefone), media, texto ? { caption: texto } : {}),
    );
  } catch (e) {
    if (chave) desmarcarAEnviar(chave);
    else imagensSemLegendaAEnviar = Math.max(0, imagensSemLegendaAEnviar - 1);
    throw e;
  }
  if (m?.id?._serialized) enviadasPorMim.add(m.id._serialized);
  const t = setTimeout(() => {
    if (chave) desmarcarAEnviar(chave);
    else imagensSemLegendaAEnviar = Math.max(0, imagensSemLegendaAEnviar - 1);
  }, 60_000);
  if (typeof t.unref === "function") t.unref();
}

/** Envia o que o site mandou e confirma-lhe, uma a uma — só se risca o que saiu. */
/*
 * AS MENSAGENS SAÍAM A DOBRAR, e a culpa era desta função ser chamada por dois
 * caminhos que leem a mesma fila: a resposta ao POST já traz o que há para
 * enviar, e a ronda vai buscá-lo outra vez de cinco em cinco segundos. Como a
 * fila só se risca DEPOIS de a mensagem sair — de propósito, para nada se
 * perder se a ponte cair a meio —, uma ronda que passe nesse intervalo vê a
 * mesma mensagem por enviar e manda-a segunda vez. O cliente recebia duas
 * saudações iguais, seguidas.
 *
 * Duas trancas, porque uma só não chegava:
 *
 *   `jaDespachadas` — um id que já saiu (ou está a sair) não volta a sair,
 *   mesmo que a fila ainda o mostre. Se o envio falhar, o id sai da lista e a
 *   ronda seguinte tenta de novo, como sempre.
 *
 *   `despachando` — os dois caminhos entram em fila indiana. Sem isto, ambos
 *   liam o Set antes de qualquer um lá escrever, e passavam os dois.
 */
const jaDespachadas = new Set();
let despachando = Promise.resolve();

function despachar(paraEnviar) {
  despachando = despachando.then(() => despacharPorOrdem(paraEnviar)).catch(() => {});
  return despachando;
}

async function despacharPorOrdem(paraEnviar) {
  /*
   * A ORDEM DE CADA CONVERSA — d164. Se uma mensagem a um número não saiu, as
   * seguintes a esse número esperam pela ronda seguinte: a imagem da viatura
   * nunca chega antes do texto da proposta.
   */
  const falhouPara = new Set();
  for (const m of paraEnviar ?? []) {
    if (jaDespachadas.has(m.id)) continue;
    if (falhouPara.has(m.telefone)) continue;
    jaDespachadas.add(m.id);
    try {
      let waId = null;
      if (m.editar) await editar(m.editar, m.texto);
      else if (m.imagem) await enviarImagem(m.telefone, m.imagem, m.texto);
      else waId = await enviar(m.telefone, m.texto);
      await site("PATCH", corpoDaConfirmacao(m.id, waId));
      log(m.editar ? "✎" : "→", m.telefone, m.imagem ? `[imagem] ${m.imagem}` : m.texto.slice(0, 60).replace(/\n/g, " "));
    } catch (e) {
      if (e instanceof EdicaoQueNaoSaiu) {
        // d208: a edição não sai — o site risca-a e põe a linha curta na fila no lugar dela.
        log("a edição não saiu para", m.telefone, "-", e.message);
        await site("PATCH", { edicaoFalhou: { id: m.id, porque: e.message } }).catch((x) =>
          log("não consegui registar a edição que falhou:", x.message),
        );
        continue;
      }
      if (e instanceof NumeroSemWhatsApp) {
        // d225: o WhatsApp diz que o número não existe — o site risca esta e as outras a esse número, e a Mesa di-lo.
        log("o número não está no WhatsApp:", m.telefone);
        await site("PATCH", { semWhatsApp: { id: m.id, porque: e.message } }).catch((x) =>
          log("não consegui registar o número sem WhatsApp:", x.message),
        );
        falhouPara.add(m.telefone);
        continue;
      }
      if (e instanceof ImagemQueNaoAbriu) {
        // A imagem não abre: risca-se (o site regista porquê) e a conversa segue.
        log("a imagem não saiu para", m.telefone, "-", e.message, "-", m.imagem);
        await site("PATCH", { imagemFalhou: { id: m.id, porque: e.message } }).catch((x) =>
          log("não consegui registar a imagem que falhou:", x.message),
        );
        continue;
      }
      jaDespachadas.delete(m.id);
      falhouPara.add(m.telefone);
      log("não saiu para", m.telefone, "-", e.message);
      // Fica na fila; a ronda seguinte tenta outra vez.
    }
  }
  if (jaDespachadas.size > 2000) {
    for (const id of [...jaDespachadas].slice(0, 1000)) jaDespachadas.delete(id);
  }
}

/**
 * A TRANCA DA RONDA, E PORQUE É QUE ELA PRECISA DE UMA SAÍDA — 23-09-2026.
 *
 * A tranca existe para não haver duas rondas ao mesmo tempo. Só que ela
 * levanta-se no fim da ronda, e uma ronda que nunca acabe nunca a levanta:
 * daí em diante todas desistem à primeira linha, sem erro e sem registo. A
 * ponte fica de pé, o Railway continua a dizer `Active`, e o painel do site
 * diz «a ponte não vem há 1 h» sem ninguém perceber de quê. Foi o que se viu
 * a 23-09-2026, três vezes seguidas.
 *
 * O prazo do `fetch` já fecha a porta mais provável. Isto é o que fica para as
 * outras: se a tranca estiver presa há mais do que dois prazos, quebra-se e
 * segue-se. Duas rondas ao mesmo tempo não fazem mal nenhum — o despacho é
 * uma fila só (`despachando`) e o `jaDespachadas` não deixa sair nada duas
 * vezes. Uma ponte muda faz.
 */
const TRANCA_PRESA_MS = 2 * PRAZO_DO_PEDIDO_MS;

let aBuscar = false;
let aBuscarDesde = 0;
/**
 * Desde quando um despacho está a correr. Zero = nenhum.
 *
 * Existe porque quebrar a tranca apagou o sinal que deu o alarme a 23-09: um
 * `sendMessage` pendurado no Chromium parava TUDO, e o painel do site
 * denunciava-o. Com a tranca a quebrar-se, uma ronda nova faz um GET, o GET
 * carimba a hora, e o painel fica verde enquanto nada sai. O relógio de
 * guarda passa a olhar para os dois.
 */
let despachoDesde = 0;
saude.despachoPresoHa = () => (despachoDesde ? Date.now() - despachoDesde : 0);

/** A última vez que a ponte FALOU MESMO com o site. É o pulso dela. */
let ultimaRondaBoa = 0;
saude.ultimaRondaBoa = () => ultimaRondaBoa;

/**
 * Desde quando está EMPARELHADA À ESPERA DE FICAR PRONTA. Zero = não está.
 *
 * 02-10-2026, 12:13: o WhatsApp Web recarregou-se a meio, a ponte rebentou
 * («Execution context was destroyed»), o Railway levantou-a, e ela escreveu
 * «emparelhado» — e mais nada. Nunca chegou o `ready`. Sem ele `ligado` fica
 * falso, a ronda da fila não corre, o relógio de guarda olha para o lado
 * (vigia só quem está ligado), e a ponte ficou duas horas e meia de pé, muda,
 * sem um erro. O cliente escreveu e ninguém o viu.
 *
 * É o «arranca e cala-se» que andava por fechar desde 23-09: entre o
 * `authenticated` e o `ready` havia um buraco que ninguém vigiava.
 */
let emparelhadaDesde = 0;
saude.emparelhadaSemFicarProntaHa = () => (emparelhadaDesde ? Date.now() - emparelhadaDesde : 0);

/**
 * Quanto se espera pelo `ready` depois do «emparelhado». Normalmente vem em
 * segundos; dez minutos é o mesmo prazo do silêncio, largo de sobra para um
 * contentor lento, e curto ao pé das duas horas e meia de 02-10.
 */
const PRAZO_PARA_FICAR_PRONTA_MS = 10 * 60_000;

async function rondaDaFila() {
  if (!ligado || aSair) return;
  if (aBuscar) {
    const presaHa = Date.now() - aBuscarDesde;
    if (presaHa < TRANCA_PRESA_MS) return;
    log("a ronda anterior está presa há", Math.round(presaHa / 1000), "s — a soltar a tranca");
  }
  aBuscar = true;
  aBuscarDesde = Date.now();
  try {
    const { paraEnviar } = await site("GET");
    ultimaRondaBoa = Date.now();
    if (paraEnviar?.length) {
      despachoDesde = Date.now();
      try {
        await despachar(paraEnviar);
      } finally {
        despachoDesde = 0;
      }
    }
  } catch (e) {
    log("fila:", e.message);
  } finally {
    aBuscar = false;
  }
}

/**
 * O RETRATO DO TELEMÓVEL — 23-10-2026.
 *
 * «Quero ter a noção de quais clientes já foram respondidos, quais não foram,
 * quem foi o último a mandar mensagem.» — o dono, com 68 conversas em «Por
 * responder» no painel, e quase todas já respondidas à mão.
 *
 * O site só sabe o que lhe passou por aqui. As respostas dadas no telemóvel
 * antes de 21-10 nunca lhe chegaram (a ponte não mandava o texto), nem o que
 * entrou enquanto esta ponte esteve em baixo, nem os autocolantes e as
 * localizações, que não têm texto. O WhatsApp sabe tudo isso: de dez em dez
 * minutos lê-se a lista das conversas e manda-se ao site, de cada uma, a
 * última mensagem — de quem foi, quando, o que dizia — e quantas estão por
 * abrir.
 *
 * Lê-se directamente da página, e não pelo `getChats` da biblioteca: esse
 * serializa cada conversa inteira, e a última mensagem dele é a do
 * `lastReceivedKey`, que não garante incluir as que nós mandámos.
 */
const INTERVALO_DO_RETRATO = 10 * 60_000;
const DIAS_DO_RETRATO = 60;
const CONVERSAS_NO_RETRATO = 1500;
const PRAZO_DO_RETRATO_MS = 2 * 60_000;
let aRetratar = false;

/** Corre na página do WhatsApp Web. Só lê. */
function lerAsConversasNaPagina(desde, maximo) {
  const colecoes = window.require("WAWebCollections");
  let toPn = null;
  try {
    toPn = window.require("WAWebLidMigrationUtils").toPn;
  } catch {
    /* versão sem migração de @lid: fica para a troca do lado de fora */
  }
  const NAO_CONTAM = [
    "e2e_notification",
    "notification",
    "notification_template",
    "gp2",
    "protocol",
    "broadcast_notification",
  ];
  const linhas = [];
  for (const chat of colecoes.Chat.getModelsArray()) {
    try {
      const id = chat.id && chat.id._serialized;
      if (!id || chat.groupMetadata || chat.newsletterMetadata) continue;
      if (!/@(c\.us|lid)$/.test(id)) continue;
      const t = Number(chat.t) || 0;
      if (t < desde) continue;
      let pn = null;
      if (id.endsWith("@lid") && toPn) {
        try {
          pn = (toPn(chat.id) || {})._serialized || null;
        } catch {
          pn = null;
        }
      }
      const msgs = chat.msgs && chat.msgs.getModelsArray ? chat.msgs.getModelsArray() : [];
      let m = null;
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i] && !NAO_CONTAM.includes(msgs[i].type)) {
          m = msgs[i];
          break;
        }
      }
      if (!m) continue; // sem a última mensagem carregada não se sabe de quem foi
      const ehTexto = m.type === "chat";
      linhas.push({
        id,
        pn,
        deMim: Boolean(m.id && m.id.fromMe),
        quando: Number(m.t) || t,
        tipo: String(m.type || ""),
        // Nas que não são texto, o `body` é a miniatura: vai a legenda.
        corpo: String((ehTexto ? m.body : m.caption) || "").slice(0, 300),
        porLer: Number(chat.unreadCount) || 0,
        arquivada: Boolean(chat.archive),
      });
    } catch {
      /* uma conversa esquisita não estraga o retrato das outras */
    }
  }
  linhas.sort((a, b) => b.quando - a.quando);
  return linhas.slice(0, maximo);
}

async function retratarOTelemovel() {
  if (!client || !ligado || aRetratar || !client.pupPage) return;
  aRetratar = true;
  try {
    const desde = Math.floor(Date.now() / 1000) - DIAS_DO_RETRATO * 86400;
    const linhas = await Promise.race([
      client.pupPage.evaluate(lerAsConversasNaPagina, desde, CONVERSAS_NO_RETRATO),
      new Promise((_, rejeitar) =>
        setTimeout(() => rejeitar(new Error("a página demorou mais de 2 min")), PRAZO_DO_RETRATO_MS).unref(),
      ),
    ]);

    // Os @lid que a página não trocou por telefone trocam-se aqui, de uma vez.
    const porTrocar = linhas.filter((l) => l.id.endsWith("@lid") && !l.pn).map((l) => l.id);
    const trocados = new Map();
    if (porTrocar.length > 0 && typeof client.getContactLidAndPhone === "function") {
      try {
        for (let i = 0; i < porTrocar.length; i += 100) {
          const fatia = porTrocar.slice(i, i + 100);
          const pares = await client.getContactLidAndPhone(fatia);
          fatia.forEach((lid, j) => {
            const n = soDigitos(pares?.[j]?.pn);
            if (n.length >= 8 && n.length <= 15) trocados.set(lid, n);
          });
        }
      } catch (e) {
        log("retrato: a troca de @lid por telefone falhou —", e.message);
      }
    }

    const conversas = [];
    for (const l of linhas) {
      const telefone = l.id.endsWith("@c.us") ? soDigitos(l.id) : soDigitos(l.pn) || trocados.get(l.id) || "";
      if (telefone.length < 8 || telefone.length > 15) continue;
      conversas.push({
        telefone,
        deMim: l.deMim,
        quando: l.quando,
        texto: textoDaMao({ type: l.tipo, body: l.corpo }).slice(0, 300),
        porLer: l.porLer,
        arquivada: l.arquivada,
      });
    }
    const r = await site("POST", { accao: "retrato", conversas });
    log("retrato do telemóvel:", conversas.length, "conversas lidas,", r?.guardadas ?? "?", "guardadas no site");
  } catch (e) {
    log("retrato do telemóvel:", e.message);
  } finally {
    aRetratar = false;
  }
}

// O primeiro dois minutos depois de ligar (a página ainda está a carregar as
// conversas); depois, de dez em dez.
setInterval(() => void retratarOTelemovel(), INTERVALO_DO_RETRATO).unref();

/**
 * O RELÓGIO DE GUARDA: calar-se é uma avaria, e tem de se ouvir.
 *
 * Enquanto a ponte estiver ligada ao WhatsApp, uma ronda bem sucedida devia
 * acontecer a cada cinco segundos. Se passarem dez minutos sem nenhuma, não é
 * rede nem soluço: é uma avaria que não se anuncia sozinha.
 *
 * Dez minutos, e não dois, para uma paragem do site não pôr isto a reiniciar
 * em ciclo — cada volta paga o arranque do Chromium outra vez, e o ficheiro já
 * tem a cicatriz desse ciclo escrita mais abaixo. Quando o site está em baixo,
 * a ronda falha ALTO de cinco em cinco segundos («fila: ...»), e quem olha
 * para os registos vê-o. O que isto apanha é o outro caso: o silêncio.
 *
 * Sai com erro para o Railway a levantar de novo. Um processo que se cala é
 * pior do que um processo que morre: o morto tem quem o substitua.
 */
const SEM_PULSO_MS = 10 * 60_000;

setInterval(() => {
  if (!ligado) {
    /*
     * Desligada À ESPERA DO QR não é avaria: precisa de uma pessoa, e
     * reiniciar só lhe trocava o código debaixo dos olhos. Emparelhada e sem
     * ficar pronta é — ver `emparelhadaDesde`.
     */
    const presa = emparelhadaDesde ? Date.now() - emparelhadaDesde : 0;
    if (presa < PRAZO_PARA_FICAR_PRONTA_MS) return;
    log("=====================================================");
    log("EMPARELHADA HÁ", Math.round(presa / 1000), "s E NUNCA FICOU PRONTA — não lê nem envia nada.");
    log("A sair para o Railway levantar outra vez. A sessão fica no volume.");
    log("Se isto se repetir em cada arranque, ponha VERSAO_DA_PAGINA numa versão anterior.");
    log("=====================================================");
    process.exit(1);
  }
  const calada = ultimaRondaBoa ? Date.now() - ultimaRondaBoa : 0;
  const despachoPreso = despachoDesde ? Date.now() - despachoDesde : 0;
  if (calada < SEM_PULSO_MS && despachoPreso < SEM_PULSO_MS) return;
  log("=====================================================");
  if (despachoPreso >= SEM_PULSO_MS) {
    log("UM ENVIO ESTÁ PRESO HÁ", Math.round(despachoPreso / 1000), "s — o Chromium não responde.");
  } else {
    log("SEM FALAR COM O SITE HÁ", Math.round(calada / 1000), "s, e ligado ao WhatsApp.");
  }
  log("Isto não se resolve sozinho. A sair para o Railway levantar outra vez.");
  log("=====================================================");
  process.exit(1);
}, 60_000).unref();

/**
 * A SAÍDA DIÁRIA — 14-11-2026 (d24). Ver `saida-diaria.js`.
 *
 * O Chromium engorda desde cada arranque, e o Railway cobra a memória. Uma
 * vez por dia, entre as 04h00 e as 04h59 DE LISBOA, a ponte sai com ordem e o
 * Railway levanta-a de novo; a sessão fica no volume e volta a ligar sem
 * emparelhar.
 *
 * Com ordem quer dizer: só quando não está a meio de nada (envio, ronda,
 * mensagem a tratar, retrato) — senão adia para o minuto seguinte; pára a
 * ronda, espera pelo despacho em curso, e fecha o Chromium com `destroy`
 * (que fecha o navegador e grava o perfil, sem terminar a sessão — terminar
 * seria `logout`). Nunca sai se arrancou há menos de uma hora.
 */
let aSair = false;
let mensagensATratar = 0;
const ARRANCOU_EM = Date.now();
const esperar = (ms) => new Promise((r) => setTimeout(r, ms).unref());

async function saidaDiaria() {
  if (aSair) return;
  const ocupada =
    Boolean(despachoDesde) || aBuscar || aRetratar || mensagensATratar > 0 || aEnviarAgora.size > 0;
  if (!deveSairAgora({ agora: Date.now(), arrancouEm: ARRANCOU_EM, ocupada })) return;
  aSair = true;
  log("=====================================================");
  log("SAÍDA DIÁRIA (04h de Lisboa): a fechar o WhatsApp com ordem para o Railway levantar de novo.");
  log("A sessão fica no volume — volta a ligar sem emparelhar.");
  log("=====================================================");
  await Promise.race([despachando, esperar(2 * 60_000)]);
  ligado = false;
  try {
    await Promise.race([client?.destroy(), esperar(60_000)]);
  } catch (e) {
    log("o Chromium não fechou limpo:", e.message);
  }
  log("a sair com o código", CODIGO_DA_SAIDA_DIARIA);
  process.exit(CODIGO_DA_SAIDA_DIARIA);
}

setInterval(() => void saidaDiaria(), 60_000).unref();

/**
 * Apagar as trancas que o Chromium deixa no perfil.
 *
 * O Chromium tranca a pasta do perfil para dois processos não escreverem lá ao
 * mesmo tempo. A tranca é um ficheiro, e só desaparece quando ele fecha com
 * educação — o que não acontece quando o contentor é morto, nem quando o
 * Railway levanta o contentor novo antes de deitar abaixo o velho. Fica lá, e
 * o arranque seguinte morre com "The profile appears to be in use by another
 * Chromium process", em ciclo, para sempre.
 *
 * Como aqui só corre uma ponte, uma tranca encontrada ao arrancar é sempre de
 * um Chromium que já não existe. Apaga-se.
 */
/**
 * FECHAR O CHROMIUM DE VEZ — 24-11-2026.
 *
 * Na manhã de 24-11 a ponte falhava o arranque em ciclo e cada volta deixava
 * um Chromium para trás, até o contentor não conseguir abrir mais nenhum
 * («spawn chromium EAGAIN»). O `destroy` fecha o navegador com educação, mas
 * pode pendurar-se, ou não chegar ao processo se a ligação ao browser já
 * caiu. Por isso: guarda-se o processo antes, espera-se pelo `destroy` no
 * máximo 30 s, e se o processo ainda estiver vivo leva SIGKILL. Os filhos
 * órfãos recolhe-os o tini (ver o Dockerfile).
 *
 * `destroy`, nunca `logout`: o logout apagava a sessão do volume.
 */
async function fecharOChromium(c) {
  if (!c) return;
  let processo = null;
  try {
    processo = c.pupBrowser?.process?.() ?? null;
  } catch {
    /* sem browser lançado */
  }
  try {
    await Promise.race([c.destroy(), esperar(30_000)]);
  } catch (e) {
    log("o Chromium não fechou limpo:", e?.message ?? e);
  }
  if (processo && processo.exitCode === null && processo.signalCode === null) {
    log("o Chromium não fechou em 30 s — a matá-lo (SIGKILL)");
    try {
      processo.kill("SIGKILL");
    } catch {
      /* já tinha morrido entretanto */
    }
  }
}

function destrancarOPerfil() {
  const trancas = ["SingletonLock", "SingletonSocket", "SingletonCookie"];
  let pastas;
  try {
    pastas = fs
      .readdirSync(PASTA, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name.startsWith("session"))
      .map((e) => path.join(PASTA, e.name));
  } catch {
    return; // Primeiro arranque: a pasta ainda nem existe.
  }
  for (const pasta of pastas) {
    for (const tranca of trancas) {
      const f = path.join(pasta, tranca);
      try {
        fs.lstatSync(f); // Lança se não existir. Nota: é um atalho, e um
        fs.rmSync(f, { force: true }); // atalho partido engana o existsSync.
        log("apaguei a tranca", tranca, "que ficou em", path.basename(pasta));
      } catch {
        /* não estava lá, que é o normal */
      }
    }
  }
}

async function arrancar() {
  destrancarOPerfil();
  const versao = await versaoDaPagina();
  versaoDaPaginaCarregada = versao;
  const agente = agenteDoChromium();
  log(
    "a arrancar com o Chromium em", CHROME, "e a página",
    versao ? `${versao} (fixada em VERSAO_DA_PAGINA, cache remota)` : "ao vivo (sem cache de versão)",
  );
  if (agente) log("user-agent:", agente);

  client = new Client({
    ...(agente ? { userAgent: agente } : {}),
    authStrategy: new LocalAuth({ dataPath: PASTA }),
    puppeteer: {
      executablePath: CHROME,
      headless: true,
      /*
       * TRÊS MINUTOS NÃO CHEGAM A ESTE CONTENTOR.
       *
       * O `Client.inject` da whatsapp-web.js corre um `page.evaluate` enorme
       * — carrega o "store" inteiro do WhatsApp Web — e o puppeteer desiste
       * ao fim de 180 s por omissão. Num contentor pequeno do Railway isso
       * não chega, e o erro que sai não diz nada do que se passou:
       *
       *   ProtocolError: Runtime.callFunctionOn timed out.
       *     at Client.inject (whatsapp-web.js/src/Client.js:146)
       *
       * Apanhou-se ao segundo nos registos de 11-09-2026: emparelhou às
       * 01:14:43 e rebentou às 01:17:43 — exactamente os 180 s. Dez minutos
       * dão folga de sobra e não custam nada: quem espera é um arranque, não
       * um cliente.
       */
      protocolTimeout: 10 * 60_000,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--no-first-run",
        "--no-zygote",
      ],
    },
    /*
     * Sem VERSAO_DA_PAGINA: a página ao vivo, sem cache — o tipo "none" não
     * intercepta o documento (ver `versaoDaPagina`). Com ela: a cache remota
     * dessa versão, o botão de emergência de sempre.
     */
    ...(versao
      ? {
          webVersion: versao,
          webVersionCache: { type: "remote", remotePath: `${VERSOES}/html/${versao}.html` },
        }
      : { webVersionCache: { type: "none" } }),
  });

  let pedirCodigo = Boolean(NUMERO);
  let codigoFalhou = false;
  let qrs = 0;
  let codigos = 0;

  /*
   * CADA CÓDIGO NO REGISTO — 24-11-2026. A biblioteca pede um código novo de
   * 3 em 3 minutos enquanto o telemóvel não emparelha, e só o primeiro era
   * escrito: quem lesse o registo dez minutos depois metia um código morto.
   * Agora sai cada um, com a hora, pelo evento `code`.
   */
  client.on("code", (codigo) => {
    codigos += 1;
    log("=====================================================");
    log(`CÓDIGO DE EMPARELHAMENTO (n.º ${codigos}):`, codigo, "— vale cerca de 3 min; o seguinte aparece aqui");
    log("No telemóvel do", NUMERO + ":");
    log("Definições › Dispositivos ligados › Ligar dispositivo › Ligar com número de telefone");
    log("=====================================================");
  });

  client.on("qr", async (qr) => {
    qrs += 1;
    log(`QR novo (n.º ${qrs})`);
    if (pedirCodigo) {
      pedirCodigo = false; // uma vez só: depois a biblioteca renova o código sozinha
      try {
        await client.requestPairingCode(NUMERO); // o código sai pelo evento `code`
        return;
      } catch (e) {
        codigoFalhou = true;
        log("não consegui pedir o código, fica o QR:", e.message);
      }
    }
    // Com PONTE_NUMERO emparelha-se pelo código: o desenho do QR só sai sem
    // ele, ou se o pedido do código falhou.
    if (!NUMERO || codigoFalhou) {
      log("Leia este QR no telemóvel (Definições › Dispositivos ligados):");
      qrcode.generate(qr, { small: true });
    }
  });

  client.on("loading_screen", (p) => log("a carregar o WhatsApp Web…", p + "%"));
  client.on("change_state", (estado) => log("estado:", estado));
  client.on("authenticated", () => {
    // Daqui ao `ready` há um prazo — ver `emparelhadaDesde`.
    emparelhadaDesde = Date.now();
    log("emparelhado (authenticated) — sessão guardada em", PASTA);
  });
  client.on("auth_failure", (m) =>
    log("falha de autenticação (auth_failure):", m, "— apague o conteúdo do volume e emparelhe de novo"),
  );

  client.on("ready", () => {
    ligado = true;
    emparelhadaDesde = 0;
    /*
     * O PULSO COMEÇA AQUI, e não quando o ficheiro foi lido.
     *
     * O relógio de guarda conta desde a última ronda boa. Se esse contador
     * nascesse no arranque do processo, um emparelhamento demorado — e este
     * contentor já levou doze minutos a abrir o Chromium — deixava a ponte
     * a nascer já com dez minutos de atraso: o guarda matava-a no primeiro
     * tique depois de ela ligar, e outra vez, e outra vez.
     */
    ultimaRondaBoa = Date.now();
    log("LIGADO AO WHATSAPP (ready). A ir buscar a fila a cada", INTERVALO, "ms.");
    // De que módulo veio a ligação: tem de ser o WAWebSocketModel (a app inteira).
    client.pupPage
      ?.evaluate(() => ({
        rota: location.pathname,
        socket: window.require?.("WAWebSocketModel")?.Socket ? "WAWebSocketModel" : "BackendEventBus",
      }))
      .then((v) => log("pronta na rota", v.rota, "com o", v.socket))
      .catch(() => {});
    void rondaDaFila();
    // O primeiro retrato do telemóvel — ver `retratarOTelemovel`.
    setTimeout(() => void retratarOTelemovel(), 2 * 60_000).unref();
  });

  client.on("disconnected", (motivo) => {
    ligado = false;
    // A sair de propósito (saída diária): não se religa, o Railway levanta-a.
    if (aSair) return;
    // O arranque que vem a seguir volta a pôr o cronómetro no «emparelhado».
    emparelhadaDesde = 0;
    log("desligado (disconnected):", motivo, "— a reiniciar em 5 s");
    setTimeout(async () => {
      // Fechado ANTES de abrir o seguinte — ver `fecharOChromium`.
      await fecharOChromium(client);
      arrancar().catch((e) => log("não religou:", e.message));
    }, 5000);
  });

  /*
   * MESSAGE_CREATE apanha as duas direcções: o que chega e o que sai. É o que
   * permite ver o dono a responder à mão (fromMe, mas não enviado por nós) —
   * e nesse caso o site cala o cérebro nesse número até alguém o devolver.
   */
  client.on("message_create", async (msg) => {
    // Conta-se para a saída diária não cortar uma mensagem a meio.
    mensagensATratar += 1;
    try {
      const chatId = msg.fromMe ? msg.to : msg.from;
      if (typeof chatId !== "string" || chatId.endsWith("@g.us") || chatId === "status@broadcast") {
        return;
      }
      const telefone = await telefoneDaMensagem(msg, chatId);
      if (!telefone) {
        log("mensagem ignorada — não sei tirar o número de", chatId);
        return;
      }

      /*
       * A ENTREGA. "Se for eu a iniciar uma conversa, ele não pode continuar
       * sem que eu passe a conversa para ele" — 10-09-2026.
       *
       * Escrever à mão a alguém é dizer que a conversa é sua. A partir daqui
       * o cérebro cala-se nesse número, e só volta a falar quando carregar em
       * «Devolver ao site» no painel. Vale para o primeiro contacto com um
       * profissional tanto como para uma resposta a meio de um pedido.
       *
       * Isto esteve partido durante uma tarde: `telefoneDaMensagem` desistia
       * nas mensagens que saem, a entrega nunca disparava, e o assistente
       * atirou-se a uma conversa com uma transportadora — respondeu três
       * vezes à resposta automática dela.
       */
      if (msg.fromMe) {
        if (msg.id?._serialized && enviadasPorMim.has(msg.id._serialized)) return;
        /*
         * Ainda a caminho: o id da mensagem só existe depois de o
         * `sendMessage` resolver, e este evento chega primeiro. Sem esta
         * segunda verificação, o assistente entregava a conversa por causa da
         * sua própria resposta — e calava-se para sempre naquele número.
         */
        if (eraNossa(msg.body)) return;
        // d164: a imagem da viatura sem legenda, a sair agora — também é nossa.
        if (msg.type === "image" && !String(msg.body ?? "").trim() && imagensSemLegendaAEnviar > 0) {
          imagensSemLegendaAEnviar--;
          return;
        }
        /*
         * E O QUE ESCREVEU VAI COM O AVISO — 21-10-2026. Sem o texto, o site
         * não sabia se a conversa tinha resposta: as «entregues a si» eram
         * uma lista às cegas. Ver `textoDaMao`.
         */
        await site("POST", { telefone, accao: "interromper", daMao: textoDaMao(msg) }).catch((e) =>
          log("interromper:", e.message),
        );
        log("o dono respondeu à mão a", telefone, "— conversa entregue");
        return;
      }

      if (msg.hasMedia && msg.type === "image") {
        const media = await descarregarComTentativas(msg, telefone);
        if (media?.data) {
          log("← foto de", telefone);
          const r = await site("POST", {
            telefone,
            foto: { base64: media.data, mime: media.mimetype || "image/jpeg" },
            texto: msg.body || "",
          });
          if (r?.meu) await despachar(r.paraEnviar);
        } else {
          log(
            "foto de", telefone,
            "não descarregou — a página do WhatsApp Web mudou; fixe VERSAO_DA_PAGINA numa versão anterior",
          );
          /*
           * A LEGENDA NÃO SE PERDE COM A FOTOGRAFIA — 06-10-2026.
           *
           * O Anselmo mandou uma fotografia com «Recolha de 22 bigbags de 1T na
           * zona da Baixa da Banheira» por baixo. A fotografia não chegou ao
           * site, e o pedido dele também não: a legenda ia com ela. O
           * assistente só deu por ele seis minutos depois, quando escreveu o
           * nome, e perguntou-lhe o que precisava — que ele já tinha dito.
           *
           * E A FOTOGRAFIA TAMBÉM NÃO — 20-10-2026. Sem legenda não ia nada, e
           * quem mandou só fotografias (a Benedita) ficou sem resposta. Vai a
           * marca, sem os bytes: o site agradece as imagens e não as volta a
           * pedir no fim.
           */
          /*
           * E NÃO SE AGRADECE O QUE NÃO SE VIU — 15-11-2026 (decisão d34). A
           * Vitória respondia «Obrigada pelas imagens!» a uma fotografia que
           * ninguém viu. Vai marcada em `imagemFalhou`, e o site pede para a
           * reenviar. E conta-se, para se ver na porta (`/`) quantas falharam
           * na semana.
           */
          contarImagemQueFalhou();
          const legenda = (msg.body ?? "").trim();
          log(
            "← (foto sem bytes)", telefone, legenda.slice(0, 60).replace(/\n/g, " "),
            "— falhadas nos últimos 7 dias:", imagensQueFalharamNaSemana(),
          );
          const r = await site("POST", { telefone, midia: "foto", imagemFalhou: true, texto: legenda });
          if (r?.meu) await despachar(r.paraEnviar);
        }
        return;
      }

      /*
       * OS VÍDEOS — 20-10-2026. Um cliente mandou um vídeo de cinco segundos
       * do que era para levar, e não teve resposta: o vídeo nem chegava ao
       * site. Não se descarrega (é grande, e ninguém o vê lá); vai a marca, e
       * a legenda se a houver. A Vitória agradece «as imagens» e segue.
       */
      if (msg.type === "video") {
        const legenda = (msg.body ?? "").trim();
        log("← vídeo de", telefone);
        const r = await site("POST", { telefone, midia: "video", texto: legenda });
        if (r?.meu) await despachar(r.paraEnviar);
        return;
      }

      /*
       * OS ÁUDIOS — 06-10-2026. «Quando um cliente manda um áudio, o que faz
       * o assistente?» — «Ouve e responde.»
       *
       * Um áudio não tem texto, e por isso caía no `if (!texto) return` lá em
       * baixo: o cliente ficava sem resposta e o site nem sabia que ele tinha
       * falado. Agora vai ao site, que o passa a texto; o que não se
       * descarregar, ou for grande de mais, vai vazio — e o site pede para
       * escrever, em vez de ficar calado.
       */
      if (msg.hasMedia && (msg.type === "ptt" || msg.type === "audio")) {
        // Pela página primeiro, com o mimetype (18-11-2026) — ver `descarregarPelaPagina`.
        const nossa = await descarregarPelaPagina(msg);
        if (!nossa?.data) log("áudio de", telefone, "— pela página falhou:", nossa?.erro ?? "?");
        const media = nossa?.data ? nossa : await msg.downloadMedia().catch(() => null);
        const cabe = Boolean(media?.data) && media.data.length <= AUDIO_MAXIMO_BASE64;
        if (cabe) log("← áudio de", telefone);
        else log("áudio de", telefone, "não descarregou, ou é grande de mais — o site pede para escrever");
        const r = await site("POST", {
          telefone,
          audio: cabe ? { base64: media.data, mime: media.mimetype || "audio/ogg" } : {},
        });
        if (r?.meu) await despachar(r.paraEnviar);
        return;
      }

      const texto = (msg.body ?? "").trim();
      if (!texto) return;
      log("←", telefone, texto.slice(0, 60).replace(/\n/g, " "));
      const r = await site("POST", { telefone, texto });
      if (r?.meu) await despachar(r.paraEnviar);
    } catch (e) {
      log("ao tratar uma mensagem:", e.message);
    } finally {
      mensagensATratar -= 1;
    }
  });

  vigiarAPagina(client);
  await client.initialize();
}

setInterval(rondaDaFila, INTERVALO);

// O site primeiro: se não nos aceita, dizemo-lo em português claro e voltamos
// a tentar — não vale a pena abrir o Chromium nem emparelhar nada.
(async () => {
  while (!(await confirmarOSite())) {
    log("a tentar outra vez daqui a 30 s…");
    await new Promise((r) => setTimeout(r, 30000));
  }
  /*
   * ARRANCAR ATÉ CONSEGUIR — e não morrer à primeira.
   *
   * Um arranque falhado fazia `process.exit(1)`, o Railway reiniciava, e o
   * contentor entrava em ciclo: montar o volume, abrir o Chromium, esperar
   * pelo `inject`, rebentar, repetir. Cada volta paga o arranque a frio
   * outra vez, o que torna a volta seguinte MAIS provável de falhar.
   *
   * Aqui espera-se, com o tempo a dobrar até cinco minutos. O `destroy`
   * antes de tentar outra vez é o que mata o Chromium que ficou pendurado —
   * senão o `destrancarOPerfil` da tentativa seguinte apaga uma tranca que
   * ainda tem dono, e aí sim ficam dois a disputar o mesmo perfil.
   */
  let espera = 15_000;
  for (;;) {
    try {
      await arrancar();
      return;
    } catch (e) {
      log("não arrancou:", e.message, `— outra vez daqui a ${Math.round(espera / 1000)} s`);
      await fecharOChromium(client);
      client = null;
      await new Promise((r) => setTimeout(r, espera));
      espera = Math.min(espera * 2, 5 * 60_000);
    }
  }
})().catch((e) => {
  console.error("[ponte] não arrancou:", e);
  process.exit(1);
});
