import {
  getPool,
  getSimulatorOrderById,
  negociacoesDoPedido,
} from "./db";
import { reservaDaLinha } from "./reserva";
import { hashDeToken, verificarTokenDeAcesso } from "./pedido-acesso";
import { ligacaoDoPedidoValida, pedidoFechadoParaAsLigacoes } from "./ligacoes-do-pedido";
import { regimeDeIva, taxasDaNegociacao, comSemFatura, type RegimeIva, type Taxas } from "./taxas-plataforma";
import { lerForma, type FormaDePagamento } from "./forma-de-pagamento";
import type { ModeloDoPreco } from "./iva-incluido";
import { eSemFactura, modeloDaLinha } from "./sem-factura";
import { estaLibertado, quandoLiberta } from "./trabalho";
import { lerBase } from "./base-do-preco";
import { horasConfirmadas, horasPrevistasDaLinha, valorParaPagar } from "./horas-do-trabalho";
import { sePagaPelaNegociacao } from "./trabalho-clyon-paga-se";
import { novoModeloEmVigor } from "./novo-modelo";
import { agoraDoModelo } from "./relogio-do-modelo";
import { negociacaoNoNovoModelo } from "./taxa-a-passar-a-clyon";
import { lerAcordoFinal } from "./acordo-final";
import { ivaDaTaxaAssumidoDaLinha } from "./iva-da-taxa-assumido";

/**
 * QUEM É QUE PODE PAGAR ESTE TRABALHO.
 *
 * Existe à parte das rotas porque a regra é UMA e as portas são DUAS: o link
 * do email (quem não tem conta) e a sessão (quem tem). Escrita duas vezes,
 * acabava com dois comportamentos — e o que se está a proteger aqui é o botão
 * que tira dinheiro da conta de alguém.
 *
 * O `pedidoId` do corpo NUNCA é a autorização. É sempre a credencial — o token
 * do pedido ou o email da sessão — que decide, e o pedido tem de bater certo
 * com ela. Sem isso, trocar um número no corpo do pedido gerava referências de
 * pagamento em nome de estranhos.
 */

