import {
  profissionaisActivos,
  criarNegociacao,
  negociacoesDoPedido,
  porNaFilaDeAvisosAoProfissional,
  assistentePode,
  taxasParaUmaNegociacaoNova,
  sairDoPrecisaInfo,
  type ProfissionalNaBase,
} from "./db";
import { telemovelParaWhatsApp } from "./whatsapp-cloud";
import { avisoDePedidoAoProfissional } from "./aviso-de-pedido-ao-profissional";
import { quantoOProfissionalRecebe, type Taxas } from "./taxas-plataforma";
import { type BaseDoPreco } from "./base-do-preco";
import { lerForma, type FormaDePagamento } from "./forma-de-pagamento";
import { urlDeAccao } from "./url-do-site";
import { avaliarElegibilidade, motivosAgregados } from "./profissional-elegivel";
import { distanciaParaElegibilidade } from "./distancia-entre-pontos";
import { distanciasRodoviarias } from "./distancia-rodoviaria";
import { avisarProfissional } from "./email-profissional";
import { avisarProfissionalDePedidoPorPush } from "./avisar-por-push";
import { tService } from "./translations";
import { gerarTokenDeAcesso } from "./pedido-acesso";
import { negociacaoNova } from "./negociacao";
import { profissionaisBloqueadosEmDinheiro } from "./bloqueio-do-profissional";
import { propostasDaOferta, TAXAS_DA_OFERTA, type ModoDaOferta } from "./oferta-clyon";
import { avisoDeOfertaAoProfissional } from "./aviso-de-oferta-clyon";
import { cruzamentosDoPedido } from "./indisponibilidades-na-base";

/**
 * Levar um pedido a quem o pode fazer.
 *
 * Junta três peças que existiam separadas e não se falavam: a regra de
 * elegibilidade, o cálculo de distância à base de cada profissional, e o
 * email. Nenhuma delas decide sozinha — a regra decide, isto executa.
 *
 * O que sai daqui para o profissional é montado campo a campo, e não a partir
 * da linha da base. É a mesma razão de `vistaDoProfissional` existir: o valor
 * máximo e a morada exacta não podem sair, e uma lista explícita de campos é
 * a única forma de isso continuar verdade quando a tabela crescer.
 */

export type PedidoParaDistribuicao = {
  id: number;
  serviceType: string | null;
  description: string | null;
  city: string | null;
  /**
   * PARA ONDE VAI, NUMA MUDANÇA — d190 (02-12-2026). A LOCALIDADE do destino
   * (nunca a morada nem o código postal) e os km do percurso da origem ao
   * destino; nulos noutros serviços. OBRIGATÓRIOS de propósito, como a base do
   * preço: opcionais, um chamador novo esquecia-os e o parceiro voltava a
   * perguntar pelo WhatsApp para onde ia a mudança (o #717). Lê-os com
   * `destinoDoPedidoParaOAviso`.
   */
  localidadeDestino: string | null;
  percursoKm: number | null;
  urgency: string | null;
  quantidadeDeFotos: number;
  valorDesejadoCliente: number | null;
  precisaFatura: boolean;
  precisaGuiaTransporte: boolean;
  /** Coordenadas do trabalho, quando o cliente escolheu a morada na pesquisa. */
  lat: number | null;
  lng: number | null;
  /** O endereço deste deployment, para os links do email. */
  baseUrl?: string;
  /**
   * O número é pelo trabalho todo ou por cada carga?
   *
   * OBRIGATÓRIO de propósito, e não opcional: opcional, os quatro chamadores
   * continuavam a compilar sem lhe tocar e o valor caía silenciosamente em
   * «total». Dizer «94,00 €» de um trabalho combinado por carga é mentir por
   * três cargas, e é mentir a quem vai fazer a viagem.
   */
  baseDoPreco: BaseDoPreco;
  /**
   * Como o cliente escolheu pagar — 21-09-2026. Copia-se para cada negociação
   * ao nascer, e é lá que fica congelada com as taxas. Em falta, a de sempre.
   */
  formaDePagamento?: FormaDePagamento;
};

export type ResultadoDaDistribuicao = {
  /** Emails que sairam. */
  avisados: number;
  /**
   * Negociacoes criadas — ou seja, a quantos profissionais o trabalho chegou
   * de facto, esteja o email de pe ou nao.
   *
   * Isto existia como um numero so, `avisados`, que contava emails. Se a
   * negociacao era criada e o email falhava, o historico dizia "0
   * profissional(is) avisado(s)" — e quem lesse concluia que o pedido nao
   * tinha chegado a ninguem. Foi o que aconteceu ao #205: a negociacao #9 foi
   * criada, o Fred tinha o trabalho no painel, e as tres linhas do historico
   * diziam zero.
   *
   * Sao duas coisas diferentes e falham por razoes diferentes: uma negociacao
   * falha por regra de elegibilidade, um email falha por Resend. Contadas
   * juntas, a segunda esconde a primeira.
   */
  receberam: number;
  falhados: number;
  candidatos: number;
  /**
   * Quantos já tinham este pedido e não foram tocados.
   *
   * Redistribuir serve para alcançar quem ENTROU DEPOIS. Quem já o tem fica
   * como está — com o link que recebeu da primeira vez a funcionar, e com o
   * histórico de propostas dele intacto. Contá-los à parte é o que permite ao
   * histórico dizer «chegou a 3 novos; 4 já o tinham» em vez de «chegou a 7»,
   * que seria mentira para quatro deles.
   */
  jaTinham: number;
  /** Porque é que os restantes ficaram de fora. */
  motivos: Record<string, number>;
};

