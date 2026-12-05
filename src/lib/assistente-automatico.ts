import type { PedidoParaOAssistente } from "./db";
import { estaExpirada, type Proposta } from "./negociacao";
import type { Capacidade } from "./assistente-interruptores";
import {
  ESCADA_DOS_LEMBRETES,
  deveTocar,
  esgotou,
  horaDeFalar,
  horaDeFalarAoCliente,
  AVISOS_AO_PROFISSIONAL_POR_PASSAGEM,
} from "./assistente-interruptores";
import { taxasDaNegociacao } from "./taxas-plataforma";
import { comIvaNaResposta, desdobramentoDoIva, precoDoCliente } from "./preco-do-cliente";
import { modeloDaNegociacao } from "./iva-incluido";
import { lerForma } from "./forma-de-pagamento";
import { primeiroNome } from "./mensagem-whatsapp";
import { oSeuServico, servicoEmPalavras } from "./servico-em-palavras";
import { comoTratar, saudacao } from "./whatsapp-recolha";
import { totalEmPalavras } from "./conta-em-palavras";
import {
  comoOIvaVaiNoTotal,
  precoDaVitoria,
  quemPassaAFatura,
  totalDaVitoria,
  totalEmPalavrasDoNovoModelo,
} from "./o-total-da-vitoria";
import { lerBase, precoComBase } from "./base-do-preco";
import { notaDoPrecoParaOCliente } from "./itens-a-mais";
import { ORCAMENTO_A_DISTANCIA } from "./orcamento-a-distancia";
import { prazoAutomaticoPorExtenso, promessaDaForma } from "./pagamento-na-plataforma";
import { pagaAoContratado } from "./o-pagamento-da-vitoria";
import { DIAS_ATE_LIBERTAR_SOZINHO, prazoCorre } from "./trabalho";
import { A_ROTINA_DIZ_AS_PROPOSTAS } from "./propostas-curtas";
import { janelaDeChegada } from "./janela-de-chegada";

/**
 * O ASSISTENTE AUTOMÁTICO — o que ele vê, e o que decide dizer.
 *
 * "Sempre que tenha novidade deve informar o cliente. Deve acompanhar os
 * pedidos do início ao fim, desde a primeira mensagem até à finalização com
 * agradecimento." — 12-09-2026.
 *
 * A metade DIFÍCIL deste ficheiro é pura: `novidadesDoPedido` recebe um pedido
 * com as negociações dele e devolve as novidades que há para contar, sem tocar
 * na base e sem mandar nada. É isso que permite interrogá-la com trinta casos
 * num teste, incluindo os que nunca se conseguiriam reproduzir em produção —
 * um trabalho confirmado à meia-noite, uma proposta que expirou há uma hora.
 *
 * A metade SUJA — ler a base, mandar a mensagem, escrever que a mandou — está
 * toda em `correrOAssistente`, e não decide nada.
 *
 * UMA NOVIDADE DE CADA VEZ, POR PEDIDO. Quando o interruptor se ligar pela
 * primeira vez, os pedidos que já lá estão têm meia dúzia de transições por
 * contar cada um. Mandá-las todas seria estrear o assistente com uma rajada de
 * cinco mensagens a cada cliente — a melhor forma de o desligarem no primeiro
 * dia. Conta-se a mais adiantada, e as outras morrem por serem velhas.
 *
 * E SÓ O QUE É RECENTE. Uma proposta de há três semanas não é uma novidade; é
 * história. `DIAS_DE_NOVIDADE` é a linha entre as duas coisas.
 */

/** O que se conta. Cada espécie tem uma chave própria e uma capacidade que a autoriza. */
export type EspecieDeAviso =
  | "proposta_nova"
  | "pro_aceitou"
  | "fechado"
  | "dia_marcado"
  | "vespera"
  | "trabalho_feito"
  | "agradecimento"
  | "avaliacao"
  | "sem_propostas"
  /** Não vem das negociações: vem de uma recolha que ficou a meio. */
  | "recolha_parada";

export type Novidade = {
  especie: EspecieDeAviso;
  /** Única por transição. É ela que impede a mesma novidade de sair duas vezes. */
  chave: string;
  capacidade: Capacidade;
  pedidoId: number;
  negociacaoId: number | null;
  telefone: string;
  /** O nome próprio do cliente, para os lembretes não terem de o ir buscar ao texto. */
  nome: string;
  texto: string;
  /** Quando aconteceu o que se vai contar. Serve para saber se ainda é novidade. */
  quando: Date;
};

/**
 * Passado isto, deixa de ser novidade e passa a ser história.
 *
 * Sete dias e não um: um cron pode estar em baixo um fim-de-semana, e um
 * cliente que recebeu uma proposta na sexta continua a merecer saber dela na
 * segunda. Trinta dias já não — aí a mensagem chega como se ninguém tivesse
 * estado a olhar, que é pior do que não chegar.
 */
export const DIAS_DE_NOVIDADE = 7;

/** Quanto tempo um pedido pode ficar sem uma única proposta antes de ser um problema. */
export const HORAS_ATE_ESTRANHAR_O_SILENCIO = 48;

/**
 * Quantos pedidos cada passagem olha.
 *
 * Há um tecto porque isto corre de dez em dez minutos contra um pool de cinco
 * ligações, e uma consulta que varra a tabela inteira a esse ritmo põe o painel
 * lento — a doença que este projecto acabou de deixar de ter. O tecto é
 * anunciado quando é atingido: um limite silencioso lê-se como "estava tudo
 * visto", e é assim que se descobre tarde de mais que metade dos clientes nunca
 * foi avisada.
 */
export const PEDIDOS_POR_PASSAGEM = 300;

/**
 * Passado isto, uma recolha a meio já não está parada: está abandonada.
 *
 * A diferença entre as duas coisas é se ainda vale a pena tocar-lhes. Sem esta
 * linha, o dia em que alguém ligasse o "insistir" era o dia em que cinquenta
 * pessoas recebiam uma mensagem sobre um pedido que abandonaram no Verão.
 */
export const HORAS_ATE_DESISTIR_DA_RECOLHA = 72;

/**
 * Ao fim de quantos dias se desiste de um aviso que não se consegue resolver.
 *
 * Toda a escada dos lembretes cabe em seis dias. Um aviso que ao fim de duas
 * semanas continue sem se conseguir dizer o que lhe aconteceu — porque o
 * pedido dele saiu da janela lida — não vai lá, e deixá-lo aberto entope a
 * lista dos que ainda esperam resposta.
 */
export const DIAS_ATE_DESISTIR_DE_UM_AVISO = 14;

/**
 * As que não são para o cliente: são para quem gere.
 *
 * "Sem propostas" é um problema de OFERTA e não de conversa. Dizer ao cliente
 * "ainda ninguém respondeu" três dias seguidos é anunciar-lhe que a plataforma
 * está vazia — resolve-se falando com os profissionais, ou baixando o valor de
 * partida. Fica registado, aparece no ecrã do assistente, e não sai para o
 * WhatsApp de ninguém.
 */
export const PARA_A_EQUIPA: EspecieDeAviso[] = ["sem_propostas"];

export function eParaAEquipa(e: EspecieDeAviso): boolean {
  return PARA_A_EQUIPA.includes(e);
}

/**
 * Esta espécie faz uma PERGUNTA, ou só dá uma notícia?
 *
 * A diferença decide o que acontece a seguir. Uma pergunta fica aberta à
 * espera de resposta e pode levar lembretes; uma notícia fecha-se no instante
 * em que sai. Sem esta distinção, um agradecimento ficaria para sempre na
 * lista dos que não responderam — e ao fim de três dias a conversa era
 * entregue a uma pessoa por o cliente não ter agradecido de volta.
 */
export function esperaResposta(e: EspecieDeAviso): boolean {
  return Object.prototype.hasOwnProperty.call(ESCADA_DOS_LEMBRETES, e);
}

/**
 * A precedência: a fase mais adiantada ganha.
 *
 * Não é gosto — é a definição de "a novidade mais recente". Um pedido cujo
 * trabalho já foi confirmado não tem nada para contar sobre a proposta que o
 * abriu. A ordem do funil é, por construção, a ordem do tempo.
 */
const PRECEDENCIA: EspecieDeAviso[] = [
  "avaliacao",
  "agradecimento",
  "trabalho_feito",
  "vespera",
  "dia_marcado",
  "fechado",
  "pro_aceitou",
  "proposta_nova",
  "sem_propostas",
  "recolha_parada",
];