export type TrabalhoAPagar = {
  pedidoId: number;
  negociacaoId: number;
  providerId: number;
  profissionalNome: string;
  /** O valor acordado entre os dois, sem taxa e sem imposto. */
  acordado: number;
  /** O regime de IVA de quem presta o serviço. */
  regime: RegimeIva;
  /** As taxas que ESTA negociação guardou — nunca as de hoje. */
  taxas: Taxas;
  /** Como o cliente paga. Em dinheiro, a referência é só a parte da CLYON. */
  formaDePagamento: FormaDePagamento;
  /** O acréscimo gravado (o «pagar depois»), em euros. Zero quase sempre. */
  acrescimo: number;
  /** A reserva do valor único (d39), em cêntimos; 0 sem valor único. Ver reserva.ts. */
  reservaCent?: number;
  /** d188: a CLYON assume o IVA da taxa neste trabalho (`iva-da-taxa-assumido.ts`) — o parceiro passa só a taxa. */
  ivaDaTaxaAssumido?: boolean;
  /**
   * O MODELO DO PREÇO DESTA NEGOCIAÇÃO — 01-10-2026. Com IVA incluído desde
   * `IVA_INCLUIDO_DESDE`: o cliente leu o total com imposto, e é esse que se
   * pede; em dinheiro, quem deve à CLYON passa a ser o profissional.
   */
  modelo: ModeloDoPreco;
  /**
   * MARCADO «SEM FATURA» NO PRÓPRIO TRABALHO — d70 (19-11-2026). A mesma marca
   * que o cartão usa (`negociacoes.semFactura`, ver `sem-factura.ts`): o
   * cliente paga o valor sem IVA. Ausente nos trabalhos montados à mão (testes).
   */
  semFactura?: boolean;
  /**
   * O ACORDO FINAL COM O CLIENTE — d78 (`acordo-final.ts`). O valor sem IVA que
   * o cliente paga, abaixo do que se pagou ao profissional; o valor final e a
   * referência pedem este, sem fatura. Nulo/ausente = a conta de sempre.
   */
  acordoFinal?: number | null;
  /**
   * O trabalho está feito — confirmado, ou libertado pelo prazo. É a partir
   * daqui que, em dinheiro com IVA incluído, o profissional deve à CLYON.
   */
  libertado: boolean;
  /**
   * O MODELO DE 15-11-2026 — d10 (`novo-modelo.ts`). O cliente paga ao parceiro,
   * e o que se pede por referência é só a taxa da plataforma e o IVA dela, ao
   * parceiro (`taxa-a-passar-a-clyon.ts`). Falso antes da data, sempre.
   */
  novoModelo: boolean;
  /**
   * UM TRABALHO POR HORA — 31-10-2026. O `acordado` de cima é então o valor a
   * pagar AGORA: a estimativa (horas previstas, mínimo 3, × valor por hora)
   * até as horas estarem confirmadas, e o total confirmado depois. A diferença
   * entre o que se pagou e o confirmado acerta-se à parte (`parte = diferenca`).
   */
  porHora: { horasConfirmadas: boolean; valorFinal: number | null } | null;
  /** O telemóvel que o cliente deixou no pedido, para sugerir no MB WAY. */
  telefoneDoCliente: string | null;
  /**
   * O telemóvel do profissional — para sugerir no MB WAY quando quem paga é
   * ele (a dívida do dinheiro com IVA incluído, 01-10-2026).
   */
  telefoneDoProfissional: string | null;
  /** O nome de quem pediu — a mensagem da referência trata-o por ele. */
  nomeDoCliente: string | null;
  /**
   * O email de quem pediu. Decide o portão de testador — ver `podeCobrar`.
   *
   * NÃO sai desta função para ecrã nenhum: é o pedido do cliente, e quem o vê
   * já o conhece. Serve só para a decisão do lado do servidor.
   */
  emailDoCliente: string | null;
  /**
   * d4 (21-11-2026): entrou pela sessão do cliente (a conta) e não só pelo link.
   * Quem só tem o link não vê o IBAN nem o MB WAY do parceiro.
   */
  porSessao?: boolean;
  /**
   * d215 (04-12-2026): entrou por uma ligação VÁLIDA do pedido (a de agora ou uma
   * anterior no prazo, ou a sessão de convidado da app, que nasce dela). Com o
   * trabalho contratado, vê o IBAN e o MB WAY do parceiro — só para ler.
   */
  porLigacao?: boolean;
};

export type Acesso =
  | { ok: true; trabalho: TrabalhoAPagar }
  | { ok: false; estado: number; erro: string };

/**
 * A MESMA RESPOSTA PARA «NÃO EXISTE» E PARA «NÃO É SEU».
 *
 * Distinguir as duas diz a quem anda a tentar que aquele número de pedido
 * existe — e é meio caminho andado para descobrir o resto por tentativa.
 */
const NAO_ENCONTRADO: Acesso = {
  ok: false,
  estado: 404,
  erro: "Trabalho não encontrado.",
};

/**
 * QUEM PERGUNTA, E COM QUE DIREITO.
 *
 * As duas primeiras são credenciais do CLIENTE: o token que lhe foi ao email,
 * ou a sessão em que ele entrou. A terceira não é uma credencial — é a marca
 * de que a porta já foi guardada por outra pessoa.
 *
 * ⚠️ `backoffice` NUNCA PODE VIR DE UM CORPO DE PEDIDO. Só o constrói
 * `trabalhoVistoPeloBackoffice`, e essa só é chamada por rotas que já correram
 * `requireAdmin`. Os dois caminhos públicos montam esta credencial campo a
 * campo — `{ token, email }` — e nunca por espalhamento do corpo, que é o que
 * impede um `"backoffice": true` de entrar por aí.
 */