/**
 * O que aconteceu na distribuicao, em portugues, para o historico do pedido.
 *
 * Estava escrita a mao em tres sitios — promover, redistribuir e o simulador —
 * e os tres diziam a mesma coisa errada: "N profissional(is) avisado(s)",
 * contando emails e chamando-lhes chegadas. Um email falhado passava a ler-se
 * como "nao chegou a ninguem", que e a conclusao oposta da verdadeira.
 *
 * O historico do pedido e o que responde no dia em que alguem pergunta porque
 * e que o trabalho nao andou. Tem de distinguir as duas avarias, porque se
 * corrigem em sitios diferentes: nao chegar e a regra de elegibilidade, nao
 * avisar e o email.
 */
/** Os motivos em português, para quem lê o histórico daqui a um ano. */
const MOTIVO_POR_EXTENSO: Record<string, string> = {
  inactivo: "inactivos",
  nao_aprovado: "por aprovar",
  categoria_diferente: "não fazem este serviço",
  fora_de_alcance: "fora do raio deles",
  sem_morada: "a morada do pedido não foi localizada",
  nao_emite_fatura: "não passam fatura",
  nao_emite_guia: "sem guia de transporte verificada",
  divida_em_atraso: "têm dívida à CLYON em atraso (pedido em dinheiro)",
  dados_para_receber_em_falta: "sem os dados para receber (regime de IVA, IBAN ou MB WAY)",
  nao_escolhido: "não foram escolhidos",
  indisponivel: "marcaram-se indisponíveis nesse dia",
};

/** O mesmo, dito de UM profissional — para a lista de escolher à mão. */
const MOTIVO_DE_UM: Record<string, string> = {
  inactivo: "inactivo",
  nao_aprovado: "por aprovar",
  categoria_diferente: "não faz este serviço",
  fora_de_alcance: "fora do raio dele",
  sem_morada: "sem distância medida",
  nao_emite_fatura: "não passa fatura",
  nao_emite_guia: "sem guia verificada",
  divida_em_atraso: "dívida à CLYON em atraso (pedido em dinheiro)",
  dados_para_receber_em_falta: "sem os dados para receber (regime de IVA, IBAN ou MB WAY)",
};

/**
 * Quem ficou de fora, e porquê — em português e por ordem de peso.
 *
 * Um profissional pode falhar por mais de uma razão, e por isso a soma destes
 * números não tem de bater com quantos ficaram de fora. Diz-se o que separa
 * cada um, que é o que tem conserto.
 */
export function porqueFicaramDeFora(motivos: Record<string, number>): string {
  return Object.entries(motivos)
    .filter(([, n]) => Number(n) > 0)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .map(([m, n]) => `${n} ${MOTIVO_POR_EXTENSO[m] ?? m.replace(/_/g, " ")}`)
    .join(", ");
}

export function resumoDaDistribuicao(r: ResultadoDaDistribuicao): string {
  /*
   * O PORQUÊ VAI SEMPRE, e não só quando não chega a ninguém.
   *
   * "Por qual motivo esse pedido foi enviado apenas para 1 parceiro?"
   *
   * O histórico do #241 dizia «Chegou a 1 profissional(is) de 4 activos» e
   * calava-se sobre os outros três. Ele teve de perguntar, e a resposta só
   * existia correndo a regra à mão contra a base de dados.
   *
   * Estava tudo calculado — os motivos vêm dentro do próprio resultado — e era
   * deitado fora em todos os casos menos um. É a mesma correcção que o ecrã da
   * distribuição já levou: uma contagem sem explicação transforma cada envio
   * numa adivinha.
   */
  const porque = porqueFicaramDeFora(r.motivos);

  /*
   * Quem já o tinha conta-se à parte, e diz-se sempre.
   *
   * Ao redistribuir para alcançar profissionais novos, «chegou a 3» sem mais
   * nada deixa a pergunta no ar: e os outros quatro que já o tinham, foram
   * avisados outra vez? Não foram — e é isso que se escreve, para ninguém ir
   * procurar um email que não devia existir.
   */
  /*
   * Normalizado, e não lido em cru.
   *
   * Este resumo é chamado com objectos montados à mão em três rotas e nos
   * testes. Um `undefined` aqui não daria erro nenhum — daria uma subtracção
   * a NaN, e o histórico do pedido escreveria «os outros NaN ficam de fora».
   * Um número errado num registo permanente é pior do que um campo em falta.
   */
  const quantosJaTinham = r.jaTinham ?? 0;
  const jaTinham =
    quantosJaTinham > 0 ? ` ${quantosJaTinham} já o tinha(m) e não foi(ram) tocado(s).` : "";

  if (r.receberam === 0) {
    if (quantosJaTinham > 0) {
      return (
        `Nenhum profissional NOVO para avisar —${jaTinham}` +
        (porque ? ` Dos restantes: ${porque}.` : "")
      );
    }
    return (
      `NÃO chegou a nenhum profissional (${r.candidatos} ativos)` +
      (porque ? `. Porquê: ${porque}.` : ".")
    );
  }

  const fora = r.candidatos - r.receberam - quantosJaTinham;
  const base =
    `Chegou a ${r.receberam} profissional(is) de ${r.candidatos} ativos` +
    (fora > 0 && porque ? ` — os outros ${fora} ficam de fora: ${porque}` : "");

  if (r.avisados >= r.receberam) return `${base}. Todos avisados por email.${jaTinham}`;
  return (
    `${base}. Mas só ${r.avisados} recebeu(ram) o email: ` +
    `${r.receberam - r.avisados} tem o trabalho no painel e NÃO foi avisado.${jaTinham}`
  );
}

