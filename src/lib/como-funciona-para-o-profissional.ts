import { MAX_PROPOSTAS_POR_LADO } from "./negociacao";
import { DIAS_ATE_LIBERTAR_SOZINHO } from "./trabalho";
import { TAXA_DAS_MUDANCAS_EM_FRASE, comAFaturaDeAgora, faturaUnicaEmVigor, quantoOProfissionalRecebe, type Taxas } from "./taxas-plataforma";
import { precoParaOCliente } from "./preco-do-cliente";
import type { ModeloDoPreco } from "./iva-incluido";
import { quotaDaClyon } from "./quota-da-clyon";
import { FORMA_EM_PALAVRAS } from "./forma-de-pagamento";
import { PROMESSA } from "./pagamento-na-plataforma";
import { DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO, novoModeloEmVigor } from "./novo-modelo";
import { contaDoValorAcordado } from "./pagamento-directo";
import { O_MEIO_DE_RECEBER_EM_PALAVRAS } from "./dados-para-receber";
import type { SeccaoComFalta } from "./perfil-por-completar";
import { A_SUA_PROPOSTA_VALE } from "./validade-da-proposta";

/**
 * COMO É QUE ISTO FUNCIONA, DO LADO DE QUEM FAZ O TRABALHO.
 *
 * Um profissional que entra por convite recebe um link, preenche seis campos e
 * fica à espera. Ninguém lhe disse como chegam os pedidos, de onde sai o valor
 * sugerido, quantas vezes pode contrapropor, quando é que vê a morada, nem
 * quem lhe paga. Ele descobre isso ao terceiro pedido — ou desiste ao
 * primeiro, convencido de que a plataforma não dá trabalho nenhum.
 *
 * Os passos vivem aqui, num sítio só, porque são lidos em dois: na página
 * pública, por quem está a decidir se se candidata, e dentro do painel, por
 * quem já entrou. Escritos duas vezes, começavam iguais e acabavam diferentes
 * — e a versão que o convence a inscrever-se não pode ser mais generosa do que
 * a que ele lê depois.
 *
 * OS NÚMEROS VÊM DAS CONSTANTES QUE OS PRODUZEM. A comissão, o número de
 * propostas, os dias até fechar sozinho: escritos à mão, ficavam desactualizados
 * no dia em que qualquer um mudasse, e a página passava a mentir com confiança.
 * O prazo das propostas esteve nesta lista até 20-09-2026, e saiu porque deixou
 * de existir — ver `AS_PROPOSTAS_EXPIRAM`.
 *
 * E O DINHEIRO VEM DA `PROMESSA`, que descreve as duas formas de o cliente
 * pagar — pela plataforma e em dinheiro —, porque quem lê isto ainda não sabe
 * qual lhe vai calhar. Ver `pagamento-na-plataforma.ts`.
 */

export type PassoDoProfissional = {
  /** Identifica o passo em código e em testes. */
  chave: string;
  titulo: string;
  texto: string;
  /** A secção do perfil que este passo depende, quando depende de alguma. */
  seccao?: SeccaoComFalta;
};