export type CredencialDePagamento = {
  token?: unknown;
  email?: string | null;
  /** O administrador já foi autenticado à porta da rota. Ver o aviso acima. */
  backoffice?: boolean;
  /**
   * SÓ PARA LER — d1 de 22/11. O estado do pagamento (o GET e a app) lê-se mesmo
   * com um acordo final (d78) para mostrar o valor do acordo; criar pagamentos
   * continua a dar 409. Como `backoffice`, NUNCA vem de um corpo de pedido.
   */
  soParaVer?: boolean;
  /**
   * d215: o pedido da SESSÃO DE CONVIDADO da app, já validada à porta da rota
   * (`convidadoDoPedido`, que só aceita a chave e o código do aparelho certos,
   * no prazo da ligação de que nasceu). Como `backoffice`, NUNCA vem de um corpo
   * de pedido: só `pedidoDoConvidadoParaAApp` a monta, com o convidado da porta.
   */
  convidadoDoPedido?: number;
};

export async function trabalhoQueSePodePagar(
  pedidoId: number,
  negociacaoId: number,
  credencial: CredencialDePagamento,
  agora: Date = agoraDoModelo(),
): Promise<Acesso> {
  if (!Number.isInteger(pedidoId) || !Number.isInteger(negociacaoId)) {
    return { ok: false, estado: 400, erro: "Pedido ou negociação em falta." };
  }

  const pedido = await getSimulatorOrderById(pedidoId);
  if (!pedido) return NAO_ENCONTRADO;

  const email = credencial.email?.trim().toLowerCase() || null;
  const porSessao = email != null && (pedido.contactEmail ?? "").trim().toLowerCase() === email;
  let porToken =
    credencial.token != null &&
    verificarTokenDeAcesso(
      credencial.token,
      (pedido as { acessoTokenHash?: string | null }).acessoTokenHash,
      (pedido as { acessoTokenExpiraEm?: Date | null }).acessoTokenExpiraEm,
      agora,
    ).valido;
  /*
   * d161: UMA LIGAÇÃO ANTERIOR DO MESMO PEDIDO também paga — uma proposta nova
   * já não mata a ligação que o cliente tem na mão. Confere-se pela regra das
   * ligações (no prazo dela, com o pedido aberto) e tem de ser DESTE pedido.
   */
  if (!porToken && typeof credencial.token === "string" && /^[A-Za-z0-9_-]{20,200}$/.test(credencial.token)) {
    try {
      const { getSimulatorOrderByAcessoTokenHash } = await import("./db");
      const doToken = await getSimulatorOrderByAcessoTokenHash(hashDeToken(credencial.token));
      porToken =
        !!doToken &&
        Number(doToken.id) === Number(pedido.id) &&
        ligacaoDoPedidoValida(credencial.token, doToken, agora).valido;
    } catch {
      porToken = false;
    }
  }

  /*
   * ── O CLIENTE SEM EMAIL — corrigido a 21-09-2026 ────────────────────────
   *
   * "deu erro ao tentar gerar a entidade referencia"
   *
   * O #308 é de um cliente que entrou pelo telefone, e no ecrã tem escrito «sem
   * email». Carregar em «Referência Multibanco» dava:
   *
   *   GET /api/admin/pagamentos/criar?negociacaoId=280 → 404
   *   "Trabalho não encontrado."
   *
   * E dava-o outra vez a cada pulso do painel, aos vinte segundos, para
   * sempre.
   *
   * A CAUSA ERA UMA ESPERTEZA MINHA. `trabalhoVistoPeloBackoffice` reutilizava
   * este caminho «com a credencial já dada por boa» — mas o que fazia era ir
   * buscar o email do cliente e passá-lo como se fosse o de quem perguntava.
   * Num pedido sem email, esse email é nulo: `porSessao` dava falso, `porToken`
   * dava falso, e a verificação que era suposto estar a ser dispensada
   * rejeitava o administrador.
   *
   * Ou seja: o backoffice não conseguia cobrar exactamente os clientes para
   * quem o backoffice existe — os do telefone e do WhatsApp, que nunca deram
   * email nenhum.
   *
   * Agora a autorização do backoffice DIZ O QUE É em vez de se disfarçar de
   * cliente. Forjar uma credencial para passar na própria porta é sempre isto:
   * funciona até ao dia em que o material com que se forja não existe.
   */
  const porConvidado =
    typeof credencial.convidadoDoPedido === "number" &&
    Number.isInteger(credencial.convidadoDoPedido) &&
    credencial.convidadoDoPedido === Number(pedido.id);
  if (credencial.backoffice !== true && !porSessao && !porToken && !porConvidado) return NAO_ENCONTRADO;

  const linha = (await negociacoesDoPedido(pedidoId)).find((n) => n.id === negociacaoId);
  if (!linha) return NAO_ENCONTRADO;

  /*
   * SÓ SE PAGA UM TRABALHO FECHADO.
   *
   * Uma negociação a decorrer não tem valor nenhum a pagar — tem propostas. E
   * uma que o cliente ainda não contratou pode vir a ser de outro
   * profissional: cobrar antes disso era cobrar por um serviço que ninguém se
   * comprometeu a prestar.
   */
  if (linha.estado !== "acordada") {
    return { ok: false, estado: 409, erro: "Este trabalho ainda não está fechado." };
  }

  /*
   * UM TRABALHO CLYON ANTIGO NÃO SE PAGA PELO LADO DO CLIENTE — d6, 31-10-2026.
   * Desde 08-10 o valor de um Trabalho CLYON é o preço ao cliente (sem IVA) e a
   * taxa do cliente é zero: pagar a negociação é pagar o preço dele. Nos de
   * antes (sem taxa), o valor era o que o profissional recebia — pagá-lo daqui
   * era cobrar o número errado; e se o valor da negociação não for o valor fixo
   * do pedido, também não (`sePagaPelaNegociacao`). Esses pagam-se pela referência que a CLYON
   * envia (o backoffice continua a poder criá-la).
   */
  const p = pedido as { valorFixoClyon?: unknown; taxaClyon?: unknown };
  if (credencial.backoffice !== true && p.valorFixoClyon != null && !sePagaPelaNegociacao(p, linha)) {
    return { ok: false, estado: 409, erro: "Este trabalho paga-se pela referência que a CLYON lhe envia." };
  }
  // Com um acordo final (d78), o cliente paga a referência que a CLYON lhe envia — nunca outra conta pelo link.
  const acordoFinal = lerAcordoFinal(linha as { acordoFinalCliente?: unknown });
  if (credencial.backoffice !== true && credencial.soParaVer !== true && acordoFinal != null) {
    return { ok: false, estado: 409, erro: "Este trabalho paga-se pela referência que a CLYON lhe envia." };
  }

  const porHora = lerBase((pedido as { baseDoPreco?: unknown }).baseDoPreco) === "hora";
  const acordado = porHora
    ? valorParaPagar(linha, horasPrevistasDaLinha(pedido as unknown as Record<string, unknown>))
    : linha.valorAcordado == null
      ? null
      : Number(linha.valorAcordado);
  if (acordado == null || !Number.isFinite(acordado) || acordado <= 0) {
    return { ok: false, estado: 409, erro: "Este trabalho não tem valor acordado." };
  }

  /*
   * O MODELO DE 15-11 (d10). Só depois da data se vai ler os pagamentos: antes
   * dela a resposta é sempre «não», sem custar uma consulta.
   */
  let novoModelo = false;
  if (novoModeloEmVigor(agora)) {
    const { pagamentosDaNegociacao } = await import("./pagamentos-na-base");
    const pagamentos = await pagamentosDaNegociacao(negociacaoId);
    novoModelo = negociacaoNoNovoModelo(
      {
        ofertaClyon: (linha as { ofertaClyon?: unknown }).ofertaClyon,
        // d33: a criação do pedido decide o modelo de um Trabalho CLYON.
        pedidoCriadoEm: (pedido as { createdAt?: Date | string | null }).createdAt ?? null,
        fechadoEm: quandoLiberta(linha),
        // d58: um Trabalho CLYON que o cliente pagou à CLYON fica no antigo, seja qual for a data.
        trabalho: linha,
      },
      pagamentos,
      agora,
    );
  }

  return {
    ok: true,
    trabalho: {
      pedidoId,
      negociacaoId,
      providerId: Number(linha.providerId),
      profissionalNome: linha.profissionalNome,
      acordado,
      regime: regimeDeIva(linha.regimeIva),
      // d205: no modelo de 15-11, marcado «Sem fatura», a taxa leva o IVA por dentro.
      taxas: novoModelo ? comSemFatura(taxasDaNegociacao(linha), eSemFactura(linha)) : taxasDaNegociacao(linha),
      formaDePagamento: lerForma((linha as { formaDePagamento?: unknown }).formaDePagamento),
      // Sem factura (21-10-2026): sem IVA — ver `sem-factura.ts`.
      modelo: modeloDaLinha(linha, linha.createdAt),
      // d70: a escolha «Sem fatura» do próprio trabalho — o valor final e o acerto das horas leem-na.
      semFactura: eSemFactura(linha),
      acordoFinal,
      libertado: estaLibertado(linha, agora),
      novoModelo,
      porHora: porHora
        ? { horasConfirmadas: horasConfirmadas(linha), valorFinal: horasConfirmadas(linha) ? acordado : null }
        : null,
      reservaCent: reservaDaLinha(linha as { reservaCent?: unknown }),
      ivaDaTaxaAssumido: ivaDaTaxaAssumidoDaLinha(linha as { ivaDaTaxaAssumidoPelaClyonEm?: unknown }),
      acrescimo: (() => {
        const a = Number((linha as { acrescimoPagamento?: unknown }).acrescimoPagamento ?? 0);
        return Number.isFinite(a) && a > 0 ? a : 0;
      })(),
      telefoneDoCliente:
        ((pedido as { contactPhone?: string | null }).contactPhone ?? "").trim() || null,
      telefoneDoProfissional: (linha.profissionalTelefone ?? "").trim() || null,
      nomeDoCliente: ((pedido as { contactName?: string | null }).contactName ?? "").trim() || null,
      emailDoCliente: (pedido.contactEmail ?? "").trim().toLowerCase() || null,
      porSessao,
      // d215: a ligação conta pela regra das ligações — no prazo e com o pedido aberto (d161).
      porLigacao:
        !porSessao &&
        ((porToken && !pedidoFechadoParaAsLigacoes((pedido as { status?: unknown }).status)) || porConvidado),
    },
  };
}

