/**
 * AS VIATURAS DE UMA CARGA — d164 (CEO e dono, 30-11-2026).
 *
 * A proposta por carga dizia «360 € + IVA = 442,80 € por carga» e o cliente
 * perguntava «o que é uma carga?». Agora a proposta diz que viatura é, com o
 * volume, o peso e quem vai, e a seguir ao texto vai a imagem dela.
 *
 * UMA FONTE SÓ: o nome, os metros cúbicos, o peso, o valor por carga de
 * referência e a imagem vivem aqui. A mensagem da proposta
 * (`mensagem-do-orcamento.ts`), o backoffice (Trabalho CLYON), o envio da
 * imagem pela ponte e a Vitória (`perguntas-frequentes-da-vitoria.ts`) leem
 * daqui — uma viatura nova, ou um número mudado, muda em todos.
 *
 * O VALOR POR CARGA DE REFERÊNCIA (280 / 350 / 360 € + IVA) não é um preço que
 * se aplique sozinho: o valor de cada trabalho continua a ser o que a equipa
 * escreve. Serve para escolher a viatura por omissão — a que corresponde ao
 * valor escrito — e a equipa pode trocá-la antes de enviar.
 *
 * DESDE A d36 (02-12-2026) É TAMBÉM A LISTA QUE O PARCEIRO DECLARA: o cliente
 * e o parceiro falam das mesmas três viaturas (ver «AS VIATURAS DO PARCEIRO»,
 * mais abaixo). As faixas antigas (`TIPOS_DE_VEICULO`) só servem para ler o
 * que ficou gravado antes.
 */

export type ChaveDaViatura = "carrinha_10m3" | "carrinha_16m3" | "camiao_19_22m3";

export type Viatura = {
  chave: ChaveDaViatura;
  /** «Carrinha média», «Carrinha grande», «Camião de caixa». */
  nome: string;
  /** Para a frase: «a carrinha cheia», «o camião cheio». */
  genero: "f" | "m";
  /** «carrinha» ou «camião» — o substantivo da frase. */
  substantivo: string;
  /** Como se escreve num ecrã: «10 m³», «19–22 m³». */
  m3: string;
  /** Como se diz numa frase (e no WhatsApp, onde o traço vira « - »): «19 a 22 m³». */
  m3NaFrase: string;
  /** «2 300 kg». */
  pesoAte: string;
  /** O valor por carga de referência, sem IVA — escolhe a viatura por omissão. */
  valorPorCargaSemIva: number;
  /** O caminho público da imagem (em `public/`). */
  imagem: string;
};

export const VIATURAS: readonly Viatura[] = [
  {
    chave: "carrinha_10m3",
    nome: "Carrinha média",
    genero: "f",
    substantivo: "carrinha",
    m3: "10 m³",
    m3NaFrase: "10 m³",
    pesoAte: "2 300 kg",
    valorPorCargaSemIva: 280,
    imagem: "/viaturas/carrinha-10m3.png",
  },
  {
    chave: "carrinha_16m3",
    nome: "Carrinha grande",
    genero: "f",
    substantivo: "carrinha",
    m3: "16 m³",
    m3NaFrase: "16 m³",
    pesoAte: "3 500 kg",
    valorPorCargaSemIva: 350,
    imagem: "/viaturas/carrinha-16m3.png",
  },
  {
    chave: "camiao_19_22m3",
    nome: "Camião de caixa",
    genero: "m",
    substantivo: "camião",
    m3: "19–22 m³",
    m3NaFrase: "19 a 22 m³",
    pesoAte: "3 500 kg",
    valorPorCargaSemIva: 360,
    imagem: "/viaturas/camiao-19-22m3.png",
  },
];

/** A imagem das três juntas — para o site, mais tarde. */
export const IMAGEM_DAS_TRES_VIATURAS = "/viaturas/as-tres-viaturas.png";

/** O site, para a imagem ir por URL completo (a ponte descarrega-a daqui). */
export const SITE_DAS_IMAGENS = "https://clyon.pt";

