import { nomeDoServico } from "./service-categories";
import {
  camposQueContam,
  frasesDoCliente,
  oQueSeVe,
  type FontesDaDescricao,
} from "./fontes-da-descricao";
import { segundaParagemPorExtenso, zonaDoCodigoPostal, type SegundaMorada } from "./segunda-morada";
import type { CamposQueOProfissionalVe } from "./descricao-do-pedido";
import { instanteDaBase, instanteEmLisboa } from "./hora-de-lisboa";
import {
  andarPorExtenso,
  campoComValor,
  diaDaConversa,
  elevadorPorExtenso,
  estacionamentoDaConversa,
  estacionamentoPorExtenso,
  oQueOQuandoAcrescenta,
  soRepeteOsCampos,
  sugestoesDosCampos,
  type SugestaoDoCampo,
} from "./campos-na-descricao";
import { eAoNivelDaRua } from "./res-do-chao";
import { semFalarDaImagem } from "./sem-falar-da-imagem";

/**
 * A DESCRIÇÃO ESCRITA PELO MODELO — 29-10-2026 (ordem do CEO, aprovada pelo
 * dono: «automático + botão»).
 *
 * Sempre que o pedido muda, o Gemini lê AS FONTES (o texto da equipa, o que o
 * cliente disse, o que se viu nas fotografias — `fontes-da-descricao.ts`) e
 * os campos do pedido, e a descrição sai num formato fixo, curto, para o
 * profissional:
 *
 *   Para levar: 2 roupeiros, 1 cama, 3 sofás, 1 fogão, 1 máquina de lavar roupa.
 *   Confirmar se também vai: 1 colchão.
 *   2.ª paragem: Lisboa (1400), 6.º andar C, elevador por confirmar.
 *   Notas: Também pode ao fim de semana.
 *   Por confirmar: o estacionamento; o elevador da 2.ª paragem.
 *
 * SEM O QUE OS CAMPOS JÁ DIZEM (d84, 22-11-2026): o serviço, a morada (a
 * localidade, o andar, o elevador), o dia, o estacionamento, o destino de uma
 * mudança e as fotografias aparecem à parte ao profissional — na app Pro, no
 * painel e na página do pedido. A descrição dizia-os outra vez, e chegou a
 * dizer «à porta» com o campo em «não perguntei». Ver `campos-na-descricao.ts`.
 * A 2.ª paragem fica: não tem campo que o profissional veja.
 *
 * O MODELO SÓ FAZ A PARTE DIFÍCIL. Devolve JSON com o que é para levar (as
 * frases da equipa e do cliente juntas, com as quantidades, sem «móveis»
 * vagos quando se sabe quais), o que só se vê nas fotografias, o «quando»
 * dito por palavras, as notas e o que falta confirmar. O que vem de campos —
 * a 2.ª paragem, e o que falta na morada — escreve-se aqui, pelas colunas do
 * pedido: o modelo nunca vê a rua, a
 * porta, o nome, o telefone nem o email do cliente.
 *
 * E NADA PASSA SEM SER LIDO (`validarAResposta`): sem preços nem valores, sem
 * contactos, sem moradas, português de Portugal, e cada coisa «para levar»
 * tem de estar nas fontes — o que não está, foi inventado. Uma resposta que
 * não passa não se usa: fica a descrição das regras (`descricaoPelasRegras`),
 * e a falha fica no termómetro do painel do WhatsApp («Descrição dos pedidos»).
 *
 * As partes puras (o aviso, a entrada, a validação, a composição) testam-se
 * sem modelo; `escreverADescricao` é a chamada.
 */

/** O que o modelo precisa de saber do pedido — e o que só serve para verificar. */
export type PedidoParaADescricao = {
  serviceType: string | null;
  city: string | null;
  postalCode: string | null;
  floor: string | null;
  hasElevator: string | null;
  parkingDistance: string | null;
  dataAgendada: Date | string | null;
  /** As fotografias que o pedido tem. */
  fotos: number;
  /** O destino de uma mudança, como o pedido o guarda. */
  destino?: {
    localidade: string | null;
    codigoPostal: string | null;
    andar: string | null;
    elevador: string | null;
    estacionamento?: string | null;
  } | null;
  /** SÓ PARA VERIFICAR a resposta — nunca vão ao modelo. */
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  address?: string | null;
};

/** Os campos do pedido que o profissional vê à parte, para a descrição das regras não os repetir (d84). */
export function camposQueOProfissionalVe(p: PedidoParaADescricao): CamposQueOProfissionalVe {
  return {
    floor: p.floor,
    hasElevator: p.hasElevator,
    parkingDistance: p.parkingDistance,
    dataAgendada: p.dataAgendada,
    andarDestino: p.destino?.andar ?? null,
    elevadorDestino: p.destino?.elevador ?? null,
    estacionamentoDestino: p.destino?.estacionamento ?? null,
  };
}

/** O que o modelo devolve. */
export type RespostaDoModelo = {
  paraLevar: string[];
  confirmarSeTambemVai: string[];
  quando: string;
  estacionamento: string;
  notas: string[];
  porConfirmar: string[];
};

/* ──────────────────────────────────────────────────────────────────────────
 * O AVISO AO MODELO
 * ────────────────────────────────────────────────────────────────────────── */

