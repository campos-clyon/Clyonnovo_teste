import { linkParaQuemFechou } from "./link-de-quem-fecha-pelo-whatsapp";
import { lerMotivoDosDadosDoDono, type AdjudicacaoNoNovoModelo } from "./mensagem-de-adjudicacao";
import { trabalhoVistoPeloBackoffice } from "./acesso-ao-pagamento";
import { oQueOClienteVeDoParceiro } from "./pagar-ao-parceiro-para-o-cliente";
import { linkParaPagar } from "./link-para-pagar";
import { ADJUDICACAO_SEM_CONTA_NO_NOVO_MODELO } from "./referencia-no-novo-modelo";
import { lerBase } from "./base-do-preco";
import { totalAoCliente } from "./total-ao-cliente";

/**
 * PREPARAR A ADJUDICAÇÃO NO SERVIDOR — d194 (02-12-2026). O mesmo que a rota
 * `/api/admin/negociacoes/adjudicacao` faz para o «Enviar adjudicação» (d15,
 * d17, d54, d58, d163, d186), para a Vitória enviar a adjudicação sozinha a
 * seguir ao SIM do cliente. A rota ainda tem a sua cópia (o botão está a ser
 * mexido noutra decisão): o teste `d194-…` obriga as duas a dizer o mesmo —
 * a conta do modelo de 15-11, o link e os dados do dono. Passar a rota a
 * chamar esta é o passo seguinte.
 *
 *   · O LINK DO PEDIDO: onde o cliente paga (modelo antigo, com o `?pagar=1`)
 *     ou onde estão os dados para pagar ao parceiro (modelo de 15-11). Gera-se
 *     um novo; os anteriores continuam a abrir o pedido (d161).
 *   · OS DADOS DO DONO, só com um motivo escrito, e nunca no modelo de 15-11.
 *   · NO MODELO DE 15-11, a conta antes do link: sem o total do bloco
 *     «Pagar a …» recusa-se, antes de gerar um link novo.
 *
 * Não envia nada a ninguém. O texto é sempre o de `mensagemDeAdjudicacao`.
 */
/** As notas do histórico no modelo antigo (o cliente paga à CLYON) — como na rota do botão. */
function notaDoLinkNoModeloAntigo(paraAConta: boolean): string {
  return paraAConta
    ? "Adjudicação preparada com o pagamento pela plataforma (a conta do cliente)."
    : "Adjudicação preparada com a ligação do pedido, para o cliente pagar pela plataforma. As ligações anteriores continuam a abrir o pedido (d161).";
}

export type AdjudicacaoPreparada =
  | { ok: true; link: string | null; novoModelo: AdjudicacaoNoNovoModelo | null }
  | { ok: false; estado: number; erro: string };