export function chaveDaViaturaValida(v: unknown): v is ChaveDaViatura {
  return typeof v === "string" && VIATURAS.some((x) => x.chave === v);
}

/** A viatura de uma chave gravada, ou null (pedidos de antes, ou valor estranho). */
export function viaturaDaChave(v: unknown): Viatura | null {
  return chaveDaViaturaValida(v) ? (VIATURAS.find((x) => x.chave === v) ?? null) : null;
}

/**
 * A VIATURA POR OMISSÃO — a do valor por carga mais próximo do escrito
 * (280 → 10 m³, 350 → 16 m³, 360 → 19–22 m³). Num empate, a maior: é a que
 * leva mais por viagem, e nunca promete menos ao cliente. Sem valor, a do
 * meio.
 */
export function viaturaPorOmissao(valorPorCargaSemIva: number | null | undefined): Viatura {
  const v = typeof valorPorCargaSemIva === "number" && Number.isFinite(valorPorCargaSemIva) && valorPorCargaSemIva > 0
    ? valorPorCargaSemIva
    : null;
  if (v == null) return VIATURAS[1];
  let melhor = VIATURAS[0];
  for (const x of VIATURAS) {
    if (Math.abs(x.valorPorCargaSemIva - v) <= Math.abs(melhor.valorPorCargaSemIva - v)) melhor = x;
  }
  return melhor;
}

/*
 * AS VIATURAS DO PARCEIRO — d36 (CEO e dono, 02-12-2026).
 *
 * Havia três listas de viaturas: estas três (o que o cliente lê na proposta),
 * as sete faixas antigas que o parceiro declarava (`TIPOS_DE_VEICULO`, «8 a
 * 15 m³»…) e uma cópia de cinco na app Pro. O mesmo nome com volumes
 * diferentes: o cliente lia «carrinha grande de 16 m³» e o parceiro tinha
 * declarado «carrinha grande (8 a 15 m³)».
 *
 * AGORA O PARCEIRO ESCOLHE DAQUI: uma ou mais das três, ou «Não tenho viatura
 * própria» (que exclui as outras). A candidatura, o perfil do painel e o
 * backoffice leem `OPCOES_DE_VIATURA_DO_PARCEIRO` — nenhum ecrã escreve uma
 * lista sua (há um teste que o vigia).
 *
 * Grava-se em `viaturas` (as chaves separadas por vírgula). A coluna antiga
 * `tipoVeiculo` não se apaga nem muda de sentido: passa a ser DERIVADA da
 * escolha nova (`tipoDasViaturas`), para o que já a lê — o valor por carga
 * (`carga-da-carrinha.ts`), o custo do trabalho, a app Pro — continuar igual.
 */

/** Quem não tem viatura própria. Não é uma viatura: não entra em `VIATURAS`. */
export const SEM_VIATURA = "sem_viatura" as const;

export type ChaveDoParceiro = ChaveDaViatura | typeof SEM_VIATURA;

export type OpcaoDeViatura = {
  chave: ChaveDoParceiro;
  /** «Carrinha média» ou «Não tenho viatura própria». */
  nome: string;
  /** «10 m³ (até 2 300 kg)» — vazio para «sem viatura». */
  detalhe: string;
  /** A imagem (em `public/`), ou null. */
  imagem: string | null;
};

/** AS OPÇÕES QUE O PARCEIRO VÊ — a única lista. As três viaturas e «sem viatura». */
export const OPCOES_DE_VIATURA_DO_PARCEIRO: readonly OpcaoDeViatura[] = [
  ...VIATURAS.map((v) => ({
    chave: v.chave as ChaveDoParceiro,
    nome: v.nome,
    detalhe: `${v.m3NaFrase} (até ${v.pesoAte})`,
    imagem: v.imagem as string | null,
  })),
  { chave: SEM_VIATURA, nome: "Não tenho viatura própria", detalhe: "", imagem: null },
];

export const PERGUNTA_DAS_VIATURAS = "Com que viaturas trabalha?";
export const AJUDA_DAS_VIATURAS =
  "Escolha as viaturas com que faz os trabalhos. É a viatura que o cliente vê na proposta, por isso escolha só as que usa de facto.";
