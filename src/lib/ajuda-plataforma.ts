import {
  FATURAS_DO_TRABALHO_RESPOSTA,
  FOLHA_DE_HORAS_RESPOSTA,
  IPHONE_USA_O_PAINEL,
  PARAR_E_VOLTAR_A_RECEBER_AVISOS,
  QUANDO_RESPONDEM,
  REGIME_DE_IVA_OBRIGATORIO_TEXTO,
  textoSemPedidos,
} from "./textos-aos-parceiros";
import { A_SUA_PROPOSTA_VALE } from "./validade-da-proposta";
import { PERGUNTA_DA_SUGESTAO, RESPOSTA_DA_SUGESTAO } from "./o-chao-nao-e-o-valor";

/**
 * As perguntas que um profissional faz antes de escrever para o apoio.
 *
 * Não é um centro de ajuda: são as seis coisas que ele pergunta sempre, com a
 * resposta ao lado. Cada uma que ele resolve sozinho é um pedido de ajuda que
 * não chega — e um dia sem esperar por resposta.
 *
 * As respostas dizem números concretos. "Depende" e "em breve" mandam-no
 * escrever na mesma, e aí a página não serviu para nada.
 */

import { MAX_PROPOSTAS_POR_LADO } from "./negociacao";
import { DIAS_ATE_LIBERTAR_SOZINHO } from "./trabalho";
import { MINIMO_PARA_LEVANTAR } from "./carteira";
import { DIAS_PARA_PAGAR_A_DIVIDA } from "./divida-do-profissional";
import { PROMESSA, PROMESSA_DA_FATURA_UNICA, PROMESSA_DO_NOVO_MODELO } from "./pagamento-na-plataforma";
import {
  DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO,
  NOVO_MODELO_DESDE_POR_EXTENSO,
  novoModeloEmVigor,
} from "./novo-modelo";
import { NADA_A_PAGAR_AGORA_NO_NOVO_MODELO } from "./nada-a-pagar-agora";
import { contaDoValorAcordado } from "./pagamento-directo";
import { quotaEmPontos } from "./quota-da-clyon";
import { TAXA_DAS_MUDANCAS_EM_FRASE, TAXA_DAS_MUDANCAS_SEM_NUMERO, TAXA_MAXIMA, TAXA_TOTAL, faturaUnicaEmVigor, type Taxas } from "./taxas-plataforma";

export type PerguntaFrequente = {
  pergunta: string;
  resposta: string;
};

/*
 * A TAXA EM VIGOR, E NÃO A QUE ESTAVA ESCRITA — 28-10-2026 (d8).
 *
 * A resposta dizia a percentagem à mão. A taxa das negociações muda nas
 * Configs (`taxasActuais`), e /quero-ser-parceiro, /profissionais e os Termos
 * já a liam de lá: no dia em que mudasse, só a ajuda ficava com o número
 * antigo. Agora diz a de hoje — o painel recebe-a de /api/profissionais/ajuda.
 * Sem ela (a app CLYON Pro, enquanto não a ler da mesma rota), diz o nome da
 * taxa sem número, em vez de um número que pode estar errado.
 */
function aTaxaDasNegociacoes(taxas: Taxas | null): string {
  return taxas
    ? `${quotaEmPontos(taxas)} do valor do trabalho, sem IVA`
    : "a taxa da plataforma em vigor, contada sobre o valor do trabalho sem IVA";
}

/** As taxas que /api/profissionais/ajuda devolve — ou nada, se não vierem inteiras. */
export function taxasDaAjuda(v: unknown): Taxas | null {
  const t = v as Partial<Taxas> | null | undefined;
  const boa = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= TAXA_MAXIMA;
  return t && boa(t.cliente) && boa(t.profissional) ? { cliente: t.cliente, profissional: t.profissional } : null;
}