/** Os passos antes de 15-11-2026 (o ramo antigo de `passosDoProfissional`). */
const PASSOS_DO_PROFISSIONAL_NO_MODELO_ANTIGO: PassoDoProfissional[] = [
  {
    chave: "chegam",
    titulo: "Os pedidos chegam-lhe sozinhos",
    texto:
      "Não há lista para percorrer nem contactos para comprar. Um pedido só lhe aparece se " +
      "for de um serviço que faz e se cair dentro do seu raio, contado a partir da sua base. " +
      "Chega com as fotografias do cliente, o andar, se há elevador e a zona — o suficiente " +
      "para dar um valor a sério em vez de um palpite ao telefone.",
    seccao: "servicos",
  },
  {
    chave: "sugestao",
    titulo: "A sugestão de valor é a sua conta, não a nossa tabela",
    texto:
      "Em cada pedido mostramos-lhe um valor sugerido. Os quilómetros são os daquele " +
      "trabalho, medidos a partir da sua base; o custo por km, o custo por hora e pessoa, o " +
      "tempo médio de um trabalho, os custos fixos do ano, a margem e o seguro de risco são " +
      "os que puser no perfil. Enquanto os deixar vazios, entra a referência da CLYON — que " +
      "é o custo de um parceiro médio, e nenhum parceiro é médio.",
    seccao: "servicos",
  },
  {
    chave: "propostas",
    titulo: "Propõe o seu valor, e o cliente responde",
    texto:
      `Cada lado tem ${MAX_PROPOSTAS_POR_LADO} propostas. ${A_SUA_PROPOSTA_VALE} ` +
      "Só valores, sem mensagens — é isso que impede combinações por fora e " +
      "o que mantém tudo escrito. E aceitar não fecha o trabalho: o cliente ainda tem de o " +
      "contratar.",
  },
  {
    chave: "morada",
    titulo: "Só vê a morada depois de ser contratado",
    texto:
      "Até lá vê a zona, que é o que precisa para saber se lhe serve e quanto custa lá " +
      "chegar. Quando o cliente o contrata, recebe a morada exata e o telefone dele. Não é " +
      "desconfiança: é o que impede que os pedidos sejam usados como lista de moradas — e " +
      "vale para si como vale para todos os outros.",
  },
  /*
   * AS FOTOGRAFIAS PASSARAM A OPCIONAIS — 26-10-2026 (d22). Sem elas o
   * trabalho não fecha sozinho: um colega da CLYON confirma com o cliente.
   */
  {
    chave: "prova",
    titulo: "Faz o trabalho e marca-o como feito",
    texto:
      "Quando acabar, carrega em «Está feito» — não precisa de fotografias. O cliente confirma " +
      `que ficou feito; se não disser nada, fecha sozinho ao fim de ${DIAS_ATE_LIBERTAR_SOZINHO} ` +
      "dias — o silêncio dele não o deixa pendurado. A CLYON também o pode confirmar com o cliente.",
  },
  /*
   * «RECEBE DO CLIENTE» E «A FATURA DO SERVIÇO É SUA» SAÍRAM — 29-09-2026.
   *
   * Desde 17-09-2026, quem paga pela plataforma paga à CLYON, e é a CLYON que
   * lhe paga depois da confirmação; só em dinheiro é o cliente que lhe paga. E
   * desde 22-09-2026 a factura ao cliente é da parceira. O passo dizia as duas
   * coisas ao contrário a quem estava a decidir inscrever-se.
   */
  {
    chave: "recebe",
    titulo: "Recebe depois do trabalho feito, e a taxa da plataforma só existe se fechar",
    /*
     * SAÍRAM DUAS FRASES A 30-09-2026.
     *
     * «A comissão da CLYON é de 6 % do valor acordado» — lida de
     * `TAXA_PROFISSIONAL`, que é a taxa DE ORIGEM e não a de hoje: desde
     * 29-09-2026 a CLYON fica com 11 % do que o cliente paga, o que dá 6,55 %
     * ao profissional (quota-da-clyon.ts). A conta com o exemplo passou para
     * `comissaoEmPalavras`, que recebe as taxas em vigor.
     *
     * «A fatura do serviço é sua» — a factura ao cliente é da parceira desde
     * 22-09-2026, a frase dela fica; o documento que o profissional passa à CLYON não se diz
     * aqui: não está decidido por escrito.
     */
    texto:
      PROMESSA.proComoRecebe +
      // Desde 22-10-2026 o cliente vê o valor dele com IVA, e mais nada: a comissão sai do valor.
      " Propõe o seu valor, sem IVA, e o cliente vê-o com IVA " +
      "incluído. A taxa da plataforma já vem descontada em todos os números que lhe mostramos: " +
      "o que aparece é o que fica para si. Responder a pedidos não custa nada, e um orçamento " +
      "que não dá em nada não lhe custa um cêntimo. Há fatura em todas as vendas.",
    seccao: "banco",
  },
];

/**
 * O EXEMPLO DO DONO, com as taxas que estiverem em vigor — 30-09-2026.
 *
 * "O pro propôs 350, para o cliente vai aparecer 367,5, para o pro 327,08 —
 * assim a CLYON mantém-se a ganhar os 11 %." — 29-09-2026.
 *
 * Os 350 € são o exemplo dele; o resto sai das contas de sempre
 * (`precoParaOCliente`, `quantoOProfissionalRecebe`, `quotaDaClyon`). Recebe as
 * taxas por parâmetro porque as de hoje vivem na base (`taxasActuais`) e mudam
 * no backoffice: com as de origem (5 % e 6 %) a página diria 329,00 € e
 * 10,48 %, que é o que ainda vale para quem não gravou as novas.
 */