/* ── As chaves, num sítio só ─────────────────────────────────────────────────
 *
 * São construídas em DOIS sítios: aqui, quando o assistente descobre a
 * novidade sozinho, e no caminho de sempre, quando a proposta é gravada e a
 * mensagem sai logo. Se as duas não derem exactamente a mesma string, o
 * cliente recebe a mesma notícia duas vezes — uma do envio imediato e outra do
 * cron dez minutos depois. Por isso vivem aqui, e não escritas à mão nos dois
 * lados.
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * O mesmo telemóvel, escrito de todas as maneiras.
 *
 * O mesmo número chega às vezes com indicativo e outras sem. Comparar o texto
 * cru fazia de uma pessoa duas — e duas pessoas recebem duas mensagens, que é
 * exactamente o que se está aqui a evitar. Últimos nove dígitos, como no resto
 * do WhatsApp da plataforma.
 */
function soDigitosDoTelefone(telefone: string): string {
  return String(telefone).replace(/[^0-9]/g, "").slice(-9);
}

/** Quantas propostas já houve identifica a proposta sem depender de relógios. */
export function chaveDaProposta(negociacaoId: number, quantasPropostas: number): string {
  return `proposta:${negociacaoId}:${quantasPropostas}`;
}

export function chaveDaAceitacao(negociacaoId: number, valor: number): string {
  return `aceitou:${negociacaoId}:${valor}`;
}

export function chaveDoFecho(negociacaoId: number): string {
  return `fechado:${negociacaoId}`;
}

/**
 * A recolha a meio identifica-se pelo número e pelo instante em que parou.
 *
 * Vive aqui pela mesma razão das outras: é construída em dois sítios — a
 * semeadura e o caçador de recolhas paradas — e duas strings escritas à mão
 * acabariam por divergir.
 */
export function chaveDaRecolha(telefone: string, actualizadoEm: string): string {
  return `recolha:${String(telefone).replace(/\D/g, "").slice(-9)}:${actualizadoEm}`;
}

function euros(v: number): string {
  return v.toFixed(2).replace(".", ",") + " €";
}

function comoData(v: Date | string | null | undefined): Date | null {
  if (v == null) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** O dia civil em Lisboa, no formato AAAA-MM-DD. A Vercel corre em UTC. */
export function diaEmLisboa(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });
}

