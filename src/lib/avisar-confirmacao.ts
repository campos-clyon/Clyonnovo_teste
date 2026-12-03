import { negociacoesDoPedido, perfilDoProfissional } from "@/lib/db";
import { avisarTrabalhoConfirmado } from "@/lib/email-proposta";
import { avisarProfissionalConfirmadoPorPush } from "@/lib/avisar-por-push";
import { quantoOProfissionalRecebe, taxasDaNegociacao, comSemFatura } from "@/lib/taxas-plataforma";
import { destinoDoValorConcluido, type DestinoDoValor, type TrabalhoNaCarteira } from "@/lib/carteira";
import { dividaDoRegistoEmMao, pagoAoProfissionalRegistado } from "@/lib/pago-em-mao";
import { casoDoDestino } from "@/lib/fim-do-trabalho";
import { trabalhosDaCarteira } from "@/lib/carteira-do-profissional";
import { modeloDaNegociacao } from "@/lib/iva-incluido";
import { dividaDoProfissional, temDividaDoProfissional } from "@/lib/divida-do-profissional";
import { taxaAPassarAClyon } from "@/lib/taxa-a-passar-a-clyon";

/**
 * Avisa o profissional de que o trabalho dele foi confirmado.
 *
 * UMA função para os TRÊS caminhos que confirmam — o cliente pelo link, o
 * cliente pela conta, e a CLYON em nome de quem não tem como. Se cada rota
 * montasse o próprio email, o dia em que uma mudasse era o dia em que o
 * profissional passava a ser avisado de maneiras diferentes conforme QUEM
 * confirmou — uma diferença que não lhe diz respeito nenhum.
 *
 * Nunca lança: o aviso é consequência da confirmação, não condição dela. A
 * confirmação já está gravada quando isto corre — um email que falhe não pode
 * desfazê-la, e o dinheiro aparece na carteira na mesma.
 */