/**
 * Quanto o profissional recebe se fechar pelo valor que o cliente pediu.
 *
 * Mostra-se sempre o líquido, nunca o bruto. Ver a decisão de 16-08-2026: um
 * número só, como na Vinted — mostrar 200 retidos e 190 disponíveis levantava
 * a pergunta "onde foram os 10 €".
 *
 * Com as taxas que a negociação dele vai gravar — 22-10-2026: as do pedido, ou
 * as de hoje num pedido novo. Contava com `TAXA_PROFISSIONAL`, a de ORIGEM
 * (6 %): a negociação gravava outras, e o email dizia ao profissional um
 * número que não era o dele.
 */
export function quantoRecebe(valor: number | null, taxas: Taxas): number | null {
  if (valor == null || !Number.isFinite(valor)) return null;
  return quantoOProfissionalRecebe(valor, taxas);
}

/**
 * OS ACTIVOS, CADA UM COM A DÍVIDA EM ATRASO — 01-10-2026.
 *
 * «Abater no saldo + bloquear», decisão do dono: quem deve à CLYON há mais de
 * 7 dias não recebe pedidos em dinheiro. Só se pergunta à base quando o
 * pedido é em dinheiro — nos outros a resposta não muda nada. Ver
 * `bloqueio-por-divida.ts`.
 */
async function activosComDividas(
  forma: FormaDePagamento,
): Promise<Array<ProfissionalNaBase & { dividaEmAtraso: boolean }>> {
  const activos = await profissionaisActivos();
  if (forma !== "dinheiro") return activos.map((p) => ({ ...p, dividaEmAtraso: false }));
  const bloqueados = await profissionaisBloqueadosEmDinheiro();
  return activos.map((p) => ({ ...p, dividaEmAtraso: bloqueados.has(p.id) }));
}

/**
 * A quem é que este pedido chegaria — sem mandar nada a ninguém.
 *
 * Existe para o backoffice poder mostrar o alcance ANTES de enviar. Um pedido
 * registado ao telefone é escrito à mão, e a morada, a categoria ou a zona
 * podem estar erradas de maneiras que só se descobrem quando não chega a
 * ninguém. Descobri-lo depois de carregar em enviar é tarde: as negociações
 * ficam criadas e os emails já saíram.
 *
 * É a MESMA avaliação que a distribuição faz — chama as mesmas funções, na
 * mesma ordem. Uma pré-visualização calculada à parte seria uma segunda
 * opinião, e no dia em que discordasse da primeira ninguém saberia qual valia.
 */