export const INSTRUCAO_DA_DESCRICAO = [
  "És quem arruma a descrição de um pedido da CLYON, uma plataforma portuguesa que liga clientes a profissionais.",
  "A descrição é para o PROFISSIONAL ler antes de propor o preço dele: tem de perceber o trabalho num relance.",
  "Recebes as fontes do pedido: o texto da equipa da CLYON (que manda, se houver conflito), as frases do cliente, " +
    "o que se viu nas fotografias e os campos do pedido.",
  "Devolve SÓ um objecto JSON com estas chaves:",
  '  "paraLevar": lista curta das coisas, cada uma com a quantidade quando se sabe («2 roupeiros», «1 máquina de lavar roupa»). ' +
    "Junta o que a equipa e o cliente disseram, sem repetir a mesma coisa. Se uma palavra vaga («móveis», «tralha») já está " +
    "explicada por coisas concretas, tira-a; se não está, deixa-a. Numa mudança é o que se transporta; numa reparação, o que há para fazer.",
  '  "confirmarSeTambemVai": o que SÓ se vê nas fotografias e ninguém disse — para o profissional confirmar se também vai.',
  '  "quando": o dia e a parte do dia ditos (por exemplo «sábado, 31 de outubro, de manhã»), ou "" se ninguém disse.',
  '  "estacionamento": o que foi dito sobre estacionar ou a distância da carrinha à porta, ou "".',
  '  "notas": pormenores úteis ao profissional que não cabem acima (o que NÃO é para levar, acessos difíceis, desmontagens, ' +
    "quem carrega), em frases curtas escritas por ti — nunca copies a frase do cliente tal e qual. O que o cliente disse que não é para levar fica SEMPRE aqui.",
  // d84 (22-11-2026): «Serviço localizado numa cave sem elevador.» — a nota repetia os campos.
  "As notas NUNCA repetem o que os campos do pedido já dizem e o profissional vê à parte: o serviço, a morada ou a localidade, " +
    "o andar, a cave ou o rés-do-chão, o elevador, o dia e a hora, o estacionamento, as fotografias. Uma nota só com isso não se escreve.",
  '  "porConfirmar": o que falta saber para fazer o preço, em poucas palavras («as medidas do roupeiro»). ' +
    "NUNCA o que os CAMPOS DO PEDIDO já dizem (o andar, o elevador, o estacionamento, o dia, a localidade): os campos são a verdade.",
  // d141 (27-11-2026): o #692, um restaurante no rés-do-chão, ficou com «Por confirmar: o elevador; se tem elevador».
  "Se o andar é rés-do-chão, loja ao nível da rua ou moradia térrea, NUNCA fales de elevador, de andares nem de escadas.",
  // d141: «na imagem 1…», «a fotografia mostra…» — o profissional lê o que há, não a ordem das fotografias.
  "O que se vê nas fotografias escreve-se como coisas («1 frigorífico vertical com porta de vidro», «prateleiras com caixas de cartão»), " +
    "NUNCA «na imagem 1», «na fotografia», «a imagem mostra», «vê-se». " +
    '"confirmarSeTambemVai" só quando há dúvida real: o que se vê e ninguém disse se vai.',
  "Cada coisa uma vez só, em frases curtas. Sem notas inventadas: uma nota só existe se as fontes a dizem.",
  "REGRAS: só o que está nas fontes — não inventes coisas, quantidades, dias nem acessos. Sem preços, sem valores, sem euros. " +
    "Sem nomes, telefones, emails nem moradas (nem ruas, nem números de porta, nem códigos postais). " +
    "Português de Portugal, frases curtas, sem cumprimentos nem emojis. Listas vazias quando não há nada.",
  // d46 (15-11-2026): o #623 ficou com os pormenores em inglês — a descrição é sempre em português.
  "Se o cliente escreveu noutra língua (inglês, francês, espanhol), escreve tudo em português de Portugal, com os nomes " +
    "que se usam cá («colchão de solteiro», «esferovite», «caixas de cartão», «sacos do lixo», «candeeiro», «tapete»).",
].join("\n");

/* ──────────────────────────────────────────────────────────────────────────
 * O QUE SE LIMPA ANTES DE IR AO MODELO
 * ────────────────────────────────────────────────────────────────────────── */

const CONTACTO = /(?:\+|00)?\d(?:[\s.-]?\d){8,}|\S+@\S+\.\S+|\bhttps?:\/\/\S+|\bwww\.\S+/g;
const CODIGO_POSTAL = /(?<!\d)\d{4}-\d{3}(?!\d)/g;