function perguntasDoProfissionalNoModeloAntigo(taxas: Taxas | null): PerguntaFrequente[] {
  return [
    {
      pergunta: "Quanto é que a CLYON leva?",
      resposta:
        // A regra geral de 22-10-2026: a taxa sai do valor do trabalho, o IVA por cima. Dizia «6 % sobre
        // o valor acordado, e o cliente paga mais 5 % por cima» — as taxas de ORIGEM, de constantes.
        // A das negociações é a das Configs; um trabalho de valor fixo da CLYON traz a dele.
        `Nas negociações, a CLYON fica com ${aTaxaDasNegociacoes(taxas)}; nos trabalhos ` +
        // A das mudanças pela lista (d7, 11-11-2026): a ajuda só dizia a das negociações.
        `de valor fixo da CLYON, a taxa é a de cada trabalho. ${taxas ? TAXA_DAS_MUDANCAS_EM_FRASE : TAXA_DAS_MUDANCAS_SEM_NUMERO} Nunca tem de fazer ` +
        "contas: os valores que vê na sua conta já são líquidos, com a taxa da plataforma descontada. " +
        "O que aparece é o que recebe. O cliente vê o seu valor com IVA " +
        "incluído. Se ele pagar em dinheiro, no local, recebe dele o preço com IVA e entrega " +
        "depois à CLYON o IVA e a taxa da plataforma, por referência MB WAY ou Multibanco. " +
        // «Abater no saldo + bloquear» — decisão do dono, 01-10-2026.
        "Enquanto não os pagar, esse valor fica reservado no seu saldo (e é abatido quando " +
        "lhe transferirmos o resto); se passarem " +
        `${DIAS_PARA_PAGAR_A_DIVIDA} dias sem os pagar, deixa de poder propor e aceitar ` +
        "trabalhos em dinheiro até estarem pagos — os pagos pela plataforma continuam.",
    },
    {
      pergunta: "Quando é que recebo o dinheiro?",
      /*
       * ESTA RESPOSTA JÁ PROMETEU O QUE NÃO EXISTIA, E DEPOIS O CONTRÁRIO.
       *
       * Primeiro dizia que o cliente pagava à CLYON ao contratar e que o valor
       * ficava cativo, quando não havia forma nenhuma de pagar à plataforma.
       * Depois passou a dizer que quem pagava era sempre o cliente, no fim — e
       * desde 17-09-2026 quem paga pela plataforma paga à CLYON. Lê a fonte
       * única, que descreve as duas formas (29-09-2026).
       */
      // Sem fotografias desde 30-10-2026: o prazo conta a partir do «Está feito».
      resposta:
        PROMESSA.proComoRecebe +
        " Depois de carregar em «Está feito» (sem fotografias), o cliente confirma; se não " +
        `disser nada, fecha-se sozinho ao fim de ${DIAS_ATE_LIBERTAR_SOZINHO} dias.`,
    },
    {
      pergunta: "Como levanto o saldo?",
      /*
       * «UM A DOIS DIAS ÚTEIS» ERA UMA PROMESSA SOBRE O BANCO — 29-09-2026.
       *
       * O que é nosso é tratar do pedido em menos de 24 horas (decisão de
       * 17-09-2026). O que vem a seguir é do banco, e diz-se como tal — é a
       * mesma frase que o ecrã de transferir já diz.
       */
      resposta:
        "Em A minha carteira › Transferir. Indique primeiro o IBAN em Conta bancária. O mínimo " +
        `por transferência é de ${MINIMO_PARA_LEVANTAR} €. Tratamos do pedido de levantamento em ` +
        "menos de 24 horas; o banco pode demorar mais um dia útil a mostrar a transferência. Enquanto " +
        "o pedido estiver a ser processado aparece como «a caminho».",
    },
    {
      pergunta: "Porque é que não recebo pedidos?",
      /*
       * A FATURA SAIU DAQUI — 29-09-2026. Desde 22-09-2026 quem factura ao
       * cliente é a parceira da CLYON, e um pedido com factura chega a quem faz
       * o serviço e tem a morada dentro do raio, emita ele factura ou não.
       */
      resposta:
        "Um pedido só lhe aparece se for de um serviço que faz e se a morada ficar dentro do raio " +
        "à volta da sua base. Confirme em Serviços e raio: apertar o raio ou tirar uma categoria faz o trabalho " +
        "deixar de aparecer sem nada avisar. Pedidos que exigem guia de transporte mostram um " +
        "aviso a quem não tem a guia verificada, antes de propor.",
    },
    {
      pergunta: "Como funcionam as propostas?",
      /*
       * «O QUE MANTÉM O PAGAMENTO GARANTIDO» SAIU — 29-09-2026. Não há garantia
       * de pagamento nenhuma a prometer: o que a regra dos valores sem mensagens
       * mantém é o acordo escrito.
       */
      resposta:
        `Cada lado tem ${MAX_PROPOSTAS_POR_LADO} propostas. ${A_SUA_PROPOSTA_VALE} ` +
        "Só valores, sem mensagens — é isso que impede combinações " +
        "por fora e o que mantém o acordo por escrito. Aceitar não fecha o trabalho: o " +
        "cliente ainda tem de o contratar.",
    },
    {
      pergunta: "Quando é que vejo a morada do cliente?",
      resposta:
        "Depois de ele o contratar. Antes disso vê a zona, para saber se lhe serve e quanto " +
        "custa lá chegar. É o que impede que um pedido seja usado como lista de moradas — e " +
        "vale para si e para todos os outros.",
    },
    {
      pergunta: "Que IVA devo cobrar?",
      resposta:
        "Ao cliente, nenhum: a fatura ao cliente não é sua — há fatura em todas as vendas, e os preços que o " +
        "cliente vê já vêm com IVA incluído. Em dinheiro, o IVA que recebe do cliente entrega-o à " +
        "CLYON, com a taxa da plataforma, por referência. O seu regime continua a " +
        "contar entre si e nós — declare-o em Faturação e IVA — e é com ele que nos fatura " +
        "a si o que recebe.",
    },
  ];
}