export async function avaliarAlcance(pedido: {
  /** Para dizer quem está indisponível no dia do pedido (d35). Sem ele, não se diz. */
  pedidoId?: number;
  urgency?: string | null;
  serviceType: string | null;
  precisaFatura: boolean;
  precisaGuiaTransporte: boolean;
  city: string | null;
  lat: number | null;
  lng: number | null;
  /**
   * Como o cliente paga — 01-10-2026. Em dinheiro, quem tem dívida à CLYON em
   * atraso fica de fora (`divida_em_atraso`), e a pré-visualização tem de o
   * dizer como a distribuição o vai fazer. Em falta, na plataforma.
   */
  formaDePagamento?: unknown;
  /**
   * d61 (motor de custos em modo sombra): mede pela memória e pela linha recta,
   * sem perguntar ao Google. A distribuição nunca o passa.
   */
  semConsultarAEstrada?: boolean;
}): Promise<{
  elegiveis: Array<{ id: number; nome: string; distanciaKm: number | null }>;
  /**
   * TODOS os activos, cada um com o porquê — para escolher à mão.
   *
   * «Quero que esse botão de enviar também dê a opção de escolher
   * individualmente as empresas/pros.» — 29-09-2026. Escolher só entre os
   * elegíveis não chegava: o caso que faz alguém querer escolher é quase
   * sempre o do profissional que a regra deixou de fora e que se sabe que vai.
   */
  todos: Array<{
    id: number;
    nome: string;
    distanciaKm: number | null;
    elegivel: boolean;
    motivos: string[];
    /** «indisponível neste dia» ou a nota da data vaga — d35; informa, não bloqueia. */
    indisponibilidade?: string | null;
  }>;
  candidatos: number;
  motivos: Record<string, number>;
}> {
  const forma = lerForma(pedido.formaDePagamento);
  const candidatos = await activosComDividas(forma);
  const trabalho =
    pedido.lat != null && pedido.lng != null ? { lat: pedido.lat, lng: pedido.lng } : null;

  /*
   * A DISTÂNCIA PELA ESTRADA, POR PROFISSIONAL.
   *
   * "Temos que usar valores reais e calculados individualmente usando o
   * endereço base do pro com o do pedido — reais e verdadeiros."
   *
   * Era linha recta vezes 1,3, e é a linha recta que decidia quem recebia o
   * pedido. Entre Almada e o Montijo — vizinhos por cima da água, meia hora
   * de carro — o erro passa dos 60%: entrava quem não devia e ficava de fora
   * quem devia entrar.
   *
   * Cada par (base, pedido) fica guardado depois da primeira vez, por isso
   * distribuir o mesmo pedido outra vez não volta a pagar as consultas.
   */
  const medidas = await distanciasRodoviarias(
    candidatos.map((p) => ({
      origem: p.baseLat != null && p.baseLng != null ? { lat: p.baseLat, lng: p.baseLng } : null,
      destino: trabalho,
    })),
    pedido.semConsultarAEstrada === true,
  );

  const comDistancia = candidatos.map((p, i) => ({
    profissional: p,
    distanciaKm:
      medidas[i]?.km ??
      distanciaParaElegibilidade(
        p.baseLat != null && p.baseLng != null ? { lat: p.baseLat, lng: p.baseLng } : null,
        trabalho,
      ),
  }));

  const elegiveis: Array<{ id: number; nome: string; distanciaKm: number | null }> = [];
  const todos: Array<{
    id: number;
    nome: string;
    distanciaKm: number | null;
    elegivel: boolean;
    motivos: string[];
    indisponibilidade?: string | null;
  }> = [];
  const foraDeAlcance: Array<{ profissional: ProfissionalNaBase; distanciaKm: number | null }> =
    [];
  for (const c of comDistancia) {
    const r = avaliarElegibilidade(
      {
        serviceType: pedido.serviceType,
        precisaFatura: pedido.precisaFatura,
        precisaGuiaTransporte: pedido.precisaGuiaTransporte,
        // Decide a dívida em atraso (só no dinheiro) — 01-10-2026.
        formaDePagamento: forma,
        distanciaKm: c.distanciaKm,
        city: pedido.city,
      },
      c.profissional,
    );
    todos.push({
      id: c.profissional.id,
      nome: c.profissional.name,
      distanciaKm: c.distanciaKm,
      elegivel: r.elegivel,
      motivos: r.motivos.map((m) => MOTIVO_DE_UM[m] ?? m.replace(/_/g, " ")),
    });
    if (r.elegivel) {
      elegiveis.push({
        id: c.profissional.id,
        nome: c.profissional.name,
        distanciaKm: c.distanciaKm,
      });
    } else {
      foraDeAlcance.push(c);
    }
  }

  const motivos = motivosAgregados(
    {
      serviceType: pedido.serviceType,
      precisaFatura: pedido.precisaFatura,
      precisaGuiaTransporte: pedido.precisaGuiaTransporte,
      // A forma conta desde 01-10-2026: em dinheiro, a dívida em atraso é um
      // motivo de exclusão (o dinheiro em si continua a ser só um aviso).
      formaDePagamento: forma,
      city: pedido.city,
    },
    foraDeAlcance,
  );

  /* INDISPONÍVEL NESTE DIA — d35: o backoffice vê-o ao lado do nome, e não bloqueia. */
  if (pedido.pedidoId) {
    const cruzamentos = await cruzamentosDoPedido(
      pedido.pedidoId,
      todos.map((t) => t.id),
      { urgency: pedido.urgency ?? null },
    );
    for (const t of todos) {
      const c = cruzamentos.get(t.id);
      t.indisponibilidade = c ? (c.estado === "indisponivel" ? `${c.texto} (${c.periodos.join("; ")})` : c.texto) : null;
    }
  }

  return { elegiveis, todos, candidatos: candidatos.length, motivos: motivos as unknown as Record<string, number> };
}

