import { servicoEmPalavras } from "./servico-em-palavras";
import { euros } from "./texto-da-mesa";
import { quantoOProfissionalRecebe, type Taxas } from "./taxas-plataforma";
import { precoComBase, type BaseDoPreco } from "./base-do-preco";
import { kmDeSi, localidadeSemCodigoPostal, origemEDestinoParaOAviso } from "./origem-e-destino-no-aviso";

/**
 * «UM PEDIDO NOVO» — no telemóvel, e não só no email.
 *
 * "Vamos criar uma funcionalidade para sempre que publicarmos um pedido /
 *  enviar aos profissionais o assistente enviar mensagens no wpp para os pro
 *  falando sobre o pedido novo com localidade e descrição e valor estimativa,
 *  a mensagem deve ser claro que e o assistente de pedidos que enviou da
 *  clyon" — 20-09-2026.
 *
 * O TERCEIRO AVISO DO MESMO ACONTECIMENTO, e é de propósito. Quando um pedido
 * chega a um profissional, a distribuição já manda um email e já toca o
 * telemóvel por push. O problema nunca foi ele não ser avisado — é os dois
 * avisos caírem onde ele não olha: o email fica por abrir uma hora, e o push
 * só existe para quem deu permissão no navegador, que hoje são poucos. O
 * WhatsApp é onde ele está.
 *
 * ── PORQUE É QUE ISTO É UM FICHEIRO SÓ COM O TEXTO ────────────────────────
 *
 * Porque o texto é a funcionalidade. A mecânica — a fila, o horário, o
 * interruptor — é encanamento e está noutro sítio; o que decide se um homem
 * ao volante larga o que está a fazer e vai propor é esta meia dúzia de
 * linhas. Separadas, testam-se sem base de dados nenhuma.
 *
 * ── AS REGRAS QUE ESTE TEXTO CUMPRE, E PORQUÊ ─────────────────────────────
 *
 * 1. DIZ QUEM ESCREVE, NA PRIMEIRA LINHA — desde a d135b (26-11-2026) só com
 *    «CLYON · » à frente do título, sem a apresentação longa. Foi o que o dono pediu e é o que a
 *    situação exige: chega de um número que nunca lhe escreveu, sobre dinheiro.
 *    Sem nome à frente é indistinguível de burla — e é assim que se ensina um
 *    profissional a bloquear o número da CLYON.
 *
 *    ⚠️ ISTO NÃO CONTRADIZ A DECISÃO DE 10-09-2026 («não quero que ele fale
 *    que é o assistente com essa mensagem engessada»), e as duas ficam escritas
 *    lado a lado para que ninguém desfaça uma sem ver a outra. Essa decisão é
 *    sobre o CLIENTE, a meio de uma conversa que ele começou, onde anunciar-se
 *    a cada mensagem é um tique de robô. Esta é a PRIMEIRA palavra dita a um
 *    PROFISSIONAL que não pediu nada. São situações opostas.
 *
 * 2. NUNCA A MORADA, NUNCA O TELEFONE DO CLIENTE. Nesta fase o profissional vê
 *    a localidade e mais nada — a regra é a mesma do painel dele e não se abre
 *    uma excepção por o canal ser outro.
 *
 * 3. O VALOR É O DELE, LÍQUIDO E SEM IVA. Não o que o cliente indicou, não o
 *    preço do simulador: o que lhe fica na mão depois da comissão, calculado
 *    com a taxa GRAVADA naquela negociação. É o mesmo número que o painel lhe
 *    mostra como «valor CLYON», e tem de ser o mesmo — um profissional que
 *    recebe 94 € no WhatsApp e lê 89 € no painel não volta a acreditar em
 *    nenhum dos dois.
 *
 * 4. E RESPEITA A BASE DO PREÇO. «94,00 €» num trabalho combinado por carga é
 *    mentir por três cargas. Passa por `precoComBase`, como em todo o lado.
 *
 * 5. SEM VALOR, NÃO INVENTA UM. A coluna admite nulo e o backoffice cria
 *    pedidos assim. Nunca sai «0,00 €», que se lê como trabalho de graça.
 *
 * 6. DIZ COMO SE SAI. A frase do «parar» não é cortesia: é o que separa um
 *    aviso de uma mensagem não solicitada, e é a razão pela qual o número
 *    sobrevive.
 */

