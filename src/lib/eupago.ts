import { contaDoCliente, type Taxas } from "./taxas-plataforma";
import type { ModeloDoPreco } from "./iva-incluido";
import { dividaDoProfissional, temDividaDoProfissional } from "./divida-do-profissional";
import { taxaAPassarAClyon } from "./taxa-a-passar-a-clyon";

/**
 * O euPago — como se lhe pede dinheiro, e como se lê o que ele responde.
 *
 * Fase 2 do `docs/plano-pagamentos-eupago.md`. Este ficheiro é PURO: não faz
 * uma única chamada de rede, não sabe o que é uma base de dados, e é por isso
 * que se pode interrogar com cem respostas diferentes sem nada estar ligado.
 *
 * ⚠️ MB WAY E MULTIBANCO SÃO DUAS APIs DIFERENTES, E ISSO NÃO É UM DETALHE.
 *
 * Confirmado na documentação a 17-09-2026, e é a primeira coisa que parte uma
 * integração feita à pressa:
 *
 *   MB WAY      POST /api/v1.02/mbway/create
 *               autenticação NO CABEÇALHO: `Authorization: ApiKey …`
 *               corpo em inglês e ANINHADO: { payment: { amount: { value } } }
 *               responde 201 com { transactionStatus, transactionID, reference }
 *
 *   Multibanco  POST /clientes/rest_api/multibanco/create
 *               a chave vai NO CORPO, no campo `chave`
 *               corpo em português e PLANO: { chave, valor, id, per_dup }
 *               responde 200 — SEMPRE 200, mesmo a falhar — com
 *               { sucesso, estado, referencia, entidade }
 *
 * A última linha é a que morde: **o Multibanco devolve HTTP 200 quando
 * recusa.** Quem olhar para o código de estado da resposta vai jurar que
 * correu bem, gravar uma referência vazia, e mostrar ao cliente uma referência
 * que o banco dele não conhece. O estado verdadeiro está no campo `estado` do
 * corpo, e é ele que se lê — ver `lerRespostaDoMultibanco`.
 */

export type MetodoDePagamento = "mbway" | "multibanco";

export const METODOS: MetodoDePagamento[] = ["mbway", "multibanco"];

/** Como se lhe chama num ecrã. */
export const NOME_DO_METODO: Record<MetodoDePagamento, string> = {
  mbway: "MB WAY",
  multibanco: "Multibanco",
};

export type Ambiente = "sandbox" | "producao";

/**
 * As duas casas do euPago.
 *
 * *«replace the word 'sandbox' with 'clientes'»* — a documentação deles. É
 * literalmente o mesmo caminho noutro domínio, o que quer dizer que uma chave
 * de sandbox apontada a produção falha por autenticação e não por 404. Boa
 * notícia: engana-se com barulho, não em silêncio.
 */
export const BASE_DO_EUPAGO: Record<Ambiente, string> = {
  sandbox: "https://sandbox.eupago.pt",
  producao: "https://clientes.eupago.pt",
};

/** Documentado nas duas páginas: «Maximum amount: 99 999€». */
export const MAXIMO_POR_PAGAMENTO = 99_999;

/** Só o Multibanco tem mínimo documentado: «Minimum Amount: 1€». */
export const MINIMO_MULTIBANCO = 1;

/**
 * O MB WAY tem cinco minutos, e não é uma escolha nossa.
 *
 * *«The customer have 5 minutes to execute the payment after receiving the
 * payment notification via MBWAY app.»* É por isto que o ecrã do MB WAY tem de
 * ter uma contagem e o do Multibanco não: cinco minutos é tempo a menos para
 * alguém ir buscar o telemóvel a outra divisão sem saber que está a correr.
 */
export const MINUTOS_DO_MBWAY = 5;

/**
 * Quantos dias a referência Multibanco fica de pé.
 *
 * Sem prazo, uma referência vive para sempre — e um cliente que a pague três
 * meses depois paga um trabalho que já foi feito e fechado por fora. Com
 * prazo, o pior que acontece é ter de se pedir outra, que é um clique.
 *
 * Três dias porque é o que cobre um fim-de-semana inteiro. Mudar isto muda só
 * referências NOVAS: as que já foram emitidas levam a data lá dentro.
 */
export const DIAS_DE_PRAZO_DA_REFERENCIA = 3;

/** O que a documentação manda pôr em `countryCode`: «+351 for portuguese number». */
export const INDICATIVO_DE_PORTUGAL = "+351";

export type ConfiguracaoDoEupago = {
  chave: string;
  ambiente: Ambiente;
  /** Já com o domínio certo para o ambiente. */
  base: string;
  /** O segredo do HMAC dos webhooks. Gerado por nós no backoffice do euPago. */
  segredoDoWebhook: string | null;
  /**
   * O segredo do canal da SANDBOX, à parte — 27-10-2026 (d16). Um aviso assinado
   * com este conta como da sandbox e só se aplica a pagamentos da sandbox. Os
   * de `segredoDoWebhook` contam como do ambiente configurado.
   */
  segredoDoWebhookSandbox?: string | null;
  /** Os emails que podem ser cobrados a sério antes de a cobrança abrir. */
  emailsDeTeste: string[];
};