export const ERRO_SEM_VIATURA = "Escolha pelo menos uma viatura, ou “Não tenho viatura própria”.";
export const ERRO_VIATURA_DESCONHECIDA = `Viatura desconhecida. Escolha uma de: ${OPCOES_DE_VIATURA_DO_PARCEIRO.map(
  (o) => o.chave,
).join(", ")}.`;

export function chaveDoParceiroValida(v: unknown): v is ChaveDoParceiro {
  return v === SEM_VIATURA || chaveDaViaturaValida(v);
}

/**
 * Pela ordem da lista, sem repetidas, e «sem viatura» sozinha: se vier com
 * viaturas, ficam as viaturas (quem escolheu uma viatura tem-na).
 */
function arrumar(chaves: readonly ChaveDoParceiro[]): ChaveDoParceiro[] {
  const viaturas = OPCOES_DE_VIATURA_DO_PARCEIRO.map((o) => o.chave).filter(
    (c) => c !== SEM_VIATURA && chaves.includes(c),
  );
  if (viaturas.length > 0) return viaturas;
  return chaves.includes(SEM_VIATURA) ? [SEM_VIATURA] : [];
}

/**
 * Marcar ou desmarcar uma opção no ecrã: «sem viatura» desmarca as outras, e
 * marcar uma viatura desmarca «sem viatura».
 */
export function alternarViatura(actuais: readonly ChaveDoParceiro[], chave: ChaveDoParceiro): ChaveDoParceiro[] {
  if (actuais.includes(chave)) return actuais.filter((c) => c !== chave);
  if (chave === SEM_VIATURA) return [SEM_VIATURA];
  return arrumar([...actuais.filter((c) => c !== SEM_VIATURA), chave]);
}

/**
 * O que veio num pedido (uma lista, ou o texto com vírgulas). Uma chave
 * desconhecida é erro — nunca se grava o que não se sabe ler. Vazio é
 * `ok` com a lista vazia: quem chama decide se é obrigatório.
 */
export function lerViaturas(
  valor: unknown,
): { ok: true; chaves: ChaveDoParceiro[] } | { ok: false; mensagem: string } {
  const brutas = Array.isArray(valor)
    ? valor
    : typeof valor === "string"
      ? valor.split(",")
      : valor == null
        ? []
        : [valor];
  const limpas = brutas
    .map((x) => (typeof x === "string" ? x.trim().toLowerCase() : x))
    .filter((x) => x !== "");
  if (limpas.some((x) => !chaveDoParceiroValida(x))) return { ok: false, mensagem: ERRO_VIATURA_DESCONHECIDA };
  return { ok: true, chaves: arrumar(limpas as ChaveDoParceiro[]) };
}

/** O que se grava na coluna `viaturas`, ou null quando não declarou. */
export function textoDasViaturas(chaves: readonly ChaveDoParceiro[]): string | null {
  const a = arrumar(chaves);
  return a.length > 0 ? a.join(",") : null;
}

/** A coluna `viaturas` lida da base — o que não se reconhece fica de fora. */
export function viaturasGravadas(texto: unknown): ChaveDoParceiro[] {
  if (typeof texto !== "string") return [];
  return arrumar(
    texto
      .split(",")
      .map((x) => x.trim().toLowerCase())
      .filter(chaveDoParceiroValida),
  );
}

/*
 * (a) O TIPO ANTIGO → A VIATURA. Os sete valores que `tipoVeiculo` pode ter
 * (`TIPOS_DE_VEICULO`) têm aqui a resposta, cada um — uma viatura ou, de
 * propósito, nenhuma. A carrinha pequena (até 3 m³) não cabe em nenhuma das
 * três; os «vários veículos» não dizem quais. Esses parceiros ficam por
 * declarar, e ninguém lhes inventa uma viatura.
 */
const VIATURA_DO_TIPO_ANTIGO: Readonly<Record<string, ChaveDoParceiro | null>> = {
  carrinha_pequena: null,
  carrinha_media: "carrinha_10m3",
  carrinha_grande: "carrinha_16m3",
  camiao: "camiao_19_22m3",
  camiao_grua: "camiao_19_22m3",
  varios: null,
  sem_veiculo: SEM_VIATURA,
};