/** O que a mensagem precisa de saber. Tudo já existe no momento da distribuição. */
export type PedidoParaAvisar = {
  pedidoId: number;
  /** A localidade. NUNCA a morada. */
  localidade: string | null;
  servico: string | null;
  descricao: string | null;
  urgencia: string | null;
  /** O valor de partida do cliente, em euros. Nulo quando o pedido não tem. */
  valorDesejadoCliente: number | null;
  /** Por trabalho ou por carga — muda o que o número quer dizer. */
  baseDoPreco: BaseDoPreco;
  /** As taxas gravadas NAQUELA negociação, não as de hoje. */
  taxas: Taxas;
  /** Distância rodoviária à base dele, quando foi medida. */
  distanciaKm: number | null;
  /** O endereço completo do pedido no painel dele. */
  link: string;
  /**
   * Numa mudança (d190, 02-12-2026): a LOCALIDADE do destino — nunca a morada
   * nem o código postal — e os km do percurso da origem ao destino.
   */
  localidadeDestino?: string | null;
  percursoKm?: number | null;
};

/** A descrição vem arrumada em linhas com rótulo («Para levar: …», «Morada: …»)? */
export function eDescricaoArrumada(texto: string | null | undefined): boolean {
  const linhas = String(texto ?? "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  return linhas.filter((l) => /^[A-ZÀ-Ú0-9][^:]{1,40}:\s/.test(l)).length >= 2;
}

/**
 * A DESCRIÇÃO DO CLIENTE, DOMADA.
 *
 * Chega como ele a escreveu: pode ter novecentos caracteres, pode ter mudanças
 * de linha a mais, pode estar vazia.
 *
 * O CORTE É NA PALAVRA e não a meio dela, porque «dois sofás e uma mes…» faz o
 * leitor parar a tentar adivinhar em vez de carregar no link.
 */
export function descricaoParaOAviso(
  bruta: string | null | undefined,
  maximo = 180,
): string | null {
  if (typeof bruta !== "string") return null;
  /*
   * A DESCRIÇÃO ARRUMADA — 29-10-2026. Uma linha por coisa («Para levar: …»,
   * «Morada: …», «Quando: …»): juntas com espaços liam-se como uma frase só.
   * Juntam-se com « · », sem a linha do serviço (o aviso já o diz), e com mais
   * espaço — é o que o profissional precisa para decidir.
   */
  const arrumada = eDescricaoArrumada(bruta);
  const limpa = arrumada
    ? bruta
        .split(/\n+/)
        .map((l) => l.replace(/\s+/g, " ").trim())
        .filter((l) => l && !/^Serviço:/.test(l))
        .map((l) => l.replace(/[.;]+$/, ""))
        .join(" · ")
    : bruta.replace(/\s+/g, " ").trim();
  if (arrumada) maximo = Math.max(maximo, 320);
  if (!limpa) return null;
  if (limpa.length <= maximo) return limpa;
  const cortada = limpa.slice(0, maximo);
  const espaco = cortada.lastIndexOf(" ");
  const fim = espaco > maximo * 0.6 ? cortada.slice(0, espaco) : cortada;
  return `${fim.trimEnd()}…`;
}

/**
 * A URGÊNCIA, em três palavras ou nenhuma.
 *
 * Só sai quando muda a decisão dele. «Sem pressa» não muda nada e ocupa uma
 * linha que o pedido precisa — quem tem a agenda cheia não é por ler «sem
 * pressa» que a desocupa.
 */
export function urgenciaParaOAviso(u: string | null | undefined): string | null {
  const v = (u ?? "").toLowerCase();
  if (v.includes("hoje") || v.includes("urgente")) return "É para hoje.";
  if (v.includes("amanh")) return "É para amanhã.";
  return null;
}

/** «A cerca de 7 km da sua base.» — ou nada, quando ninguém mediu. */
export function distanciaParaOAviso(km: number | null | undefined): string | null {
  if (typeof km !== "number" || !Number.isFinite(km) || km < 0) return null;
  return `A cerca de ${Math.round(km)} km da sua base.`;
}

/** «a 22 km de si» — a forma curta do aviso de pedido novo (d135). Nada sem medida. */
export function distanciaCurtaParaOAviso(km: number | null | undefined): string | null {
  return kmDeSi(km);
}

/**
 * A LOCALIDADE DO PEDIDO, e só ela (d135). A coluna é a localidade, nunca a
 * morada; ainda assim tira-se um código postal que lá venha colado, e os
 * espaços a mais. Vazia, não há linha.
 */
export function localidadeParaOAviso(l: string | null | undefined): string | null {
  return localidadeSemCodigoPostal(l);
}

/**
 * O GANHO ESTIMADO — o mesmo número que antes saía em «Receberia …» (d135).
 *
 * O líquido dele, com a taxa GRAVADA na negociação e sem IVA, pela base do
 * preço. Sem valor de partida não inventa um zero: a proposta é dele.
 */
export function ganhoParaOAviso(p: PedidoParaAvisar): string {
  const v = p.valorDesejadoCliente;
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) {
    return "Sem valor de partida: a proposta é sua.";
  }
  const liquido = euros(quantoOProfissionalRecebe(v, p.taxas));
  return `Ganho estimado: ${precoComBase(liquido, p.baseDoPreco)} (já sem a taxa e sem IVA)`;
}

