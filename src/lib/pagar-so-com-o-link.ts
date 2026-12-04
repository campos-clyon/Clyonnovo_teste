/**
 * O QUE VÊ QUEM ABRE O PEDIDO PELA LIGAÇÃO, SEM CONTA — d4 (21-11-2026), revisto
 * na d215 (04-12-2026).
 *
 * d4: o IBAN e o MB WAY do parceiro iam só a quem tinha conta. Mas as mensagens
 * de fecho dizem «os dados para pagar estão no seu pedido» — e quem só tinha a
 * ligação ficava sem forma de pagar.
 *
 * d215: quem tem uma ligação VÁLIDA do pedido vê o IBAN, o titular e o MB WAY do
 * parceiro CONTRATADO — só depois do contrato (quem chama já o garantiu:
 * `trabalhoQueSePodePagar` recusa uma negociação que não está «acordada», e a
 * negociação é a do contrato). O «Já paguei», a escolha de como paga e as faturas
 * continuam a ser de quem tem conta: a vista da ligação é uma lista própria de
 * campos, só de leitura — nunca a vista completa com campos tirados à mão.
 */

export const PAGAR_SEM_CONTA =
  "Paga diretamente a {parceiro}. Para registar o pagamento, crie a sua conta — leva um minuto.";

export const CRIAR_CONTA_PARA_PAGAR = "Criar conta";

export const PAGAR_SO_COM_CONTA = "Para registar o pagamento, entre na sua conta.";

export type CartaoDePagarSemConta = { titulo: string; texto: string };

const emEuros = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;

/** «Pagar a {parceiro} · {total}» e a frase de criar conta; sem total, só o parceiro. */
export function cartaoDePagarSemConta(parceiro: string, total: number | null): CartaoDePagarSemConta {
  const nome = parceiro.trim() || "o parceiro";
  return {
    titulo: `Pagar a ${nome}${total != null && Number.isFinite(total) ? ` · ${emEuros(total)}` : ""}`,
    texto: PAGAR_SEM_CONTA.replace("{parceiro}", nome),
  };
}

/** O que `GET /api/pagamentos/ao-parceiro` devolve sem ligação válida nem conta: sem IBAN, sem MB WAY, sem escolha. */
export function vistoParaQuemSoTemOLink(visto: {
  parceiro: string;
  conta?: { total: number | null } | null;
}) {
  return {
    pagaAoParceiro: true as const,
    convidado: true as const,
    parceiro: visto.parceiro,
    cartao: cartaoDePagarSemConta(visto.parceiro, visto.conta?.total ?? null),
  };
}

/** A vista completa (`oQueOClienteVeDoParceiro`), só os campos que a ligação lê. */
type VistaCompleta = {
  parceiro: string;
  frase?: string | null;
  paraPagar?: { iban: string | null; titular: string | null; mbway: string | null } | null;
  semDados?: string | null;
  dadosPorConfirmar?: boolean;
  dadosMudaram?: string | null;
  totalEmTexto?: string | null;
  perfilFiscal?: { fatura: string; guia: string | null } | null;
  faturaUnica?: boolean;
  conta?: { total: number | null } | null;
  registo?: { estado: string; pago: boolean; texto: string | null; botao: string; total: number | null } | null;
};

/**
 * d215: a vista de quem tem a ligação válida de um trabalho contratado. Lista
 * fechada: o parceiro, o total em texto, o IBAN / titular / MB WAY (já retidos
 * pelo servidor quando estão por confirmar ou o pagamento já está feito), os
 * avisos e o estado do registo. Sem as faturas, sem a conta em números, sem a
 * forma escolhida, sem opções e sem «Já paguei» — escrever é de quem tem conta.
 */
export function vistoParaQuemTemALigacao(visto: VistaCompleta) {
  const p = visto.paraPagar;
  return {
    pagaAoParceiro: true as const,
    convidado: true as const,
    parceiro: visto.parceiro,
    cartao: cartaoDePagarSemConta(visto.parceiro, visto.conta?.total ?? null),
    frase: visto.frase ?? null,
    paraPagar: p ? { iban: p.iban ?? null, titular: p.titular ?? null, mbway: p.mbway ?? null } : null,
    semDados: visto.semDados ?? null,
    dadosPorConfirmar: visto.dadosPorConfirmar === true,
    dadosMudaram: visto.dadosMudaram ?? null,
    totalEmTexto: visto.totalEmTexto ?? null,
    perfilFiscal: visto.perfilFiscal ? { fatura: visto.perfilFiscal.fatura, guia: visto.perfilFiscal.guia ?? null } : null,
    ...(visto.faturaUnica ? { faturaUnica: true as const } : {}),
    opcoes: [] as Array<{ id: string; curta: string; cliente: string }>,
    registo: visto.registo
      ? {
          estado: visto.registo.estado,
          pago: visto.registo.pago,
          texto: visto.registo.texto,
          podeDizerQuePagou: false as const,
          botao: visto.registo.botao,
          total: visto.registo.total,
        }
      : null,
  };
}

export type VistoDaLigacao = ReturnType<typeof vistoParaQuemTemALigacao>;