/**
 * O TECTO DE UM PAGAMENTO DE TESTE, em euros.
 *
 * Um teste prova-se com um euro. Este número existe para que um engano — o
 * email de teste a cair num pedido verdadeiro de 300 € — seja recusado em vez
 * de cobrado. É a diferença entre um erro de 1 € e um erro que se tem de
 * devolver ao cliente com um pedido de desculpas.
 */
export const MAXIMO_DE_TESTE = 5;

/** Emails, em minúsculas e sem espaços. Vazio quando não há nenhum. */
function listaDeEmails(bruto: string | undefined): string[] {
  return (bruto ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes("@"));
}

/**
 * A configuração, ou a razão pela qual não há nenhuma.
 *
 * Devolve o PORQUÊ e não `null` porque a diferença entre «falta a chave» e «a
 * chave está lá mas o ambiente está escrito à mão errado» é a diferença entre
 * cinco segundos e uma tarde. Ninguém lê isto num ecrã de cliente: vai para o
 * registo e para o painel da CLYON.
 */
export function configuracaoDoEupago(
  env: Record<string, string | undefined>,
): { ok: true; config: ConfiguracaoDoEupago } | { ok: false; falta: string } {
  const chave = env.EUPAGO_API_KEY?.trim();
  if (!chave) return { ok: false, falta: "Falta a variável EUPAGO_API_KEY." };

  const bruto = env.EUPAGO_AMBIENTE?.trim().toLowerCase();
  if (bruto && bruto !== "sandbox" && bruto !== "producao") {
    return {
      ok: false,
      falta: `EUPAGO_AMBIENTE diz "${bruto}" — só pode dizer "sandbox" ou "producao".`,
    };
  }
  /*
   * SEM AMBIENTE ESCRITO, PRODUÇÃO — desde 21-09-2026.
   *
   * "não vamos usar sandbox, vamos usar apenas produção"
   *
   * Era ao contrário, e por uma razão que ficou escrita aqui durante quatro
   * dias: o valor por omissão de uma variável que mexe em dinheiro devia ser o
   * que não cobra a ninguém, para um esquecimento num deploy custar uma chave
   * recusada e não um cliente cobrado. A sandbox era essa rede.
   *
   * O dono decidiu — e repetiu — que a sandbox não se usa. Uma rede que ninguém
   * quer não protege ninguém: só produz erros `-10` a quem se esquece da
   * variável, com uma chave que era de produção o tempo todo. Foi exactamente o
   * que aconteceu de manhã.
   *
   * O QUE CONTINUA A SEGURAR O DINHEIRO, e é o que importa:
   *   · o cliente não paga sozinho enquanto `A_PLATAFORMA_COBRA` for falso —
   *     essa porta é outra e não mudou;
   *   · cobrar pelo backoffice é uma pessoa a carregar num botão, e o botão
   *     diz «Isto é dinheiro a sério» quando o é.
   *
   * A sandbox fica como valor EXPLÍCITO, para quem a pedir por escrito. Não
   * como o que acontece por esquecimento.
   */
  const ambiente: Ambiente = bruto === "sandbox" ? "sandbox" : "producao";

  return {
    ok: true,
    config: {
      chave,
      ambiente,
      base: BASE_DO_EUPAGO[ambiente],
      segredoDoWebhook: env.EUPAGO_WEBHOOK_SEGREDO?.trim() || null,
      segredoDoWebhookSandbox: env.EUPAGO_WEBHOOK_SEGREDO_SANDBOX?.trim() || null,
      emailsDeTeste: listaDeEmails(env.EUPAGO_EMAILS_DE_TESTE),
    },
  };
}

/**
 * A PORTA. Em produção, o cliente não paga sozinho pelo link do pedido.
 *
 * `A_PLATAFORMA_COBRA` decide se a caixa de pagamento do cliente abre. Está
 * em falso por decisão do dono (21-09-2026, «fica só o backoffice»): as
 * referências geram-se no backoffice, pedido a pedido. Até 29-09-2026 o
 * interruptor decidia também o que os ecrãs diziam sobre o dinheiro, e a
 * razão escrita aqui era essa; deixou de ser — os textos seguem agora a forma
 * de pagamento de cada trabalho (ver `pagamento-na-plataforma.ts`).
 *
 * Na sandbox não há dinheiro nenhum, e por isso a porta está sempre aberta —
 * é o que permite provar a integração toda antes de o interruptor mexer.
 */
/**
 * A PORTA DO BACKOFFICE — e é outra, de propósito.
 *
 * *«Vamos colocar apenas para o admin gerar as referências e enviar
 * individualmente para cada pedido.»* — 18-09-2026.
 *
 * `podeCobrar` protege a cobrança AUTOMÁTICA: um ecrã aberto a qualquer
 * cliente, em que ninguém olha para cada caso. É por isso que lá dentro se
 * pergunta pelo `A_PLATAFORMA_COBRA` — a cobrança pelo site sem ninguém a
 * olhar é uma decisão que o dono ainda não tomou.
 *
 * AQUI NÃO HÁ NADA DE AUTOMÁTICO. Há uma pessoa autenticada no backoffice, a
 * olhar para um pedido concreto, a decidir que aquele cliente vai pagar por
 * aqui — e, presumivelmente, a dizer-lho na mesma conversa em que lhe manda a
 * referência. Exigir-lhe o interruptor global era obrigá-la a mudar o discurso
 * do site inteiro para cobrar um cliente.
 *
 * O que SE MANTÉM é a única coisa que não se dispensa: tem de haver
 * configuração. Sem chave não se pede nada a ninguém.
 *
 * E fica REGISTADO. É o que separa «uma pessoa decidiu» de «o sistema fez»:
 * ver `pagamento_pedido` no registo permanente.
 */