function horaEmLisboa(d: Date): string {
  return d.toLocaleTimeString("pt-PT", {
    timeZone: "Europe/Lisbon",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function diaPorExtenso(d: Date): string {
  return d.toLocaleDateString("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function propostasDe(json: string | null | undefined): Proposta[] {
  if (!json) return [];
  try {
    const l = JSON.parse(json);
    return Array.isArray(l) ? (l as Proposta[]) : [];
  } catch {
    return [];
  }
}

/**
 * Como se trata o cliente.
 *
 * O exemplo que o dono deu dizia "senhor João". Aqui vai só o nome próprio, e
 * a razão é simples: a base guarda o nome e NÃO guarda o género. "Sr." num
 * nome que seja de uma senhora é uma falta de educação que uma máquina não tem
 * desculpa para cometer, e acontece à primeira Maria. Sem título não se erra,
 * e em português de Portugal "Boa tarde, João" continua a ser uma forma de
 * tratamento correcta de uma empresa para um cliente.
 *
 * A IMPLEMENTAÇÃO MUDOU-SE para `whatsapp-recolha`, ao lado da `saudacao` que
 * ela usa — 14-09-2026, quando a recolha passou a cumprimentar também. Duas
 * cópias da mesma regra de tratamento acabam sempre com o assistente a tratar
 * a mesma pessoa de duas maneiras. Continua a sair por aqui para quem já a
 * importava daqui.
 */
export { comoTratar };

/**
 * TODAS as novidades que este pedido tem para contar agora.
 *
 * Função pura. Não sabe se alguma delas já foi contada — isso é a chave única
 * na base que responde, e é lá que tem de ser respondido: dois crons a correr
 * ao mesmo tempo chegariam aqui os dois com a mesma lista.
 */
export function novidadesDoPedido(p: PedidoParaOAssistente, agora: Date): Novidade[] {
  const telefone = (p.contactPhone ?? "").trim();
  if (!telefone) return [];

  const nome = primeiroNome(p.contactName);
  const ola = comoTratar(p.contactName, agora);
  /*
   * O SERVIÇO EM PALAVRAS, COM O ARTIGO JÁ CERTO.
   *
   * Era `rotuloServico(...).toLowerCase()`, e o artigo ficava escrito à mão em
   * sete mensagens: «para a sua ${servico}». Três das dez categorias são
   * masculinas, e saía «para a sua esvaziamento de casa».
   *
   * Duas formas, porque são duas frases diferentes: `servico` já traz o «a
   * sua» ou o «o seu» lá dentro e vai para o cliente; `servicoNu` é o nome
   * despido, para o aviso interno à equipa, onde um possessivo não faz
   * sentido nenhum.
   */
  const servico = oSeuServico(p.serviceType);
  const servicoNu = servicoEmPalavras(p.serviceType);
  /*
   * POR CARGA, CADA VALOR DIZ-O — 30-09-2026. É a mesma mensagem que o caminho
   * imediato manda, e as duas têm de dizer a mesma coisa: ver
   * `notaDaCargaParaOCliente`.
   */
  const base = lerBase(p.baseDoPreco);
  const comUnidade = (v: number) => precoComBase(euros(v), base);
  // E pelo trabalho todo, os itens a mais pela tabela das peças (`avisoDosItens`; eram 32 € a 22-10-2026).
  const eANota = ` ${notaDoPrecoParaOCliente(base)}`;
  const novidades: Novidade[] = [];

  const acrescentar = (n: Omit<Novidade, "telefone" | "pedidoId" | "nome">) =>
    novidades.push({ ...n, telefone, pedidoId: p.id, nome });

  /*
   * NENHUMA PROPOSTA, E JÁ PASSARAM DOIS DIAS.
   *
   * Vai para a equipa, nunca para o cliente. Conta-se a partir da criação do
   * pedido e só enquanto ele estiver vivo — um pedido que ninguém quis há um
   * mês já não é uma notícia, é uma estatística.
   */
  const temPropostas = p.negociacoes.some((n) => propostasDe(n.propostasJson).length > 0);
  const temAcordo = p.negociacoes.some((n) => n.estado === "acordada");
  const criado = comoData(p.createdAt);
  if (!temPropostas && !temAcordo && criado) {
    const horas = (agora.getTime() - criado.getTime()) / 3600_000;
    if (horas >= HORAS_ATE_ESTRANHAR_O_SILENCIO) {
      acrescentar({
        especie: "sem_propostas",
        chave: `sem_propostas:${p.id}`,
        capacidade: "avisar",
        negociacaoId: null,
        quando: new Date(criado.getTime() + HORAS_ATE_ESTRANHAR_O_SILENCIO * 3600_000),
        texto:
          `Pedido #${p.id} (${servicoNu}) está há ${Math.floor(horas / 24)} dia(s) sem uma única ` +
          `proposta. ` +
          (p.negociacoes.length === 0
            ? "Não foi distribuído a nenhum profissional."
            : `Foi a ${p.negociacoes.length} profissional(ais) e nenhum respondeu.`) +
          ` Vale a pena rever o valor de partida ou alargar o raio.`,
      });
    }
  }

  for (const n of p.negociacoes) {
    const pro = n.profissionalNome || "o parceiro";
    const acordado = n.valorAcordado != null ? Number(n.valorAcordado) : null;
    const propostas = propostasDe(n.propostasJson);
    /*
     * O PREÇO DELE, com as taxas e a forma DESTA negociação — 29-09-2026.
     *
     * Ao cliente diz-se um número só, já com a taxa (`preco-do-cliente.ts`).
     * E fazia-se a conta com as taxas de origem e como se todos pagassem pela
     * plataforma: a quem escolheu dinheiro dizia-se o total de outro.
     */
    const taxas = taxasDaNegociacao(n);
    const forma = lerForma(n.formaDePagamento);
    // E o modelo dela: com IVA incluído desde o corte de 01-10-2026.
    const modelo = modeloDaNegociacao(n.criadaEm);
    // d10: um trabalho do modelo de 15-11 (o servidor diz — `noNovoModelo`) lê os textos novos.
    const novo = n.noNovoModelo === true;
    /*
     * d17 (13-11-2026): no modelo de 15-11, o total do pedido, do cartão e do
     * email — `totalAoClienteDaNegociacao`, pelo regime do parceiro — e quem
     * passa a fatura. Antes, a conta de sempre.
     */
    // d163: o que ainda se contrata segue a fatura de hoje (`agora`); o contratado, a data do contrato.
    const totalNovo = (valor: number) => totalDaVitoria(n, valor, novo, agora);
    // O preço dele, com a unidade quando é por carga.
    const dele = (valor: number) => comUnidade(precoDaVitoria(valor, taxas, modelo, totalNovo(valor)).aPagar);
    const totalDito = (valor: number, formaDaFrase: typeof forma) => {
      const t = totalNovo(valor);
      return t ? totalEmPalavrasDoNovoModelo(t, n, base) : totalEmPalavras(valor, modelo, taxas, formaDaFrase, base);
    };
    /*
     * E COMO E QUANDO PAGA — 29-09-2026. Dizia-se a toda a gente «Só paga
     * depois de o trabalho estar feito e confirmado», e a quem paga pela
     * plataforma chega uma referência logo a seguir a fechar. Ver
     * `pagamento-na-plataforma.ts`.
     */
    const comoPaga = promessaDaForma(forma, modelo, novo).whatsappAntesDeAceitar;
    // E a frase do total não supõe a forma: no modelo novo escolhe-se no pedido.
    const formaDita = novo ? "na_plataforma" : forma;

    // ── Há uma proposta do profissional à espera de resposta ───────────────
    if (n.estado === "aberta") {
      const pendente = [...propostas].reverse().find((pr) => pr.estado === "pendente");
      const criada = pendente ? comoData(pendente.criadaEm) : null;
      if (pendente && pendente.por === "profissional" && criada) {
        /*
         * A TERCEIRA CÓPIA DA MESMA REGRA — corrigida a 20-09-2026.
         *
         * Estava aqui `if (horas < 48)`, escrito à mão. A mesa do backoffice
         * tinha a sua versão, o motor tinha a dele, e este tinha a sua: três
         * respostas para «esta proposta ainda está viva?». No dia em que o
         * prazo foi removido, as duas primeiras acompanharam e esta não — o
         * assistente calava-se ao fim de 48 h sobre uma proposta que continuava
         * em cima da mesa, e era ao cliente que demora quatro dias a decidir
         * que ele deixava de falar. Exactamente quem mais precisava do aviso.
         *
         * Agora pergunta ao motor. Ver `AS_PROPOSTAS_EXPIRAM`.
         */
        if (!estaExpirada(pendente, agora)) {
          acrescentar({
            especie: "proposta_nova",
            chave: chaveDaProposta(n.id, propostas.length),
            /*
             * "propostas" e não "avisar", e a diferença importa.
             *
             * Esta mesma mensagem sai normalmente pelo caminho imediato, no
             * instante em que a proposta é gravada. O que a passagem faz é
             * apanhar as que esse caminho falhou. Se as duas não estivessem
             * debaixo do MESMO interruptor, desligar um deixava a outra a
             * falar — e o dono carregava em parar e via a mensagem sair na
             * mesma, dez minutos depois.
             */
            capacidade: "propostas",
            negociacaoId: n.id,
            quando: criada,
            texto:
              // d113 (25-11-2026): no tom do dia a dia — o serviço certo («a sua recolha de monos», «a sua mudança»), e uma pergunta no fim.
              `${ola} Chegou uma proposta de ${pro} para ${servico}: ` +
              `${dele(pendente.valor)}. ` +
              `${totalDito(pendente.valor, formaDita)} ` +
              `${ORCAMENTO_A_DISTANCIA}${eANota} ` +
              `${comoPaga} Serve-lhe, ou prefere propor outro valor${comIvaNaResposta(modelo)}?`,
          });
        }
      }
    }

    // ── O profissional aceitou o valor DELE. Falta a palavra do cliente ────
    if (n.estado === "aguarda_contratacao" && acordado != null) {
      acrescentar({
        especie: "pro_aceitou",
        chave: chaveDaAceitacao(n.id, acordado),
        // Mesma razão da proposta: o caminho imediato e a passagem têm de
        // obedecer ao mesmo botão.
        capacidade: "propostas",
        negociacaoId: n.id,
        quando: comoData(n.actualizadaEm) ?? agora,
        texto:
          `${ola} Boas notícias: ${pro} aceitou os ${dele(acordado)} que propôs para ` +
          `${servico}. ${totalDito(acordado, formaDita)} ` +
          `${ORCAMENTO_A_DISTANCIA}${eANota} ` +
          `${comoPaga} Falta só a sua palavra para ficar combinado.`,
      });
    }

    if (n.estado !== "acordada") continue;

    const execucao = comoData(n.execucaoEnviadaEm);
    const confirmado = comoData(n.confirmadoEm);
    const marcada = comoData(n.dataCombinada);
    const combinada = marcada ?? comoData(p.dataAgendada);

    // ── Ficou fechado ──────────────────────────────────────────────────────
    acrescentar({
      especie: "fechado",
      chave: chaveDoFecho(n.id),
      capacidade: "avisar",
      negociacaoId: n.id,
      quando: comoData(n.actualizadaEm) ?? agora,
      texto:
        `${ola} Está combinado com ${pro} para ${servico}` +
        (acordado != null
          ? forma === "dinheiro" && !novo
            ? `, por ${dele(acordado)}. ${totalEmPalavras(acordado, modelo, taxas, "dinheiro", base)}`
            : `, por ${dele(acordado)}, ${
                // Com IVA incluído, e de que é feito — 03-10-2026. Ver `desdobramentoDoIva`.
                totalNovo(acordado)
                  ? comoOIvaVaiNoTotal(totalNovo(acordado)!)
                  : modelo === "iva_incluido"
                    ? `IVA incluído (${desdobramentoDoIva(precoDoCliente(acordado, taxas, modelo))})`
                    : "sem IVA"
              }.${totalNovo(acordado) ? ` ${quemPassaAFatura(n, totalNovo(acordado)?.faturaUnica === true)}` : ""}${novo ? ` ${pagaAoContratado(n.dadosPorConfirmar === true, taxas.faturaUnica === true)}` : ""}`
          : `.${novo ? ` ${pagaAoContratado(n.dadosPorConfirmar === true, taxas.faturaUnica === true)}` : ""}`) +
        eANota +
        (combinada ? "" : " Se já tem dia pensado, diga-me qual que eu deixo marcado."),
    });

    // ── O dia ficou marcado ────────────────────────────────────────────────
    if (marcada) {
      acrescentar({
        especie: "dia_marcado",
        chave: `agenda:${n.id}:${marcada.toISOString()}`,
        capacidade: "acompanhar",
        negociacaoId: n.id,
        quando: comoData(n.actualizadaEm) ?? agora,
        texto:
          // «A sua X ficou marcada» prendia o artigo E o particípio ao
          // feminino. «Está marcado» não concorda com nada.
          `${ola} Está marcado: ${diaPorExtenso(marcada)}, às ${horaEmLisboa(marcada)}, ` +
          `com ${pro}, para ${servico}. Se precisar de mudar alguma coisa, diga-me.`,
      });
    }

    // ── A véspera ──────────────────────────────────────────────────────────
    /*
     * d186 (01-12-2026): com dia E hora marcados pelo parceiro, quem lembra é o
     * lembrete do dia (d159, `lembrete-do-dia-ao-cliente.ts`, com a janela de
     * chegada) — a véspera daqui era a segunda mensagem do mesmo lembrete (o
     * #697 levou as duas). Fica só para o dia sem hora (o do pedido), que a
     * d159 não lembra.
     */
    const aD159Lembra = marcada != null && janelaDeChegada(marcada) != null;
    if (combinada && !execucao && !aD159Lembra) {
      const amanha = new Date(agora.getTime() + 86_400_000);
      if (diaEmLisboa(combinada) === diaEmLisboa(amanha)) {
        acrescentar({
          especie: "vespera",
          chave: `vespera:${n.id}:${diaEmLisboa(combinada)}`,
          capacidade: "acompanhar",
          negociacaoId: n.id,
          quando: agora,
          texto:
            `${ola} É só para lembrar que amanhã, às ${horaEmLisboa(combinada)}, ${pro} vai ter ` +
            `consigo para ${servico}. Se houver alguma coisa a mudar, é hoje que dá jeito saber.`,
        });
      }
    }

    // ── O trabalho foi dado por feito ──────────────────────────────────────
    // Só com fotografias (26-10-2026): sem elas não há fotografias a anunciar
    // nem prazo a correr — um colega da CLYON confirma com o cliente.
    if (execucao && !confirmado && prazoCorre(n)) {
      acrescentar({
        especie: "trabalho_feito",
        chave: `execucao:${n.id}`,
        capacidade: "acompanhar",
        negociacaoId: n.id,
        quando: execucao,
        texto:
          // «deu a sua X por feita»: artigo e particípio, os dois presos ao
          // feminino. É também como o ecrã do site o diz ao cliente.
          `${ola} ${pro} diz que está feito. ` +
          `Diga-me se ficou tudo bem, para eu poder fechar o pedido. ` +
          // Os «sete dias» estavam escritos à mão, ao lado de uma constante
          // que os pode mudar sem esta frase dar por isso.
          prazoAutomaticoPorExtenso(DIAS_ATE_LIBERTAR_SOZINHO),
      });
    }

    // ── O agradecimento, e a avaliação no dia seguinte ─────────────────────
    /*
     * d186 (01-12-2026), o #666: «Está tudo fechado» saiu na véspera do dia
     * marcado. O `confirmadoEm` só existe depois do «Está feito» (o UPDATE
     * exige `execucaoEnviadaEm`) — o parceiro deu-o por feito antes do dia, e
     * o agradecimento seguia. Agora só depois do dia marcado ter chegado, e no
     * passado («tratou»): o trabalho já está feito.
     */
    const oDiaJaChegou = !combinada || diaEmLisboa(combinada) <= diaEmLisboa(agora);
    if (confirmado && execucao && oDiaJaChegou) {
      acrescentar({
        especie: "agradecimento",
        chave: `obrigado:${n.id}`,
        capacidade: "agradecer",
        negociacaoId: n.id,
        quando: confirmado,
        texto:
          `${ola} Está tudo fechado. Obrigada por ter usado a CLYON para ${servico}: ${pro} tratou do trabalho, ` +
          `e por aqui ficamos para o que precisar.`,
      });

      /*
       * O AGRADECIMENTO NÃO PEDE NADA — por isso a avaliação vem à parte, e um
       * dia depois. Juntar "e avalie-nos" ao obrigado transforma um gesto numa
       * cobrança, e é a diferença entre uma empresa que agradece e uma que
       * cobra um favor por ter feito o trabalho que lhe pagaram.
       */
      const passouUmDia = agora.getTime() - confirmado.getTime() >= 86_400_000;
      /*
       * d186: SÓ DEPOIS DE PAGO — as avaliações públicas só contam de trabalhos
       * pagos (d10.3), e pedir a quem ainda não pagou é pedir antes do fim. E
       * nunca no dia do agradecimento (o #658 levou-a antes dele, o #663 no
       * mesmo dia): isso decide-se ao enviar, pelo dia em que o agradecimento
       * saiu (`correrOAssistente`).
       */
      const pago = Boolean(comoData(n.pagoEm) || comoData(n.clienteDisseQuePagouEm) || comoData(n.pagamentoDeclaradoEm));
      if (passouUmDia && pago && !comoData(n.avaliadoEm)) {
        acrescentar({
          especie: "avaliacao",
          chave: `avaliacao:${n.id}`,
          capacidade: "agradecer",
          negociacaoId: n.id,
          quando: new Date(confirmado.getTime() + 86_400_000),
          texto:
            `${ola} Uma última coisa e não volto a incomodar: como é que correu o trabalho de ${pro}? ` +
            `Duas linhas suas ajudam quem vier a seguir a escolher bem.`,
        });
      }
    }
  }

  return novidades;
}

/**
 * O AGRADECIMENTO DESTE TRABALHO JÁ SAIU, NUM DIA ANTES DE HOJE (Lisboa)? —
 * d186. A avaliação só vem depois dele, e nunca no mesmo dia. Na dúvida (a
 * base falhou), não: a avaliação espera.
 */
async function oAgradecimentoSaiuAntesDeHoje(negociacaoId: number | null, agora: Date): Promise<boolean> {
  if (negociacaoId == null) return false;
  try {
    const { getPool } = await import("./db");
    const pool = await getPool();
    if (!pool) return false;
    const [rows] = (await pool.execute(
      "SELECT enviadoEm FROM assistenteAvisos WHERE chave = ? AND texto IS NOT NULL LIMIT 1",
      [`obrigado:${negociacaoId}`],
    )) as [Array<{ enviadoEm: Date | string | null }>, unknown];
    const { instanteDaBase } = await import("./hora-de-lisboa");
    const em = instanteDaBase(rows[0]?.enviadoEm ?? null);
    return em != null && diaEmLisboa(em) < diaEmLisboa(agora);
  } catch {
    return false;
  }
}

/** Ainda é novidade, ou já é história? */
export function aindaENovidade(n: Novidade, agora: Date): boolean {
  const dias = (agora.getTime() - n.quando.getTime()) / 86_400_000;
  return dias >= 0 && dias <= DIAS_DE_NOVIDADE;
}

/**
 * A ÚNICA novidade que este pedido conta ao CLIENTE nesta passagem, mais o que
 * houver para a equipa.
 *
 * As duas não competem: são canais diferentes, e calar um alerta interno
 * porque houve uma proposta seria perder exactamente a informação de que a
 * equipa precisa.
 */
const temEmail = (e: string | null | undefined) => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

export function novidadeAContar(
  p: PedidoParaOAssistente,
  agora: Date,
  podeFazer: (c: Capacidade) => boolean,
): Novidade[] {
  const frescas = novidadesDoPedido(p, agora)
    .filter((n) => aindaENovidade(n, agora))
    .filter((n) => podeFazer(n.capacidade))
    /*
     * d102 (e), 24-11-2026 — SEM DUPLICAR O QUE OUTRA ROTINA JÁ DIZ:
     *   · «Está marcado» (acompanhar) não sai com o «Avisar o cliente da data»
     *     ligado — esse já diz o dia, pela mudança que o grava;
     *   · «X diz que está feito» e o pedido de avaliação não saem pelo WhatsApp a
     *     quem tem email: o email da confirmação e o da avaliação já lhe chegam.
     */
    .filter((n) => !(n.especie === "dia_marcado" && podeFazer("avisar_data")))
    .filter((n) => !((n.especie === "trabalho_feito" || n.especie === "avaliacao") && temEmail(p.contactEmail)));

  const daEquipa = frescas.filter((n) => eParaAEquipa(n.especie));
  const doCliente = frescas
    .filter((n) => !eParaAEquipa(n.especie))
    .sort((a, b) => PRECEDENCIA.indexOf(a.especie) - PRECEDENCIA.indexOf(b.especie));

  /*
   * A LISTA VEM INTEIRA, ORDENADA. Quem manda uma de cada vez é quem envia.
   *
   * Cortava-se aqui, em `.slice(0, 1)`, e isso escondia uma novidade para
   * sempre: com DUAS propostas na mesa, a lista traz duas, o corte ficava com
   * a primeira, e ela já tinha sido contada. A passagem seguinte fazia a mesma
   * ordenação, escolhia a mesma primeira, voltava a ver que já tinha sido
   * contada — e a segunda proposta nunca era anunciada por ninguém. Não é um
   * atraso: é uma mensagem que não existe.
   *
   * O limite de uma por passagem continua a valer, e continua a ser preciso;
   * mas quem o aplica tem de ser quem sabe se a mensagem chegou mesmo a sair.
   */
  return [...daEquipa, ...doCliente];
}

/**
 * O texto do lembrete — e ele MUDA a cada toque.
 *
 * Repetir a mesma frase palavra por palavra é o que faz uma pessoa perceber
 * que está a falar com uma máquina, e é também o que a faz bloquear o número.
 * O primeiro toque relembra, o segundo abre a porta de saída, o terceiro
 * despede-se. Um assistente que sabe despedir-se é um assistente a que se
 * volta.
 */
export function textoDoLembrete(
  especie: EspecieDeAviso,
  nome: string,
  toque: number,
  agora: Date,
): string | null {
  const tratamento = nome ? `${nome}, ` : "";

  if (especie === "proposta_nova" || especie === "pro_aceitou") {
    if (toque === 0) {
      return (
        `${tratamento}a proposta que lhe mandei continua à espera de si. Diga-me se lhe serve, ` +
        `ou que valor lhe faria sentido, que eu falo com o parceiro.`
      );
    }
    if (toque === 1) {
      return (
        `${tratamento}ainda sobre o seu pedido. Se entretanto já resolveu ou mudou de ideias, ` +
        `diga-me também, que eu arrumo isto e não lhe volto a escrever.`
      );
    }
    return (
      `${tratamento}fico por aqui para não estar a incomodar. Se quiser retomar, é só ` +
      `escrever-me e eu volto a pôr o pedido de pé.`
    );
  }

  if (especie === "trabalho_feito") {
    if (toque === 0) {
      return (
        `${tratamento}só falta a sua confirmação de que o trabalho ficou bem feito. ` +
        `Se houver alguma coisa menos boa, é agora que dá para resolver.`
      );
    }
    /*
     * «E O PROFISSIONAL RECEBE» — NÃO É O PRAZO QUE O PAGA.
     *
     * Dizia-se ao cliente que, ficando calado, o profissional era pago. O que
     * o prazo faz é escrever uma data em `confirmadoEm` e mandar um email: em
     * dinheiro, quem deve o valor ao profissional continua a ser o cliente; e
     * pela plataforma, a CLYON só entrega o que o cliente pagou.
     *
     * Vem agora do sítio onde o prazo está escrito e testado, com os dias a
     * sério em vez de «dentro de poucos dias», e a falar do trabalho e não do
     * dinheiro — é a mesma frase para as duas formas de pagar.
     */
    return (
      `${tratamento}${prazoAutomaticoPorExtenso(DIAS_ATE_LIBERTAR_SOZINHO)}`
    );
  }

  if (especie === "recolha_parada") {
    if (toque === 0) {
      return (
        `${saudacao(agora)}. Ficámos a meio do seu pedido e não quero deixar isto pendurado. ` +
        `Quando puder, continue de onde parámos que eu trato do resto.`
      );
    }
    return (
      `Se entretanto já não precisa, não se preocupe em responder. Guardo o que já me disse ` +
      `durante uns dias, caso queira voltar.`
    );
  }

  return null;
}

/* ────────────────────────────────────────────────────────────────────────────
 * A PASSAGEM — a metade suja, que lê a base e fala.
 * ──────────────────────────────────────────────────────────────────────────── */

export type ResumoDaPassagem = {
  /** Correu mesmo, ou o interruptor geral estava em baixo? */
  correu: boolean;
  novidades: number;
  lembretes: number;
  fechados: number;
  entregues: number;
  alertas: number;
  /** O que se passou, em palavras, para o registo e para o painel. */
  linhas: string[];
};

/**
 * O MODELO DE 15-11-2026 EM CADA NEGOCIAÇÃO — d10. As frases do dinheiro de um
 * trabalho dependem dele, e quem o sabe é o servidor (`segueONovoModelo`: um
 * pagamento à CLYON antes da data, um trabalho já fechado, ou um Trabalho CLYON
 * ficam no antigo). Antes da data não vai à base. Se a leitura falhar, vale a
 * data — um pedido novo nasce no modelo de hoje.
 */
export async function marcarONovoModelo(pedidos: PedidoParaOAssistente[], agora: Date): Promise<void> {
  const { novoModeloEmVigor } = await import("./novo-modelo");
  if (!novoModeloEmVigor(agora)) return;
  const { segueONovoModelo } = await import("./novo-modelo-no-servidor");
  await Promise.all(
    pedidos.flatMap((p) =>
      p.negociacoes.map(async (n) => {
        n.noNovoModelo = await segueONovoModelo(n, agora).catch(() => true);
      }),
    ),
  );
  // d5 (21-11): os dados de pagamento por confirmar não se mandam procurar no pedido.
  const { negociacoesComDadosPorConfirmar } = await import("./dados-de-pagamento-por-confirmar-na-base");
  const ids = pedidos.flatMap((p) => p.negociacoes.filter((n) => n.estado === "acordada" && n.noNovoModelo === true).map((n) => Number(n.id)));
  const porConfirmar = await negociacoesComDadosPorConfirmar(ids).catch(() => new Map<number, unknown>());
  for (const p of pedidos) {
    for (const n of p.negociacoes) n.dadosPorConfirmar = porConfirmar.has(Number(n.id));
  }
}

/**
 * Uma passagem do assistente. Chamada pelo cron e pelo botão do painel.
 *
 * NÃO LANÇA. Um cron que rebenta a meio deixa metade dos clientes avisados e
 * metade não, e na passagem seguinte não há como saber onde ficou. Cada
 * mensagem é independente das outras, e um erro numa não pode calar as
 * restantes.
 */
export async function correrOAssistente(agora: Date = new Date()): Promise<ResumoDaPassagem> {
  const resumo: ResumoDaPassagem = {
    correu: false,
    novidades: 0,
    lembretes: 0,
    fechados: 0,
    entregues: 0,
    alertas: 0,
    linhas: [],
  };

  const db = await import("@/lib/db");
  const { enviarTextoWhatsApp, enviarAvisoWhatsApp } = await import("@/lib/whatsapp-cloud");

  if (!(await db.whatsappLigado())) {
    resumo.linhas.push("O WhatsApp está desligado. Nada a fazer.");
    return resumo;
  }
  resumo.correu = true;

  const interruptores = await db.interruptoresDoAssistente();
  const podeFazer = (c: Capacidade) => interruptores[c] === true;

  // Quem respondeu deixou de precisar de lembrete. Primeiro isto, sempre:
  // insistir com quem já respondeu é o erro que mais depressa custa o número.
  resumo.fechados += await db.fecharAvisosComResposta().catch(() => 0);

  /*
   * ── OS AVISOS DE PEDIDO NOVO AOS PROFISSIONAIS ──────────────────────────
   *
   * "sempre que publicarmos um pedido / enviar aos profissionais o assistente
   *  enviar mensagens no wpp para os pro" — 20-09-2026.
   *
   * PRIMEIRO DE TUDO, a seguir a fechar os que já responderam, e por uma razão
   * de relógio: um pedido novo tem um profissional do outro lado a querer
   * saber dele, e quem responde primeiro leva o trabalho. Ficar atrás da
   * derivação de trezentos pedidos era pôr o aviso mais urgente que há no fim
   * da fila.
   *
   * E É AQUI QUE ESTÁ O TRAVÃO. A distribuição não envia — enfileira — porque
   * oito primeiros contactos do mesmo número no mesmo segundo são o padrão que
   * faz a Meta banir um número, e um número banido cala a plataforma inteira.
   * O tecto por passagem é o espaçamento: uma mão-cheia de dez em dez minutos,
   * o que espalha os oito profissionais de um pedido por vinte minutos.
   *
   * O INTERRUPTOR É LIDO OUTRA VEZ AQUI, e não só ao enfileirar. Entre as duas
   * coisas passaram minutos, e se o dono carregou em desligar nesse intervalo
   * é porque quer que pare AGORA — um botão que só vale para o que ainda não
   * foi pensado não é um botão. As linhas ficam e saem quando ele voltar a
   * ligar, ou morrem às 24 horas, o que vier primeiro.
   *
   * E RESPEITA A HORA, como tudo o que fala com gente. Um pedido que entra às
   * 23h espera pelas 9h — o profissional perde a madrugada de vantagem e
   * ganha não ser acordado, que é a troca que qualquer um faria.
   */
  await db.limparAvisosAoProfissionalVencidos().catch(() => 0);
  if (podeFazer("avisar_profissional") && horaDeFalar(agora)) {
    const porSair = await db.avisosAoProfissionalPorSair(AVISOS_AO_PROFISSIONAL_POR_PASSAGEM);
    for (const aviso of porSair) {
      /*
       * ⚠️ `enviarAvisoWhatsApp`, e NÃO `enviarTextoWhatsApp` — 29-09-2026.
       *
       * *«Os pros que activaram não recebem nada.»* A porta do cérebro
       * recusa as conversas entregues a uma pessoa, e a ponte entrega uma
       * conversa sempre que alguém da CLYON escreve à mão a esse número — o
       * que acontece com os profissionais todos os dias. Os avisos morriam
       * todos à porta, arquivados «não saiu» à primeira.
       *
       * O aviso tem porta própria: WhatsApp ligado e número não bloqueado. A
       * vontade dele já foi vista na fila (`whatsappAvisos = 1`), e «parar»
       * continua a desligá-la. Um `false` aqui é mesmo «não se pode» — e não
       * se repete de dez em dez minutos: fecha-se já.
       */
      const saiu = await enviarAvisoWhatsApp(aviso.telefone, aviso.texto).catch(() => false);
      await db.fecharAvisoAoProfissional(aviso.id, saiu ? null : "nao saiu");
      if (saiu) {
        resumo.novidades++;
        resumo.linhas.push(`Avisado do pedido #${aviso.pedidoId}: ${aviso.telefone}.`);
      }
    }
  }

  /*
   * ── O TRABALHO DO DIA ──────────────────────────────────────────────────
   *
   * O lembrete da manhã (29-09) passou para `avisos-do-dia-do-trabalho.ts`
   * (d149, 29-11-2026): 2 h antes de cada trabalho com dia e hora, o
   * «Já está feito?» depois da hora e a equipa no dia seguinte — corre na
   * passagem do assistente (`/api/cron/assistente`), ao lado da d138.
   */

  /*
   * ── O DIA DO TRABALHO MUDOU — avisar o cliente e o profissional ─────────
   *
   * *«Sim, avise o cliente pelo WhatsApp.»* e *«Avise também o profissional
   * quando a data mudar.»* — 01-10-2026. Cada mudança de data (arrasto na
   * agenda, ficha do backoffice, painel do profissional) deixa uma volta em
   * `avisosDeDataAoCliente`; aqui sai UMA mensagem a cada lado por trabalho, e
   * só quando a data está quieta há `MINUTOS_PARA_ASSENTAR` minutos. Ver
   * `aviso-de-data-ao-cliente.ts` e `aviso-de-data-ao-profissional.ts`.
   *
   * CADA LADO COM O SEU INTERRUPTOR: «Avisar o cliente da data» e «Avisar o
   * profissional» — desligar um não cala o outro. A volta lê-se mesmo com os
   * dois em baixo, e fecha-se como «desligado»: uma volta que ficasse aberta
   * saía no dia em que alguém voltasse a ligar, a contar uma mudança de há uma
   * semana como se fosse de agora.
   *
   * ANTES de «com tudo em baixo» e não depois, pela mesma razão.
   *
   * `enviarAvisoWhatsApp`, como os outros avisos: é uma notícia, não uma
   * conversa. Uma conversa entregue a uma pessoa da CLYON não pode calar o
   * «o seu trabalho passou para sexta». Valem o WhatsApp ligado e o número não
   * estar bloqueado. Do lado do profissional NÃO conta o sim dele no painel
   * (`whatsappAvisos`): o dono escolheu que este chega a todos — ver
   * `aviso-de-data-ao-profissional.ts`.
   *
   * RESPEITA A HORA, como tudo o que fala com gente: das 9 h às 20 h, para os
   * dois. Uma mudança às 23 h sai às 9 h; se nessa altura o dia novo já tiver
   * passado, já não é aviso.
   */
  if (horaDeFalar(agora)) {
    const {
      AVISOS_DE_DATA_POR_PASSAGEM,
      MINUTOS_PARA_ASSENTAR,
      decidirAvisoDeData,
      textoDoAvisoDeData,
    } = await import("@/lib/aviso-de-data-ao-cliente");
    const { textoDoAvisoDeDataAoProfissional } = await import("@/lib/aviso-de-data-ao-profissional");
    const { telemovelParaWhatsApp } = await import("@/lib/whatsapp-cloud");
    const porSair = await db
      .avisosDeDataPorSair(MINUTOS_PARA_ASSENTAR, AVISOS_DE_DATA_POR_PASSAGEM)
      .catch(() => []);
    for (const a of porSair) {
      /*
       * Só telemóveis, como em todo o primeiro contacto: um fixo sem
       * indicativo chegava a outra pessoa qualquer, com o nome do cliente e o
       * dia em que a casa dele fica vazia.
       */

      // ── O cliente ──
      let porqueNaoSaiu: string | null;
      const paraOCliente = decidirAvisoDeData(a, agora);
      const telefoneDoCliente = telemovelParaWhatsApp(a.telefoneDoCliente);
      /*
       * d186 (01-12-2026): ao cliente, nunca ao domingo — salvo se o dia novo
       * for hoje. A volta fica aberta e sai na segunda às 9h (o parceiro, nessa
       * volta, também espera: as duas fecham juntas).
       */
      const domingoSemSer = !horaDeFalarAoCliente(agora) && !(a.dataCombinada && diaEmLisboa(new Date(a.dataCombinada)) === diaEmLisboa(agora));
      if (domingoSemSer && podeFazer("avisar_data") && paraOCliente.avisar && telefoneDoCliente && a.dataCombinada) continue;
      if (!podeFazer("avisar_data")) porqueNaoSaiu = "desligado";
      else if (!paraOCliente.avisar) porqueNaoSaiu = paraOCliente.porque;
      else if (!telefoneDoCliente || !a.dataCombinada) porqueNaoSaiu = "sem telemovel";
      else {
        const texto = textoDoAvisoDeData(
          {
            pedidoId: a.pedidoId,
            cliente: a.cliente,
            servico: a.servico,
            antes: a.conhecida,
            depois: a.dataCombinada,
          },
          agora,
        );
        // d102 (e): nunca a quem está em «não contactar» (cancelou e ouviu «não voltaremos a contactá-lo»).
        const { eParaNaoContactar } = await import("./nao-contactar");
        const naoContactar = await eParaNaoContactar(telefoneDoCliente).catch(() => true);
        const saiu = naoContactar ? false : await enviarAvisoWhatsApp(telefoneDoCliente, texto).catch(() => false);
        porqueNaoSaiu = saiu ? null : naoContactar ? "nao contactar" : "nao saiu";
        if (saiu) {
          resumo.novidades++;
          resumo.linhas.push(`Cliente avisado da data nova do pedido #${a.pedidoId}.`);
        }
      }

      // ── O profissional — só do que a CLYON lhe mudou ──
      let porqueNaoSaiuAoPro: string | null;
      const paraOPro = decidirAvisoDeData({ ...a, conhecida: a.proSabe }, agora);
      const telefoneDoPro = telemovelParaWhatsApp(a.telefoneDoProfissional);
      if (!a.proPrecisaDeAviso) porqueNaoSaiuAoPro = "foi ele";
      else if (!podeFazer("avisar_profissional")) porqueNaoSaiuAoPro = "desligado";
      else if (!paraOPro.avisar) porqueNaoSaiuAoPro = paraOPro.porque;
      else if (!telefoneDoPro || !a.dataCombinada) porqueNaoSaiuAoPro = "sem telemovel";
      else {
        const texto = textoDoAvisoDeDataAoProfissional(
          {
            pedidoId: a.pedidoId,
            profissional: a.profissional,
            servico: a.servico,
            localidade: a.localidade,
            antes: a.proSabe,
            depois: a.dataCombinada,
            clienteJaSabe: porqueNaoSaiu === null,
          },
          agora,
        );
        const saiu = await enviarAvisoWhatsApp(telefoneDoPro, texto).catch(() => false);
        porqueNaoSaiuAoPro = saiu ? null : "nao saiu";
        if (saiu) {
          resumo.novidades++;
          resumo.linhas.push(`Profissional avisado da data nova do pedido #${a.pedidoId}.`);
        }
      }

      await db.fecharAvisoDeData(a.negociacaoId, a.versao, porqueNaoSaiu, porqueNaoSaiuAoPro);
    }
  }

  /*
   * COM TUDO EM BAIXO, NÃO SE LÊ A BASE À TOA.
   *
   * A derivação custa duas consultas e trezentos pedidos, de dez em dez
   * minutos, para sempre. Se nenhuma das capacidades que precisa dela estiver
   * ligada, esse trabalho não serve para nada — e um cron que gasta ligações
   * de um pool de cinco para não fazer nada é a mesma doença de que este
   * painel acabou de sair.
   *
   * A limpeza e o fecho dos que já responderam continuam a correr: esses são
   * baratos, e o caminho imediato das propostas cria avisos mesmo com a
   * passagem toda em silêncio.
   */
  const precisaDosPedidos =
    podeFazer("propostas") ||
    podeFazer("avisar") ||
    podeFazer("acompanhar") ||
    podeFazer("agradecer") ||
    podeFazer("insistir");
  if (!precisaDosPedidos) {
    await db.limparAvisosVelhos().catch(() => 0);
    resumo.linhas.push("Nada ligado. Só se arrumou o que já estava respondido.");
    return resumo;
  }

  /*
   * «NÃO HÁ PEDIDOS» E «NÃO CONSEGUI LER» NÃO SÃO A MESMA COISA.
   *
   * Um `.catch(() => [])` sozinho apagava a diferença — e havia uma decisão
   * importante do outro lado: a semeadura. Com a leitura falhada, a semeadura
   * selava ZERO situações e punha a marca à mesma; dez minutos depois a base
   * respondia, a marca já estava posta, e uma semana inteira de novidades
   * acumuladas ia parar aos clientes de uma vez.
   */
  let leuOsPedidos = true;
  const pedidos = await db.pedidosParaOAssistente(PEDIDOS_POR_PASSAGEM).catch(() => {
    leuOsPedidos = false;
    return [];
  });
  if (pedidos.length >= PEDIDOS_POR_PASSAGEM) {
    // Um tecto que não se anuncia lê-se como "estava tudo visto".
    console.warn(
      `[assistente] a passagem bateu no tecto de ${PEDIDOS_POR_PASSAGEM} pedidos - os mais antigos ficaram de fora`,
    );
    resumo.linhas.push(`Atenção: só foram vistos os ${PEDIDOS_POR_PASSAGEM} pedidos mais recentes.`);
  }
  await marcarONovoModelo(pedidos, (await import("./relogio-do-modelo")).agoraDoModelo());

  /*
   * O MAPA DE TUDO O QUE AINDA FAZ SENTIDO.
   *
   * A mesma derivação serve duas coisas: decidir o que contar de novo, e
   * decidir o que já não vale a pena lembrar. Um aviso cuja chave desapareceu
   * daqui é um aviso sobre um estado que mudou — o cliente aceitou pelo site,
   * o profissional desistiu — e insistir nele era falar de um assunto morto.
   */
  const vivas = new Map<string, Novidade>();
  /*
   * E A LISTA DOS PEDIDOS QUE CHEGÁMOS MESMO A OLHAR.
   *
   * Sem ela, "a chave desapareceu do mapa" querria dizer duas coisas: o estado
   * mudou, OU o pedido ficou de fora da janela lida — porque é antigo, porque
   * foi cancelado, ou porque bateu no tecto desta passagem. Tratar as duas da
   * mesma maneira dava por resolvido um aviso que continuava à espera de
   * resposta, e o cliente deixava de levar os lembretes que lhe eram devidos
   * sem que nada o dissesse.
   */
  const pedidosVistos = new Set<number>();
  for (const p of pedidos) {
    pedidosVistos.add(p.id);
    for (const n of novidadesDoPedido(p, agora)) vivas.set(n.chave, n);
  }

  /*
   * ── 0. A SEMEADURA, uma vez na vida ───────────────────────────────────────
   *
   * Na primeira passagem, tudo o que está na base é — à letra da derivação —
   * uma novidade por contar: meses de propostas por responder, negócios
   * fechados e trabalhos por confirmar. Mandá-las seria estrear o assistente
   * com uma rajada sobre coisas que os clientes já sabem há semanas.
   *
   * Marca-se tudo como já sabido e não se manda nada. A partir daqui ele só
   * fala do que acontecer depois de ter chegado.
   */
  if (await db.faltaSemearOAssistente().catch(() => false)) {
    /*
     * SEM TER LIDO OS PEDIDOS, NÃO SE SEMEIA NADA — e, sobretudo, não se
     * marca. Selar o nada e dizer que está feito é a única maneira de esta
     * protecção se virar contra si própria.
     */
    if (!leuOsPedidos) {
      resumo.linhas.push("Não consegui ler os pedidos. A instalação fica para a próxima passagem.");
      return resumo;
    }

    /*
     * As recolhas a meio vêm de outra tabela e também têm de ser seladas: sem
     * isto, o dia em que alguém ligasse o "insistir" era o dia em que toda a
     * gente que tinha deixado um pedido a meio recebia uma mensagem.
     */
    const recolhas = await db.listarRecolhasWhatsAppEmCurso().catch(() => []);
    const marcadas = await db
      .semearAvisosDoAssistente([
        ...[...vivas.entries()].map(([chave, n]) => ({
          chave,
          especie: n.especie,
          telefone: n.telefone,
          pedidoId: n.pedidoId,
          negociacaoId: n.negociacaoId,
        })),
        ...recolhas.map((r) => ({
          chave: chaveDaRecolha(r.telefone, r.actualizadoEm),
          especie: "recolha_parada",
          telefone: r.telefone,
          pedidoId: null,
          negociacaoId: null,
        })),
      ])
      // `null` é "não correu", e é diferente de "correu e não havia nada".
      .catch(() => null);

    if (marcadas == null) {
      resumo.linhas.push("A instalação falhou a meio. Nada foi marcado, e tenta outra vez.");
      return resumo;
    }

    // A marca só depois do trabalho feito. Ver o porquê em db.ts.
    await db.marcarAssistenteComoSemeado().catch(() => {});
    resumo.linhas.push(
      `Primeira passagem: ${marcadas} situação(ões) marcadas como já sabidas. Não saiu mensagem nenhuma.`,
    );
    return resumo;
  }

  // ── 1. Contar as novidades ──────────────────────────────────────────────
  for (const p of pedidos) {
    /*
     * UMA MENSAGEM AO CLIENTE POR PEDIDO E POR PASSAGEM — contada AQUI, e não
     * na lista.
     *
     * O corte estava a ser feito na lista, com um `.slice(0, 1)`. Com duas
     * propostas na mesa isso escondia a segunda para sempre: a lista trazia as
     * duas, o corte ficava com a primeira, e a primeira já tinha sido contada.
     * A passagem seguinte fazia a mesma ordenação, escolhia a mesma primeira,
     * voltava a ver que já estava contada — e a segunda nunca era anunciada.
     * Não era um atraso; era uma mensagem que não existia.
     *
     * Contar aqui, depois de a mensagem SAIR, resolve as duas coisas: o
     * cliente continua a receber uma de cada vez, e nada fica esquecido.
     */
    let jaFalouComEle = false;
    for (const n of novidadeAContar(p, agora, podeFazer)) {
      /*
       * d114 (25-11-2026): a proposta nova e o «o parceiro aceitou» já não saem
       * daqui um a um — diz-os a rotina das propostas, numa mensagem curta por
       * dia (`envio-das-propostas-ao-cliente.ts`). Ficam por contar aqui.
       */
      if (A_ROTINA_DIZ_AS_PROPOSTAS && (n.especie === "proposta_nova" || n.especie === "pro_aceitou")) continue;
      if (!eParaAEquipa(n.especie)) {
        if (jaFalouComEle) break;
        // d186: ao cliente, das 9h às 20h e nunca ao domingo.
        if (!horaDeFalarAoCliente(agora)) continue;
      }

      /*
       * d102 (e): ao cliente, como todas as rotinas — nunca a quem está em «não
       * contactar», nem no dia em que já lhe saiu outra mensagem automática.
       */
      if (!eParaAEquipa(n.especie)) {
        const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
        if (await jaSaiuHojeUmaMensagemAutomatica({ telefone: n.telefone }, agora).catch(() => true)) continue;
      }

      /*
       * d186: a avaliação nunca no dia do agradecimento, nem antes dele — o
       * agradecimento tem de ter SAÍDO num dia anterior (o #658 levou a
       * avaliação antes do agradecimento; o #663 as duas no mesmo dia).
       */
      /*
       * d223 (05-12-2026): o pedido de avaliação passou a ser de
       * `avaliacao-pelo-whatsapp-na-base.ts` — para todos os trabalhos feitos
       * (Trabalhos CLYON, valor único, com email ou sem ele), sem esperar pelo
       * «pago», com a resposta gravada. Este já não sai.
       */
      if (n.especie === "avaliacao") continue;

      const { id } = await db.reservarAvisoDoAssistente({
        chave: n.chave,
        especie: n.especie,
        telefone: n.telefone,
        pedidoId: n.pedidoId,
        negociacaoId: n.negociacaoId,
      });
      if (!id) continue; // já tinha sido contado

      if (eParaAEquipa(n.especie)) {
        await db.guardarTextoDoAviso(id, n.texto);
        await db.fecharAvisoDoAssistente(id, "informado");
        await db.registarSemFalhar({
          acontecimento: "assistente_alerta",
          pedidoId: n.pedidoId,
          autorTipo: "assistente",
          autorNome: "assistente automático",
          resumo: n.texto,
        });
        resumo.alertas++;
        resumo.linhas.push(`Alerta à equipa sobre o pedido #${n.pedidoId}.`);
        continue;
      }

      const saiu = await enviarTextoWhatsApp(n.telefone, n.texto).catch(() => false);
      if (!saiu) {
        /*
         * Não saiu — a conversa está entregue a uma pessoa, o número está
         * bloqueado, ou o canal falhou. Liberta-se a chave: guardá-la fazia
         * desta novidade uma que nunca mais seria contada, e o cliente ficava
         * sem saber da proposta dele para sempre.
         */
        await db.libertarAvisoDoAssistente(id);
        continue;
      }
      await db.guardarTextoDoAviso(id, n.texto);
      /*
       * UMA NOTÍCIA FECHA-SE AO SAIR; UMA PERGUNTA FICA ABERTA.
       *
       * Só as que esperam resposta entram na lista dos lembretes. Sem esta
       * linha, um agradecimento ficava para sempre por responder e, três dias
       * depois, a conversa era entregue a uma pessoa por o cliente não ter
       * agradecido de volta.
       */
      if (!esperaResposta(n.especie)) await db.fecharAvisoDoAssistente(id, "informado");
      jaFalouComEle = true;
      resumo.novidades++;
      resumo.linhas.push(`${n.especie} no pedido #${n.pedidoId}.`);
    }
  }

  // ── 2. Insistir com quem não respondeu ──────────────────────────────────
  const abertos = await db.avisosPorFechar().catch(() => []);

  /*
   * UMA PESSOA, UMA MENSAGEM POR PASSAGEM — 15-09-2026.
   *
   * "Assistente disparou mensagens repetidas." A FERNANDA recebeu TRÊS vezes,
   * às 15:41, a mesma frase: «a proposta que lhe mandei continua à espera de
   * si». Palavra por palavra, três balões seguidos.
   *
   * A causa é este ciclo: ele corre um AVISO de cada vez, e o pedido #288
   * dela tinha três propostas — Manuel Martins, Nova Recolha e TRSul. Três
   * avisos, criados quase à mesma hora, a chegar ao mesmo degrau da escada na
   * mesma passagem. Cada um mandou o seu lembrete, e o texto nem nomeia a
   * proposta: saíram três frases idênticas.
   *
   * O lembrete é PARA A PESSOA, não para a linha da tabela. Quem já foi
   * lembrado nesta passagem não volta a sê-lo — os outros avisos dela ficam
   * para a passagem seguinte, e a escada deles não anda entretanto.
   */
  const jaLembradosNestaPassagem = new Set<string>();

  for (const a of abertos) {
    const especie = a.especie as EspecieDeAviso;
    const ainda = vivas.get(a.chave);

    /*
     * O estado mudou sozinho: não há nada para lembrar. A recolha a meio é a
     * excepção, porque não vem das negociações — quem a fecha é a resposta do
     * cliente, ou o fim da escada.
     *
     * E só se o pedido tiver mesmo sido olhado nesta passagem. Um pedido que
     * ficou de fora da janela não diz nada sobre o aviso dele: dá-lo por
     * resolvido era desligar os lembretes de um cliente que continua à espera.
     * Nesse caso não se fecha nem se insiste — fica quieto até voltar a entrar
     * na janela, ou até a limpeza dos 60 dias o levar.
     */
    /*
     * UMA NOTÍCIA QUE FICOU ABERTA FECHA-SE AQUI, e nunca vai à escada.
     *
     * Este guarda é a rede por baixo de tudo o resto. `esgotou()` devolve
     * `true` para qualquer espécie que não esteja na escada — e a seguir o
     * ciclo ENTREGA a conversa a uma pessoa com a etiqueta "três lembretes sem
     * resposta". Bastava uma notícia ficar aberta por engano para todas as
     * conversas dela irem parar à mesa do admin com uma razão falsa.
     *
     * E ficava: o fecho por WhatsApp reserva a chave dele fora desta função, e
     * durante um dia ficou a reservá-la sem a fechar. Corrigiu-se lá; isto
     * garante que a próxima vez que alguém se esquecer não custe uma conversa.
     */
    if (!esperaResposta(especie)) {
      await db.fecharAvisoDoAssistente(a.id, "informado");
      resumo.fechados++;
      continue;
    }
    /*
     * d114: e os lembretes da proposta («a proposta que lhe mandei continua à
     * espera») também não — o que volta ao assunto é o lembrete da validade
     * (d62) e o seguimento (d83), na uma-por-dia. Fecham-se.
     */
    if (A_ROTINA_DIZ_AS_PROPOSTAS && (especie === "proposta_nova" || especie === "pro_aceitou")) {
      await db.fecharAvisoDoAssistente(a.id, "informado");
      resumo.fechados++;
      continue;
    }

    /*
     * d186: a recolha parada a meio é da d93 (`conversa-parada-a-meio.ts`: 2 h,
     * a manhã seguinte, o último e o fecho, na regra «uma por dia»). Os avisos
     * antigos que ficaram abertos fecham-se sem mais lembretes.
     */
    if (a.especie === "recolha_parada") {
      await db.fecharAvisoDoAssistente(a.id, "d93");
      resumo.fechados++;
      continue;
    }

    if (especie !== "recolha_parada") {
      const visto = a.pedidoId != null && pedidosVistos.has(a.pedidoId);
      if (!visto) {
        /*
         * FORA DE ALCANCE — mas não para sempre.
         *
         * `avisosPorFechar` lê os 200 abertos MAIS ANTIGOS. Um aviso cujo
         * pedido saiu da janela (foi cancelado, envelheceu, ficou atrás do
         * tecto) nunca mais fecharia, e como é dos mais antigos ficava no topo
         * dessa lista. Duzentos desses e a lista enche-se de coisas que já não
         * se resolvem — e os lembretes que interessam param em silêncio, que é
         * a pior maneira de uma coisa deixar de funcionar.
         *
         * Toda a escada cabe em seis dias. Passados catorze, um aviso que não
         * se consegue resolver não vai lá.
         */
        const dias = (agora.getTime() - new Date(a.enviadoEm).getTime()) / 86_400_000;
        if (dias > DIAS_ATE_DESISTIR_DE_UM_AVISO) {
          await db.fecharAvisoDoAssistente(a.id, "fora_de_alcance");
          resumo.fechados++;
        }
        continue;
      }
      if (!ainda) {
        await db.fecharAvisoDoAssistente(a.id, "resolvido");
        resumo.fechados++;
        continue;
      }
    }

    if (!podeFazer("insistir")) continue;

    const desde = new Date(a.ultimoToqueEm ?? a.enviadoEm);
    if (Number.isNaN(desde.getTime())) continue;

    if (esgotou(especie, a.toques)) {
      /*
       * TRÊS TOQUES E PÁRA — e a conversa deixa de ser do assistente.
       *
       * Continuar a bater à porta é o caminho directo para o número ser
       * banido. Uma recolha a meio ARRUMA-SE (não chegou a haver pedido, não
       * há nada que uma pessoa possa fazer); um negócio por fechar ENTREGA-SE,
       * porque aí há dinheiro em cima da mesa e vale a pena alguém telefonar.
       */
      await db.fecharAvisoDoAssistente(a.id, "esgotou");
      if (especie === "recolha_parada") {
        await db.arquivarConversaWhatsApp(a.telefone, true).catch(() => {});
        resumo.linhas.push(`Arquivada: ${a.telefone} deixou a recolha a meio.`);
      } else {
        // Diz-se QUANTOS foram mesmo. A escada da proposta tem dois toques e a
        // da aceitação tem três; um texto fixo a dizer "três" mentia em metade
        // das conversas que entrega, e quem a abrir vai procurar o terceiro.
        const quantos = a.toques;
        await db
          .interromperNumeroWhatsApp(
            a.telefone,
            `Não responde — ${quantos} lembrete(s) sem resposta`,
          )
          .catch(() => {});
        resumo.entregues++;
        resumo.linhas.push(
          `Entregue a si: ${a.telefone} não respondeu a ${quantos} lembrete(s).`,
        );
      }
      continue;
    }

    if (!deveTocar(especie, a.toques, desde, agora)) continue;

    /*
     * Já se falou com esta pessoa nesta passagem: cala-se.
     *
     * SEM marcar o toque. Marcá-lo gastava um degrau da escada dela numa
     * mensagem que ela nunca recebeu — e ao fim de dois avisos por fechar a
     * escada esgotava-se sem que nada tivesse sido dito. O aviso fica como
     * está e volta a ser olhado daqui a dez minutos.
     */
    const quem = soDigitosDoTelefone(a.telefone);
    if (jaLembradosNestaPassagem.has(quem)) continue;

    const texto = textoDoLembrete(especie, ainda?.nome ?? "", a.toques, agora);
    if (!texto) continue;

    /*
     * d186: o lembrete também é uma mensagem automática ao cliente — das 9h às
     * 20h, nunca ao domingo, e nunca no dia em que já lhe saiu outra (de
     * qualquer rotina). Sem marcar o toque: fica para outro dia.
     */
    if (!horaDeFalarAoCliente(agora)) continue;
    {
      const { jaSaiuHojeUmaMensagemAutomatica } = await import("./uma-mensagem-automatica-por-dia");
      if (await jaSaiuHojeUmaMensagemAutomatica({ telefone: a.telefone }, agora).catch(() => true)) continue;
    }

    const saiu = await enviarTextoWhatsApp(a.telefone, texto).catch(() => false);
    if (!saiu) continue;
    jaLembradosNestaPassagem.add(quem);

    /*
     * E O TOQUE CONTA PARA TODOS OS AVISOS DA MESMA ESPÉCIE DELA.
     *
     * A frase que saiu — «a proposta que lhe mandei continua à espera» — vale
     * pelas três propostas: não nomeia nenhuma, e a pessoa que a lê responde
     * sobre o pedido, não sobre uma linha da nossa tabela. Contar o toque só
     * num deixava os outros dois a tentar outra vez de dez em dez minutos,
     * que é a mesma avaria com outro relógio.
     */
    const daMesmaEspecie = abertos.filter(
      (o) => o.especie === a.especie && soDigitosDoTelefone(o.telefone) === quem,
    );
    for (const o of daMesmaEspecie) await db.marcarToqueDoAssistente(o.id);

    resumo.lembretes++;
    resumo.linhas.push(
      `Lembrete ${a.toques + 1} sobre ${especie} a ${a.telefone}` +
        (daMesmaEspecie.length > 1 ? ` (${daMesmaEspecie.length} avisos).` : "."),
    );
  }

  /*
   * ── 3. As recolhas paradas a meio — d186 (01-12-2026): já não daqui ─────
   *
   * O «Ficámos a meio do seu pedido…» (6 h) e o «Guardo o que já me disse…»
   * (24 h) corriam ao lado da conversa parada a meio da d93 (2 h, a manhã
   * seguinte, o último e o fecho), que conta na regra «uma por dia» e diz os
   * 7 dias do rascunho: quem parava a meio levava até quatro mensagens. Fica
   * só a d93 (`conversa-parada-a-meio.ts`, na passagem das recolhas paradas).
   */

  await db.limparAvisosVelhos().catch(() => 0);
  return resumo;
}
