import { configuracaoDoEupago } from "./eupago";
import { estadoDaReferencia } from "./pedir-ao-eupago";
import { chaveDaReferencia } from "./webhook-do-eupago";
import { consultaDaPago } from "./conferir-o-pagamento";
import { agrupadoPorId } from "./pagamento-agrupado-na-base";
import { aplicarPagamentoNaCarteira } from "./aplicar-pagamento-na-carteira";

/**
 * «JÁ FOI PAGA?» NUM PAGAMENTO NA CARTEIRA — d167 (CEO e dono, 30-11-2026).
 *
 * A mesma pergunta da conferência de um trabalho (`/api/admin/pagamentos/conferir`):
 * o euPago diz se a referência foi paga; só com o valor dito e a bater é que
 * cada trabalho que ela cobria fica pago em separado (`aplicarPagamentoNaCarteira`).
 * Se disser que não, não se fecha nada. Chamam-na a conferência e os Pagamentos.
 */
export async function conferirOPagamentoNaCarteira(
  agrupadoId: number,
  quem: string,
): Promise<{ estado: number; corpo: Record<string, unknown> }> {
  if (!Number.isInteger(agrupadoId) || agrupadoId <= 0) return { estado: 400, corpo: { error: "Pagamento não indicado." } };
  const conf = configuracaoDoEupago(process.env);
  if (!conf.ok) return { estado: 503, corpo: { error: conf.falta } };
  try {
    const a = await agrupadoPorId(agrupadoId);
    if (!a) return { estado: 404, corpo: { error: "Pagamento não encontrado." } };
    if (a.estado === "pago") return { estado: 200, corpo: { ok: true, pago: true, aplicado: false, jaEstava: true } };
    if (!a.referencia || a.metodo !== "multibanco") {
      return {
        estado: 400,
        corpo: { error: "Só se consegue perguntar por uma referência Multibanco. Num MB WAY, o aviso do euPago é o único caminho." },
      };
    }
    const r = await estadoDaReferencia(conf.config, a.referencia, a.entidade);
    if (!r.ok) return { estado: 502, corpo: { error: r.porque } };
    if (!r.pago) return { estado: 200, corpo: { ok: true, pago: false, aplicado: false, lido: r.porque, bruto: r.bruto } };
    const decisao = consultaDaPago(r, a.valor);
    if (!decisao.aplicar) {
      return {
        estado: 200,
        corpo: {
          ok: true,
          pago: true,
          aplicado: false,
          porConfirmar: true,
          porque: `${decisao.porque} Não se creditou nada — veja qual está certo.`,
          bruto: r.bruto,
        },
      };
    }
    const feito = await aplicarPagamentoNaCarteira(
      a.id,
      { trid: chaveDaReferencia(a.entidade, a.referencia), valorPago: decisao.valor, comissao: r.comissao ?? null, quando: new Date() },
      { tipo: "clyon", nome: quem },
    );
    if (!feito.feito) return { estado: 200, corpo: { ok: true, pago: true, aplicado: false, porque: feito.porque, bruto: r.bruto } };
    return {
      estado: 200,
      corpo: { ok: true, pago: true, aplicado: true, trabalhos: feito.aplicados.length, sobra: feito.sobra, bruto: r.bruto },
    };
  } catch (e) {
    console.error("[conferir-pagamento-na-carteira]", e);
    return { estado: 500, corpo: { error: "Não foi possível perguntar ao euPago." } };
  }
}