function plano(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** As palavras do nome que identificam: «Ana Sofia Prates» → ana, sofia, prates. */
function palavrasDoNome(nome: string | null | undefined): string[] {
  return plano(String(nome ?? ""))
    .split(/[^a-z]+/)
    .filter((p) => p.length >= 3 && !/^(cliente|whatsapp|dona|senhor|senhora)$/.test(p));
}

/** A rua sem o número: «Rua das Flores 12, 6.º C» → «rua das flores». */
function ruaDaMorada(morada: string | null | undefined): string | null {
  const r = plano(String(morada ?? ""))
    .split(/[,\n]/)[0]
    .replace(/\d+.*$/, "")
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return r.length >= 6 ? r : null;
}

/** Sem contactos, sem códigos postais, sem o nome e sem a rua do cliente. */
export function semDadosPessoais(texto: string, pedido: Pick<PedidoParaADescricao, "contactName" | "address">): string {
  let t = texto.replace(CONTACTO, " ").replace(CODIGO_POSTAL, " ");
  const nome = palavrasDoNome(pedido.contactName);
  if (nome.length > 0) t = t.replace(/\p{L}+/gu, (w) => (nome.includes(plano(w)) ? " " : w));
  const rua = ruaDaMorada(pedido.address);
  if (rua) {
    const i = plano(t).indexOf(rua);
    if (i >= 0) t = t.slice(0, i) + " " + t.slice(i + rua.length);
  }
  return t.replace(/[ \t]{2,}/g, " ").replace(/\s+([.,;!?])/g, "$1").trim();
}

/* ──────────────────────────────────────────────────────────────────────────
 * OS CAMPOS DO PEDIDO EM PALAVRAS
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * O rés-do-chão, a loja, a moradia térrea — sem andares nem elevador (d141).
 * «Rés-do-chão», como o backoffice o grava, não passava no «res» sem acento, e
 * o #692 (um restaurante) ficou com «Por confirmar: o elevador».
 */
function ePisoTerreo(floor: string | null | undefined): boolean {
  return eAoNivelDaRua(floor);
}

/* O andar, o elevador e o estacionamento em palavras vivem em `campos-na-descricao.ts` (d84). */
export { andarPorExtenso, elevadorPorExtenso, estacionamentoPorExtenso };

/** «sábado, 31 de outubro» — em Lisboa, sempre. */
export function diaEmLisboa(data: Date | string | null | undefined): string | null {
  // O texto da base vem sem fuso, e é UTC (ver `instanteDaBase`).
  const d = instanteDaBase(data);
  if (!d) return null;
  return d.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", day: "numeric", month: "long" });
}

/** «Lisboa (1100)». */
function ondeE(localidade: string | null | undefined, cp: string | null | undefined): string | null {
  const l = String(localidade ?? "").replace(/\s*,?\s*portugal\s*$/i, "").trim();
  const z = zonaDoCodigoPostal(cp);
  if (l) return z ? `${l} (${z})` : l;
  return z ? `código postal ${z}` : null;
}

/** «Lisboa (1100), 3.º andar, com elevador» — e o que falta, para o «Por confirmar». */
function moradaPorExtenso(
  localidade: string | null | undefined,
  cp: string | null | undefined,
  floor: string | null | undefined,
  elevador: string | null | undefined,
  falta: string[],
  qual: string,
): string {
  const onde = ondeE(localidade, cp);
  const andar = andarPorExtenso(floor);
  const elev = ePisoTerreo(floor) ? null : elevadorPorExtenso(elevador);
  if (!onde) falta.push(`a localidade${qual}`);
  if (!andar) falta.push(`o andar${qual}`);
  else if (!ePisoTerreo(floor) && !elev) falta.push(`o elevador${qual}`);
  return [onde ?? "localidade por confirmar", andar ?? "andar por confirmar", ePisoTerreo(floor) ? null : (elev ?? "elevador por confirmar")]
    .filter(Boolean)
    .join(", ");
}

/* ──────────────────────────────────────────────────────────────────────────
 * A ENTRADA DO MODELO
 * ────────────────────────────────────────────────────────────────────────── */

/** O que se manda ao modelo: as fontes, limpas, e os campos em palavras. Sem dados pessoais. */
export function entradaDoModelo(fontes: FontesDaDescricao, pedido: PedidoParaADescricao): string {
  const limpa = (t: string) => semDadosPessoais(t, pedido);
  const campos = camposQueContam(fontes);
  const partes: string[] = [`SERVIÇO: ${nomeDoServico(pedido.serviceType)}`];
  const equipa = limpa(fontes.equipa);
  partes.push(`TEXTO DA EQUIPA (manda):\n${equipa || "(nenhum)"}`);
  const cliente = frasesDoCliente(fontes).map(limpa).filter(Boolean);
  partes.push(`O QUE O CLIENTE DISSE:\n${cliente.length ? cliente.map((c) => `- ${c}`).join("\n") : "(nada)"}`);
  const visto = oQueSeVe(fontes).map(limpa).filter(Boolean);
  partes.push(`O QUE SE VÊ NAS FOTOGRAFIAS (ninguém o disse):\n${visto.length ? visto.map((c) => `- ${c}`).join("\n") : "(nada)"}`);
  const apurado: string[] = [];
  const texto = (v: unknown) => (typeof v === "string" ? limpa(v) : "");
  if (texto(campos.quandoComTodas)) apurado.push(`Quando (todas as datas ditas): ${texto(campos.quandoComTodas)}`);
  else if (texto(campos.quandoTexto)) apurado.push(`Quando (dito): ${texto(campos.quandoTexto)}`);
  if (texto(campos.volumeDito)) apurado.push(`Volume (dito): ${texto(campos.volumeDito)}`);
  if (texto(campos.entulhoQuantidade)) apurado.push(`Entulho (dito): ${texto(campos.entulhoQuantidade)}`);
  if (texto(campos.acessoDito)) apurado.push(`Acesso (dito): ${texto(campos.acessoDito)}`);
  if (campos.clienteCarrega === true) apurado.push("O cliente carrega para a viatura.");
  if (typeof campos.metrosAtePorta === "number") apurado.push(`A carrinha fica a cerca de ${campos.metrosAtePorta} m da porta.`);
  const notas = Array.isArray(campos.notas) ? (campos.notas as unknown[]).map((n) => texto(n)).filter(Boolean) : [];
  for (const n of notas) apurado.push(`Nota do cliente: ${n}`);
  partes.push(`O QUE A CONVERSA APUROU:\n${apurado.length ? apurado.join("\n") : "(nada)"}`);
  const dia = diaEmLisboa(pedido.dataAgendada);
  const campoDoPedido = [
    `Localidade: ${ondeE(pedido.city, pedido.postalCode) ?? "por confirmar"}`,
    `Andar: ${andarPorExtenso(pedido.floor) ?? "por confirmar"}`,
    `Elevador: ${ePisoTerreo(pedido.floor) ? "não há (ao nível da rua) — não perguntes pelo elevador nem pelos andares" : (elevadorPorExtenso(pedido.hasElevator) ?? "por confirmar")}`,
    `Estacionamento: ${estacionamentoPorExtenso(pedido.parkingDistance) ?? "por confirmar"}`,
    `Dia no pedido: ${dia ?? "nenhum"}`,
    `Fotografias no pedido: ${pedido.fotos}`,
  ];
  const segunda = campos.segundaMorada as SegundaMorada | undefined;
  if (segunda) campoDoPedido.push(`2.ª paragem de recolha: ${segundaParagemPorExtenso(segunda)}`);
  partes.push(`CAMPOS DO PEDIDO:\n${campoDoPedido.join("\n")}`);
  return partes.join("\n\n");
}

/* ──────────────────────────────────────────────────────────────────────────
 * A RESPOSTA DO MODELO, LIDA E VERIFICADA
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * O FORMATO PEDIDO AO MODELO — 01-11-2026. A 31-10-2026, às 14h16, o
 * gemini-3.6-flash «respondeu fora do formato» três vezes seguidas e o pedido
 * ficou com a descrição das regras. O `responseMimeType` só pede JSON; não diz
 * que chaves nem de que tipo. Com o esquema, o modelo é obrigado a devolver
 * exactamente o objecto que `lerResposta` espera. Os tipos vão em texto
 * («object», «array», «string»), que são os valores do `SchemaType` da
 * biblioteca — assim não se importa nada dela aqui.
 */
const LISTA_DE_FRASES = { type: "array", items: { type: "string" } } as const;
export const ESQUEMA_DA_RESPOSTA = {
  type: "object",
  properties: {
    paraLevar: LISTA_DE_FRASES,
    confirmarSeTambemVai: LISTA_DE_FRASES,
    quando: { type: "string" },
    estacionamento: { type: "string" },
    notas: LISTA_DE_FRASES,
    porConfirmar: LISTA_DE_FRASES,
  },
  required: ["paraLevar", "confirmarSeTambemVai", "quando", "estacionamento", "notas", "porConfirmar"],
} as const;

/** O primeiro objecto JSON dentro de um texto — `{ … }`, com as chavetas equilibradas. */
function primeiroObjecto(s: string): string | null {
  const i = s.indexOf("{");
  if (i < 0) return null;
  let fundo = 0;
  let emTexto = false;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (emTexto) {
      if (c === "\\") j++;
      else if (c === '"') emTexto = false;
      continue;
    }
    if (c === '"') emTexto = true;
    else if (c === "{") fundo++;
    else if (c === "}" && --fundo === 0) return s.slice(i, j + 1);
  }
  return null;
}