/*
 * OS PASSOS NO MODELO DE 15-11-2026 (d10): muda o do dinheiro — o cliente paga-lhe
 * diretamente, e a fatura do trabalho é dele.
 */
const PASSO_DO_DINHEIRO_NO_NOVO_MODELO =
  "O cliente paga-lhe diretamente — por transferência para o seu IBAN, por MB WAY ou em dinheiro no " +
  "local — o preço total, com IVA se o cobrar. Fica com a sua parte, emite ao cliente a fatura do trabalho " +
  "e passa à CLYON a taxa da plataforma e o IVA dela, na carteira, em «Pagar» (Multibanco ou MB WAY). Propõe o seu valor, sem IVA, e o " +
  "cliente vê o total a pagar: com IVA incluído, ou sem IVA se estiver isento. Responder a pedidos não custa nada, e um orçamento que não dá em nada " +
  // d30 (15-11-2026): a frase das faturas do Jurídico, dita ao profissional.
  "não lhe custa um cêntimo. Cada trabalho tem duas faturas, juntas ao pedido: a do trabalho, emitida por " +
  "si, com IVA ou com isenção de IVA conforme o seu regime, e a da taxa da plataforma, com IVA.";

/*
 * A FATURA ÚNICA — d163 (CEO e dono, 30-11-2026): nos trabalhos contratados a partir
 * de 16-12-2026 o parceiro fatura ao cliente o total e a CLYON fatura-lhe a taxa, sem IVA.
 */
const PASSO_DO_DINHEIRO_NA_FATURA_UNICA =
  "O cliente paga-lhe diretamente — por transferência para o seu IBAN, por MB WAY ou em dinheiro no " +
  "local — o preço total, com IVA se o cobrar. Passa-lhe uma só fatura, pelo valor total da proposta, com IVA ou " +
  "isenta conforme o seu regime. A CLYON passa-lhe a si a fatura da taxa da plataforma, sem IVA (isenta, artigo 53.º " +
  "do CIVA), e passa à CLYON só a taxa, sem IVA, na carteira, em «Pagar» (Multibanco ou MB WAY). Propõe o seu valor, sem IVA, e o " +
  "cliente vê o total a pagar: com IVA incluído, ou sem IVA se estiver isento. Responder a pedidos não custa nada, e um " +
  "orçamento que não dá em nada não lhe custa um cêntimo.";

/** O titulo do passo do dinheiro no modelo de 15-11-2026 (d9, 27-11-2026): o cliente paga ao parceiro, nao ha espera por nada. */
const TITULO_DO_DINHEIRO_NO_NOVO_MODELO = "O cliente paga-lhe diretamente, e a taxa da plataforma só existe se fechar";

/**
 * Os passos pelo que o SERVIDOR diz (d9, 27-11-2026): a app CLYON Pro nao tem
 * relogio do modelo e escolhe pelo `novoModelo` do perfil — o mesmo que o site, o
 * painel e o email de aprovacao ja fazem, cada um pela sua via.
 */
export function passosDoProfissionalDoModelo(
  novoModelo: boolean,
  /** d163: o servidor diz se já vale a fatura única (`faturaUnica` do perfil). */
  faturaUnica = false,
): PassoDoProfissional[] {
  if (!novoModelo) return PASSOS_DO_PROFISSIONAL_NO_MODELO_ANTIGO;
  const texto = faturaUnica ? PASSO_DO_DINHEIRO_NA_FATURA_UNICA : PASSO_DO_DINHEIRO_NO_NOVO_MODELO;
  return PASSOS_DO_PROFISSIONAL_NO_MODELO_ANTIGO.map((p) =>
    p.seccao === "banco" ? { ...p, titulo: TITULO_DO_DINHEIRO_NO_NOVO_MODELO, texto } : p,
  );
}

export function passosDoProfissional(agora: Date = new Date()): PassoDoProfissional[] {
  return passosDoProfissionalDoModelo(novoModeloEmVigor(agora), faturaUnicaEmVigor(agora));
}

/**
 * A TAXA DITA A QUEM SE CANDIDATA, SEM NÚMEROS — d216 (CEO e dono, 04-12-2026).
 * Nas páginas públicas e de recrutamento não se mostram percentagens nem
 * escalões: diz-se que há uma taxa da plataforma só quando há trabalho feito, e
 * que o parceiro vê o que fica para si em cada pedido, antes de responder. O
 * detalhe (valor, taxa, ganho) mostra-se no pedido, na app, na carteira e na
 * fatura. Os Termos dizem a taxa: são o contrato.
 */