/**
 * A frase de saída, a mesma em todos os avisos aos profissionais. É uma
 * constante porque a rota da ponte tem de reconhecer o «parar». d135: curta.
 */
export const COMO_SE_SAI = "Para não receber estes avisos, responda parar.";

/** A palavra que o faz parar. Em minúsculas e sem acentos — é assim que se compara. */
export const PALAVRA_PARA_PARAR = "parar";

/**
 * Ele quer deixar de receber isto?
 *
 * GENEROSO DE PROPÓSITO. Quem escreve «parar» está irritado, e a última coisa
 * que se lhe deve fazer é exigir-lhe a palavra exacta: «PARAR», «parar.»,
 * «parem», «pára» e «stop» são todos a mesma pessoa a dizer a mesma coisa. Um
 * opt-out que falha por causa de um ponto final é um opt-out que não existe, e
 * a pessoa passa da irritação para a queixa.
 *
 * MAS SÓ QUANDO É A MENSAGEM TODA. «não quero parar agora, mando proposta
 * logo» tem lá a palavra e é o contrário do pedido. Exigir que a mensagem
 * inteira seja a palavra é o que separa uma coisa da outra sem adivinhar nada.
 */
export function ePedidoParaParar(texto: string | null | undefined): boolean {
  if (typeof texto !== "string") return false;
  const limpo = texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  return limpo === "parar" || limpo === "parem" || limpo === "para" || limpo === "stop";
}

/**
 * O AVISO CURTO — d135 (26-11-2026), pedido pelo dono.
 *
 * Era longo: saudação, apresentação, a descrição inteira das peças, notas,
 * «Por confirmar: o dia» e a explicação do orçamento — e a saudação usava a
 * primeira palavra do nome da empresa («Bom dia, Nova.» para a «Nova
 * Recolha»). O dono quer só o que faz decidir, e o resto está na ligação:
 *
 *   CLYON · Pedido novo #668 · Recolha de móveis
 *   📍 Olivais, Lisboa · a 22 km de si
 *   💶 Ganho estimado: 67,50 € (já sem a taxa e sem IVA)
 *   Ver e propor: <ligação>
 *   (Para não receber estes avisos, responda parar.)
 *
 * «CLYON · » À FRENTE — d135b (26-11-2026, o dono: «Sim, as duas»). Repõe a
 * identificação anti-burla de 20-09 (a regra 1 lá em cima) sem voltar a
 * alongar: um número que nunca lhe escreveu, sobre dinheiro, diz logo de quem é.
 *
 * Sem saudação nem nome: um nome de empresa cortado à primeira palavra é pior
 * do que nenhum. O nome continua a ser recebido (as chamadas não mudam), mas
 * já não entra no texto.
 *
 * Uma linha que não tem nada para dizer cai inteira: sem localidade nem
 * distância, não fica um «📍» pendurado.
 */
export function avisoDePedidoAoProfissional(
  _nomeDoProfissional: string | null,
  p: PedidoParaAvisar,
  _agora: Date,
): string {
  const servico = servicoEmPalavras(p.servico);
  const titulo = `CLYON · Pedido novo #${p.pedidoId} · ${servico.charAt(0).toUpperCase()}${servico.slice(1)}`;
  // d190: numa mudança, «Alfragide → Almada · 14 km de percurso · a 7 km de si».
  const onde = origemEDestinoParaOAviso({
    servico: p.servico,
    localidade: p.localidade,
    localidadeDestino: p.localidadeDestino ?? null,
    percursoKm: p.percursoKm ?? null,
    distanciaKm: p.distanciaKm,
  });
  return [
    titulo,
    onde ? `📍 ${onde}` : null,
    `💶 ${ganhoParaOAviso(p)}`,
    `Ver e propor: ${p.link}`,
    `(${COMO_SE_SAI})`,
  ]
    .filter(Boolean)
    .join("\n");
}