/*
 * O EXEMPLO NO MODELO DE 15-11-2026 (d10) — a conta de `pagamento-directo.ts`, com
 * um parceiro com IVA: o cliente paga-lhe o total, e ele passa à CLYON a taxa e o
 * IVA dela.
 */
function exemploNoNovoModelo(faturaUnica: boolean) {
  // d163: na fatura única (contratados a partir de 16-12-2026), passa à CLYON só a taxa, sem IVA.
  const c = faturaUnica
    ? contaDoValorAcordado(100, { cliente: 0, profissional: TAXA_TOTAL, faturaUnica: true }, "normal")
    : contaDoValorAcordado(100, { cliente: 0, profissional: TAXA_TOTAL }, "normal");
  const n = (cent: number) => {
    const v = cent / 100;
    return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",");
  };
  return c
    ? {
        taxa: `${Math.round(TAXA_TOTAL * 100)} %`,
        total: n(c.totalAoClienteCent),
        fica: n(c.ficaAoProfissionalCent),
        passa: n(c.aPassarAClyonCent),
        daTaxa: n(c.taxaCent),
        ivaDaTaxa: n(c.ivaDaTaxaCent),
      }
    : null;
}

/** A pergunta que no modelo antigo tinha a resposta de «Carteira › Pagamentos em dinheiro» (tirada a 24-11-2026, d4). */
const PERGUNTA_DO_DINHEIRO_RECEBIDO = "Recebi em dinheiro: e agora?";