/** Um item de uma lista em texto: a frase, ou um objecto do género `{ item, quantidade }` em palavras. */
function itemEmTexto(x: unknown): string | null {
  if (typeof x === "string") return x.trim() || null;
  if (typeof x === "number" && Number.isFinite(x)) return String(x);
  if (x && typeof x === "object" && !Array.isArray(x)) {
    const partes = Object.values(x as Record<string, unknown>)
      .filter((v) => typeof v === "string" || (typeof v === "number" && Number.isFinite(v)))
      .map((v) => String(v).trim())
      .filter(Boolean);
    return partes.length ? partes.join(" ") : null;
  }
  return null;
}

/**
 * O JSON do modelo, lido sem confiar — ou null.
 *
 * Desde 01-11-2026 lê também as formas quase certas que os modelos devolvem,
 * em vez de deitar fora a resposta inteira: o objecto dentro de texto ou de
 * blocos de código, o objecto dentro de uma lista (`[{ … }]`), uma frase onde
 * se pedia uma lista (passa a lista de uma), e itens como `{ "item": "sofá",
 * "quantidade": 1 }`. O que se lê passa depois por `validarAResposta`, como
 * sempre: ler com tolerância não deixa passar nada que as regras não deixem.
 */
export function lerResposta(cru: unknown): RespostaDoModelo | null {
  let o: unknown = cru;
  if (typeof cru === "string") {
    const s = cru.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
    try {
      o = JSON.parse(s);
    } catch {
      const dentro = primeiroObjecto(s);
      if (!dentro) return null;
      try {
        o = JSON.parse(dentro);
      } catch {
        return null;
      }
    }
  }
  if (Array.isArray(o) && o.length === 1) o = o[0];
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const r = o as Record<string, unknown>;
  const CHAVES = ["paraLevar", "confirmarSeTambemVai", "quando", "estacionamento", "notas", "porConfirmar"];
  if (!CHAVES.some((k) => k in r)) return null;
  const lista = (v: unknown): string[] | null => {
    if (v == null) return [];
    if (typeof v === "string") return v.trim() ? [v.trim()] : [];
    if (!Array.isArray(v)) return null;
    return v.map(itemEmTexto).filter((x): x is string => x != null);
  };
  const frase = (v: unknown): string | null => {
    if (v == null) return "";
    if (typeof v === "string") return v.trim();
    if (Array.isArray(v)) return v.map(itemEmTexto).filter(Boolean).join(", ");
    return null;
  };
  const paraLevar = lista(r.paraLevar);
  const confirmar = lista(r.confirmarSeTambemVai);
  const notas = lista(r.notas);
  const porConfirmar = lista(r.porConfirmar);
  const quando = frase(r.quando);
  const estacionamento = frase(r.estacionamento);
  if (!paraLevar || !confirmar || !notas || !porConfirmar || quando == null || estacionamento == null) return null;
  return { paraLevar, confirmarSeTambemVai: confirmar, quando, estacionamento, notas, porConfirmar };
}

/**
 * A FORMA DE UMA RESPOSTA QUE NÃO SE LEU — para o registo, sem o conteúdo
 * (que pode trazer o que o cliente disse). Ex.: «texto 812 car., começa por
 * "[", acaba "MAX_TOKENS"».
 */
export function formaDaResposta(texto: string, fim?: string | null): string {
  const t = texto.trim();
  const comeco = t ? JSON.stringify(t[0]) : "vazio";
  return `texto ${t.length} car., começa por ${comeco}${fim ? `, acabou por ${fim}` : ""}`;
}

/*
 * O QUE NÃO PODE SAIR. Expressões regulares, e não listas de palavras, de
 * propósito: o teste da orquestra lê os textos deste ficheiro.
 */
const PRECOS = /€|\beuros?\b|\bEUR\b|\biva\b|\bpre[cç]os?\b|\bvalor(es)?\b|\bcustos?\b/i;
const MORADA =
  /\b([Rr]ua|[Aa]venida|[Aa]v\.|[Tt]ravessa|[Ll]argo|[Pp]ra[cç]a|[Pp]raceta|[Ee]strada|[Cc]al[cç]ada|[Bb]eco|[Aa]lameda|[Aa]zinhaga)\s+(d[aeo]s?\s+)?[A-ZÀ-Ú0-9]/;
const DO_BRASIL: RegExp[] = [
  /(?<![\p{L}\d_])voc[êe]s?(?![\p{L}\d_])/iu,
  /\bcelular(es)?\b/i,
  /\bequipes?\b/i,
  /\bcontatos?\b/i,
  /\bgeladeiras?\b/i,
  /\bbanheiros?\b/i,
  /\bcaminh[ãa]o\b/i,
  /\bfreezer\b/i,
  /\b(estou|está|estão|estava)\s+[a-zà-ú]{2,}(ando|endo|indo)\b/i,
];
const PROMESSAS = /\b(pr[óo]prio|mesmo)\s+dia\b|\bintelig[êe]ncia\s+artificial\b|\bassistente\s+virtual\b|\brob[ôo]\b/i;