export async function avisarProfissionalTrabalhoConfirmado(dados: {
  pedidoId: number;
  negociacaoId: number;
  baseUrl?: string;
}): Promise<void> {
  try {
    const negociacoes = await negociacoesDoPedido(dados.pedidoId);
    const n = negociacoes.find((x) => Number(x.id) === dados.negociacaoId);
    if (!n) return;

    const valor = n.valorAcordado != null ? Number(n.valorAcordado) : null;
    if (valor == null || !Number.isFinite(valor)) return;

    /*
     * EM DINHEIRO COM IVA INCLUÍDO, A CONFIRMAÇÃO É TAMBÉM O NASCIMENTO DA
     * DÍVIDA — 01-10-2026. "Paga essa dívida por referência MB WAY/Multibanco,
     * gerada quando o trabalho em dinheiro é confirmado (pelo cliente ou pelo
     * prazo dos 7 dias)." Os quatro caminhos que confirmam passam todos por
     * aqui. Desde a d167 (30-11-2026) a referência já não se gera aqui: o
     * parceiro gera-a na carteira, em «Pagar», pelo total do que deve.
     */
    /*
     * ONDE FICOU O VALOR — perguntado como a carteira pergunta. 29-09-2026.
     *
     * O email dizia sempre «ficaram disponíveis, pode pedir a transferência».
     * O trabalho passa pela MESMA conversão que a carteira usa
     * (`trabalhosDaCarteira`, que só pergunta à base pelos pagamentos quando a
     * carteira também pergunta) e pela mesma regra (`destinoDoValorConcluido`):
     * o email não pode dizer «disponível» de um valor que o painel mostra por
     * cobrar, nem mandar à carteira quem recebeu em notas.
     *
     * Lê-se antes da dívida (04-11-2026, d9): é daqui que se sabe se o cliente
     * lhe pagou em mão num trabalho da plataforma.
     */
    let destino: DestinoDoValor | null = null;
    let lido: TrabalhoNaCarteira | null = null;
    try {
      const [trabalho] = await trabalhosDaCarteira([n]);
      lido = trabalho ?? null;
      destino = destinoDoValorConcluido(trabalho);
    } catch (err) {
      console.error("[avisar-confirmacao] não li a carteira:", err);
    }

    // d205: no modelo de 15-11, a marca «Sem fatura» vem com a carteira (a leitura de `n` pode não a trazer).
    const taxas = lido?.noNovoModelo === true ? comSemFatura(taxasDaNegociacao(n), lido.semFactura) : taxasDaNegociacao(n);
    const modelo = modeloDaNegociacao(n.createdAt);
    /*
     * PAGO EM MÃO NUM TRABALHO DA PLATAFORMA — 04-11-2026 (d9, dono). *«Hoje
     * a confirmação não gera referência quando o trabalho foi combinado "na
     * plataforma" e o cliente pagou em mão.»* Passa a gerar, como no
     * dinheiro: o IVA (se o cliente lho pagou) e a taxa, pela conta do registo.
     */
    const emMao = lido != null && pagoAoProfissionalRegistado(n.formaDePagamento, lido.comoEntrou);
    /*
     * O MODELO DE 15-11 (d10): o parceiro recebeu do cliente; ao fechar nasce o
     * valor em atraso — a taxa da plataforma e o IVA dela —, com a referência.
     */
    const contaDaDivida = lido?.noNovoModelo === true
      ? taxaAPassarAClyon(valor, taxas, "normal", lido.reservaCent ?? 0, lido.ivaDaTaxaAssumido === true)
      : temDividaDoProfissional(n.formaDePagamento, modelo)
      ? dividaDoProfissional(valor, taxas)
      : emMao
        ? dividaDoRegistoEmMao(valor, taxas, lido?.valorQueEntrou)
        : null;
    const temDivida = contaDaDivida != null;
    /*
     * SEM REFERÊNCIA NA CONFIRMAÇÃO — d167 (CEO e dono, 30-11-2026). «A entidade
     * e a referência só devem ser criadas quando o profissional for fazer o
     * pagamento.» A dívida nasce aqui como sempre (prazos, bloqueio e carteira
     * leem-na das mesmas linhas), mas a referência já não: gera-se quando ele
     * carregar em «Pagar» na carteira, pelo total (`pagar-na-carteira.ts`). O
     * email e o aviso dizem quanto deve e mandam-no à carteira.
     */

    const perfil = await perfilDoProfissional(n.providerId);
    const email = typeof perfil?.email === "string" ? perfil.email : null;
    if (!email) return;

    /*
     * O aviso no telemóvel (27-10-2026), além do email. Nunca lança. Desde
     * 28-10-2026 (d4) diz o caso — na carteira, por cobrar, em dinheiro e o
     * que entrega à CLYON —, com a mesma regra do email. Sem o caso (a
     * carteira não se leu), sai o aviso de sempre.
     */
    await avisarProfissionalConfirmadoPorPush({
      email,
      pedidoId: dados.pedidoId,
      negociacaoId: dados.negociacaoId,
      caso: destino ? casoDoDestino(destino, temDivida) : null,
      liquido: quantoOProfissionalRecebe(valor, taxas),
      aPagarAClyon: contaDaDivida ? contaDaDivida.total : null,
      noNovoModelo: lido?.noNovoModelo === true,
      faturaUnica: taxas.faturaUnica === true,
      // d42: o IVA da taxa decide a frase («só a taxa» com o IVA a 0, também quando a CLYON o assume — d188).
      ivaDaTaxa: lido?.noNovoModelo === true && contaDaDivida ? contaDaDivida.iva : null,
    });
    if (!destino) return;

    await avisarTrabalhoConfirmado({
      para: email,
      nomeDoProfissional: String(perfil?.name ?? ""),
      pedidoId: dados.pedidoId,
      valorAcordado: valor,
      taxas: taxasDaNegociacao(n),
      destino,
      divida: contaDaDivida
        ? {
            ...contaDaDivida,
            noNovoModelo: lido?.noNovoModelo === true,
            // d163: contratado a partir de 16-12-2026 — a taxa sem IVA, faturada pela CLYON ao parceiro.
            faturaUnica: lido?.noNovoModelo === true && taxas.faturaUnica === true,
            // d167: sem números de referência — «Deve X € — pague na carteira».
            referencia: null,
          }
        : null,
      baseUrl: dados.baseUrl,
    });
  } catch (err) {
    console.error("[avisar-confirmacao] falhou:", err);
  }
}
