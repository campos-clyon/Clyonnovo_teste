/**
 * OS MOTIVOS DE PASSAGEM À EQUIPA, COM CÓDIGO — d197-F0, 03-12-2026.
 *
 * Até aqui, cada porta que passava uma conversa (ou um pedido) a uma pessoa
 * escrevia o motivo em texto livre — «Pedido #12: o cliente escolheu…», «Quer
 * desistir…», «A Vitória ia repetir…». Servia a quem lia a Mesa, mas não se
 * contava: não havia maneira de saber quantas passagens por semana são
 * queixas e quantas são «não sei».
 *
 * Um só código, para todas as portas:
 *  - a Vitória (`passar_a_equipa`) escolhe-o de uma lista;
 *  - o envio automático aos parceiros (`MotivoDoEnvioAutomatico`) e o envio
 *    das propostas ao cliente (`MotivoComUmaPessoa`) traduzem-se pelas tabelas
 *    abaixo;
 *  - o resto (o texto livre de sempre) lê-se por `codigoDoMotivo`, que procura
 *    as frases conhecidas e, quando não reconhece, diz «outro».
 *
 * O texto continua a ir para a Mesa tal como estava; o código é só para contar
 * (`passagensAEquipa`, painel «Caminho do pedido»). Pura, para os testes.
 */
import type { MotivoDoEnvioAutomatico } from "./envio-automatico-aos-parceiros";
import type { MotivoComUmaPessoa } from "./envio-das-propostas-ao-cliente";

export const CODIGOS_DE_PASSAGEM = [
  "pediu_pessoa",
  "queixa",
  "dinheiro",
  "nao_sei",
  "noutra_lingua",
  "acima_de_500",
  "fora_da_zona",
  "valor_unico",
  "a_hora",
  "trabalho_clyon",
  "escolha_por_confirmar",
  "proposta_caiu",
  "sem_propostas",
  "desistencia",
  "cancelamento",
  "dados_em_falta",
  "por_traduzir",
  "registo_falhou",
  "nao_repetir",
  "pergunta_ao_parceiro",
  "dia_por_marcar",
  "pedido_mudou",
  "resposta_a_mao",
  "pausa",
  "nota_da_equipa",
  "sem_parceiros",
  "outro",
] as const;

export type CodigoDePassagem = (typeof CODIGOS_DE_PASSAGEM)[number];

/** Como o painel diz cada código. */
export const NOMES_DOS_CODIGOS: Readonly<Record<CodigoDePassagem, string>> = Object.freeze({
  pediu_pessoa: "Pediu uma pessoa",
  queixa: "Queixa ou problema com um trabalho",
  dinheiro: "Dinheiro que as regras não explicam",
  nao_sei: "A Vitória não soube responder",
  noutra_lingua: "Noutra língua, sem tradução fixa",
  acima_de_500: "Acima de 500 € com IVA",
  fora_da_zona: "Fora da zona (200 km)",
  valor_unico: "Valor único por preparar",
  a_hora: "Mudança à hora",
  trabalho_clyon: "Trabalho CLYON",
  escolha_por_confirmar: "Escolha do cliente por confirmar",
  proposta_caiu: "A proposta escolhida já não está de pé",
  sem_propostas: "Sem propostas para escolher",
  desistencia: "Quer desistir",
  cancelamento: "Cancelamento",
  dados_em_falta: "Dados do pedido em falta",
  por_traduzir: "Descrição por traduzir",
  registo_falhou: "O registo automático falhou",
  nao_repetir: "A Vitória ia repetir-se",
  pergunta_ao_parceiro: "Pergunta ao parceiro sem resposta",
  dia_por_marcar: "Dia do trabalho por marcar",
  pedido_mudou: "O pedido mudou (morada, data, itens)",
  resposta_a_mao: "A equipa respondeu à mão",
  pausa: "Pausada pela equipa",
  nota_da_equipa: "Nota da equipa",
  sem_parceiros: "Sem parceiros",
  outro: "Outro",
});

/** Os que ficam SEMPRE com uma pessoa (o plano d197): nunca se automatizam. */
export const CODIGOS_QUE_FICAM_SEMPRE_COM_UMA_PESSOA: readonly CodigoDePassagem[] = [
  "pediu_pessoa",
  "queixa",
  "dinheiro",
  "acima_de_500",
  "fora_da_zona",
  "cancelamento",
  "noutra_lingua",
];

export function eCodigoDePassagem(v: unknown): v is CodigoDePassagem {
  return typeof v === "string" && (CODIGOS_DE_PASSAGEM as readonly string[]).includes(v);
}

/** O envio automático aos parceiros → o código único. */
export const CODIGO_DO_ENVIO_AUTOMATICO: Readonly<Record<MotivoDoEnvioAutomatico, CodigoDePassagem>> = Object.freeze({
  fechado: "outro",
  precisa_info: "dados_em_falta",
  trabalho_clyon: "trabalho_clyon",
  servico_fora: "outro",
  de_teste: "outro",
  incompleto: "dados_em_falta",
  sem_codigo_postal: "dados_em_falta",
  por_traduzir: "por_traduzir",
  registado_sozinho: "dados_em_falta",
  equipa_escreveu: "resposta_a_mao",
  bloqueado: "outro",
  sem_coordenadas: "dados_em_falta",
  sem_parceiros: "sem_parceiros",
  desligado: "outro",
  origem_fora: "outro",
  proposta_enviada: "outro",
  escolhidos_pelo_cliente: "outro",
  atribuido: "outro",
  com_nota: "nota_da_equipa",
  acima_de_500: "acima_de_500",
  com_a_equipa: "resposta_a_mao",
  so_da_vitoria: "outro",
  nao_chegou: "sem_parceiros",
  interrompido: "registo_falhou",
  falhou: "registo_falhou",
  data_passada: "dados_em_falta",
  pedido_repetido: "dados_em_falta",
  ja_enviado: "outro",
  fora_da_zona: "fora_da_zona",
});

