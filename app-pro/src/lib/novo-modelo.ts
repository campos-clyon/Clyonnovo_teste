/**
 * O MODELO DE 15-11-2026 NA APP CLYON PRO — d10 (CEO e dono, 12-11-2026).
 *
 * O cliente paga o trabalho diretamente ao profissional (transferência, MB WAY
 * ou dinheiro no local); o profissional passa à CLYON a taxa da plataforma e o
 * IVA dela, por referência Multibanco ou MB WAY, uma por trabalho.
 *
 * A DATA NÃO VIVE AQUI. A app não sabe quando o modelo começa: quem o diz é o
 * site, que manda `novoModelo` na carteira e no perfil só a partir de 15-11
 * (`src/lib/novo-modelo.ts` + `relogio-do-modelo.ts`), e `null` antes. Cada
 * bloco desta app só aparece com esse objeto — antes da data, a app fica igual
 * a hoje, sem uma cópia da data que possa divergir.
 *
 * As frases vêm dos ficheiros do site, por caminho relativo (as mesmas do
 * painel). Puro (sem React Native): os testes do site importam-no.
 */
import { DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO, PAGAR_O_VALOR_EM_ATRASO } from "../../../src/lib/valor-em-atraso";
import { NADA_A_PAGAR_AGORA_NO_NOVO_MODELO } from "../../../src/lib/nada-a-pagar-agora";
import { DIAS_PARA_PAGAR_A_DIVIDA } from "../../../src/lib/divida-do-profissional";
import { NOME_DA_FATURA, MENSAGENS_DA_FATURA } from "../../../src/lib/faturas-do-trabalho";
import { COMO_PAGAR_EM_PALAVRAS } from "../../../src/lib/pagar-ao-parceiro";
import { COMPLETAR_O_PERFIL } from "../../../src/lib/dados-para-receber";
import { perguntasDoProfissional, type PerguntaFrequente } from "../../../src/lib/ajuda-plataforma";
import type { Taxas } from "../../../src/lib/taxas-plataforma";
import { PARTE_DA_CLYON_COM_RESERVA } from "../../../src/lib/reserva";
import {
  PROMESSA,
  PROMESSA_DA_FATURA_UNICA,
  PROMESSA_DO_NOVO_MODELO,
} from "../../../src/lib/pagamento-na-plataforma";
import {
  asFaturasDoTrabalhoAoParceiro,
  NOME_DA_FATURA_AO_PARCEIRO_NA_FATURA_UNICA,
  diaEMesEmLisboa,
  PAGAR_A_CLYON,
  type EstadoDoValorAPassar,
  type FaixaDoValorAPassar,
} from "../../../src/lib/como-recebe-no-novo-modelo";
import { REGIME_DE_IVA_OBRIGATORIO_TEXTO } from "../../../src/lib/textos-aos-parceiros";
import type { ProntoParaReceber } from "../../../src/lib/pronto-para-receber";

export { PAGAR_O_VALOR_EM_ATRASO, NOME_DA_FATURA, MENSAGENS_DA_FATURA, COMO_PAGAR_EM_PALAVRAS, PARTE_DA_CLYON_COM_RESERVA };
/** d163: as faturas do trabalho ditas ao parceiro (uma só, pelo total, nos contratados a partir de 16-12). */
export { asFaturasDoTrabalhoAoParceiro, NOME_DA_FATURA_AO_PARCEIRO_NA_FATURA_UNICA };

/** O que falta para receber, como `estadoDosDadosParaReceber` (src/lib/dados-para-receber.ts) o devolve. */
export type DadosParaReceber =
  | { estado: "completos" | "ainda_nao_vale" }
  | { estado: "aviso"; falta: string[]; ate: string; frase: string }
  | { estado: "impede"; falta: string[]; frase: string };

