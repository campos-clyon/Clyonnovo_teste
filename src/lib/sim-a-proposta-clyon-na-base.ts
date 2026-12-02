import { aceitarPrecoClyon, appendOrderHistory, getPool, getSimulatorOrderById, negociacoesDoPedido } from "./db";
import { perfilFiscalDoParceiro } from "./perfil-fiscal";
import {
  decidirOSimAPropostaClyon,
  eSoUmOk,
  eUmSimAPropostaClyon,
  HISTORICO_DO_SIM,
  motivoDoSimAPropostaClyon,
  SIM_COM_VALOR_POR_CONFIRMAR,
  SIM_REGISTADO_A_EQUIPA_SEGUE,
  type EstadoDoSimClyon,
} from "./sim-a-proposta-clyon";

/**
 * O SIM A UMA PROPOSTA TRABALHO CLYON, NA BASE — d194. Ver `sim-a-proposta-clyon.ts`.
 *
 * Não envia nada: devolve ao cérebro (`whatsapp-negociacao.ts`) o que dizer —
 * a adjudicação, ou a passagem à equipa com o motivo. O cérebro envia, e só
 * depois de a adjudicação sair se escreve no histórico que saiu.
 */
export type RespostaAoSimClyon =
  | { tipo: "seguir" }
  | { tipo: "equipa"; motivo: string; mensagem: string }
  | { tipo: "adjudicacao"; texto: string; negociacaoId: number };

type Num = number | null;
const num = (v: unknown): Num => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const data = (v: unknown): Date | null => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
};

/** O parceiro: nome, telefone, responsável e o regime de IVA (confirmado). */
async function oParceiro(providerId: number): Promise<{ nome: string | null; telefone: string | null; responsavel: string | null; isento: boolean } | null> {
  const pool = await getPool();
  if (!pool) return null;
  const [linhas] = (await pool.execute(
    "SELECT name, phone, responsavel, regimeIva, regimeIvaConfirmadoEm FROM providers WHERE id = ? LIMIT 1",
    [providerId],
  )) as [Array<Record<string, unknown>>, unknown];
  const p = linhas[0];
  if (!p) return null;
  return {
    nome: String(p.name ?? "").trim() || null,
    telefone: (p.phone as string) ?? null,
    responsavel: String(p.responsavel ?? "").trim() || null,
    isento: perfilFiscalDoParceiro(p).regimeParaAConta === "isento",
  };
}

/** A negociação atribuída (acordada e não retirada) do pedido, a mais recente. */
async function aAtribuida(pedidoId: number) {
  const negs = (await negociacoesDoPedido(pedidoId).catch(() => [])) as Array<Record<string, unknown>>;
  const n = negs.find((x) => x.estado === "acordada" && !x.retiradaEm);
  if (!n) return null;
  return {
    negociacaoId: Number(n.id),
    providerId: Number(n.providerId),
    profissional: String(n.profissionalNome ?? "").trim() || null,
    valorAcordado: num(n.valorAcordado),
    dataCombinada: data(n.dataCombinada),
    semFactura: Number(n.semFactura) === 1,
  };
}

/**
 * A RESPOSTA A UMA MENSAGEM DO CLIENTE DE UM TRABALHO CLYON. `ultimaSaida`: a
 * última mensagem que lhe saiu (para o «1» só contar quando era a opção).
 */