/** As respostas do dinheiro no modelo de 15-11-2026 (d10). As outras ficam. */
function respostasDoNovoModelo(taxas: Taxas | null, faturaUnica = false): Record<string, PerguntaFrequente> {
  const EXEMPLO_NO_NOVO_MODELO = exemploNoNovoModelo(faturaUnica);
  return {
    // d30 (15-11-2026): a fatura do trabalho é do profissional, com o IVA do regime dele.
    "Que IVA devo cobrar?": {
      pergunta: "Que IVA devo cobrar?",
      resposta: faturaUnica
        ? // d163: nos contratados a partir de 16-12-2026, uma só fatura ao cliente, pelo total.
          "O do seu regime. Passa ao cliente uma só fatura, pelo valor total da proposta (o trabalho e a taxa da " +
          "plataforma), com IVA ou com isenção de IVA conforme o seu regime. A CLYON passa-lhe a si a fatura da taxa da " +
          "plataforma, sem IVA (isenta, artigo 53.º do CIVA). Declare o seu regime em Faturação e IVA: é o tipo de fatura " +
          "que o cliente vê no seu perfil antes de o escolher."
        : "O do seu regime. Cada trabalho tem duas faturas, juntas ao pedido: a do trabalho, emitida por si ao " +
          "cliente, com IVA ou com isenção de IVA conforme o seu regime, e a da taxa da plataforma, com IVA. " +
          "Declare o seu regime em Faturação e IVA: é o tipo de fatura " +
          "que o cliente vê no seu perfil antes de o escolher.",
    },
    "Quanto é que a CLYON leva?": {
      pergunta: "Quanto é que a CLYON leva?",
      resposta:
        `Nas negociações, a taxa da plataforma é ${aTaxaDasNegociacoes(taxas)}; nos trabalhos de valor fixo ` +
        `da CLYON, a taxa é a de cada trabalho. ${taxas ? TAXA_DAS_MUDANCAS_EM_FRASE : TAXA_DAS_MUDANCAS_SEM_NUMERO} ` +
        (faturaUnica
          ? "O cliente paga-lhe diretamente o preço total (com IVA, se o cobrar), que já inclui a taxa da plataforma; " +
            "a CLYON fatura-lhe a taxa, sem IVA. "
          : "O cliente paga-lhe diretamente o preço total (com IVA, se o cobrar), que já inclui a taxa da plataforma e o " +
            "IVA dela. ") +
        "Quando o trabalho fecha, essa parte aparece na sua carteira, em «A pagar à CLYON», como «A passar " +
        `à CLYON» até ao dia do prazo; paga-a lá, em «Pagar» (Multibanco ou MB WAY). Tem ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias; ` +
        "só fica em atraso se o prazo passar, e aí a conta fica suspensa " +
        "— continua a ver os pedidos, mas não aceita nem envia propostas até o pagar. O pagamento confirmado " +
        "reativa-a sozinho.",
    },
    "Quando é que recebo o dinheiro?": {
      pergunta: "Quando é que recebo o dinheiro?",
      // d185: a resposta da fatura única a partir de 16-12, pela data; «Pagar» na carteira (d167).
      resposta:
        (faturaUnica ? PROMESSA_DA_FATURA_UNICA : PROMESSA_DO_NOVO_MODELO).proComoRecebe +
        ` Nos trabalhos que o cliente já tinha pago antes de ${NOVO_MODELO_DESDE_POR_EXTENSO}, recebe da CLYON como ` +
        "antes, depois de o trabalho fechar: pede a transferência na sua carteira.",
    },
    "Recebi em dinheiro: e agora?": {
      pergunta: "O cliente pagou-me: e agora?",
      resposta: [
        "1. O cliente paga-lhe o preço total da proposta, com IVA se o cobrar — por transferência para o seu IBAN, por MB WAY ou em " +
          "dinheiro no local, como escolheu no pedido.",
        (faturaUnica
          ? "2. Fica consigo a sua parte. A taxa da plataforma é da CLYON, sem IVA: quando o trabalho fecha, " +
            "aparece na Carteira, em «A pagar à CLYON», como «A passar à CLYON» até ao dia do prazo, com o botão " +
            "«Pagar»: Multibanco ou MB WAY, pelo total ou só de alguns trabalhos."
          : "2. Fica consigo a sua parte. A taxa da plataforma e o IVA dela são da CLYON: quando o trabalho fecha, " +
            "aparecem na Carteira, em «A pagar à CLYON», como «A passar à CLYON» até ao dia do prazo, com o botão " +
            "«Pagar»: Multibanco ou MB WAY, pelo total ou só de alguns trabalhos."),
        // d4 (24-11-2026): uma só resposta, com a frase da d100 e os prazos das constantes.
        `3. ${NADA_A_PAGAR_AGORA_NO_NOVO_MODELO} Só fica em atraso se passarem; aí, a conta fica suspensa até pagar; o ` +
          "pagamento confirmado desbloqueia-a sozinho. " +
          `Os ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias valem nos trabalhos de ${NOVO_MODELO_DESDE_POR_EXTENSO} em diante; ` +
          `as dívidas antigas, de dinheiro recebido antes, mantêm os ${DIAS_PARA_PAGAR_A_DIVIDA} dias.`,
        faturaUnica
          ? "4. A fatura ao cliente é sua, uma só, pelo valor total: emita-a e junte-a ao pedido. A fatura da taxa da plataforma, a CLYON passa-lha a si."
          : "4. A fatura do trabalho é sua: emita-a ao cliente e junte-a ao pedido. A fatura da taxa da plataforma fica também no pedido.",
        ...(EXEMPLO_NO_NOVO_MODELO
          ? [
              `Exemplo, num pedido com a taxa de ${EXEMPLO_NO_NOVO_MODELO.taxa} e um parceiro com IVA: proposta de 100 € + IVA. ` +
                `O cliente paga-lhe ${EXEMPLO_NO_NOVO_MODELO.total} €; fica com ${EXEMPLO_NO_NOVO_MODELO.fica} € e passa ` +
                (faturaUnica
                  ? `${EXEMPLO_NO_NOVO_MODELO.passa} € à CLYON: só a taxa, isenta de IVA.`
                  : `${EXEMPLO_NO_NOVO_MODELO.passa} € à CLYON (${EXEMPLO_NO_NOVO_MODELO.daTaxa} € de taxa e ${EXEMPLO_NO_NOVO_MODELO.ivaDaTaxa} € de IVA dela).`),
            ]
          : []),
      ].join("\n"),
    },
  };
}