export function podeCobrarPeloBackoffice(
  config: ConfiguracaoDoEupago,
): { pode: true } | { pode: false; porque: string } {
  if (!config.chave) {
    return { pode: false, porque: "Falta a chave do euPago." };
  }
  return { pode: true };
}

export type Cobranca =
  | {
      pode: true;
      /**
       * `sandbox` não é dinheiro. `aberta` é o produto a funcionar. `teste` é
       * uma excepção nomeada — dinheiro a sério, de quem sabe que está a
       * testar, com tecto.
       */
      modo: "sandbox" | "aberta" | "teste";
    }
  | { pode: false; porque: string };

export function podeCobrar(
  config: ConfiguracaoDoEupago,
  aPlataformaCobra: boolean,
  /**
   * Quem vai pagar e quanto. Sem isto, só se sabe responder às duas perguntas
   * gerais — e o portão de testador é sobre uma pessoa em concreto.
   */
  quem?: { email?: string | null; valor?: number },
): Cobranca {
  if (config.ambiente === "sandbox") return { pode: true, modo: "sandbox" };
  if (aPlataformaCobra) return { pode: true, modo: "aberta" };

  /*
   * O PORTÃO DE TESTADOR — 17-09-2026, e nasceu de uma objecção certa.
   *
   * *«Temos a conta principal validada pelo euPago e vamos usar a demo? Já
   * tentámos antes e não funcionou.»*
   *
   * E a objecção era boa, por uma razão que eu não tinha pesado: **a sandbox
   * não consegue provar o que mais importa.** Ninguém paga uma referência de
   * demonstração num multibanco verdadeiro nem confirma um MB WAY de
   * demonstração no telemóvel — e é precisamente o pagamento a sério que
   * produz o webhook assinado a sério que este código tem de saber verificar.
   * A sandbox prova que a chave serve. Mais nada.
   *
   * Por isso abre-se em produção, mas só para uma pessoa nomeada e por um
   * valor pequeno. O dono paga um euro a si próprio, o dinheiro entra na conta
   * dele, e a cadeia inteira fica provada com as peças verdadeiras.
   *
   * DUAS CONDIÇÕES, E AS DUAS SÃO NECESSÁRIAS:
   *   · o email tem de estar na lista, escrita à mão numa variável;
   *   · o valor tem de caber no tecto, para um engano custar um euro e não
   *     trezentos.
   */
  const email = quem?.email?.trim().toLowerCase();
  if (email && config.emailsDeTeste.includes(email)) {
    const valor = quem?.valor;
    if (valor != null && valor > MAXIMO_DE_TESTE) {
      return {
        pode: false,
        porque:
          `Um pagamento de teste não pode passar de ${MAXIMO_DE_TESTE} € — ` +
          `este é de ${valor.toFixed(2)} €. Use um pedido pequeno.`,
      };
    }
    return { pode: true, modo: "teste" };
  }

  return {
    pode: false,
    porque:
      "Em produção e com O_CLIENTE_PAGA_SOZINHO a falso: o cliente não paga sozinho " +
      "pela ligação — as referências geram-se no backoffice.",
  };
}

/**
 * O QUE CORREU MAL — em duas versões, porque são duas audiências.
 *
 * O cliente não pode ver «Invalid API Key»: não é problema dele, não há nada
 * que possa fazer com essa frase, e diz a um estranho que a nossa configuração
 * está partida. Vê uma frase que o deixa seguir em frente.
 *
 * Nós vemos o que se passa mesmo, no registo e no painel.
 */
export type Recusa = {
  /** O código do euPago, quando há. Serve para procurar no registo. */
  codigo: string | null;
  /** O que fica escrito para nós. */
  paraNos: string;
  /** O que o cliente lê. */
  paraOCliente: string;
  /** Vale a pena oferecer-lhe o outro meio de pagamento? */
  sugereOutroMetodo: boolean;
};

/**
 * Os códigos documentados em «API Response Codes», traduzidos.
 *
 * `-12` merece nota: é «Alias is not valid», e em MB WAY quer dizer que aquele
 * telemóvel NÃO TEM MB WAY. É o erro mais provável de todos — e o único desta
 * lista em que a culpa não é nossa nem do banco, mas de um número mal escrito.
 */
const CODIGOS: Record<string, { nos: string; cliente: string; sugereOutro: boolean }> = {
  "-7": {
    nos: "Serviço inactivo — a conta do euPago não tem este meio de pagamento ligado.",
    cliente: "Este meio de pagamento está indisponível de momento.",
    sugereOutro: true,
  },
  "-8": {
    nos: "Referência inválida.",
    cliente: "Não foi possível gerar a referência. Tente outra vez.",
    sugereOutro: true,
  },
  "-9": {
    nos: "Valores recusados pelo euPago.",
    cliente: "Não foi possível processar este valor.",
    sugereOutro: true,
  },
  "-10": {
    nos: "Chave de API inválida — a EUPAGO_API_KEY não serve para este ambiente.",
    cliente: "Não foi possível iniciar o pagamento. Já estamos a ver o que se passa.",
    sugereOutro: false,
  },
  "-11": {
    nos: "Pagamento não encontrado.",
    cliente: "Não encontrámos este pagamento.",
    sugereOutro: false,
  },
  "-12": {
    nos: "Alias inválido — o número indicado não tem MB WAY associado.",
    cliente:
      "Esse número não tem MB WAY associado. Confirme o número, ou pague por referência Multibanco.",
    sugereOutro: true,
  },
};