export async function prepararAdjudicacao(
  negociacaoId: number,
  o: {
    comLink: boolean;
    dadosDoDono?: boolean;
    motivoDosDadosDoDono?: unknown;
    por: { id: number; nome: string; role: string } | null;
    site: string;
  },
): Promise<AdjudicacaoPreparada> {
  if (!Number.isInteger(negociacaoId) || negociacaoId <= 0) return { ok: false, estado: 400, erro: "Negociação não indicada." };
  const acesso = await trabalhoVistoPeloBackoffice(negociacaoId);
  const noNovoModelo = acesso.ok && acesso.trabalho.novoModelo;
  const comLink = noNovoModelo || o.comLink === true;
  const dadosDoDono = o.dadosDoDono === true;
  if (noNovoModelo && dadosDoDono) {
    return {
      ok: false,
      estado: 409,
      erro: "No modelo de 15-11 o cliente paga ao parceiro: os dados do dono não entram na adjudicação.",
    };
  }
  const motivo = dadosDoDono ? lerMotivoDosDadosDoDono(o.motivoDosDadosDoDono) : null;
  if (motivo && !motivo.ok) return { ok: false, estado: 400, erro: motivo.erro };
  if (!comLink && !dadosDoDono) return { ok: true, link: null, novoModelo: null };

  const { getPool, appendOrderHistory, existeContaComEmail, substituirTokenDoPedido } = await import("./db");
  const pool = await getPool();
  if (!pool) return { ok: false, estado: 503, erro: "Base indisponível." };
  const [linhas] = (await pool.execute(
    `SELECT n.pedidoId, n.estado, n.valorAcordado, o.contactEmail, o.status, o.baseDoPreco
       FROM negociacoes n JOIN simulatorOrders o ON o.id = n.pedidoId
      WHERE n.id = ? LIMIT 1`,
    [negociacaoId],
  )) as [
    Array<{
      pedidoId: number;
      estado: string;
      valorAcordado: unknown;
      contactEmail: string | null;
      status: string | null;
      baseDoPreco: unknown;
    }>,
    unknown,
  ];
  const n = linhas[0];
  if (!n) return { ok: false, estado: 404, erro: "Negociação não encontrada." };
  if (n.estado !== "acordada" || n.status === "cancelado") {
    return { ok: false, estado: 409, erro: "Só se adjudica um trabalho contratado." };
  }
  const pedidoId = Number(n.pedidoId);

  let novoModelo: AdjudicacaoNoNovoModelo | null = null;
  if (noNovoModelo && acesso.ok) {
    const visto = await oQueOClienteVeDoParceiro(acesso.trabalho);
    if (visto.conta?.total == null) return { ok: false, estado: 409, erro: ADJUDICACAO_SEM_CONTA_NO_NOVO_MODELO };
    novoModelo = {
      total: visto.conta.total,
      semIva: visto.conta.semIva,
      formas: visto.opcoes.map((op) => op.id),
      // d163: uma só fatura, do parceiro, pelo total (contratado a partir de 15-12-2026).
      ...(visto.faturaUnica ? { faturaUnica: true } : {}),
      // d186: o parceiro isento de IVA diz-se sem «+ IVA» (o #696: «75 € + IVA = 76,73 €»).
      ...(visto.perfilFiscal.regimeParaAConta === "isento" ? { isento: true } : {}),
      /*
       * d58: por carga, o total acima é de UMA carga; por hora (as horas por
       * confirmar), é a estimativa — a mensagem diz também o valor de uma hora.
       */
      base: lerBase(n.baseDoPreco),
      porHora:
        acesso.trabalho.porHora && !acesso.trabalho.porHora.horasConfirmadas
          ? (() => {
              const h = totalAoCliente(Number(n.valorAcordado), acesso.trabalho.taxas, visto.perfilFiscal.regimeParaAConta);
              return h ? { semIva: h.semIva, total: h.total } : null;
            })()
          : null,
    };
  }

  let link: string | null = null;
  if (comLink) {
    const gerado = await linkParaQuemFechou(pedidoId, {
      emailDoPedido: async () => (typeof n.contactEmail === "string" && n.contactEmail.trim()) || null,
      existeContaComEmail,
      substituirTokenDoPedido,
      site: o.site,
    });
    if (!gerado) return { ok: false, estado: 500, erro: "Não foi possível gerar a ligação do pedido." };
    // O `?pagar=1` abre no bloco de pagar À CLYON: no modelo novo vai o link do pedido, sem ele (d54).
    link = noNovoModelo ? gerado : linkParaPagar(gerado);
    await appendOrderHistory(pedidoId, {
      type: "note",
      by: o.por,
      message: noNovoModelo
        ? "Adjudicação preparada com a ligação do pedido, onde estão os dados para pagar ao parceiro (modelo de 15-11). As ligações anteriores continuam a abrir o pedido (d161)."
        : notaDoLinkNoModeloAntigo(gerado.endsWith("/conta")),
    });
  }
  if (motivo?.ok) {
    await appendOrderHistory(pedidoId, {
      type: "note",
      by: o.por,
      message: `Adjudicação com os dados de pagamento do dono (Configs), e não pela plataforma. Motivo: «${motivo.motivo}».`,
    });
  }
  return { ok: true, link, novoModelo };
}