export async function responderAoSimDaPropostaClyon(
  pedidoId: number,
  texto: string,
  ultimaSaida: string | null,
): Promise<RespostaAoSimClyon> {
  const { aUltimaDavaOUm } = await import("./sim-a-proposta-clyon");
  const umEOpcao = aUltimaDavaOUm(ultimaSaida);
  // Barato primeiro: a maior parte das mensagens não é um sim nem um «ok».
  if (!eUmSimAPropostaClyon(texto, { umEOpcao }) && !eSoUmOk(texto)) return { tipo: "seguir" };

  const pedido = (await getSimulatorOrderById(pedidoId)) as unknown as Record<string, unknown> | undefined;
  if (!pedido || pedido.valorFixoClyon == null) return { tipo: "seguir" };
  const sim = await import("./sim-do-cliente-na-base");
  const reserva = await sim.reservaDoPedido(pedidoId).catch(() => null);
  const atribuida = await aAtribuida(pedidoId);
  const providerQueFica = reserva?.providerId ?? atribuida?.providerId ?? null;
  const parceiro = providerQueFica != null ? await oParceiro(providerQueFica).catch(() => null) : null;

  const estado: EstadoDoSimClyon = {
    pedidoId,
    propostaEnviada: data(pedido.propostaEnviadaEm) != null,
    precoAceite: data(pedido.precoAceiteEm) != null,
    reserva: reserva ? { tipo: reserva.tipo, providerId: reserva.providerId, profissional: reserva.profissional ?? parceiro?.nome ?? null } : null,
    atribuida: atribuida
      ? { negociacaoId: atribuida.negociacaoId, providerId: atribuida.providerId, profissional: atribuida.profissional, valorAcordado: atribuida.valorAcordado }
      : null,
    valorDaProposta: num(pedido.valorFixoClyon),
    parceiroIsento: parceiro?.isento === true,
  };
  const decisao = decidirOSimAPropostaClyon(texto, estado, { umEOpcao });
  if (decisao.tipo === "seguir") return decisao;

  // O sim grava-se pela versão da proposta que ele recebeu.
  const versao = data(pedido.propostaEnviadaEm);
  const registar = async (): Promise<boolean> => {
    if (!versao) return false;
    const ok = await aceitarPrecoClyon(pedidoId, versao).catch(() => false);
    if (ok) await appendOrderHistory(pedidoId, { type: "note", by: null, message: HISTORICO_DO_SIM.sim }).catch(() => {});
    return ok;
  };

  if (decisao.tipo === "equipa") {
    if (decisao.registarOSim) await registar();
    return { tipo: "equipa", motivo: decisao.motivo, mensagem: decisao.mensagem };
  }

  // ── Aceitar: o sim, a atribuição pelo caminho de sempre (d130), e a adjudicação ──
  if (!(await registar())) {
    return {
      tipo: "equipa",
      motivo: motivoDoSimAPropostaClyon(pedidoId, "o sim não se gravou (a proposta mudou entretanto?): confirmar o valor e atribuir à mão"),
      mensagem: SIM_COM_VALOR_POR_CONFIRMAR,
    };
  }
  const { urlDeAccao } = await import("./url-do-site");
  const site = urlDeAccao();
  if (decisao.caminho !== "atribuida") {
    const d = await sim.depoisDoSimDoCliente(pedidoId, { quem: "o cliente (WhatsApp)", por: null, baseUrl: site });
    if (decisao.caminho === "reserva" && !d.atribuido) {
      return {
        tipo: "equipa",
        motivo: motivoDoSimAPropostaClyon(pedidoId, "a reserva não se fez sozinha (ver o histórico): atribuir à mão e enviar a adjudicação"),
        mensagem: SIM_REGISTADO_A_EQUIPA_SEGUE,
      };
    }
  }

  const feita = await aAtribuida(pedidoId);
  if (!feita) {
    return {
      tipo: "equipa",
      motivo: motivoDoSimAPropostaClyon(pedidoId, "o trabalho não ficou atribuído: atribuir à mão e enviar a adjudicação"),
      mensagem: SIM_REGISTADO_A_EQUIPA_SEGUE,
    };
  }
  const texto2 = await textoDaAdjudicacao(pedidoId, feita, pedido, site).catch((e: unknown) => ({
    erro: e instanceof Error ? e.message : String(e),
  }));
  if (typeof texto2 !== "string") {
    await appendOrderHistory(pedidoId, { type: "note", by: null, message: HISTORICO_DO_SIM.adjudicacaoNaoSaiu(texto2.erro) }).catch(() => {});
    return {
      tipo: "equipa",
      motivo: motivoDoSimAPropostaClyon(pedidoId, `ficou com ${feita.profissional ?? "o parceiro"}, mas a adjudicação não saiu sozinha (${texto2.erro}): enviá-la à mão`),
      mensagem: SIM_REGISTADO_A_EQUIPA_SEGUE,
    };
  }
  return { tipo: "adjudicacao", texto: texto2, negociacaoId: feita.negociacaoId };
}

/**
 * O TEXTO DA ADJUDICAÇÃO — o do botão «Enviar adjudicação» (`mensagemDeAdjudicacao`),
 * com os dados que o cartão dos Trabalhos CLYON lhe dá e o que o servidor
 * prepara (o link do pedido, marcado por omissão; o modelo de 15-11).
 */
async function textoDaAdjudicacao(
  pedidoId: number,
  a: NonNullable<Awaited<ReturnType<typeof aAtribuida>>>,
  pedido: Record<string, unknown>,
  site: string,
): Promise<string | { erro: string }> {
  const { prepararAdjudicacao } = await import("./preparar-adjudicacao");
  const preparada = await prepararAdjudicacao(a.negociacaoId, { comLink: true, por: null, site });
  if (!preparada.ok) return { erro: preparada.erro };
  const parceiro = await oParceiro(a.providerId).catch(() => null);
  const { lerBase } = await import("./base-do-preco");
  const { valorDaAdjudicacaoClyon } = await import("./sim-a-proposta-clyon");
  const { diasGravadosDoPedido } = await import("./varios-dias-na-base");
  const { mensagemDeAdjudicacao } = await import("./mensagem-de-adjudicacao");
  const base = lerBase(pedido.baseDoPreco);
  /*
   * Como o cartão (d63): o valor ao cliente para a frase da base — por carga, o
   * de uma carga; por hora, sem número. O preço da proposta que ele aceitou (o
   * teste d194 confere que é o mesmo número da conta em degraus do cartão, que
   * a Vitória não pode levar: traz o nome da empresa parceira).
   */
  const conta =
    base !== "hora"
      ? valorDaAdjudicacaoClyon(
          { valorFixo: Number(pedido.valorFixoClyon), taxa: num(pedido.taxaClyon), precoAoCliente: num(pedido.precoClienteClyon) },
          a.semFactura,
        )
      : null;
  const dias = await diasGravadosDoPedido(pedidoId).catch(() => []);
  const quando = a.dataCombinada ?? data(pedido.dataAgendada);
  return mensagemDeAdjudicacao(
    {
      cliente: (pedido.contactName as string) ?? null,
      servico: (pedido.serviceType as string) ?? null,
      localidade: (pedido.city as string) ?? null,
      base,
      valor: conta ? { semIva: conta.semIva, total: conta.total } : null,
      dias,
      quando: quando ? quando.toISOString() : null,
      empresa: parceiro?.nome ?? a.profissional,
      responsavel: parceiro?.responsavel ?? null,
      telefoneDaEmpresa: parceiro?.telefone ?? null,
      // O «Enviar adjudicação» com o link marcado e sem os dados do dono (d15).
      formas: { comDadosDoDono: false, referencias: [], link: preparada.link, novoModelo: preparada.novoModelo },
    },
    new Date(),
  );
}

export { HISTORICO_DO_SIM };
export const FRASES = { motivoDoSimAPropostaClyon, SIM_REGISTADO_A_EQUIPA_SEGUE };