export const A_TAXA_PARA_CANDIDATOS =
  "Propõe o seu valor, sem IVA, e o cliente vê o total a pagar (com IVA incluído, ou sem IVA se estiver isento). " +
  "A CLYON cobra uma taxa da plataforma só quando há trabalho feito, sem mensalidade e sem pagar para responder. " +
  "Em cada pedido vê, antes de responder, quanto fica para si.";

export const VALOR_DO_EXEMPLO = 350;

function euros(v: number): string {
  return Number.isInteger(v) ? `${v} €` : `${v.toFixed(2).replace(".", ",")} €`;
}

function pontos(fraccao: number): string {
  return `${String(Math.round(fraccao * 10000) / 100).replace(".", ",")} %`;
}

/*
 * E COM IVA INCLUÍDO DESDE 01-10-2026 — "profissional propõe 350 € → cliente
 * vê 452,03 € → profissional recebe 327,08 €". O profissional continua a
 * propor sem IVA e a ler o seu líquido; o que muda é o número do meio, e por
 * isso o modelo é obrigatório (as páginas públicas passam o de hoje).
 */
export function comissaoEmPalavras(
  taxas: Taxas,
  modelo: ModeloDoPreco,
  /** d16: com a data, desde 15-11-2026 o exemplo diz o modelo novo. Sem ela, o de sempre. */
  agora?: Date,
): {
  proposta: string;
  cliente: string;
  recebe: string;
  quota: string;
  frase: string;
  /** Por baixo do número do cliente: o que lá está dentro. */
  notaDoCliente: string;
  /** A taxa das mudanças pela lista de parceiros (d7, 11-11-2026) — de `taxas-plataforma.ts`. */
  nasMudancas: string;
} {
  const proposta = euros(VALOR_DO_EXEMPLO);
  const cliente = euros(precoParaOCliente(VALOR_DO_EXEMPLO, taxas, modelo));
  const comIva = modelo === "iva_incluido";
  const recebe = euros(quantoOProfissionalRecebe(VALOR_DO_EXEMPLO, taxas));
  const quota = pontos(quotaDaClyon(taxas));
  // A REGRA GERAL DE 22-10-2026 — *«essa regra é geral, mude em todo o site»*:
  // o valor do trabalho é o que o cliente paga sem IVA, a CLYON fica com 11 %
  // dele e o IVA vai por cima (Configs: cliente 0 %, CLYON 11 %).
  // Sem acréscimo, o cliente vê o valor do profissional, só com o IVA.
  const semAcrescimo = taxas.cliente === 0;
  /*
   * O EXEMPLO NO MODELO DE 15-11-2026 (d16): o cliente paga-lhe diretamente o preço com
   * IVA; ele fica com a sua parte e passa à CLYON a taxa da plataforma e o IVA dela.
   * Os números saem da mesma conta do pedido (`pagamento-directo.ts`), com IVA.
   */
  // d163: a partir de 16-12 o exemplo é o da fatura única (o que se contrata hoje).
  const conta = agora && novoModeloEmVigor(agora) ? contaDoValorAcordado(VALOR_DO_EXEMPLO, comAFaturaDeAgora(taxas, agora), "normal") : null;
  const fraseDoNovoModelo = conta
    ? `Propõe o seu valor, sem IVA; o cliente vê o total a pagar (com IVA incluído, ou sem IVA se estiver isento) e paga-lho diretamente. A CLYON fica com ` +
      `${quota} ${semAcrescimo ? "desse valor" : "do que o cliente paga sem IVA"} — ex.: propõe ${proposta}, o cliente ` +
      `paga-lhe ${euros(conta.totalAoClienteCent / 100)} (IVA incluído), fica com ${euros(conta.liquidoDoProfissionalCent / 100)} + IVA ` +
      (conta.faturaUnica
        ? `e passa à CLYON ${euros(conta.aPassarAClyonCent / 100)}: só a taxa da plataforma, sem IVA. Passa ao cliente uma só fatura, pelo total.`
        : `e passa à CLYON ${euros(conta.aPassarAClyonCent / 100)} (${euros(conta.taxaCent / 100)} de taxa da plataforma e ${euros(conta.ivaDaTaxaCent / 100)} de IVA dela).`)
    : null;
  return {
    proposta,
    cliente,
    recebe,
    quota,
    nasMudancas: TAXA_DAS_MUDANCAS_EM_FRASE,
    notaDoCliente: semAcrescimo
      ? comIva
        ? "O seu valor, com IVA incluído"
        : "O seu valor, tal e qual"
      : comIva
        ? "Com a taxa da plataforma e IVA incluído"
        : "Já com a taxa da plataforma",
    frase: fraseDoNovoModelo ?? (semAcrescimo
      ? comIva
        ? `Propõe o seu valor, sem IVA; o cliente vê-o com IVA incluído, ou sem IVA se estiver isento. A CLYON fica com ` +
          `${quota} desse valor — ex.: propõe ${proposta}, o cliente vê ${cliente} (IVA incluído) ` +
          `e recebe ${recebe}.`
        : `Propõe o seu valor; é esse o preço que o cliente vê. A CLYON fica com ${quota} ` +
          `dele — ex.: propõe ${proposta} e recebe ${recebe}.`
      : comIva
        ? `Propõe o seu valor, sem IVA; o cliente vê-o já com a taxa da plataforma e com IVA ` +
          `incluído. A CLYON fica com ${quota} do que o cliente paga sem IVA — ex.: propõe ` +
          `${proposta}, o cliente vê ${cliente} (IVA incluído) e recebe ${recebe}.`
        : `Propõe o seu valor; o cliente vê-o já com a taxa da plataforma. A CLYON fica com ` +
          `${quota} do que o cliente paga — ex.: propõe ${proposta}, o cliente vê ${cliente} ` +
          `e recebe ${recebe}.`),
  };
}