/** Os tipos antigos que esta tabela conhece — para o teste os comparar com `TIPOS_DE_VEICULO`. */
export const TIPOS_ANTIGOS_MAPEADOS: readonly string[] = Object.keys(VIATURA_DO_TIPO_ANTIGO);

/** As viaturas de quem só tem o tipo antigo gravado (lista vazia quando não há equivalente). */
export function viaturasDoTipoAntigo(tipo: unknown): ChaveDoParceiro[] {
  if (typeof tipo !== "string") return [];
  const c = VIATURA_DO_TIPO_ANTIGO[tipo.trim().toLowerCase()];
  return c ? [c] : [];
}

/**
 * A viatura das três mais próxima do tipo que o parceiro declarou, ou null —
 * o backoffice assinala que é uma equivalência (d172).
 */
export function viaturaEquivalenteAoTipo(tipoDeclarado: unknown): Viatura | null {
  return viaturaDaChave(viaturasDoTipoAntigo(tipoDeclarado)[0] ?? null);
}

/**
 * O QUE ELE DECLAROU: a coluna nova, se tiver alguma coisa; senão, o tipo
 * antigo pelo mapa (a). É assim que os parceiros de antes continuam a ler-se
 * sem se mexer na base.
 */
export function viaturasDeclaradas(colunaViaturas: unknown, tipoVeiculo: unknown): ChaveDoParceiro[] {
  const novas = viaturasGravadas(colunaViaturas);
  return novas.length > 0 ? novas : viaturasDoTipoAntigo(tipoVeiculo);
}

/** A maior das viaturas declaradas (é a que conta para a carga), ou null. */
export function maiorViatura(chaves: readonly ChaveDoParceiro[]): Viatura | null {
  let maior: Viatura | null = null;
  for (const v of VIATURAS) if (chaves.includes(v.chave)) maior = v;
  return maior;
}

/*
 * (b) AS VIATURAS → O TIPO ANTIGO, a coluna derivada. Conta a maior: só a de
 * 10 m³ → `carrinha_media`; a de 16 m³ → `carrinha_grande`; o camião →
 * `camiao`; sem viatura → `sem_veiculo`. O `varios` deixa de se gerar. Assim
 * o valor por carga de quem já estava em média ou grande não muda.
 */
const TIPO_DA_VIATURA: Readonly<Record<ChaveDaViatura, string>> = {
  carrinha_10m3: "carrinha_media",
  carrinha_16m3: "carrinha_grande",
  camiao_19_22m3: "camiao",
};

export function tipoDasViaturas(chaves: readonly ChaveDoParceiro[]): string | null {
  const maior = maiorViatura(chaves);
  if (maior) return TIPO_DA_VIATURA[maior.chave];
  return chaves.includes(SEM_VIATURA) ? "sem_veiculo" : null;
}

/** «Carrinha grande, 16 m³ · Camião de caixa, 19 a 22 m³», «Não tenho viatura própria», ou "". */
export function nomesDasViaturas(chaves: readonly ChaveDoParceiro[]): string {
  return arrumar(chaves)
    .map((c) => (c === SEM_VIATURA ? "Não tenho viatura própria" : legendaDaViatura(viaturaDaChave(c)!)))
    .join(" · ");
}

/*
 * A VIATURA PROMETIDA AO CLIENTE, PARA O PARCEIRO VER — d36.
 *
 * O parceiro propunha «por carga» sem saber se a carga era de 10, 16 ou 22 m³.
 * Agora o pedido leva a viatura que a proposta ao cliente diz: a gravada pela
 * equipa (`viaturaDaCarga`) ou, se ainda não há, a que a proposta USARIA pelo
 * valor (`prevista: true`). Só num pedido por carga de recolha ou
 * esvaziamento (`aViaturaAplicaSe`); sem valor nem viatura, null — nunca se
 * inventa.
 */