/** O bloco `novoModelo` de `GET /api/profissionais/carteira` — `null` antes de 15-11. */
export type NovoModeloDaCarteira = {
  emVigor: boolean;
  valorEmAtraso: number;
  valores: Array<{
    negociacaoId: number;
    pedidoId: number | null;
    total: number;
    iva: number;
    taxa: number;
    nasceuEm: string | null;
    prazoAte: string | null;
    multibanco: { entidade: string | null; referencia: string | null } | null;
    /** d39/d55: com valor único a parte da CLYON leva a reserva. O site manda-o; sem ele, fica a frase de hoje. */
    comReserva?: boolean;
    /** d163: contratado a partir de 16-12-2026 — o valor é só a taxa, sem IVA. O site manda-o. */
    faturaUnica?: boolean;
    /** d89/d163: sem IVA por pagar — só a taxa. O site manda-o. */
    semIva?: boolean;
    /** d4: «a_passar» dentro do prazo, «em_atraso» só depois dele. O site manda-o; sem ele, compara-se o prazo. */
    estado?: EstadoDoValorAPassar;
    /** d4: «A passar à CLYON · X € até dd/mm» ou «Em atraso · …», em hora de Lisboa (do site). */
    linha?: string;
  }>;
  standBy: { total: number; accao: string; explicacao: string; negociacoes: number[] } | null;
  dadosParaReceber: DadosParaReceber | null;
  /**
   * d1 (18-11-2026): o cartão «Pronto para receber pedidos», linha a linha, já
   * decidido no servidor (`pronto-para-receber.ts`). Opcional: um site antigo não o manda.
   */
  prontoParaReceber?: ProntoParaReceber | null;
  /**
   * d6 (19-11-2026): a faixa do Início já escrita no servidor (`faixaDoValorAPassar`),
   * a mesma do painel. `null` sem nada a passar ou em stand-by (aí manda `standBy`).
   * Opcional: um site antigo não a manda, e então a app faz a conta de antes.
   */
  faixa?: FaixaDoValorAPassar | null;
};

/** O bloco `novoModelo` de `GET /api/profissionais/perfil` — `null` antes de 15-11. */
export type NovoModeloDoPerfil = {
  dadosParaReceber: DadosParaReceber;
  perfilFiscal: { tipoDeFatura: "com_iva" | "isento" | "a_confirmar"; fatura: string; emiteGuia: boolean; guia: string | null };
  regimeIvaConfirmado: boolean;
  /** d163: o servidor diz se a fatura única já vale (contratados a partir de 16-12-2026). Um site antigo não o manda. */
  faturaUnica?: boolean;
};

/** As faturas de um trabalho, como `GET /api/profissionais/trabalho/fatura` as devolve. */
export type FaturasDoTrabalho = {
  novoModelo: boolean;
  daTaxa: { url: string; nome: string | null; em: string | null } | null;
  doTrabalho: { url: string; nome: string | null; em: string | null } | null;
  /** d163: contratado a partir de 16-12-2026 — a do parceiro é pelo total e a da taxa é da CLYON para ele. Um site antigo não o manda. */
  faturaUnica?: boolean;
};

export const ROTA_DA_FATURA = (negociacaoId: number) => `/api/profissionais/trabalho/fatura?negociacaoId=${negociacaoId}`;

/**
 * O ENDEREÇO QUE SE ABRE DE UMA FATURA — d28 (15-11-2026). Desde a d28 o site
 * manda as faturas como link relativo da rota de leitura
 * (`/api/faturas-do-trabalho/<id>?ate=…&a=…`); o Android não abre um caminho
 * sem origem. Junta-se a origem do site (`SITE`, a mesma das chamadas à API),
 * como `abrirNoNavegador` faz na app de cliente. Um endereço https (as faturas
 * de antes, no armazenamento público) abre-se tal e qual; outra coisa, nada.
 */
export function enderecoDaFatura(url: string | null | undefined, site: string): string | null {
  if (!url) return null;
  if (url.startsWith("https://")) return url;
  if (url.startsWith("/") && !url.startsWith("//")) return `${site.replace(/\/+$/, "")}${url}`;
  return null;
}

/** Para onde leva o aviso dos dados em falta: só o regime → Faturação; o resto → IBAN e MB WAY. */
export function destinoDosDadosEmFalta(falta: readonly string[]): "/conta/banco" | "/conta/faturacao" {
  return falta.length > 0 && falta.every((f) => f === "regime") ? "/conta/faturacao" : "/conta/banco";
}