/**
 * As perguntas do profissional, pela data: desde 15-11-2026 (d10) as do dinheiro
 * dizem o modelo novo. O painel passa as taxas em vigor.
 */
export function perguntasDoProfissional(
  taxas: Taxas | null,
  agora: Date = new Date(),
  /**
   * d163: a fatura única já vale (contratados a partir de 16-12-2026)? Sem ela, pela
   * data. A app e o painel passam a do servidor (não têm a data do modelo).
   */
  faturaUnica?: boolean,
): PerguntaFrequente[] {
  const antigas = perguntasDoProfissionalNoModeloAntigo(taxas);
  if (!novoModeloEmVigor(agora)) return [...antigas, ...perguntasDaProposta(), ...perguntasDaAppEDoAtendimento(), ...perguntasDoRegimeEDasFaturas()];
  const novas = respostasDoNovoModelo(taxas, faturaUnica ?? faturaUnicaEmVigor(agora));
  return [...antigas.map((p) => novas[p.pergunta] ?? p), novas[PERGUNTA_DO_DINHEIRO_RECEBIDO], ...perguntasDaProposta(), ...perguntasDaAppEDoAtendimento(), ...perguntasDoRegimeEDasFaturas()];
}

/** d217 (04-12-2026): a Sugestão CLYON não é o preço a propor — o custo mínimo é só o chão. */
export function perguntasDaProposta(): PerguntaFrequente[] {
  return [{ pergunta: PERGUNTA_DA_SUGESTAO, resposta: RESPOSTA_DA_SUGESTAO }];
}

/**
 * AS QUATRO PERGUNTAS DA APP E DO ATENDIMENTO — d10 (27-11-2026). As mesmas
 * respostas que a Vitória dá no WhatsApp (`textos-aos-parceiros.ts`), para não
 * haver duas redacções: quando respondem, não me aparecem pedidos, iPhone e
 * os avisos. A de «não me aparecem pedidos» não leva o limite da zona em km
 * (a Ajuda não lê as Configs): diz a regra sem número.
 */