export type ViaturaDaCargaParaOParceiro = {
  id: ChaveDaViatura;
  nome: string;
  /** «16 m³», «19–22 m³». */
  m3: string;
  /** «Carrinha grande, 16 m³». */
  legenda: string;
  /** «3 500 kg». */
  pesoAte: string;
  /** A frase da proposta, igual à do cliente. */
  frase: string;
  /** O URL completo da imagem. */
  imagemUrl: string;
  /** true quando ainda não foi gravada: é a que a proposta usaria. */
  prevista: boolean;
};

export function viaturaDaCargaParaOParceiro(p: {
  base: string | null | undefined;
  servico: string | null | undefined;
  chaveGravada: unknown;
  valorPorCargaSemIva: number | null | undefined;
}): ViaturaDaCargaParaOParceiro | null {
  if (!aViaturaAplicaSe(p.base, p.servico)) return null;
  const gravada = viaturaDaChave(p.chaveGravada);
  const valor = Number(p.valorPorCargaSemIva);
  if (!gravada && !(Number.isFinite(valor) && valor > 0)) return null;
  const v = gravada ?? viaturaPorOmissao(valor);
  return {
    id: v.chave,
    nome: v.nome,
    m3: v.m3,
    legenda: legendaDaViatura(v),
    pesoAte: v.pesoAte,
    frase: fraseDaViatura(v),
    imagemUrl: urlDaImagemDaViatura(v),
    prevista: !gravada,
  };
}

/** A escolhida pela equipa, ou a do valor. */
export function viaturaDaProposta(chaveGravada: unknown, valorPorCargaSemIva: number | null | undefined): Viatura {
  return viaturaDaChave(chaveGravada) ?? viaturaPorOmissao(valorPorCargaSemIva);
}

/** A parte de quem vai e para onde — igual na frase de cada viatura e na da Vitória. */
export const QUEM_VAI_E_PARA_ONDE =
  "com 2 pessoas garantidas (podem ser mais), para recolher, transportar e entregar num centro de resíduos autorizado.";

/** «a carrinha média», «o camião de caixa». */
function comArtigo(v: Viatura): string {
  return `${v.genero === "m" ? "o" : "a"} ${v.nome.toLowerCase()}`;
}

/**
 * A FRASE DA CARGA, na proposta por carga:
 *
 *   «1 carga = a carrinha cheia de 16 m³ (até 3 500 kg), com 2 pessoas
 *   garantidas (podem ser mais), para recolher, transportar e entregar num
 *   centro de resíduos autorizado.»
 */
export function fraseDaViatura(v: Viatura): string {
  const cheia = v.genero === "m" ? `o ${v.substantivo} cheio` : `a ${v.substantivo} cheia`;
  return `1 carga = ${cheia} de ${v.m3NaFrase} (até ${v.pesoAte}), ${QUEM_VAI_E_PARA_ONDE}`;
}

/** «Carrinha grande, 16 m³» — a legenda da imagem. */
export function legendaDaViatura(v: Viatura): string {
  return `${v.nome}, ${v.m3NaFrase}`;
}

/** O URL completo da imagem, para a ponte (ou a Meta) a ir buscar. */
export function urlDaImagemDaViatura(v: Viatura, site: string = SITE_DAS_IMAGENS): string {
  return `${site.replace(/\/+$/, "")}${v.imagem}`;
}

/**
 * A viatura só se diz numa proposta POR CARGA de recolha ou esvaziamento — o
 * que vai para um centro de resíduos. Numa mudança (vai para a casa nova) ou
 * numa reparação, a frase mentia.
 */
export function aViaturaAplicaSe(base: string | null | undefined, servico: string | null | undefined): boolean {
  if (base !== "carga") return false;
  const s = String(servico ?? "");
  return !s.startsWith("mudanca") && !s.startsWith("manutencao");
}