/** O aviso (até 22-11) ou o impedimento dos dados para receber — `null` quando não há nada a dizer. */
export function avisoDosDadosParaReceber(
  d: DadosParaReceber | null | undefined,
): { frase: string; impede: boolean; destino: "/conta/banco" | "/conta/faturacao" } | null {
  if (!d || (d.estado !== "aviso" && d.estado !== "impede")) return null;
  return { frase: d.frase, impede: d.estado === "impede", destino: destinoDosDadosEmFalta(d.falta) };
}

/**
 * O 403 DO MODELO NOVO ao aceitar ou propor (`impedimentoDoNovoModelo`, src/lib/novo-modelo-no-servidor.ts):
 * em stand-by → «Pagar o valor em atraso», para a carteira; sem os dados para
 * receber → o perfil. Outro erro qualquer → `null`.
 */
export function impedimentoDoErro(
  corpo: Record<string, unknown> | null | undefined,
): { botao: string; destino: "/carteira" | "/conta/banco" | "/conta/faturacao" } | null {
  if (!corpo) return null;
  if (corpo.standBy === true) {
    return { botao: typeof corpo.accao === "string" && corpo.accao ? corpo.accao : PAGAR_O_VALOR_EM_ATRASO, destino: "/carteira" };
  }
  if (corpo.faltamDadosParaReceber === true) {
    const falta = Array.isArray(corpo.falta) ? corpo.falta.filter((x): x is string => typeof x === "string") : [];
    return { botao: "Preencher no perfil", destino: destinoDosDadosEmFalta(falta) };
  }
  return null;
}

/** A frase da caixa do valor em atraso, fora do stand-by (no stand-by lê-se a do site, `explicacaoDoStandBy`). */
export const EXPLICACAO_DO_VALOR_EM_ATRASO =
  "Passe à CLYON a taxa da plataforma e o IVA dela de cada trabalho até ao fim do prazo. Depois disso continua a ver os pedidos, mas não pode aceitar pedidos nem enviar propostas até o pagamento ser confirmado.";

/** d163: nos contratados a partir de 16-12-2026 passa só a taxa, sem IVA (a CLYON fatura-lha isenta). */
export const EXPLICACAO_DO_VALOR_EM_ATRASO_SEM_IVA =
  "Passe à CLYON a taxa da plataforma de cada trabalho, sem IVA, até ao fim do prazo. Depois disso continua a ver os pedidos, mas não pode aceitar pedidos nem enviar propostas até o pagamento ser confirmado.";

/** A explicação da caixa: sem o IVA quando nenhum valor o leva (fatura única, d163). */
export function explicacaoDoValorEmAtraso(nm: Pick<NovoModeloDaCarteira, "valores"> | null | undefined): string {
  const v = nm?.valores ?? [];
  return v.length > 0 && v.every((x) => x.semIva === true || x.faturaUnica === true || !(x.iva > 0))
    ? EXPLICACAO_DO_VALOR_EM_ATRASO_SEM_IVA
    : EXPLICACAO_DO_VALOR_EM_ATRASO;
}

/** Os trabalhos com valor em atraso — saem da lista antiga das dívidas (lá a palavra é outra). */
export function negociacoesDoValorEmAtraso(nm: NovoModeloDaCarteira | null | undefined): Set<number> {
  return new Set((nm?.valores ?? []).map((v) => v.negociacaoId));
}

/** Este valor já passou dos 4 dias? (O site diz o prazo; a app só compara.) */
export function passouDoPrazo(prazoAte: string | null, agora: number): boolean {
  if (!prazoAte) return false;
  const fim = Date.parse(prazoAte);
  return Number.isFinite(fim) && agora > fim;
}

/**
 * «Taxa da plataforma 25,00 € + IVA 5,75 €» — as duas partes de um valor em atraso.
 * Com reserva (d55, como o painel em Carteira.tsx): «Parte da CLYON (taxa da
 * plataforma e reserva) 40,00 € + IVA 9,20 €» — sem dizer «valor único».
 */