export function perguntasDaAppEDoAtendimento(): PerguntaFrequente[] {
  return [
    { pergunta: "Quando respondem ao meu pedido de ajuda?", resposta: QUANDO_RESPONDEM },
    { pergunta: "Não me aparecem pedidos. O que verifico?", resposta: textoSemPedidos(null) },
    { pergunta: "Tenho iPhone: posso usar a CLYON Pro?", resposta: IPHONE_USA_O_PAINEL },
    { pergunta: "Como paro ou volto a receber avisos?", resposta: PARAR_E_VOLTAR_A_RECEBER_AVISOS },
  ];
}

/**
 * d55 (04-12-2026): o regime de IVA e as faturas — o mesmo texto que a Vitória
 * passa a usar (`textos-aos-parceiros.ts`), com as datas das constantes.
 */
export function perguntasDoRegimeEDasFaturas(): PerguntaFrequente[] {
  return [
    { pergunta: "Tenho de confirmar o regime de IVA?", resposta: REGIME_DE_IVA_OBRIGATORIO_TEXTO },
    { pergunta: "Quantas faturas tem um trabalho?", resposta: FATURAS_DO_TRABALHO_RESPOSTA },
    // d57 (04-12-2026): a folha de horas numa mudança.
    { pergunta: "Como preencho a folha de horas numa mudança?", resposta: FOLHA_DE_HORAS_RESPOSTA },
  ];
}

/** Os assuntos por que um pedido de ajuda pode ser classificado. */
export const ASSUNTOS_DE_AJUDA = [
  { id: "pagamento", label: "Pagamentos e carteira" },
  { id: "pedidos", label: "Pedidos e propostas" },
  { id: "conta", label: "A minha conta" },
  { id: "cliente", label: "Problema com um cliente" },
  { id: "outro", label: "Outro assunto" },
] as const;

export type AssuntoDeAjuda = (typeof ASSUNTOS_DE_AJUDA)[number]["id"];

export function assuntoValido(valor: unknown): valor is AssuntoDeAjuda {
  return typeof valor === "string" && ASSUNTOS_DE_AJUDA.some((a) => a.id === valor);
}

export function rotuloDoAssunto(id: string | null | undefined): string {
  if (!id) return "—";
  return ASSUNTOS_DE_AJUDA.find((a) => a.id === id)?.label ?? id;
}

export type ErroDeAjuda = { campo: string; mensagem: string };

export type ResultadoDeAjuda =
  | { ok: true; dados: { assunto: AssuntoDeAjuda; mensagem: string } }
  | { ok: false; erros: ErroDeAjuda[] };

/** Mínimo para a mensagem ter conteúdo suficiente para alguém agir. */
export const MINIMO_DA_MENSAGEM = 15;

export function validarPedidoDeAjuda(corpo: unknown): ResultadoDeAjuda {
  const erros: ErroDeAjuda[] = [];
  const c = (corpo ?? {}) as Record<string, unknown>;

  const assunto = c.assunto;
  if (!assuntoValido(assunto)) {
    erros.push({ campo: "assunto", mensagem: "Escolha o assunto." });
  }

  const mensagem = typeof c.mensagem === "string" ? c.mensagem.trim() : "";
  if (mensagem.length < MINIMO_DA_MENSAGEM) {
    erros.push({
      campo: "mensagem",
      // Uma mensagem de três palavras obriga a uma troca de emails só para
      // perceber o que se passa — e essa troca custa dois dias a quem espera.
      mensagem: `Escreva o que se passa, com algum detalhe (pelo menos ${MINIMO_DA_MENSAGEM} caracteres).`,
    });
  }

  if (erros.length > 0) return { ok: false, erros };
  return {
    ok: true,
    dados: { assunto: assunto as AssuntoDeAjuda, mensagem: mensagem.slice(0, 4000) },
  };
}