/** O envio das propostas ao cliente → o código único. */
export const CODIGO_DAS_PROPOSTAS_AO_CLIENTE: Readonly<Record<MotivoComUmaPessoa, CodigoDePassagem>> = Object.freeze({
  trabalho_clyon: "trabalho_clyon",
  valor_unico: "valor_unico",
  a_hora: "a_hora",
  com_uma_pessoa: "resposta_a_mao",
  queixa: "queixa",
  noutra_lingua: "noutra_lingua",
  acima_de_500: "acima_de_500",
  sem_telemovel: "dados_em_falta",
  bloqueado: "outro",
  nao_contactar: "outro",
  ditas_por_ler: "outro",
});

/*
 * As frases conhecidas do texto livre, pela ordem em que se procuram (a
 * primeira que bate manda). Começa pelas que ficam sempre com uma pessoa: um
 * motivo que fala de queixa E de proposta é uma queixa.
 */
const FRASES: ReadonlyArray<readonly [RegExp, CodigoDePassagem]> = [
  [/pausad[ao] pela equipa/i, "pausa"],
  [/respondeu [àa] m[ãa]o/i, "resposta_a_mao"],
  [/pelo backoffice|assumir/i, "resposta_a_mao"],
  [/(pede|pediu|quer) (para )?(falar com )?(uma )?pessoa|falar com (uma )?pessoa|[ée] uma pessoa\?|humano/i, "pediu_pessoa"],
  [/queix|reclama|problema com (o|um) trabalho|danific|partiu|estrag/i, "queixa"],
  [/reembols|dinheiro|pagamento|pagou|cobran|fatura|factura|iva\b|sinal\b/i, "dinheiro"],
  [/cancel/i, "cancelamento"],
  [/desist/i, "desistencia"],
  [/500\s?€|acima de 500|passa dos 500/i, "acima_de_500"],
  [/fora da zona|200\s?km/i, "fora_da_zona"],
  [/outra l[íi]ngua|noutra l[íi]ngua|tradu[çc][ãa]o fixa/i, "noutra_lingua"],
  [/por traduzir|tradutor falhou/i, "por_traduzir"],
  [/valor [úu]nico/i, "valor_unico"],
  [/[àa] hora\b|folha (da mudan[çc]a|do dia)/i, "a_hora"],
  [/trabalho clyon/i, "trabalho_clyon"],
  [/ia repetir/i, "nao_repetir"],
  [/registo autom[áa]tico falhou|registado sozinho|n[ãa]o (se )?registou/i, "registo_falhou"],
  [/pergunta ao parceiro|parceiro n[ãa]o respondeu|sem resposta do parceiro/i, "pergunta_ao_parceiro"],
  [/sem dia|dia (do trabalho )?por marcar|sem data|marcar o dia/i, "dia_por_marcar"],
  [/j[áa] n[ãa]o est[áa] de p[ée]|proposta caiu|proposta j[áa] n[ãa]o/i, "proposta_caiu"],
  [/sem propostas|n[ãa]o h[áa] propostas/i, "sem_propostas"],
  [/escolheu|respondeu «|escolha|lista (das propostas|de parceiros)|sem confirma/i, "escolha_por_confirmar"],
  [/2\.?ª morada|morada mudou|o pre[çc]o muda|mudou a data|alterou|altera[çc][ãa]o/i, "pedido_mudou"],
  [/c[óo]digo postal|coordenadas|falta (informa|o que)|incomplet/i, "dados_em_falta"],
  [/sem parceiros|nenhum parceiro/i, "sem_parceiros"],
  [/nota (da equipa|interna)/i, "nota_da_equipa"],
  [/n[ãa]o sei|n[ãa]o soube|sem resposta em|n[ãa]o percebi|sil[êe]ncio|limite|tecto|teto/i, "nao_sei"],
];

/**
 * O código de um motivo em texto livre. `explicito` ganha sempre (a Vitória já
 * o escolheu, ou a porta sabe o seu); sem texto, ou sem frase conhecida,
 * «outro».
 */
export function codigoDoMotivo(motivo: string | null | undefined, explicito?: CodigoDePassagem | null): CodigoDePassagem {
  if (explicito && eCodigoDePassagem(explicito)) return explicito;
  const t = String(motivo ?? "").trim();
  if (!t) return "outro";
  for (const [re, codigo] of FRASES) if (re.test(t)) return codigo;
  return "outro";
}

export type LinhaDePassagem = { codigo: string | null; quem: string | null };

/** As passagens contadas por código (as desconhecidas contam como «outro»), da mais à menos frequente. */
export function contarPassagens(linhas: readonly LinhaDePassagem[]): Array<{ codigo: CodigoDePassagem; nome: string; n: number; daVitoria: number }> {
  const conta = new Map<CodigoDePassagem, { n: number; daVitoria: number }>();
  for (const l of linhas) {
    const c = eCodigoDePassagem(l.codigo) ? l.codigo : "outro";
    const atual = conta.get(c) ?? { n: 0, daVitoria: 0 };
    atual.n += 1;
    if (l.quem !== "pessoa") atual.daVitoria += 1;
    conta.set(c, atual);
  }
  return [...conta.entries()]
    .map(([codigo, v]) => ({ codigo, nome: NOMES_DOS_CODIGOS[codigo], ...v }))
    .sort((a, b) => b.n - a.n || a.codigo.localeCompare(b.codigo));
}
