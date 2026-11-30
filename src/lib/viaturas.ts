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
 * ⚠️ Não é a lista dos veículos que o parceiro declara (`TIPOS_DE_VEICULO`, em
 * `convite-profissional.ts`): essa é a dele, com as faixas dele. Esta é o que o
 * cliente vê numa proposta por carga.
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
 * A VIATURA DE UMA CANDIDATURA — d172 (CEO e dono, 30-11-2026).
 *
 * O formulário de candidatura ainda guarda as faixas antigas que o parceiro
 * declara (`TIPOS_DE_VEICULO`: «3 a 8 m³», «8 a 15 m³», «mais de 15 m³»…). No
 * backoffice cada candidatura mostra a viatura nas medidas desta lista — a
 * equivalente mais próxima —, e o ecrã assinala que é uma equivalência, com o
 * que ele escreveu ao lado. Sem viatura própria, ou com várias, não há
 * equivalente (null).
 */
const EQUIVALENTE_DO_TIPO_DECLARADO: Readonly<Record<string, ChaveDaViatura | null>> = {
  carrinha_pequena: "carrinha_10m3",
  carrinha_media: "carrinha_10m3",
  carrinha_grande: "carrinha_16m3",
  camiao: "camiao_19_22m3",
  camiao_grua: "camiao_19_22m3",
  varios: null,
  sem_veiculo: null,
};

/** A viatura desta lista mais próxima do tipo que o parceiro declarou, ou null. */
export function viaturaEquivalenteAoTipo(tipoDeclarado: unknown): Viatura | null {
  if (typeof tipoDeclarado !== "string") return null;
  return viaturaDaChave(EQUIVALENTE_DO_TIPO_DECLARADO[tipoDeclarado] ?? null);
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