export function partesDoValorEmAtraso(v: { taxa: number; iva: number; comReserva?: boolean }, euros: (n: number) => string): string {
  const nome = v.comReserva === true ? maiuscula(PARTE_DA_CLYON_COM_RESERVA) : "Taxa da plataforma";
  return v.iva > 0 ? `${nome} ${euros(v.taxa)} + IVA ${euros(v.iva)}` : `${nome} ${euros(v.taxa)}`;
}

function maiuscula(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** A linha do perfil fiscal, como o cliente a lê ao escolher: «Fatura com IVA · Emite guia de resíduos». */
export function linhaDoPerfilFiscal(p: NovoModeloDoPerfil["perfilFiscal"]): string {
  return p.guia ? `${p.fatura} · ${p.guia}` : p.fatura;
}

/** A rota aceita imagem ou PDF; a app manda uma fotografia ou uma captura (sem módulo nativo novo). */
export const AJUDA_DA_FATURA_NA_APP =
  "Fotografe a fatura que emitiu ao cliente ou escolha uma captura da galeria. O cliente vê-a no pedido, ao lado da fatura da taxa da plataforma.";

/** d163: na fatura única o cliente recebe só a sua, pelo total. */
export const AJUDA_DA_FATURA_NA_APP_NA_FATURA_UNICA =
  "Fotografe a fatura que emitiu ao cliente, pelo valor total da proposta, ou escolha uma captura da galeria. O cliente vê-a no pedido.";

// ── d18 (13-11-2026): a faixa do Início, o regime por um toque e os Termos ──

/**
 * A FAIXA DO VALOR A PASSAR À CLYON NO INÍCIO — d18, revista na d4 (18-11-2026).
 * Fora do stand-by, quem tem um valor por passar à CLYON vê-o logo à entrada,
 * com o prazo dos 4 dias (o prazo mais próximo vem do site, `prazoAte`) e um
 * botão que leva à carteira. Dentro do prazo diz-se «A passar à CLYON · X € até
 * dd/mm»; «Valor em atraso» só depois dele (o `estado` de cada valor vem do
 * site; um site antigo sem ele, compara-se o prazo). Em stand-by diz-se a frase
 * do site (`standBy.explicacao`). `null` sem nada a pagar, e sempre antes de
 * 15-11 (o site não manda `novoModelo`).
 */
export { PAGAR_A_CLYON };

/** Este valor já está em atraso? O site diz (`estado`); sem ele, o prazo. */
export function valorEmAtraso(v: Pick<NovoModeloDaCarteira["valores"][number], "estado" | "prazoAte">, agora: number): boolean {
  return v.estado ? v.estado === "em_atraso" : passouDoPrazo(v.prazoAte, agora);
}

export function faixaDoValorEmAtraso(
  nm: NovoModeloDaCarteira | null | undefined,
  euros: (n: number) => string,
  dia: (iso: string | null) => string | null,
  agora: number = Date.now(),
): { standBy: boolean; emAtraso: boolean; titulo: string; texto: string; botao: string } | null {
  if (!nm) return null;
  if (nm.standBy) {
    return { standBy: true, emAtraso: true, titulo: `Conta suspensa · ${euros(nm.standBy.total)}`, texto: nm.standBy.explicacao, botao: PAGAR_O_VALOR_EM_ATRASO };
  }
  // d6 (19-11-2026): o site manda a faixa já escrita — desenha-se tal como vem, sem somar aqui.
  if ("faixa" in nm && nm.faixa !== undefined) {
    const f = nm.faixa;
    if (!f) return null;
    return { standBy: false, emAtraso: f.estado === "em_atraso", titulo: f.titulo, texto: f.texto, botao: f.botao };
  }
  if (nm.valores.length === 0) return null;
  const total = Math.round(nm.valores.reduce((s, v) => s + v.total, 0) * 100) / 100;
  const prazos = nm.valores.map((v) => v.prazoAte).filter((p): p is string => !!p).sort();
  const ate = prazos.length > 0 ? dia(prazos[0]) : null;
  const trabalhos = nm.valores.length === 1 ? "de 1 trabalho" : `de ${nm.valores.length} trabalhos`;
  const atraso = nm.valores.some((v) => valorEmAtraso(v, agora));
  const unico = nm.valores.length === 1 ? nm.valores[0] : null;
  const titulo = atraso
    ? `Valor em atraso · ${euros(total)}`
    : unico?.linha
      ? unico.linha
      : `A passar à CLYON · ${euros(total)}${prazos.length > 0 ? ` até ${diaEMesEmLisboa(new Date(prazos[0]))}` : ""}`;
  return {
    standBy: false,
    emAtraso: atraso,
    titulo,
    texto:
      `${nm.valores.some((v) => v.comReserva === true) ? `A ${PARTE_DA_CLYON_COM_RESERVA}` : "A taxa da plataforma"}${nm.valores.every((v) => !(v.iva > 0)) ? "" : " e o IVA dela"} ${trabalhos}. Tem ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias depois de o trabalho ficar confirmado` +
      (ate ? `: pague até ${ate}.` : ".") +
      " Depois disso, a conta fica suspensa até pagar.",
    botao: atraso ? PAGAR_O_VALOR_EM_ATRASO : PAGAR_A_CLYON,
  };
}

/** O botão da faixa dos dados para receber (d11 v2 revisto pelo CEO). */
export { COMPLETAR_O_PERFIL };

/** O regime de IVA com que o ecrã começa: só o confirmado; vazio = por confirmar (d19). */
export function regimeInicial(regimeDoPerfil: string | null | undefined): "isento" | "normal" | "" {
  return regimeDoPerfil === "normal" || regimeDoPerfil === "isento" ? regimeDoPerfil : "";
}

/** O que segue no PUT do perfil: o regime só com um toque, e então confirmado (d19). */
export function corpoDoRegime(
  regime: "isento" | "normal" | "",
  escolhido: boolean,
): { regimeIva?: "isento" | "normal"; confirmarRegime?: true } {
  return escolhido && regime !== "" ? { regimeIva: regime, confirmarRegime: true } : {};
}

/** A mesma frase do painel por baixo de «Regime de IVA» quando está por confirmar. */
export const REGIME_POR_CONFIRMAR = "Por confirmar: escolha um dos dois e guarde.";

/**
 * O «Saiba mais» por baixo do regime (d56): o que cada opção quer dizer, sem
 * aconselhar nenhuma, e depois a frase do site (data do bloqueio e
 * «confirme com o seu contabilista» vêm de `REGIME_DE_IVA_OBRIGATORIO_TEXTO`).
 */
export const BOTAO_SAIBA_MAIS_DO_REGIME = "Saiba mais";
export const SAIBA_MAIS_DO_REGIME =
  "«Isento (art. 53.º)»: a fatura que emite é com isenção de IVA. «Normal — 23 %»: a fatura que emite é com IVA. " +
  REGIME_DE_IVA_OBRIGATORIO_TEXTO;

/** O que `GET /api/profissionais/termos` devolve (d20). Sem sessão vem só a parte pública. */
export type EstadoDosTermos = {
  versao: string;
  versaoPorExtenso: string;
  emVigor: boolean;
  aceiteEm: string | null;
  precisaDeAceitar: boolean;
  textos: {
    titulo: string;
    resumo: string;
    ligacao: string;
    url: string;
    caixa: string;
    caixaDaPalavraPasse: string;
    aceitar: string;
    agoraNao: string;
  };
};

export const ROTA_DOS_TERMOS = "/api/profissionais/termos";

/** A resposta da rota serve? (Um site antigo dá 404; outra coisa qualquer não mostra nada.) */
export function termosLidos(v: unknown): EstadoDosTermos | null {
  const t = v as Partial<EstadoDosTermos> | null;
  if (!t || typeof t.versao !== "string" || !t.textos || typeof t.textos.caixa !== "string") return null;
  return t as EstadoDosTermos;
}

/** O ecrã do primeiro acesso aparece? Só com o servidor a dizê-lo — e não depois de «Agora não» nesta abertura. */
export function mostrarOsTermos(t: EstadoDosTermos | null, adiadoNestaVersao: string | null): boolean {
  return !!t && t.precisaDeAceitar && adiadoNestaVersao !== t.versao;
}

/** O corpo do definir-senha: a versão só com a caixa marcada, e só com os Termos em vigor (d20). */
export function aceitaTermosNoCorpo(t: EstadoDosTermos | null, marcada: boolean): { aceitaTermos?: string } {
  return t?.emVigor && marcada ? { aceitaTermos: t.versao } : {};
}

// ── d27, parte 3 (15-11-2026): a Ajuda pelo modelo que o servidor diz ──

/** Um instante antes de qualquer modelo e um depois de todos: a função do site pede uma data; a app não tem a do modelo. */
const ANTES_DE_TUDO = new Date(0);
const DEPOIS_DE_TUDO = new Date(8.64e15);

/**
 * AS PERGUNTAS DA AJUDA PELO SERVIDOR — d27. `perguntasDoProfissional` escolhe
 * o modelo por uma data; com o relógio do telemóvel, um telemóvel com a data
 * errada (ou o servidor ainda no modelo antigo) dava respostas de outro modelo.
 * Aqui a escolha é a do servidor — `novoModelo` do perfil, como «Como
 * funciona» e a carteira. A data do modelo continua a não viver na app: o sim
 * ou não do servidor passa à função do site como o primeiro instante possível
 * (modelo antigo) ou o último (modelo novo).
 */
export function perguntasDaAjuda(taxas: Taxas | null, noNovoModelo: boolean, faturaUnica = false): PerguntaFrequente[] {
  // d163: a fatura única também é o servidor que a diz (`faturaUnica` do perfil); sem ela, as duas faturas.
  const lista = perguntasDoProfissional(taxas, noNovoModelo ? DEPOIS_DE_TUDO : ANTES_DE_TUDO, faturaUnica);
  return noNovoModelo ? comONadaAPagarAgora(lista) : lista;
}

/**
 * «TENHO ALGUMA COISA A PAGAR QUANDO SOU ESCOLHIDO?» — d4 (CEO e dono,
 * 24-11-2026). Um parceiro perguntou «qual entidade e referência para o
 * pagamento» logo a seguir ao aviso de que o trabalho era dele (d100). No
 * modelo de 15-11 não há nada a pagar nesse momento: a referência chega quando
 * o trabalho fica confirmado, e há `DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO` dias
 * para a pagar (`DIAS_PARA_PAGAR_A_DIVIDA` nas dívidas antigas, de antes do
 * modelo). A frase é a do aviso (`NADA_A_PAGAR_AGORA_NO_NOVO_MODELO`) e os dias
 * vêm das constantes do site: a app não escreve nenhum número. Se a lista do
 * site (a do painel) já traz esta resposta, não se repete.
 */
export const PERGUNTA_DO_NADA_A_PAGAR_AGORA = "Tenho de pagar alguma coisa quando sou escolhido?";

export function respostaDoNadaAPagarAgora(): string {
  return `${NADA_A_PAGAR_AGORA_NO_NOVO_MODELO} São ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias no modelo novo e ${DIAS_PARA_PAGAR_A_DIVIDA} nas dívidas antigas.`;
}

export function comONadaAPagarAgora(lista: PerguntaFrequente[]): PerguntaFrequente[] {
  if (lista.some((p) => p.resposta.includes(NADA_A_PAGAR_AGORA_NO_NOVO_MODELO))) return lista;
  return [...lista, { pergunta: PERGUNTA_DO_NADA_A_PAGAR_AGORA, resposta: respostaDoNadaAPagarAgora() }];
}

/**
 * A PROMESSA DE «COMO RECEBE» NA CARTEIRA — d185 (CEO e dono, 01-12-2026).
 *
 * A mesma do painel (`promessaGeral()` em src/lib/pagamento-na-plataforma.ts),
 * escolhida pelo que o servidor manda e nunca pelo relógio do telemóvel: o
 * `novoModelo` da carteira (o modelo de 15-11) e o `faturaUnica` do perfil
 * (`faturaUnicaEmVigor`, a data de src/lib/taxas-plataforma.ts). Os textos são
 * os do site, importados — nenhum copiado.
 */
export function promessaDaCarteira(noNovoModelo: boolean, faturaUnica: boolean): typeof PROMESSA {
  if (!noNovoModelo) return PROMESSA;
  return faturaUnica ? PROMESSA_DA_FATURA_UNICA : PROMESSA_DO_NOVO_MODELO;
}