export async function distribuirPedido(
  pedido: PedidoParaDistribuicao,
  /**
   * `reabrir` faz o pedido voltar do zero: quem já tinha negociação recebe-a
   * REPOSTA — propostas antigas fora, valor de partida novo, link novo — em
   * vez de a manter como estava. É o caminho de quem registou o pedido com o
   * valor errado e precisa que ele volte a circular como se fosse de hoje.
   */
  {
    reabrir = false,
    soPara,
    oferta,
    exigirElegibilidade = false,
    mudancaPorParceiro,
  }: {
    reabrir?: boolean;
    /**
     * UM TRABALHO CLYON DE VALOR FIXO — 02-10-2026. Cada negociação nasce com a
     * proposta da CLYON já em cima da mesa, as taxas da oferta, e os avisos
     * dizem «aceitar ou recusar» em vez de «proponha o seu valor». Ver
     * `oferta-clyon.ts`.
     *
     * `taxas` desde 08-10-2026: o valor passou a ser o preço ao cliente, e a
     * taxa escolhida (10/15/20 %) sai do lado do profissional. Sem elas, as da
     * oferta antiga — zero: o valor era o que ele recebia.
     */
    /** `quando` (d135b): o dia marcado do pedido, para o aviso curto o dizer. */
    oferta?: { valor: number; modo: ModoDaOferta; taxas?: Taxas; quando?: Date | null };
    /**
     * ESCOLHIDOS À MÃO — 29-09-2026.
     *
     * Com a lista, o pedido vai SÓ a estes, e a regra do raio e das
     * categorias não os filtra: quem escolhe um profissional pelo nome sabe
     * uma coisa que a regra não sabe (que ele vai mesmo lá, que já fez aquele
     * serviço). Continua a exigir que esteja activo e aprovado — isso vem de
     * `profissionaisActivos`, e um suspenso não recebe nada de ninguém.
     */
    soPara?: number[];
    /**
     * COM A LISTA, MAS A REGRA TAMBÉM — 10-11-2026. Os escolhidos pelo CLIENTE
     * numa mudança passam pela regra inteira: `soPara` ∩ elegíveis. Quem
     * escolhe à mão na Mesa continua sem ela (ver a nota de cima).
     */
    exigirElegibilidade?: boolean;
    /**
     * A MUDANÇA COM O PARCEIRO ESCOLHIDO PELO CLIENTE — 10-11-2026. Por
     * parceiro: a tarifa congelada, a equipa, o prazo e as taxas da mudança. O
     * aviso diz-lhe o preço da hora DELE e o que lhe fica, e não o valor de
     * partida do pedido.
     */
    mudancaPorParceiro?: Map<
      number,
      {
        tarifaCongeladaJson: string;
        pessoas: 2 | 3;
        prazoRespostaEm: Date;
        taxas: Taxas;
        /** O preço da hora dele para esta equipa, sem IVA (euros). */
        precoHora: number;
      }
    >;
  } = {},
): Promise<ResultadoDaDistribuicao> {
  const forma = lerForma(pedido.formaDePagamento);
  const candidatos = await activosComDividas(forma);

  const trabalho =
    pedido.lat != null && pedido.lng != null ? { lat: pedido.lat, lng: pedido.lng } : null;

  // A distância é por profissional: depende da base dele, não do pedido. Sem
  // coordenadas fica `null`, e aí ninguém é elegível: não se pode dizer que
  // alguém está dentro de um raio que nunca foi medido.
  /*
   * A DISTÂNCIA PELA ESTRADA, POR PROFISSIONAL.
   *
   * "Temos que usar valores reais e calculados individualmente usando o
   * endereço base do pro com o do pedido — reais e verdadeiros."
   *
   * Era linha recta vezes 1,3, e é a linha recta que decidia quem recebia o
   * pedido. Entre Almada e o Montijo — vizinhos por cima da água, meia hora
   * de carro — o erro passa dos 60%: entrava quem não devia e ficava de fora
   * quem devia entrar.
   *
   * Cada par (base, pedido) fica guardado depois da primeira vez, por isso
   * distribuir o mesmo pedido outra vez não volta a pagar as consultas.
   */
  const medidas = await distanciasRodoviarias(
    candidatos.map((p) => ({
      origem: p.baseLat != null && p.baseLng != null ? { lat: p.baseLat, lng: p.baseLng } : null,
      destino: trabalho,
    })),
  );

  const comDistancia = candidatos.map((p, i) => ({
    profissional: p,
    distanciaKm:
      medidas[i]?.km ??
      distanciaParaElegibilidade(
        p.baseLat != null && p.baseLng != null ? { lat: p.baseLat, lng: p.baseLng } : null,
        trabalho,
      ),
  }));

  const elegiveis: Array<{ profissional: ProfissionalNaBase; distanciaKm: number | null }> = [];
  for (const c of comDistancia) {
    const r = avaliarElegibilidade(
      {
        serviceType: pedido.serviceType,
        precisaFatura: pedido.precisaFatura,
        precisaGuiaTransporte: pedido.precisaGuiaTransporte,
        // Decide a dívida em atraso (só no dinheiro) — 01-10-2026.
        formaDePagamento: forma,
        distanciaKm: c.distanciaKm,
        city: pedido.city,
      },
      c.profissional,
    );
    /*
     * ESCOLHIDO À MÃO, MAS COM DÍVIDA EM ATRASO NUM PEDIDO EM DINHEIRO — não
     * entra (01-10-2026). Receberia um pedido a que a rota da proposta não o
     * deixa responder; o histórico diz porquê.
     */
    // d41: sem os dados para receber também não (não pode aceitar nem propor).
    const bloqueado = r.motivos.includes("divida_em_atraso") || r.motivos.includes("dados_para_receber_em_falta");
    // Os escolhidos pelo cliente passam também pela regra (10-11-2026): soPara ∩ elegíveis.
    if (exigirElegibilidade && !r.elegivel) continue;
    if (soPara ? soPara.includes(c.profissional.id) && !bloqueado : r.elegivel) elegiveis.push(c);
  }

  /*
   * INDISPONÍVEL NESSE DIA — d35, 15-11-2026. Um pedido com data certa que cai
   * num período que o profissional marcou como indisponível não lhe vai; com
   * data vaga vai, e ele vê a nota (meus-pedidos). Os escolhidos à mão pela
   * equipa não se filtram (o backoffice só avisa); os escolhidos pelo cliente,
   * sim, como o resto da regra.
   */
  let indisponiveis = 0;
  if (!soPara || exigirElegibilidade) {
    const cruzamentos = await cruzamentosDoPedido(
      pedido.id,
      elegiveis.map((c) => c.profissional.id),
      { urgency: pedido.urgency },
    );
    for (let i = elegiveis.length - 1; i >= 0; i--) {
      if (cruzamentos.get(elegiveis[i].profissional.id)?.estado === "indisponivel") {
        elegiveis.splice(i, 1);
        indisponiveis++;
      }
    }
  }

  // Contado com a distância de cada um, não com uma distância única — senão o
  // diagnóstico dizia "fora de alcance" a quem estava perto.
  const motivos = motivosAgregados(
    {
      serviceType: pedido.serviceType,
      precisaFatura: pedido.precisaFatura,
      precisaGuiaTransporte: pedido.precisaGuiaTransporte,
      formaDePagamento: lerForma(pedido.formaDePagamento),
      city: pedido.city,
    },
    // Todos: a contagem salta os elegíveis sozinha. O filtro que aqui estava
    // comparava objectos de formas diferentes e nunca excluía ninguém — dava
    // o número certo por acaso, e escondia a intenção.
    comDistancia,
  );

  // Numa oferta, o valor menos a taxa dela (zero nas antigas: o valor era o que ele recebia).
  const taxasDaOferta = oferta?.taxas ?? TAXAS_DA_OFERTA;
  /*
   * AS TAXAS QUE A NEGOCIAÇÃO VAI GRAVAR, numa variável só — 25-10-2026.
   *
   * O email e o aviso de WhatsApp dizem ao profissional quanto recebe, e têm
   * de dizer o mesmo número. O email já contava com estas; o WhatsApp contava
   * com as de origem, e o mesmo pedido chegava com dois valores diferentes,
   * nenhum deles o da negociação no WhatsApp.
   */
  const taxasDaNegociacao = oferta ? taxasDaOferta : await taxasParaUmaNegociacaoNova(pedido.id);
  const recebe = oferta
    ? quantoOProfissionalRecebe(oferta.valor, taxasDaOferta)
    : quantoRecebe(pedido.valorDesejadoCliente, taxasDaNegociacao);

  /*
   * QUEM JÁ TEM O PEDIDO NÃO É TOCADO OUTRA VEZ.
   *
   * A rota de redistribuir promete isto por escrito — «correr outra vez é
   * seguro: só entram os que faltavam» — e o código fazia o contrário: voltava
   * a gerar um token para toda a gente e a mandar email e push com ele.
   *
   * E o token novo NÃO ERA GRAVADO. Sem `reabrir`, o `ON DUPLICATE KEY UPDATE`
   * do `criarNegociacao` só faz `id = LAST_INSERT_ID(id)` — não toca no
   * `acessoTokenHash`. Ou seja: quem já tinha o pedido recebia um email com um
   * link que `negociacaoPorTokenHash` não encontrava, e que dava 404 sem
   * sequer o ecrã de «este link expirou». O histórico escrevia «todos avisados
   * por email» por cima disso.
   *
   * Foi isto que apareceu quando o dono acrescentou profissionais novos e quis
   * mandar-lhes os pedidos parados (12-09-2026): a única forma de os alcançar
   * partia o link dos que já os tinham.
   *
   * Com `reabrir` é diferente e continua igual: aí o token É reposto na base e
   * o objectivo declarado é recomeçar do zero com toda a gente.
   */
  /*
   * QUEM «JÁ TEM» O PEDIDO — e uma negociação morta não conta como ter.
   *
   * Isto era um conjunto com TODAS as linhas, fosse qual fosse o estado, e o
   * resultado era um pedido bloqueado para sempre: um profissional que
   * perdeu o negócio para outro nunca mais o recebia, mesmo com o pedido
   * outra vez aberto e ele outra vez elegível. O histórico escrevia «8 já o
   * tinham», que se lia como «chegou a 8». (Apanhado a 21-09-2026.)
   *
   * Três casos, e não são iguais:
   *   · VIVA (aberta, à espera de contratação, acordada) — não se toca, pela
   *     razão de sempre: reabrir gerava um token que não era gravado;
   *   · MORTA — perdeu para outro. O pedido voltou a estar à venda, e ele
   *     volta a recebê-lo. Reabre-se a linha dele;
   *   · DESISTIDA — ele disse «não estou interessado». Fica em paz. Mandar
   *     outra vez a quem disse que não é o que ensina a ignorar os avisos.
   */
  const linhasExistentes = reabrir ? [] : await negociacoesDoPedido(pedido.id);
  const VIVAS = new Set(["aberta", "aguarda_contratacao", "acordada"]);
  const jaTemViva = new Set(
    linhasExistentes.filter((n) => VIVAS.has(n.estado)).map((n) => Number(n.providerId)),
  );
  // d137: a empresa tirada do trabalho também fica de fora — só volta escolhida à mão.
  const disseQueNao = new Set(
    linhasExistentes
      .filter((n) => n.estado === "desistida" || (n as { retiradaEm?: unknown }).retiradaEm != null)
      .map((n) => Number(n.providerId)),
  );
  const perdeuParaOutro = new Set(
    linhasExistentes.filter((n) => n.estado === "morta").map((n) => Number(n.providerId)),
  );

  // As do pedido, para a mudança escolhida pelo cliente poder pôr as dela por cima (10-11-2026).
  const recebeDoPedido = recebe;
  const taxasDoPedido = taxasDaNegociacao;

  const envios = await Promise.all(
    elegiveis.map(async (c) => {
      if (jaTemViva.has(c.profissional.id) || disseQueNao.has(c.profissional.id)) {
        return { recebeu: false, avisado: false, jaTinha: true };
      }

      // Sem email nao ha como avisar — e sem aviso nao vale a pena criar a
      // negociacao, porque ele nunca saberia que ela existe.
      if (!c.profissional.email) return { recebeu: false, avisado: false };

      // Uma negociação por profissional, cada uma com o seu link. A mesa
      // começa VAZIA: o primeiro lance é do profissional, com a sugestão
      // CLYON calculada para ele à frente — o valor do cliente já não abre a
      // negociação ("não será o cliente a propor pela primeira vez").
      let token: string;
      let negociacaoId: number;
      const daMudanca = mudancaPorParceiro?.get(c.profissional.id);
      try {
        const acesso = gerarTokenDeAcesso();
        negociacaoId = await criarNegociacao({
          pedidoId: pedido.id,
          providerId: c.profissional.id,
          acessoTokenHash: acesso.hash,
          acessoTokenExpiraEm: acesso.expiraEm,
          propostasJson: JSON.stringify(
            oferta ? propostasDaOferta(oferta.valor, new Date()) : negociacaoNova(new Date()).propostas,
          ),
          // A forma decide as taxas que esta negociação grava. Ver `criarNegociacao`.
          // Numa oferta paga a CLYON, pela carteira: é sempre «na plataforma».
          formaDePagamento: oferta ? "na_plataforma" : lerForma(pedido.formaDePagamento),
          oferta: oferta ? { modo: oferta.modo, taxas: taxasDaOferta } : undefined,
          mudanca: daMudanca
            ? {
                tarifaCongeladaJson: daMudanca.tarifaCongeladaJson,
                pessoas: daMudanca.pessoas,
                prazoRespostaEm: daMudanca.prazoRespostaEm,
                taxas: daMudanca.taxas,
              }
            : undefined,
        }, { reabrir: reabrir || perdeuParaOutro.has(c.profissional.id) });
        token = acesso.token;
      } catch (err) {
        console.error(
          "[distribuir] não criou negociação para o profissional",
          c.profissional.id,
          err,
        );
        return { recebeu: false, avisado: false };
      }

      // Numa mudança escolhida pelo cliente: o preço da hora DELE, as taxas da mudança e o que lhe fica.
      const valorDoAviso = daMudanca ? daMudanca.precoHora : pedido.valorDesejadoCliente;
      const taxasDaNegociacao = daMudanca ? daMudanca.taxas : taxasDoPedido;
      const recebe = daMudanca ? quantoRecebe(daMudanca.precoHora, daMudanca.taxas) : recebeDoPedido;

      // A negociacao ja esta criada a este ponto: o trabalho CHEGOU. O email e
      // o aviso, e falha por razoes suas.
      const avisado = await avisarProfissional({
        paraEmail: c.profissional.email,
        paraNome: c.profissional.name,
        pedidoId: pedido.id,
        token,
        baseUrl: pedido.baseUrl,
        serviceType: pedido.serviceType,
        zona: pedido.city,
        localidadeDestino: pedido.localidadeDestino,
        percursoKm: pedido.percursoKm,
        urgencia: pedido.urgency,
        descricao: pedido.description,
        quantidadeDeFotos: pedido.quantidadeDeFotos,
        valorDesejadoCliente: valorDoAviso,
        recebeLiquido: recebe,
        distanciaKm: c.distanciaKm,
        // Sem a factura: desde 22-09-2026 é da parceira, não do profissional.
        precisaGuiaTransporte: pedido.precisaGuiaTransporte,
        // O que lhe fica, e o valor do trabalho — os dois, como no WhatsApp.
        valorFixo: oferta ? recebe : null,
        // Oferecido a vários, o email diz o prazo do cliente (28-10-2026, d12).
        modoDaOferta: oferta?.modo ?? null,
        valorDoTrabalho: oferta?.valor ?? null,
      });

      /*
       * E NO TELEMÓVEL, a seguir ao email.
       *
       * Este é o aviso que decide quem trabalha. Cinco profissionais recebem o
       * mesmo pedido e quem responde primeiro ganha quase sempre — o email fica
       * por abrir uma hora, o telemóvel toca já. A Fixando tem um ecrã inteiro
       * de onboarding só a pedir esta permissão, e não está lá por acaso.
       *
       * Depois do email e nunca em vez dele: o email é o registo, e chega a
       * quem nunca activou avisos nenhuns — que hoje são todos.
       */
      // Curto como o WhatsApp (d135): o n.º e o serviço, a localidade, os km e o ganho
      // estimado — o número do email. Num Trabalho CLYON o título já o diz, e o valor é o fixo.
      // d182: no modelo de 15-11, o valor final — o que o cliente lhe paga, ao lado do que fica para si.
      const valorFinal =
        recebe != null && c.profissional.email
          ? await (await import("./valor-final-do-parceiro-no-servidor")).valorFinalDoParceiroNoServidor(
              negociacaoId,
              oferta ? oferta.valor : valorDoAviso,
              oferta ? taxasDaOferta : taxasDaNegociacao,
            )
          : null;
      await avisarProfissionalDePedidoPorPush({
        email: c.profissional.email,
        pedidoId: pedido.id,
        servico: tService(pedido.serviceType) || "Trabalho novo",
        zona: pedido.city,
        localidadeDestino: pedido.localidadeDestino,
        percursoKm: pedido.percursoKm,
        token,
        negociacaoId,
        urgencia: pedido.urgency,
        distanciaKm: c.distanciaKm,
        recebe: valorFinal?.ficaParaSi ?? recebe,
        base: pedido.baseDoPreco,
        trabalhoClyon: Boolean(oferta),
        quando: oferta?.quando ?? null,
        clientePaga: valorFinal?.clientePaga ?? null,
      });

      /*
       * E NO WHATSAPP — o terceiro, e o único que ele lê ao volante.
       *
       * "sempre que publicarmos um pedido / enviar aos profissionais o
       *  assistente enviar mensagens no wpp para os pro" — 20-09-2026.
       *
       * NÃO ENVIA: ENFILEIRA. Um pedido chega a oito profissionais e este
       * ciclo é um `Promise.all` — enviar aqui punha oito primeiros contactos
       * a sair do mesmo número no mesmo segundo, que é o padrão que faz a Meta
       * banir um número. O espaçamento está na passagem do assistente, que
       * solta uma mão-cheia de cada vez. Ver `avisosAoProfissional` em `db.ts`.
       *
       * TRÊS FECHADURAS, E SÃO PRECISAS AS TRÊS:
       *   1. o interruptor de quem manda (`avisar_profissional`, nasce em baixo);
       *   2. a vontade de quem recebe (`avisaPorWhatsApp`, que só ele liga);
       *   3. um número que seja mesmo um telemóvel — a inscrição aceita fixos,
       *      e um primeiro contacto para um fixo sem indicativo chega a outra
       *      pessoa qualquer, com o nome de um cliente e um valor dentro.
       *
       * Falha em silêncio de propósito: a negociação já está criada, o
       * trabalho já chegou, e um aviso que não sai não pode desfazer isso.
       */
      const telemovel = c.profissional.avisaPorWhatsApp
        ? telemovelParaWhatsApp(c.profissional.telefone)
        : null;
      if (telemovel && (await assistentePode("avisar_profissional").catch(() => false))) {
        await porNaFilaDeAvisosAoProfissional({
          pedidoId: pedido.id,
          providerId: c.profissional.id,
          telefone: telemovel,
          texto: oferta
            ? avisoDeOfertaAoProfissional(
                c.profissional.name,
                {
                  pedidoId: pedido.id,
                  localidade: pedido.city,
                  servico: pedido.serviceType,
                  descricao: pedido.description,
                  urgencia: pedido.urgency,
                  distanciaKm: c.distanciaKm,
                  valor: oferta.valor,
                  ganhos: recebe ?? oferta.valor,
                  modo: oferta.modo,
                  link: `${pedido.baseUrl ?? urlDeAccao()}/profissionais/pedidos/${token}`,
                  base: pedido.baseDoPreco,
                  quando: oferta.quando ?? null,
                  localidadeDestino: pedido.localidadeDestino,
                  percursoKm: pedido.percursoKm,
                },
                new Date(),
              )
            : avisoDePedidoAoProfissional(
            c.profissional.name,
            {
              pedidoId: pedido.id,
              localidade: pedido.city,
              servico: pedido.serviceType,
              descricao: pedido.description,
              urgencia: pedido.urgency,
              valorDesejadoCliente: valorDoAviso,
              baseDoPreco: pedido.baseDoPreco,
              // As mesmas do email: as que a negociação, acabada de nascer,
              // gravou (as do pedido, ou as de hoje num pedido novo; numa
              // mudança escolhida pelo cliente, as da mudança).
              taxas: taxasDaNegociacao,
              distanciaKm: c.distanciaKm,
              link: `${pedido.baseUrl ?? urlDeAccao()}/profissionais/pedidos/${token}`,
              localidadeDestino: pedido.localidadeDestino,
              percursoKm: pedido.percursoKm,
            },
            new Date(),
          ),
        });
      }

      return { recebeu: true, avisado };
    }),
  );

  const receberam = envios.filter((e) => e.recebeu).length;
  const avisados = envios.filter((e) => e.avisado).length;
  const jaTinham = envios.filter((e) => "jaTinha" in e && e.jaTinha).length;

  /*
   * SEGUIU PARA OS PARCEIROS: SAI DE «PRECISA INFO» — d110 (24-11-2026, o #658).
   * Enviar, redistribuir e recomeçar passam todos por aqui. Só conta se chegou
   * a alguém (ou se já estava com parceiros); nunca derruba a distribuição.
   */
  if (receberam + jaTinham > 0) {
    try {
      await sairDoPrecisaInfo(pedido.id, "enviado");
    } catch {
      /* o estado fica como estava; a distribuição está feita */
    }
  }

  return {
    avisados,
    receberam,
    jaTinham,
    // Quem já tinha o pedido não é um email falhado: não se tentou mandar
    // nenhum. Contá-lo aqui punha o histórico a dizer que o aviso se perdeu.
    falhados: envios.length - avisados - jaTinham,
    candidatos: candidatos.length,
    // Escolhidos à mão, a regra não decidiu nada: dizer «fora do raio» a quem
    // simplesmente não foi escolhido punha o histórico a mentir.
    motivos: soPara
      ? {
          nao_escolhido: candidatos.filter((c) => !soPara.includes(c.id)).length,
          divida_em_atraso: candidatos.filter(
            (c) => soPara.includes(c.id) && forma === "dinheiro" && c.dividaEmAtraso,
          ).length,
          ...(indisponiveis > 0 ? { indisponivel: indisponiveis } : {}),
        }
      : { ...(motivos as unknown as Record<string, number>), ...(indisponiveis > 0 ? { indisponivel: indisponiveis } : {}) },
  };
}