/** Plural para singular, sem acentos — «fogões» e «fogão» são a mesma palavra. */
function raiz(p: string): string {
  return p.replace(/(oes|aes|aos)$/, "ao").replace(/(ns)$/, "m").replace(/(is)$/, "l").replace(/(es)$/, "").replace(/s$/, "");
}

/** As palavras que não dizem que coisa é: «uma», «para», «grande». */
const PALAVRAS_VAZIAS = new Set([
  "umas", "para", "pela", "pelo", "como", "mais", "muito", "muita", "pequeno", "pequena", "grande", "grandes", "velho", "velha",
  "velhos", "velhas", "antigo", "antiga", "outro", "outra", "outros", "outras", "cada", "tipo", "conjunto", "varios", "varias",
  "alguns", "algumas", "cerca", "com", "sem", "dos", "das", "nos", "nas", "num", "numa", "esse", "essa", "este", "esta",
  "tambem", "ainda", "todo", "toda", "todos", "todas", "parte", "partes", "peca", "pecas", "unidade", "unidades",
]);

function palavras(t: string): string[] {
  return plano(t)
    .split(/[^a-z]+/)
    .filter((p) => p.length >= 4 && !PALAVRAS_VAZIAS.has(p))
    .map(raiz);
}

/** A coisa está nas fontes? Basta uma palavra dela (sem plurais nem acentos). */
function estaNasFontes(item: string, fontes: Set<string>): boolean {
  const ps = palavras(item);
  if (ps.length === 0) return true;
  return ps.some((p) => fontes.has(p) || [...fontes].some((f) => f.length >= 5 && p.length >= 5 && f.slice(0, 5) === p.slice(0, 5)));
}

export type Verificacao = { ok: true } | { ok: false; motivo: string };

/**
 * A RESPOSTA PASSA NAS REGRAS? Sem preços, sem contactos, sem moradas, sem o
 * nome do cliente, português de Portugal — e nada inventado: cada coisa para
 * levar está no texto da equipa ou nas frases do cliente, e cada «confirmar
 * se também vai» nas fontes todas (as fotografias incluídas).
 */