/**
 * COMO RECEBE, nas duas formas que o cliente pode escolher — 30-09-2026.
 *
 * O dinheiro é a frase do dono (`FORMA_EM_PALAVRAS`). A plataforma diz o que
 * acontece ao valor até à confirmação e o prazo do levantamento, que é o que
 * ele pergunta antes de se inscrever.
 */
const COMO_RECEBE_NO_MODELO_ANTIGO: Array<{ forma: string; texto: string }> = [
  {
    forma: FORMA_EM_PALAVRAS.na_plataforma.curta,
    texto:
      "O valor fica com a CLYON até o cliente confirmar que o trabalho está feito, ou até " +
      `passarem ${DIAS_ATE_LIBERTAR_SOZINHO} dias do «Está feito» sem resposta dele. Depois passa para a sua ` +
      "carteira, já com a taxa descontada, e o pedido de levantamento é tratado em menos de 24 horas.",
  },
  {
    forma: FORMA_EM_PALAVRAS.dinheiro.curta,
    texto: FORMA_EM_PALAVRAS.dinheiro.profissional,
  },
];

/*
 * DESDE 15-11-2026 (d10): o cliente paga-lhe diretamente, e ele passa à CLYON a
 * taxa da plataforma e o IVA dela — o valor em atraso, com 4 dias para o pagar.
 */
/** d163: nos contratados a partir de 16-12-2026 — uma só fatura ao cliente, e só a taxa, sem IVA, à CLYON. */
const COMO_RECEBE_NA_FATURA_UNICA: Array<{ forma: string; texto: string }> = [
  {
    forma: "O cliente paga-lhe",
    texto:
      "Por transferência para o seu IBAN, por MB WAY ou em dinheiro no local, como o cliente escolher. " +
      "Recebe o preço total, com IVA se o cobrar, e passa ao cliente uma só fatura, pelo valor total.",
  },
  {
    forma: "Passa à CLYON só a taxa, sem IVA",
    texto:
      "Quando o trabalho fecha, a taxa da plataforma aparece na sua carteira em «A passar à CLYON», sem IVA: a CLYON " +
      `fatura-lha, isenta (artigo 53.º do CIVA). Com o valor, o dia até quando (${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias) e o botão «Pagar» (Multibanco ou MB WAY) ` +
      "para a pagar. Só fica em atraso se o prazo passar; aí, a conta fica suspensa até pagar.",
  },
];

const COMO_RECEBE_NO_NOVO_MODELO: Array<{ forma: string; texto: string }> = [
  {
    forma: "O cliente paga-lhe",
    texto:
      "Por transferência para o seu IBAN, por MB WAY ou em dinheiro no local, como o cliente escolher. " +
      "Recebe o preço total, com IVA se o cobrar, e emite ao cliente a fatura do trabalho.",
  },
  {
    forma: "Passa à CLYON a taxa e o IVA dela",
    texto:
      "Quando o trabalho fecha, a taxa da plataforma e o IVA dela aparecem na sua carteira em «A passar à CLYON», " +
      `com o valor, o dia até quando (${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias) e o botão «Pagar» (Multibanco ou MB WAY) ` +
      "para os pagar. Só ficam em atraso se o prazo passar; aí, a conta fica suspensa até pagar.",
  },
];