export function recusaDoEupago(
  codigo: string | number | null | undefined,
  texto: string | null | undefined,
  /**
   * Para onde é que a chamada foi. Só serve ao `-10`, e serve-lhe muito.
   *
   * "Chave de API inválida – a EUPAGO_API_KEY não serve para este ambiente."
   * — foi o que o ecrã disse a 21-09-2026, e a pergunta seguinte era óbvia:
   * QUAL ambiente? A resposta estava a dois cliques de distância, no
   * diagnóstico, e quem está a tentar cobrar um cliente não vai lá.
   *
   * Uma mensagem de erro que obriga a ir procurar metade da resposta noutro
   * lado é meia mensagem de erro.
   */
  ambiente?: { nome: string; base: string },
): Recusa {
  const c = codigo == null ? null : String(codigo).trim();
  const conhecido = c ? CODIGOS[c] : undefined;
  if (conhecido) {
    /*
     * A PISTA DO -10, e é a que poupa a tarde: a chave é de uma casa e o
     * ambiente aponta para a outra. As duas casas do euPago têm contas
     * separadas, com chaves separadas, e uma não funciona na outra.
     */
    const pista =
      c === "-10" && ambiente
        ? ` A chamada foi para ${ambiente.base} (${ambiente.nome}) — confirme se a chave é mesmo a de ${ambiente.nome}.`
        : "";
    return {
      codigo: c,
      paraNos: `${texto ? `${conhecido.nos} (${texto})` : conhecido.nos}${pista}`,
      paraOCliente: conhecido.cliente,
      sugereOutroMetodo: conhecido.sugereOutro,
    };
  }
  /*
   * UM CÓDIGO QUE NÃO CONHECEMOS NÃO É UM SUCESSO.
   *
   * É a única regra que não pode ter excepção aqui: perante o desconhecido,
   * recusa-se. Um caminho que deixasse passar transformava uma resposta nova
   * do euPago — que eles podem acrescentar sem nos avisar — numa referência
   * inventada mostrada a um cliente.
   */
  return {
    codigo: c,
    paraNos: `Resposta não reconhecida do euPago${c ? ` (código ${c})` : ""}${
      texto ? `: ${texto}` : ""
    }.`,
    paraOCliente: "Não foi possível iniciar o pagamento. Tente outra vez dentro de momentos.",
    sugereOutroMetodo: true,
  };
}

/**
 * O telemóvel, como o MB WAY o quer.
 *
 * Aceita o que as pessoas escrevem mesmo — «+351 912 345 678», «351912345678»,
 * «912-345-678» — e devolve os dois campos separados que a API pede. Devolve
 * `null` quando não é um telemóvel português, e é de propósito: pedir um
 * pagamento a um número que não existe gasta cinco minutos do cliente à espera
 * de uma notificação que nunca chega.
 *
 * Nove dígitos a começar em 9 — é o que é um telemóvel em Portugal.
 */
export function telemovelParaMbway(
  raw: string | null | undefined,
): { countryCode: string; customerPhone: string } | null {
  if (!raw) return null;
  let so = raw.replace(/[^0-9]/g, "");
  // «00351…» e «351…» são a mesma coisa que «…», e chegam das três maneiras.
  if (so.startsWith("00351")) so = so.slice(5);
  else if (so.startsWith("351")) so = so.slice(3);
  if (!/^9[0-9]{8}$/.test(so)) return null;
  return { countryCode: INDICATIVO_DE_PORTUGAL, customerPhone: so };
}