/**
 * O MESMO TRABALHO, VISTO DO BACKOFFICE — sem credencial do cliente.
 *
 * *«Vamos colocar apenas para o admin gerar as referências.»* — 18-09-2026.
 *
 * Aqui não há token nem sessão de cliente: quem pergunta é um administrador
 * autenticado, e a prova disso fica à porta da rota. O que continua igual são
 * as regras do TRABALHO — tem de estar fechado e ter valor —, porque essas não
 * são sobre quem pergunta: são sobre o que se pode cobrar.
 *
 * Partilha a mesma forma de saída que o caminho do cliente. Duas formas do
 * mesmo trabalho acabavam com duas contas do mesmo dinheiro.
 *
 * ⚠️ E PASSA `backoffice: true`, em vez de ir buscar o email do cliente e o
 * fazer passar por credencial. Fazia isso até 21-09-2026, e partia em todos os
 * pedidos «sem email» — que são os do telefone, ou seja, a razão de ser deste
 * caminho. Ver a nota em `trabalhoQueSePodePagar`.
 */
export async function trabalhoVistoPeloBackoffice(negociacaoId: number): Promise<Acesso> {
  if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) {
    return { ok: false, estado: 400, erro: "Negociação não indicada." };
  }

  const pool = await getPool();
  if (!pool) return { ok: false, estado: 503, erro: "Base indisponível." };

  const [linhas] = (await pool.execute(
    "SELECT pedidoId FROM negociacoes WHERE id = ? LIMIT 1",
    [negociacaoId],
  )) as [Array<{ pedidoId: number }>, unknown];
  const pedidoId = linhas[0]?.pedidoId;
  if (pedidoId == null) {
    return { ok: false, estado: 404, erro: "Negociação não encontrada." };
  }

  /*
   * Reaproveita o caminho do cliente, dispensando SÓ a pergunta «é seu?» — que
   * é a única que não faz sentido aqui. As regras do trabalho continuam a ser
   * as mesmas, e é isso que garante que as duas portas concordam sobre o que é
   * um trabalho cobrável.
   */
  return trabalhoQueSePodePagar(Number(pedidoId), negociacaoId, { backoffice: true });
}

/** O hash do token, para quem precise dele sem repetir o import. */
export { hashDeToken };