/**
 * Como recebe, pelo que o SERVIDOR diz (d16, 13-11-2026): a app CLYON Pro não
 * tem relógio do modelo — escolhe pelo `novoModelo` do perfil ou da carteira.
 */
export function comoRecebeDoModelo(
  novoModelo: boolean,
  /** d163: o servidor diz se já vale a fatura única (`faturaUnica` do perfil). */
  faturaUnica = false,
): Array<{ forma: string; texto: string }> {
  if (!novoModelo) return COMO_RECEBE_NO_MODELO_ANTIGO;
  return faturaUnica ? COMO_RECEBE_NA_FATURA_UNICA : COMO_RECEBE_NO_NOVO_MODELO;
}

/** O que falta depois de aprovado, pelo que o servidor diz (d16) — o ecrã de sucesso da candidatura na app. */
export function depoisDeAprovadoDoModelo(novoModelo: boolean): string {
  return novoModelo ? DEPOIS_DE_APROVADO_NO_NOVO_MODELO : DEPOIS_DE_APROVADO_NO_MODELO_ANTIGO;
}

/** Como recebe, pela data. */
export function comoRecebe(agora: Date = new Date()): Array<{ forma: string; texto: string }> {
  return comoRecebeDoModelo(novoModeloEmVigor(agora), faturaUnicaEmVigor(agora));
}

/**
 * O QUE A CLYON NÃO FAZ.
 *
 * Escrito de propósito, e a seguir aos passos. Metade das perguntas que chegam
 * ao apoio são sobre coisas que a plataforma nunca prometeu — e a outra
 * metade é de quem assumiu que sim. Dizer o que não somos poupa as duas.
 */
export const O_QUE_A_CLYON_NAO_FAZ: string[] = [
  "Não faz o trabalho nem manda equipas: quem desmonta, carrega e transporta é o parceiro.",
  "Não muda o valor que combinou. Se o trabalho mudar à porta, corrige-se na plataforma, com registo.",
  "Não cobra mensalidade, não vende contactos e não desconta nada por responder a um pedido.",
  // 18-11-2026 (d8): dizia «e ignora os outros, sem penalização». Desde a d6
  // de 11-11, nas mudanças pela lista, o escolhido tem 3 h para responder
  // (das 9h às 20h de Lisboa, `escolhidos-sem-resposta`): diz-se o prazo.
  "Não escolhe por si: aceita os pedidos que quiser. Se um cliente o escolher numa mudança, responda em 3 horas (das 9h às 20h).",
];

/**
 * DEPOIS DE APROVADO, O QUE FALTA — d16 (13-11-2026). O ecrã de sucesso da
 * candidatura e o email de aprovação dizem o mesmo.
 *
 * Revisto na d4 (18-11-2026) pelos dois prazos da d1 (`dados-para-receber.ts`):
 * para propor basta UM meio de receber (o IBAN com o titular, ou o MB WAY), e
 * quem é aprovado a partir de 15-11 precisa dele no primeiro dia; o regime de IVA
 * é só aviso até `REGIME_DE_IVA_EM_AVISO_ATE_POR_EXTENSO`, e impede depois.
 */
const DEPOIS_DE_APROVADO_NO_MODELO_ANTIGO = "O NIF, a morada fiscal e o IBAN preenche-os lá dentro, com calma.";
export const DEPOIS_DE_APROVADO_NO_NOVO_MODELO =
  `Para enviar propostas, indique lá dentro ${O_MEIO_DE_RECEBER_EM_PALAVRAS} (basta um): é para lá que o cliente lhe paga. ` +
  // d162 (30-11-2026): sem a data do prazo do regime, que já passou.
  "Confirme também o regime de IVA: é o que diz ao cliente que fatura recebe, e sem ele não pode propor.";

/** O que falta depois de aprovado, pela data do modelo. */
export function depoisDeAprovado(agora: Date = new Date()): string {
  return novoModeloEmVigor(agora) ? DEPOIS_DE_APROVADO_NO_NOVO_MODELO : DEPOIS_DE_APROVADO_NO_MODELO_ANTIGO;
}