function aosCentimos(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Este valor pode ser cobrado por este meio? — `null` quando sim.
 *
 * Verificar aqui, e não deixar o euPago recusar, tem uma razão prática: a
 * recusa deles é um código genérico («Wrong values») e a nossa diz ao cliente
 * o que fazer. E poupa uma ida à rede num caso que já sabíamos.
 */
export function porqueNaoPodeCobrar(metodo: MetodoDePagamento, valor: number): string | null {
  if (!Number.isFinite(valor) || valor <= 0) return "O valor a pagar não é um número válido.";
  if (aosCentimos(valor) !== valor) return "O valor a pagar tem de estar em cêntimos certos.";
  if (valor > MAXIMO_POR_PAGAMENTO) {
    return `O máximo por pagamento é de ${MAXIMO_POR_PAGAMENTO} €.`;
  }
  if (metodo === "multibanco" && valor < MINIMO_MULTIBANCO) {
    return `Uma referência Multibanco tem de ser de pelo menos ${MINIMO_MULTIBANCO} €.`;
  }
  return null;
}

/**
 * O NOSSO IDENTIFICADOR, e porque é que ele é o fio que liga tudo.
 *
 * Vai no pedido e volta em TODOS os webhooks daquela transacção. É por ele que
 * se sabe a que pagamento pertence um aviso — e é a única ligação que existe
 * para o Multibanco, cuja API antiga nem sequer devolve um `trid` na criação.
 *
 * Leva prefixo porque o mesmo backoffice do euPago servia a app antiga (a App
 * CLYON): sem ele, um identificador «312» podia ser de qualquer um dos dois
 * produtos — e uma referência dela ainda pode ser paga depois de a app sair.
 */
export const PREFIXO_DO_IDENTIFICADOR = "clyon-site-";

export function identificadorDoPagamento(id: number): string {
  return `${PREFIXO_DO_IDENTIFICADOR}${id}`;
}

/** O caminho de volta. `null` para tudo o que não seja nosso. */
export function idDoIdentificador(identifier: string | null | undefined): number | null {
  if (!identifier?.startsWith(PREFIXO_DO_IDENTIFICADOR)) return null;
  const n = Number(identifier.slice(PREFIXO_DO_IDENTIFICADOR.length));
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * O IDENTIFICADOR DE UM PAGAMENTO NA CARTEIRA — d167 (CEO e dono, 30-11-2026).
 * Uma referência (ou um MB WAY) pelo total de vários trabalhos do mesmo
 * parceiro: o fio é a linha de `pagamentosAgrupados`, não uma de `pagamentos`.
 * `idDoIdentificador` não o lê (dá «grupo-…», que não é número), e é de
 * propósito: um aviso destes nunca pode cair numa linha de um trabalho.
 */
export const PREFIXO_DO_AGRUPADO = `${PREFIXO_DO_IDENTIFICADOR}grupo-`;

export function identificadorDoAgrupado(id: number): string {
  return `${PREFIXO_DO_AGRUPADO}${id}`;
}

/** O caminho de volta do pagamento na carteira. `null` para tudo o resto. */
export function idDoAgrupado(identifier: string | null | undefined): number | null {
  if (!identifier?.startsWith(PREFIXO_DO_AGRUPADO)) return null;
  const n = Number(identifier.slice(PREFIXO_DO_AGRUPADO.length));
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** A data como o Multibanco a quer: YYYY-MM-DD, sem hora. */
export function dataParaOEupago(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * O identificador de uma chamada que não é de ninguém — só para ver se a
 * chave serve.
 *
 * NÃO é parseável por `idDoIdentificador`, e é de propósito: se alguém pagar
 * por engano uma referência de teste, o aviso chega e é arrumado como
 * «identificador alheio» em vez de creditar um pagamento que não existe.
 */
export const IDENTIFICADOR_DE_TESTE = "clyon-site-teste";

export type DadosDoPagamento = {
  /** O id da nossa linha em `pagamentos`. Vira o `identifier`. */
  pagamentoId: number;
  /**
   * Um identificador à mão, em vez do que sai do `pagamentoId`.
   *
   * Existe só para a prova de ligação do backoffice — ver
   * `IDENTIFICADOR_DE_TESTE`. Em tudo o resto fica por preencher, porque o
   * identificador TEM de ser o fio que liga o aviso ao pagamento.
   */
  identificador?: string;
  /** O que o cliente paga, já com taxa e IVA. Ver `quantoOClientePaga`. */
  valor: number;
  /** Só MB WAY. */
  telemovel?: string | null;
  /** Quando a referência Multibanco deixa de valer. */
  prazo?: Date | null;
};

/**
 * O corpo do pedido de MB WAY — aninhado, em inglês, com a chave no cabeçalho.
 *
 * Note-se o que NÃO vai aqui: nenhum URL de retorno. O webhook não se indica
 * por transacção, configura-se uma vez no backoffice (Gestão → Canais →
 * Editar → Webhooks 2.0). Procurar um campo de callback nesta API é perder uma
 * tarde — ele existe no Split Payments e só lá.
 *
 * E também não vai o `customer`: pô-lo faz o euPago notificar o cliente por
 * conta própria, e mandar mensagens aos nossos clientes em nome de outra
 * empresa é uma decisão de produto, não uma opção técnica.
 */
export function corpoDoMbway(d: DadosDoPagamento): {
  payment: {
    identifier: string;
    amount: { value: number; currency: "EUR" };
    customerPhone: string;
    countryCode: string;
  };
} | null {
  const tel = telemovelParaMbway(d.telemovel);
  if (!tel) return null;
  return {
    payment: {
      identifier: d.identificador ?? identificadorDoPagamento(d.pagamentoId),
      amount: { value: aosCentimos(d.valor), currency: "EUR" },
      customerPhone: tel.customerPhone,
      countryCode: tel.countryCode,
    },
  };
}

/**
 * O corpo da referência Multibanco — plano, em português, com a chave dentro.
 *
 * `per_dup: 0` NÃO É UM DETALHE DE CONFIGURAÇÃO. É «esta referência aceita um
 * pagamento só». A um, o cliente que a pague duas vezes por engano paga duas
 * vezes o mesmo trabalho, e o dinheiro entra na nossa conta sem ter a quem
 * pertencer. Fica a zero e o banco dele recusa a segunda.
 */
export function corpoDoMultibanco(
  d: DadosDoPagamento,
  chave: string,
): {
  chave: string;
  valor: number;
  id: string;
  per_dup: 0;
  data_fim?: string;
} {
  const corpo = {
    chave,
    valor: aosCentimos(d.valor),
    id: d.identificador ?? identificadorDoPagamento(d.pagamentoId),
    per_dup: 0 as const,
  };
  return d.prazo ? { ...corpo, data_fim: dataParaOEupago(d.prazo) } : corpo;
}

export type RespostaDoEupago =
  | {
      ok: true;
      referencia: string;
      /** Só o Multibanco tem entidade. */
      entidade: string | null;
      /** O `trid`, quando a resposta já o traz. O Multibanco só o dá no webhook. */
      trid: string | null;
    }
  | { ok: false; recusa: Recusa };

function texto(v: unknown): string | null {
  if (typeof v === "string" && v.trim() !== "") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

/**
 * A resposta do MB WAY.
 *
 * Aqui o código HTTP conta — 201 é criado, 401 é chave errada. Mas não basta:
 * exige-se também a `reference`, porque um 201 sem referência não é um
 * pagamento, é uma resposta que não percebemos.
 */
export function lerRespostaDoMbway(
  estadoHttp: number,
  json: unknown,
  /** Para onde foi a chamada. Só o `-10` a usa — ver `recusaDoEupago`. */
  ambiente?: { nome: string; base: string },
): RespostaDoEupago {
  const c = (json ?? {}) as Record<string, unknown>;
  if (estadoHttp === 201 || estadoHttp === 200) {
    const referencia = texto(c.reference);
    if (referencia) {
      return { ok: true, referencia, entidade: null, trid: texto(c.transactionID) };
    }
    return {
      ok: false,
      recusa: recusaDoEupago(
        texto(c.code),
        texto(c.text) ?? `O euPago respondeu ${estadoHttp} sem referência.`,
        ambiente,
      ),
    };
  }
  return {
    ok: false,
    recusa: recusaDoEupago(texto(c.code), texto(c.text) ?? `HTTP ${estadoHttp}`, ambiente),
  };
}

/**
 * A resposta do Multibanco — e é aqui que se paga o preço da API antiga.
 *
 * ⚠️ ELA RESPONDE HTTP 200 QUANDO RECUSA. O estado verdadeiro está no campo
 * `estado` do corpo: `0` é sucesso e os negativos são a tabela de códigos.
 * Quem confiar no código HTTP grava uma referência vazia e mostra-a ao
 * cliente.
 *
 * E exige-se `referencia` E `entidade`: no Multibanco, uma sem a outra não se
 * pode pagar. Metade de uma referência não é meia referência — é nenhuma.
 */
export function lerRespostaDoMultibanco(
  estadoHttp: number,
  json: unknown,
  /** Para onde foi a chamada. Só o `-10` a usa — ver `recusaDoEupago`. */
  ambiente?: { nome: string; base: string },
): RespostaDoEupago {
  const c = (json ?? {}) as Record<string, unknown>;
  const estado = texto(c.estado);

  if (estado == null) {
    return {
      ok: false,
      recusa: recusaDoEupago(
        null,
        estadoHttp >= 400 ? `HTTP ${estadoHttp}` : "O euPago respondeu sem campo estado.",
      ),
    };
  }
  if (estado !== "0") {
    return { ok: false, recusa: recusaDoEupago(estado, texto(c.resposta), ambiente) };
  }

  const referencia = texto(c.referencia);
  const entidade = texto(c.entidade);
  if (!referencia || !entidade) {
    return {
      ok: false,
      recusa: recusaDoEupago(null, "O euPago devolveu sucesso sem referência ou sem entidade."),
    };
  }
  return { ok: true, referencia, entidade, trid: texto(c.trid) };
}

/**
 * «JÁ FOI PAGA?» — A LEITURA DA CONSULTA A UMA REFERÊNCIA.
 *
 * *«A euPago não mostra se realmente foi feito.»* — 22-09-2026. Mostrava: o
 * Verificador Multibanco deles respondeu **Estado: Paga**, 42,00 €, sobre a
 * referência 104295830 e o identificador `clyon-site-4`. Quem não mostrava era
 * o nosso ecrã, porque o aviso do euPago nunca chegou.
 *
 * ⚠️ ESTA FUNÇÃO EXISTE PORQUE A DOCUMENTAÇÃO NÃO CHEGA.
 *
 * A página do `multibanco/info` tem mais de dois anos e não diz o nome do
 * campo que traz o estado do pagamento. Durante quatro dias aceitámos três
 * nomes e três valores — e nenhum deles era **«paga»**, que é a palavra que o
 * ecrã deles usa. Uma referência paga podia ser lida como por pagar por causa
 * de uma vogal.
 *
 * Por isso: procura-se em VÁRIOS nomes, aceita-se o feminino, e uma data de
 * pagamento preenchida também conta — é o que o ecrã deles mostra ao lado do
 * estado.
 *
 * ⚠️ E NA DÚVIDA DIZ-SE QUE NÃO ESTÁ PAGO. É o lado seguro, e a assimetria é
 * de propósito: um pagamento por confirmar fica pendente e alguém olha para
 * ele; um pagamento dado por pago à toa manda um profissional trabalhar de
 * graça. Nada aqui adivinha a partir de um campo que não se reconhece.
 */

/** Onde o estado do pagamento pode vir. `estado` NÃO entra: é o código da API. */
const CAMPOS_DO_ESTADO = [
  "estado_pagamento",
  "estadoPagamento",
  "estado_referencia",
  "estadoReferencia",
  "pago",
  "paga",
  "status",
  "situacao",
] as const;

/** Uma data de pagamento preenchida é, por si só, a resposta. */
const CAMPOS_DA_DATA = [
  "data_pagamento",
  "dataPagamento",
  "pago_em",
  "paga_em",
  "data_pago",
] as const;

/** O que conta como «sim». Tudo o resto é «não», incluindo o que não se lê. */
const DIZ_QUE_SIM = new Set(["paga", "pago", "pagas", "pagos", "paid", "sim", "yes", "true", "1"]);

/** Datas vazias que os sistemas antigos escrevem em vez de deixar nulo. */
const DATA_QUE_NAO_E_DATA = new Set(["", "-", "0", "0000-00-00", "0000-00-00 00:00:00", "null"]);

export type LeituraDaReferencia = {
  pago: boolean;
  valor: number | null;
  /** Que campo respondeu — para se perceber uma discordância sem adivinhar. */
  porque: string;
  /** O `trid` do pagamento, quando a lista `pagamentos` traz um só pago. */
  trid?: string | null;
  /** A comissão do euPago desse pagamento, quando vem. */
  comissao?: number | null;
};

function numero(v: unknown): number | null {
  const t = texto(v);
  const n = t == null ? NaN : Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * ⚠️ O VALOR VEM DENTRO DA LISTA `pagamentos` — 02-11-2026.
 *
 * Resposta real do `multibanco/info` a uma referência paga (1,23 €, paga às
 * 16:58): `estado_referencia: "paga"` no topo, e o valor só em
 * `pagamentos: [{ trid, estado: "paga", valor: "1.23000", comissao, data_pagamento, … }]`.
 * Sem ler a lista, a referência ficava «paga mas sem valor — por confirmar» e
 * nunca se creditava. Somam-se só as linhas que dizem pago.
 */
function pagamentosPagos(c: Record<string, unknown>): {
  valor: number | null;
  trid: string | null;
  comissao: number | null;
} {
  const lista = Array.isArray(c.pagamentos) ? (c.pagamentos as unknown[]) : [];
  const pagas = lista
    .map((x) => (x ?? {}) as Record<string, unknown>)
    .filter((x) => {
      const e = texto(x.estado);
      return e != null && DIZ_QUE_SIM.has(e.toLowerCase());
    });
  if (pagas.length === 0) return { valor: null, trid: null, comissao: null };
  const valores = pagas.map((x) => numero(x.valor));
  // Uma linha paga sem valor legível: não se soma meia conta.
  if (valores.some((v) => v == null)) return { valor: null, trid: null, comissao: null };
  const valor = Math.round(valores.reduce<number>((s, v) => s + (v ?? 0), 0) * 100) / 100;
  const um = pagas.length === 1 ? pagas[0] : null;
  return {
    valor,
    trid: um ? texto(um.trid) : null,
    comissao: um ? numero(um.comissao) : null,
  };
}

export function lerSeFoiPaga(json: unknown): LeituraDaReferencia {
  const c = (json ?? {}) as Record<string, unknown>;

  const daLista = pagamentosPagos(c);
  const valor = numero(c.valor_pago) ?? numero(c.valor) ?? daLista.valor;

  for (const campo of CAMPOS_DO_ESTADO) {
    const v = texto(c[campo]) ?? (c[campo] === true ? "true" : null);
    if (v == null) continue;
    if (DIZ_QUE_SIM.has(v.toLowerCase())) {
      return { pago: true, valor, porque: `${campo}: ${v}`, trid: daLista.trid, comissao: daLista.comissao };
    }
    /*
     * Um campo do estado que existe e diz outra coisa é uma RESPOSTA, e não
     * uma dúvida: pára-se aqui em vez de continuar a procurar um «sim» noutro
     * campo qualquer. Procurar até encontrar é como se inventa um pagamento.
     */
    return { pago: false, valor, porque: `${campo}: ${v}` };
  }

  for (const campo of CAMPOS_DA_DATA) {
    const v = texto(c[campo]);
    if (v == null) continue;
    if (DATA_QUE_NAO_E_DATA.has(v.toLowerCase())) return { pago: false, valor, porque: `${campo} vazio` };
    return { pago: true, valor, porque: `${campo}: ${v}`, trid: daLista.trid, comissao: daLista.comissao };
  }

  return {
    pago: false,
    valor,
    porque: "não veio nenhum campo de estado que se reconheça",
  };
}

/**
 * O QUE SE PEDE AO BANCO DELE — e há um só sítio a decidi-lo.
 *
 * ⚠️ HÁ DOIS NÚMEROS, E NÃO É UMA DÚVIDA MINHA: É O QUE O PRODUTO DIZ.
 *
 * Desde 17-09-2026 — *«vamos apresentar os valores sempre sem IVA, caso o
 * cliente deseje factura são mais 23 %»* — o ecrã do cliente mostra DOIS
 * valores sobre o mesmo trabalho:
 *
 *     100 € acordados        →   105,00 €   «a pagar»          (`semIva`)
 *                                106,15 €   «se quiser factura» (`total`)
 *
 * Só há uma regra que não se pode quebrar aqui: **pede-se ao banco o número
 * que ele leu.** Um cliente que viu 105 e recebe no telemóvel um pedido de
 * 106,15 recusa-o — e tem razão em recusá-lo. É a forma mais rápida de perder
 * alguém no último passo.
 *
 * Por isso a factura é uma ESCOLHA do cliente, feita no ecrã de pagamento,
 * antes de o valor sair daqui — e fica gravada na linha do pagamento, porque é
 * ela que decide o documento que se emite a seguir.
 *
 * O REGIME DO PROFISSIONAL SAIU DAQUI a 22-09-2026: quem factura ao cliente é
 * a CLYON, e o imposto de uma factura é o de quem a emite. Os números do
 * exemplo acima mudaram com isso — os 100 € acordados dão agora 105,00 € a
 * pagar e 129,15 € com factura, porque o imposto passou a ser sobre tudo e
 * não só sobre a taxa. Ver `contaDoCliente`.
 */
export function quantoOClientePaga(
  acordado: number,
  taxas: Taxas | undefined,
  /**
   * O MODELO DA NEGOCIAÇÃO — 01-10-2026, e obrigatório.
   *
   * "Preços com IVA incluído: o cliente vê um número só por proposta." Com
   * IVA incluído, o número que ele leu JÁ É o total com imposto, e há factura
   * em todas as vendas: pede-se o `total`, e o `comFactura` deixa de mudar
   * o valor. A regra de cima não mudou — pede-se ao banco o número que ele
   * leu —, mudou o número.
   */
  modelo: ModeloDoPreco,
  comFactura = false,
  /** O acréscimo da forma de pagamento. Ver `contaDoCliente`. */
  acrescimo = 0,
): number {
  const c = contaDoCliente(acordado, taxas, acrescimo);
  if (modelo === "iva_incluido") return c.total;
  return comFactura ? c.total : c.semIva;
}

/**
 * O QUE A CLYON COBRA QUANDO O SERVIÇO FOI PAGO EM MÃO — 21-09-2026.
 *
 * Em dinheiro, o profissional já recebeu o serviço no local. A referência que
 * o backoffice gera é SÓ a parte da CLYON: a taxa (que em dinheiro leva os dois
 * lados, ver `taxasParaAForma`) e o acréscimo, se houver. Sem factura é a
 * base; com factura leva o IVA da CLYON por cima — o mesmo interruptor que o
 * cartão já tem.
 *
 * Nunca o `semIva` inteiro: 126,00 € a um cliente que acabou de dar 120,00 €
 * em notas ao profissional é cobrar-lhe o serviço duas vezes.
 */
/*
 * ⚠️ SÓ ANTES DO IVA INCLUÍDO. Desde `IVA_INCLUIDO_DESDE` o cliente em dinheiro
 * não paga nada à CLYON — paga tudo ao profissional, e é o profissional que
 * deve o IVA e a comissão (`quantoSePedeNesteTrabalho` em baixo).
 */
export function quantoACLYONCobra(
  acordado: number,
  taxas?: Taxas,
  comFactura = false,
  acrescimo = 0,
): number {
  const c = contaDoCliente(acordado, taxas, acrescimo);
  const base = Math.round((c.taxa + c.acrescimo) * 100) / 100;
  return comFactura ? Math.round((base + c.ivaDaTaxa) * 100) / 100 : base;
}

/**
 * O QUE SE PEDE POR ESTE TRABALHO, E A QUEM — a única pergunta que o
 * backoffice faz antes de gerar uma referência. 01-10-2026.
 *
 * Três respostas, e quem chama não tem de saber as regras:
 *
 *   · DINHEIRO, COM IVA INCLUÍDO — quem paga é o PROFISSIONAL: o IVA e a
 *     comissão (`dividaDoProfissional`). O cliente pagou-lhe tudo em notas.
 *   · DINHEIRO, ANTES DO CORTE — quem paga é o cliente, e só a parte da CLYON
 *     (`quantoACLYONCobra`), como desde 21-09-2026.
 *   · PELA PLATAFORMA — o cliente, o que leu (`quantoOClientePaga`).
 */
export type QuemPaga = "cliente" | "profissional";

export function quantoSePedeNesteTrabalho(
  t: {
    acordado: number;
    taxas: Taxas;
    acrescimo: number;
    formaDePagamento: string;
    modelo: ModeloDoPreco;
    /** O modelo de 15-11-2026 (d10): só a taxa e o IVA dela, pagos pelo parceiro. */
    novoModelo?: boolean;
    /** A reserva do valor único (d39): entra na parte da CLYON. */
    reservaCent?: number;
    /** d188: a CLYON assume o IVA da taxa — o parceiro passa só a taxa. */
    ivaDaTaxaAssumido?: boolean;
    /** O acordo final com o cliente (d78): o cliente paga este valor, sem IVA. */
    acordoFinal?: number | null;
  },
  comFactura: boolean,
): { valor: number; quemPaga: QuemPaga } {
  if (t.novoModelo === true) {
    return { valor: taxaAPassarAClyon(t.acordado, t.taxas, "normal", t.reservaCent ?? 0, t.ivaDaTaxaAssumido === true)?.total ?? 0, quemPaga: "profissional" };
  }
  if (temDividaDoProfissional(t.formaDePagamento, t.modelo)) {
    return { valor: dividaDoProfissional(t.acordado, t.taxas).total, quemPaga: "profissional" };
  }
  if (t.formaDePagamento === "dinheiro") {
    return { valor: quantoACLYONCobra(t.acordado, t.taxas, comFactura, t.acrescimo), quemPaga: "cliente" };
  }
  if (t.acordoFinal != null && t.acordoFinal > 0) return { valor: t.acordoFinal, quemPaga: "cliente" };
  return {
    valor: quantoOClientePaga(t.acordado, t.taxas, t.modelo, comFactura, t.acrescimo),
    quemPaga: "cliente",
  };
}