export function validarAResposta(r: RespostaDoModelo, fontes: FontesDaDescricao, pedido: PedidoParaADescricao): Verificacao {
  const todos = [...r.paraLevar, ...r.confirmarSeTambemVai, r.quando, r.estacionamento, ...r.notas, ...r.porConfirmar].filter(Boolean);
  if (r.paraLevar.length > 20 || r.confirmarSeTambemVai.length > 10 || r.notas.length > 8 || r.porConfirmar.length > 8) {
    return { ok: false, motivo: "listas compridas de mais" };
  }
  for (const t of todos) {
    if (t.length > 200) return { ok: false, motivo: "uma frase comprida de mais" };
    if (PRECOS.test(t)) return { ok: false, motivo: "falou de preços ou valores" };
    if (new RegExp(CONTACTO.source).test(t)) return { ok: false, motivo: "trazia um contacto" };
    if (new RegExp(CODIGO_POSTAL.source).test(t) || MORADA.test(t)) return { ok: false, motivo: "trazia uma morada" };
    if (DO_BRASIL.some((re) => re.test(t))) return { ok: false, motivo: "não estava em português de Portugal" };
    if (PROMESSAS.test(t)) return { ok: false, motivo: "fez uma promessa que a CLYON não faz" };
    if (/[*#`]|\p{Extended_Pictographic}/u.test(t)) return { ok: false, motivo: "trazia formatação ou emojis" };
  }
  const nome = palavrasDoNome(pedido.contactName);
  for (const t of todos) {
    const ps = plano(t).split(/[^a-z]+/);
    if (nome.some((n) => ps.includes(n))) return { ok: false, motivo: "trazia o nome do cliente" };
  }
  const rua = ruaDaMorada(pedido.address);
  if (rua && todos.some((t) => plano(t).includes(rua))) return { ok: false, motivo: "trazia a rua do cliente" };

  const ditas = new Set(palavras([fontes.equipa, ...frasesDoCliente(fontes)].join(" ")));
  const comFotos = new Set([...ditas, ...palavras(oQueSeVe(fontes).join(" "))]);
  const inventada = r.paraLevar.find((i) => !estaNasFontes(i, ditas));
  if (inventada) return { ok: false, motivo: `inventou «${inventada.slice(0, 40)}»` };
  const vista = r.confirmarSeTambemVai.find((i) => !estaNasFontes(i, comFotos));
  if (vista) return { ok: false, motivo: `inventou «${vista.slice(0, 40)}»` };
  // O que o cliente disse que não é para fazer não se pode perder.
  const notas = camposQueContam(fontes).notas;
  if (Array.isArray(notas) && notas.length > 0 && r.notas.length === 0) return { ok: false, motivo: "perdeu as notas do cliente" };
  return { ok: true };
}

/* ──────────────────────────────────────────────────────────────────────────
 * A DESCRIÇÃO INTEIRA
 * ────────────────────────────────────────────────────────────────────────── */

const comPonto = (s: string) => (/[.!?…)]$/.test(s) ? s : `${s}.`);
const semPonto = (s: string) => s.trim().replace(/[.;]+$/, "");

function juntarSemRepetir(listas: string[][]): string[] {
  const out: string[] = [];
  const vistas = new Set<string>();
  for (const l of listas) {
    for (const x of l) {
      const c = plano(x).replace(/[^a-z0-9]+/g, " ").trim();
      if (!c || vistas.has(c)) continue;
      vistas.add(c);
      out.push(semPonto(x));
    }
  }
  return out;
}

/** O que se transporta, ou se faz, pelo serviço. */
function rotuloDasCoisas(servico: string | null | undefined): string {
  if (servico === "mudanca") return "Para transportar";
  if (servico === "manutencao_casa") return "O que fazer";
  return "Para levar";
}

/** O que fazer com o que a conversa diz e o campo não tem. */
export type OpcoesDaComposicao = {
  /**
   * «sugestao» — o «Arrumar a descrição» do backoffice: não se escreve no
   * texto; vira uma sugestão para preencher o campo (`sugestoesDaDescricao`).
   * «notas» (a de omissão) — quando ninguém está a ver o formulário (a
   * Vitória reescreve-a sozinha): fica no texto, dito pelo cliente, para não
   * se perder. Nunca com o campo preenchido: aí manda o campo.
   */
  modo?: "sugestao" | "notas";
  agora?: Date;
  /**
   * ATÉ QUANDO SE PODE ESPERAR (epoch, ms) — d191, 02-12-2026. O botão corre
   * numa função de 60 s: a rota diz até quando, e nenhuma tentativa passa
   * dali (uma que já não caiba nem começa).
   */
  ate?: number;
};

/** O que a conversa diz do dia e do estacionamento — do modelo e do que a Vitória apurou. */
function oQueAConversaDiz(r: RespostaDoModelo | null, fontes: FontesDaDescricao) {
  const campos = camposQueContam(fontes);
  const todas = typeof campos.quandoComTodas === "string" ? campos.quandoComTodas.trim() : "";
  const quandoDito = typeof campos.quandoTexto === "string" ? campos.quandoTexto.trim() : "";
  return {
    estacionamento: r?.estacionamento.trim() ?? "",
    metrosAtePorta: typeof campos.metrosAtePorta === "number" ? campos.metrosAtePorta : null,
    parkingDistance: typeof campos.parkingDistance === "string" ? campos.parkingDistance : null,
    quando: r?.quando.trim() || todas || quandoDito,
    dataDesejada: typeof campos.dataDesejada === "string" ? campos.dataDesejada : null,
  };
}

/** Um «por confirmar» do modelo sobre um campo que já tem valor sai: manda o campo. */
function jaEstaNoCampo(item: string, pedido: PedidoParaADescricao): boolean {
  const p = plano(item);
  if (/paragem|destino/.test(p)) return false;
  if (/estacion/.test(p)) return campoComValor(pedido.parkingDistance);
  if (/elevador/.test(p)) return campoComValor(pedido.hasElevator) || ePisoTerreo(pedido.floor);
  if (/\bandar(es)?\b|\bpiso\b|\bescadas?\b|\bres.do.chao\b/.test(p)) return campoComValor(pedido.floor);
  if (/\bdia\b|\bdata\b|\bhora\b|\bquando\b/.test(p)) return campoComValor(pedido.dataAgendada);
  if (/\blocalidade\b|\bmorada\b|\bcodigo postal\b/.test(p)) return campoComValor(pedido.city) || campoComValor(pedido.postalCode);
  if (/\bfotografias?\b|\bfotos?\b|\bimagens?\b/.test(p)) return pedido.fotos > 0;
  return false;
}

/** O assunto de um «por confirmar» — «o elevador» e «se tem elevador» são o mesmo. */
function assuntoDe(item: string): string {
  const p = plano(item);
  const assuntos: Array<[string, RegExp]> = [
    ["elevador", /elevador/],
    ["estacionamento", /estacion/],
    ["andar", /\bandar|\bpiso\b/],
    ["dia", /\bdia\b|\bdata\b/],
    ["localidade", /localidade|codigo postal/],
  ];
  if (!/paragem|destino|origem/.test(p)) for (const [k, re] of assuntos) if (re.test(p)) return k;
  return p.replace(/[^a-z0-9]+/g, " ").trim();
}

function semRepetirOAssunto(itens: string[]): string[] {
  const vistos = new Set<string>();
  return itens.filter((i) => {
    const a = assuntoDe(i);
    if (vistos.has(a)) return false;
    vistos.add(a);
    return true;
  });
}

/** Fala de elevador, andares ou escadas — o que num rés-do-chão ou numa loja não se diz. */
const DE_ANDARES = /elevador|\bandar(es)?\b|\bescadas?\b|\bsubir\b|\bdescer\b/;

/**
 * A RESPOSTA SEM AS MULETAS (d141): sem «na imagem 1…» em lado nenhum e, ao
 * nível da rua, sem elevador nem andares nas notas e no «por confirmar».
 */
function respostaSemMuletas(r: RespostaDoModelo, pedido: PedidoParaADescricao): RespostaDoModelo {
  const limpa = (l: string[]) => l.map(semFalarDaImagem).filter(Boolean);
  const aoNivel = ePisoTerreo(pedido.floor);
  const semAndares = (l: string[]) => (aoNivel ? l.filter((i) => !DE_ANDARES.test(plano(i))) : l);
  return {
    paraLevar: limpa(r.paraLevar),
    confirmarSeTambemVai: limpa(r.confirmarSeTambemVai),
    quando: r.quando,
    estacionamento: r.estacionamento,
    notas: semAndares(limpa(r.notas)),
    porConfirmar: semAndares(limpa(r.porConfirmar)),
  };
}

/**
 * A DESCRIÇÃO NO FORMATO FIXO — o que os campos dizem fica nos campos (d84);
 * as linhas do modelo vêm verificadas. Pura.
 */
export function comporADescricao(
  r: RespostaDoModelo,
  fontes: FontesDaDescricao,
  pedido: PedidoParaADescricao,
  opcoes: OpcoesDaComposicao = {},
): string {
  r = respostaSemMuletas(r, pedido);
  const modo = opcoes.modo ?? "notas";
  const agora = opcoes.agora ?? new Date();
  const campos = camposQueContam(fontes);
  const falta: string[] = [];
  const linhas: string[] = [];

  if (r.paraLevar.length) linhas.push(comPonto(`${rotuloDasCoisas(pedido.serviceType)}: ${juntarSemRepetir([r.paraLevar]).join(", ")}`));
  else falta.push("o que é para levar");
  if (r.confirmarSeTambemVai.length) linhas.push(comPonto(`Confirmar se também vai: ${juntarSemRepetir([r.confirmarSeTambemVai]).join(", ")}`));

  const volume = typeof campos.volumeDito === "string" ? campos.volumeDito.trim() : "";
  const entulho = typeof campos.entulhoQuantidade === "string" ? campos.entulhoQuantidade.trim() : "";
  if (pedido.serviceType === "recolha_entulho" && entulho) linhas.push(comPonto(`Entulho: ${entulho}`));
  else if (volume) linhas.push(comPonto(`Volume: ${volume} (dito pelo cliente)`));

  // A morada e o destino têm campos que o profissional vê: aqui só o que falta.
  if (pedido.serviceType === "mudanca") {
    moradaPorExtenso(pedido.city, pedido.postalCode, pedido.floor, pedido.hasElevator, falta, " da origem");
    const d = pedido.destino;
    if (d && (d.localidade || d.codigoPostal || d.andar)) moradaPorExtenso(d.localidade, d.codigoPostal, d.andar, d.elevador, falta, " do destino");
    else falta.push("o destino");
  } else {
    moradaPorExtenso(pedido.city, pedido.postalCode, pedido.floor, pedido.hasElevator, falta, "");
  }

  // A 2.ª paragem não tem campo que o profissional veja: fica no texto.
  const segunda = campos.segundaMorada as SegundaMorada | undefined;
  if (segunda) {
    linhas.push(comPonto(`2.ª paragem: ${segundaParagemPorExtenso(segunda)}`));
    if (!segunda.localidade && !segunda.codigoPostal) falta.push("a localidade da 2.ª paragem");
    if (segunda.andar == null) falta.push("o andar da 2.ª paragem");
    else if (segunda.andar !== "0" && !segunda.elevador) falta.push("o elevador da 2.ª paragem");
  }

  const conversa = oQueAConversaDiz(r, fontes);
  const notasDoDia: string[] = [];
  if (campoComValor(pedido.dataAgendada)) {
    // O campo diz o dia; aqui só o que o dia dito acrescenta («ou ao fim de semana»).
    const mais = oQueOQuandoAcrescenta(conversa.quando, pedido.dataAgendada);
    if (mais) notasDoDia.push(mais);
  } else if (conversa.quando || conversa.dataDesejada) {
    if (modo === "notas") {
      const dia = conversa.quando || diaEmLisboa(conversa.dataDesejada);
      if (dia) linhas.push(comPonto(`Quando (dito pelo cliente): ${semPonto(dia)}`));
    } else {
      const sugerido = diaDaConversa(conversa, agora);
      const mais = sugerido ? oQueOQuandoAcrescenta(conversa.quando, instanteEmLisboa(sugerido.valor)) : null;
      if (mais) notasDoDia.push(mais);
    }
  } else {
    falta.push("o dia");
  }

  const est = estacionamentoDaConversa(conversa.estacionamento, conversa.metrosAtePorta, conversa.parkingDistance);
  if (!campoComValor(pedido.parkingDistance)) {
    if (!est) falta.push("o estacionamento");
    else if (modo === "notas") linhas.push(comPonto(`Estacionamento (dito pelo cliente): ${semPonto(est.texto)}`));
  }

  // As notas que só repetem os campos saem (d84) — «Serviço localizado numa cave sem elevador.»
  const doModelo = r.notas.filter((n) => !soRepeteOsCampos(n, pedido.city));
  const notas = juntarSemRepetir([campos.clienteCarrega === true ? ["O cliente carrega para a viatura"] : [], doModelo, notasDoDia]);
  if (notas.length) linhas.push(`Notas: ${notas.map(comPonto).join(" ")}`);

  const porConfirmar = semRepetirOAssunto(juntarSemRepetir([falta, r.porConfirmar.filter((i) => !jaEstaNoCampo(i, pedido))])).slice(0, 8);
  if (porConfirmar.length) linhas.push(comPonto(`Por confirmar: ${porConfirmar.join("; ")}`));
  return linhas.join("\n");
}

/**
 * O QUE O «ARRUMAR» SUGERE AO FORMULÁRIO (d84) — o que a conversa diz do
 * estacionamento e do dia e o campo não tem (com o valor para o «Preencher»),
 * ou diz ao contrário do campo (só o aviso). `r` é nulo quando o modelo não
 * respondeu: fica o que a Vitória apurou. Pura.
 */
export function sugestoesDaDescricao(
  r: RespostaDoModelo | null,
  fontes: FontesDaDescricao,
  pedido: Pick<PedidoParaADescricao, "parkingDistance" | "dataAgendada">,
  agora: Date = new Date(),
): SugestaoDoCampo[] {
  return sugestoesDosCampos(oQueAConversaDiz(r, fontes), pedido, agora);
}

/* ──────────────────────────────────────────────────────────────────────────
 * A CHAMADA
 * ────────────────────────────────────────────────────────────────────────── */

export type DescricaoEscrita =
  | { ok: true; texto: string; modelo: string; sugestoes: SugestaoDoCampo[] }
  /** `travada`: o modelo respondeu, mas a guarda não a deixou passar (d191: o ecrã di-lo assim, e não «não respondeu»). */
  | { ok: false; motivo: string; travada?: boolean };

/**
 * QUANTO TEMPO SE ESPERA PELO MODELO — d191, 02-12-2026. No botão (modo
 * «sugestao») 30 s na primeira; depois de um tempo esgotado, uma segunda
 * curta, de 12 s. Sozinha (a Vitória, depois da resposta) fica como estava:
 * 20 s e 12 s, e um tempo esgotado não se repete.
 */
export const PRAZO_DA_DESCRICAO = { botao: 30, sozinha: 20, segunda: 12 } as const;
/** Uma tentativa com menos do que isto já não começa. */
const PRAZO_MINIMO = 6;

/**
 * MENOS PENSAMENTO — d191. A descrição é arrumar o que já está dito, não um
 * problema para pensar: na família 3 o pensamento vai ao nível «low» (por
 * omissão é o mais alto, e era aí que o tempo se gastava). Nos outros não se
 * manda nada — um campo que o modelo não conhece seria um erro 400.
 */
export function pensamentoDaDescricao(modelo: string): Record<string, unknown> | null {
  return /^gemini-3/.test(modelo) ? { thinkingLevel: "low" } : null;
}

const eTempoEsgotado = (msg: string) => /demorou mais de/.test(msg);

/** O termómetro deste uso — ver `saude-da-ia.ts`. Nunca atira. */
async function anotar(motivo: string | null): Promise<void> {
  try {
    const { anotarSaudeDaIa } = await import("./saude-da-ia-na-base");
    await anotarSaudeDaIa("descricao", motivo);
  } catch {
    /* sem base, sem termómetro — e o resto segue na mesma */
  }
}

/**
 * Uma resposta travada pela guarda (`validarAResposta`) não é uma avaria —
 * 30-11-2026 (d166): vai para a linha discreta do painel, não para o alarme.
 * Nunca atira.
 */
async function anotarTravada(motivo: string): Promise<void> {
  try {
    const { anotarRespostaTravada } = await import("./saude-da-ia-na-base");
    await anotarRespostaTravada("descricao", motivo);
  } catch {
    /* sem base, sem termómetro — e o resto segue na mesma */
  }
}

/**
 * O MODELO ESCREVE A DESCRIÇÃO — ou diz porque não. Nunca atira. Usa o mesmo
 * modelo da Vitória (`modeloDoAssistente`, que passa por `modeloDoGemini`), a
 * mesma escada e o mesmo castigo de quem fica sem quota
 * (`gemini-em-descanso.ts`). A falha fica no termómetro do painel.
 */
export async function escreverADescricao(
  fontes: FontesDaDescricao,
  pedido: PedidoParaADescricao,
  opcoes: OpcoesDaComposicao = {},
): Promise<DescricaoEscrita> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    await anotar("sem GEMINI_API_KEY — ficou a descrição das regras");
    return { ok: false, motivo: "sem GEMINI_API_KEY" };
  }
  const entrada = entradaDoModelo(fontes, pedido);
  let motivo = "nenhum modelo respondeu";
  // O modelo respondeu, mas fora das regras: a guarda travou-o (d166).
  let travada = false;
  try {
    const { escadaDeModelos, modeloDoAssistente, porDeCastigo } = await import("./whatsapp-compreensao");
    const modelos = (await escadaDeModelos(modeloDoAssistente())).slice(0, 2);
    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    const client = new GoogleGenerativeAI(apiKey);
    /*
     * Com um só modelo na escada (o caso de produção: só o `MODELO_ACTUAL`),
     * uma resposta fora do formato pede-se outra vez ao mesmo, uma vez.
     * Um erro (tempo, quota) não se repete no mesmo modelo — ver o `catch`.
     */
    const tentativas = modelos.length === 1 ? [modelos[0], modelos[0]] : modelos;
    const noBotao = opcoes.modo === "sugestao";
    // Depois de um tempo esgotado, no botão, há UMA segunda curta (d191).
    let jaRepetiuOTempo = false;
    for (let i = 0; i < tentativas.length; i++) {
      const nome = tentativas[i];
      const planeados = i === 0 ? (noBotao ? PRAZO_DA_DESCRICAO.botao : PRAZO_DA_DESCRICAO.sozinha) : PRAZO_DA_DESCRICAO.segunda;
      const restam = opcoes.ate != null ? Math.floor((opcoes.ate - Date.now()) / 1000) : Infinity;
      const segundos = Math.min(planeados, restam);
      if (segundos < PRAZO_MINIMO) {
        if (i === 0) motivo = "não havia tempo para o modelo";
        break;
      }
      const comecou = Date.now();
      try {
        const pensamento = pensamentoDaDescricao(nome);
        const model = client.getGenerativeModel({
          model: nome,
          systemInstruction: INSTRUCAO_DA_DESCRICAO,
          // O esquema obriga às chaves e aos tipos (01-11-2026) — ver `ESQUEMA_DA_RESPOSTA`.
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: ESQUEMA_DA_RESPOSTA as never,
            temperature: 0,
            ...(pensamento ? { thinkingConfig: pensamento } : {}),
          } as never,
        });
        const resposta = await Promise.race([
          model.generateContent(entrada),
          new Promise<never>((_, rejeitar) => setTimeout(() => rejeitar(new Error(`demorou mais de ${segundos} s`)), segundos * 1000)),
        ]);
        const texto = resposta.response.text();
        const lida = lerResposta(texto);
        if (!lida) {
          /*
           * FORA DO FORMATO É DO MODELO, NÃO DO PEDIDO — 01-11-2026. Ao
           * contrário de uma resposta fora das regras, outro modelo lê a mesma
           * entrada e devolve o formato: pergunta-se ao seguinte da escada.
           * O registo leva a forma da resposta (tamanho, primeiro carácter e
           * porque acabou), nunca o conteúdo.
           */
          const fim = (resposta.response as { candidates?: Array<{ finishReason?: string }> }).candidates?.[0]?.finishReason;
          motivo = `${nome} respondeu fora do formato (${formaDaResposta(texto, fim)})`;
          console.error(`[descricao] ${motivo}`);
          continue;
        }
        const v = validarAResposta(lida, fontes, pedido);
        if (!v.ok) {
          // A mesma pergunta a outro modelo dá quase sempre o mesmo: fica a das regras.
          motivo = `${nome} respondeu fora das regras (${v.motivo})`;
          travada = true;
          console.error(`[descricao] ${motivo}`);
          break;
        }
        console.log(`[descricao] ${nome}: escrita em ${Date.now() - comecou} ms`);
        await anotar(null);
        return {
          ok: true,
          texto: comporADescricao(lida, fontes, pedido, opcoes),
          modelo: nome,
          sugestoes: sugestoesDaDescricao(lida, fontes, pedido, opcoes.agora),
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        motivo = `${nome}: ${msg}`;
        console.error(`[descricao] ${nome} falhou aos ${Date.now() - comecou} ms:`, msg);
        await porDeCastigo(nome, msg);
        if (noBotao && eTempoEsgotado(msg) && !jaRepetiuOTempo) {
          // O botão: o tempo esgotou-se — mais uma, curta, ao mesmo (d191).
          jaRepetiuOTempo = true;
          if (tentativas[i + 1] !== nome) tentativas.splice(i + 1, 0, nome);
          continue;
        }
        if (tentativas[i + 1] === nome) break;
      }
    }
  } catch (e) {
    motivo = e instanceof Error ? e.message : String(e);
  }
  if (travada) await anotarTravada(`${motivo.slice(0, 300)} — ficou a descrição das regras`);
  else await anotar(`${motivo.slice(0, 300)} — ficou a descrição das regras`);
  return travada ? { ok: false, motivo, travada: true } : { ok: false, motivo };
}