/**
 * PARA A VITÓRIA: o que é uma carga, sem inventar viaturas — as três, a partir
 * da mesma fonte, com a mesma parte final da frase da proposta:
 *
 *   «Uma carga é uma viatura cheia: a carrinha média de 10 m³ (até 2 300 kg),
 *   a carrinha grande de 16 m³ (até 3 500 kg) ou o camião de caixa de 19 a
 *   22 m³ (até 3 500 kg), com 2 pessoas garantidas (podem ser mais), para
 *   recolher, transportar e entregar num centro de resíduos autorizado.»
 */
export function asTresViaturasEmFrase(): string {
  const lista = VIATURAS.map((v) => `${comArtigo(v)} de ${v.m3NaFrase} (até ${v.pesoAte})`);
  return `${lista.slice(0, -1).join(", ")} ou ${lista[lista.length - 1]}`;
}

export const UMA_CARGA_E_UMA_VIATURA_CHEIA = "uma carga é uma viatura cheia";

export function oQueEUmaCargaComAsViaturas(): string {
  return `Uma carga é uma viatura cheia: ${asTresViaturasEmFrase()}, ${QUEM_VAI_E_PARA_ONDE}`;
}

/*
 * O QUE UM PEDIDO MUDA NAS VIATURAS — o perfil do parceiro e a ficha no
 * backoffice usam esta mesma regra.
 *
 *  · `viaturas` (a lista nova) manda: valida-se contra esta lista, vazia é
 *    erro, e o `tipoVeiculo` grava-se derivado (`tipoDasViaturas`).
 *  · Só `tipoVeiculo` (a app Pro de antes da d36, que ainda manda as faixas
 *    antigas): aceita-se como sempre, e as viaturas passam a ser as do mapa
 *    (a) — a não ser que o tipo seja o mesmo que as viaturas gravadas já dão,
 *    e aí não se lhes toca (gravar outra coisa no perfil da app não pode
 *    apagar a segunda viatura que ele escolheu no site).
 */
export function mudancaDasViaturas(
  corpo: Record<string, unknown>,
  actual?: { viaturas?: unknown; tipoVeiculo?: unknown } | null,
): {
  viaturas?: string | null;
  tipoVeiculo?: string | null;
  erro?: { campo: "viaturas" | "tipoVeiculo"; mensagem: string };
} {
  if ("viaturas" in corpo) {
    const lidas = lerViaturas(corpo.viaturas);
    if (!lidas.ok) return { erro: { campo: "viaturas", mensagem: lidas.mensagem } };
    if (lidas.chaves.length === 0) return { erro: { campo: "viaturas", mensagem: ERRO_SEM_VIATURA } };
    return { viaturas: textoDasViaturas(lidas.chaves), tipoVeiculo: tipoDasViaturas(lidas.chaves) };
  }
  if ("tipoVeiculo" in corpo) {
    const v = typeof corpo.tipoVeiculo === "string" ? corpo.tipoVeiculo.trim().toLowerCase() : "";
    if (!v) return { viaturas: null, tipoVeiculo: null };
    if (!TIPOS_ANTIGOS_MAPEADOS.includes(v)) {
      return {
        erro: {
          campo: "tipoVeiculo",
          mensagem: `Veículo desconhecido. Escolha um de: ${TIPOS_ANTIGOS_MAPEADOS.join(", ")}.`,
        },
      };
    }
    const gravadas = viaturasGravadas(actual?.viaturas);
    if (gravadas.length > 0 && tipoDasViaturas(gravadas) === v) return { tipoVeiculo: v };
    return { viaturas: textoDasViaturas(viaturasDoTipoAntigo(v)), tipoVeiculo: v };
  }
  return {};
}

/** O título do bloco no trabalho do parceiro (painel e app Pro), igual nos dois. */
export function tituloDaViaturaDaCarga(v: { prevista: boolean }): string {
  return v.prevista ? "Viatura prevista para o cliente" : "Viatura prometida ao cliente";
}

/** A linha pequena por baixo — o valor por carga é para esta viatura. */
export function notaDaViaturaDaCarga(v: { prevista: boolean }): string {
  return v.prevista
    ? "É a viatura que a proposta ao cliente vai dizer. O valor por carga que propõe é para esta viatura."
    : "É o que o cliente leu na proposta. O valor por carga que propõe é para esta viatura.";
}
