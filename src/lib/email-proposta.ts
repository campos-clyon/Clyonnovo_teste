import { Resend } from "resend";
import { precoComBase, type BaseDoPreco } from "./base-do-preco";
import { notaDoPrecoParaOCliente } from "./itens-a-mais";
import { legivelNoResumo } from "./email-legivel-no-resumo";
import { e } from "./escapar-html";
import { estaPropostaEValidaAte } from "./frases-do-pedido";
import { linkDoPedido } from "./pedido-acesso";
import { urlDeAccao } from "./url-do-site";
import { comChave } from "./acesso-mvp";
import { quantoOProfissionalRecebe, type Taxas } from "./taxas-plataforma";
import type { DestinoDoValor } from "./carteira";
import { BUSINESS_EMAIL } from "./seo-data";
import { desdobramentoDoIva } from "./preco-do-cliente";
import { A_TAXA_E_O_IVA_DELA_PASSAM_A_CLYON, DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO, FICA_CONSIGO } from "./novo-modelo";
import { htmlDaLinhaDaApp } from "./linha-da-app-nas-propostas";


/**
 * O aviso de que há uma proposta à espera.
 *
 * Sem isto, a negociação só existia para quem tivesse o ecrã aberto — perder um
 * trabalho porque ninguém foi ver a página é a forma mais estúpida de o perder.
 * Desde 20-09-2026 a proposta já não morre à espera (ver `AS_PROPOSTAS_EXPIRAM`),
 * mas o aviso conta mais, não menos: é a única coisa que traz a pessoa de volta,
 * e agora não há prazo nenhum a fazer-lhe pressão por ela.
 *
 * O email diz o valor e leva um botão. Não pede resposta por email nem explica
 * o modelo: quem recebe isto já negociou uma vez, e o que precisa é de chegar
 * ao sítio onde carrega em "aceitar".
 *
 * Nunca lança. Um aviso que falha não pode desfazer a proposta que acabou de
 * ser gravada — ela existe, e o outro lado vê-a assim que abrir a conta.
 */

function euros(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toFixed(2).replace(".", ",") + " €";
}

function moldura(corpo: string): string {
  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        <tr><td style="background:#0B1929;padding:18px 28px;">
          <span style="color:#ffffff;font-size:17px;font-weight:700;letter-spacing:0.5px;">CLYON</span>
        </td></tr>
        <tr><td style="padding:26px 28px;">${corpo}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function botao(url: string, texto: string): string {
  return `<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <a href="${url}" style="display:inline-block;background:#00B4CC;color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:10px;font-size:15px;font-weight:600;">${texto}</a>
  </td></tr></table>`;
}

async function enviar(para: string, assunto: string, html: string): Promise<boolean> {
  const chave = process.env.RESEND_API_KEY_clyonsite ?? process.env.RESEND_API_KEY;
  if (!chave || !para || !para.includes("@")) return false;
  try {
    const resend = new Resend(chave);
    const { error } = await resend.emails.send({
      from: "CLYON <noreply@clyon.pt>",
      // Quem responde a um aviso fala com alguém, e não com o `noreply`.
      replyTo: BUSINESS_EMAIL,
      to: para,
      subject: assunto,
      html: legivelNoResumo(html),
    });
    if (error) {
      console.error("[email-proposta] Resend recusou:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email-proposta] falha ao enviar:", err);
    return false;
  }
}

// ── O valor único (d39, 15-11-2026) ──────────────────────────────────────────

/**
 * O VALOR ÚNICO, POR EMAIL — as mesmas linhas da mensagem do WhatsApp
 * (`linhasDoValorUnico`): sem nomes nem lista, e «Responda SIM». Só sai quando
 * a equipa carrega em «Enviar por email» na Mesa. A resposta vai à CLYON.
 */
export async function avisarClienteDoValorUnico(p: {
  para: string;
  pedidoId: number;
  linhas: string[];
  valorComIva: string;
}): Promise<boolean> {
  const [ola, ...resto] = p.linhas;
  return enviar(
    p.para,
    `O seu orçamento: ${p.valorComIva} — pedido #${p.pedidoId}`,
    moldura(`
      <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
      <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#0B1929;">${e(ola ?? "")}</h1>
      ${resto
        .map((l) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${e(l).replace("Responda SIM", "Responda SIM a este email")}</p>`)
        .join("")}`),
  );
}

/**
 * FORA DA ZONA, POR EMAIL — d128 (25-11-2026): o «Cancelar e avisar o
 * cliente» de quem não tem telemóvel. O texto é o mesmo do WhatsApp
 * (`mensagemDoForaDaZona`).
 */
export async function avisarClienteForaDaZona(p: { para: string; pedidoId: number; texto: string }): Promise<boolean> {
  return enviar(
    p.para,
    `O seu pedido #${p.pedidoId} na CLYON`,
    moldura(`
      <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${e(p.texto)}</p>`),
  );
}

// ── O profissional propôs: avisar o cliente ─────────────────────────────────

export async function avisarClienteDaProposta(p: {
  para: string;
  nomeDoCliente: string | null;
  pedidoId: number;
  profissionalNome: string;
  /**
   * O PREÇO DELE — o que paga, já com a taxa CLYON, sem IVA. Ver
   * `preco-do-cliente.ts`. Chama-se `preco`, e não `valor`, para ninguém lhe
   * passar o valor do profissional sem dar por isso: era o que isto recebia
   * até 29-09-2026.
   */
  preco: number;
  /**
   * O PREÇO JÁ LEVA O IVA? — 01-10-2026, obrigatório. Com IVA incluído desde
   * `IVA_INCLUIDO_DESDE`; sem IVA nas negociações abertas antes do corte.
   */
  ivaIncluido: boolean;
  /**
   * DE QUE É FEITO O PREÇO — 03-10-2026. *«Quero que mostre o valor sem IVA e
   * o valor com IVA, para o cliente saber o que está pagando.»* Com IVA
   * incluído, o sem IVA e o imposto vão ao lado do preço. Ver
   * `desdobramentoDoIva`.
   */
  semIvaEIva?: { semIva: number; iva: number } | null;
  /**
   * QUEM PASSA A FATURA DO TRABALHO — no modelo de 15-11 (d17): «Fatura com IVA»
   * ou «Fatura com isenção de IVA (art. 53.º)», pelo perfil do parceiro.
   */
  fatura?: string | null;
  /** Pelo trabalho todo, ou por carga. Por carga, o valor leva a unidade. */
  base?: BaseDoPreco;
  /**
   * ATÉ QUANDO VALE — d91 (23-11-2026): «sexta-feira, 27/11», com o interruptor
   * «Validade dos orçamentos» ligado (d62); null com ele desligado.
   */
  validaAte?: string | null;
  /**
   * O link do pedido, para quem não tem conta.
   *
   * Vazio quando o cliente tem conta: aí o email aponta para /conta, e o link
   * que ele guardou continua a valer. Cada token novo mata o anterior, por
   * isso só se emite um quando não há outro caminho.
   */
  token: string;
  baseUrl?: string;
  /**
   * d106 (24-11-2026, v3 da d107, secção 0): a linha da app CLYON, com a
   * ligação NOSSA da pessoa — só com o interruptor das Configs ligado, uma vez
   * por pessoa (`linhaDaAppParaEsteAviso`). Sem ela, o email de sempre.
   */
  linhaDaApp?: { link: string } | null;
}): Promise<boolean> {
  const base = p.baseUrl ?? urlDeAccao();
  const url = p.token ? linkDoPedido(base, p.token) : `${base}/conta`;
  const nome = p.nomeDoCliente?.trim().split(/\s+/)[0];

  return enviar(
    p.para,
    // O preço inteiro, com os cêntimos: com a taxa lá dentro, 367,50 € a
    // arredondar para «368 €» no assunto era um número que não está em lado
    // nenhum do ecrã.
    `Tem uma proposta de ${precoComBase(euros(p.preco), p.base ?? "total")} — pedido #${p.pedidoId}`,
    moldura(`
      <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
      <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#0B1929;">
        ${nome ? `${e(nome)}, tem` : "Tem"} uma proposta
      </h1>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#334155;">
        <strong>${e(p.profissionalNome)}</strong> propôs
        <strong>${precoComBase(euros(p.preco), p.base ?? "total")}</strong> para o seu trabalho,
        ${
          p.ivaIncluido
            ? `com IVA incluído${p.semIvaEIva ? ` (${e(desdobramentoDoIva(p.semIvaEIva))})` : ""}`
            : "sem IVA"
        }.${p.fatura ? ` ${e(p.fatura)}, passada pelo parceiro.` : ""}
      </p>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#334155;">
        ${e(oQuePodeFazer(p.validaAte ?? null))}
      </p>
      ${
        // Por carga, a unidade; pelo trabalho todo, os itens a mais pela tabela das peças (eram 32 € a 22-10-2026).
        notaDoPrecoParaOCliente(p.base ?? "total")
          ? `<p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#92400e;">${e(notaDoPrecoParaOCliente(p.base ?? "total"))}</p>`
          : ""
      }
      ${botao(url, "Ver a proposta")}${p.linhaDaApp ? htmlDaLinhaDaApp(p.linhaDaApp.link) : ""}`),
  );
}

/**
 * O QUE O CLIENTE PODE FAZER COM A PROPOSTA — d91 (23-11-2026, 3.11).
 *
 * Dizia «A proposta fica de pé até lhe responder. Pode demorar o tempo que
 * precisar para decidir.», e desde a d62 a proposta tem validade e o pedido
 * fecha. Com a validade ligada, o dia; desligada, sem ele. Nada adiantado
 * (`SEM_PAGAMENTO_ADIANTADO`), sem prometer «quando» se paga.
 */
export function oQuePodeFazer(validaAte: string | null): string {
  const resto = "Pode aceitá-la, propor outro valor ou esperar por mais propostas — e não paga nada adiantado.";
  return validaAte ? `${estaPropostaEValidaAte(validaAte)} ${resto}` : resto;
}

// ── O cliente propôs: avisar o profissional ─────────────────────────────────

export async function avisarProfissionalDaProposta(p: {
  para: string;
  nomeDoProfissional: string;
  pedidoId: number;
  valor: number;
  /** Pelo trabalho todo, ou por carga. Por carga, o valor leva a unidade. */
  base?: BaseDoPreco;
  /**
   * As taxas DESTA negociação — obrigatórias de propósito.
   *
   * O líquido saía das de origem (6 %) escritas no código, e a 29-09-2026 a
   * comissão passou a ser 11 % do que o cliente paga: 6,55 % ao profissional.
   * O email prometia-lhe 1,92 € a mais por cada 350 € — por escrito.
   */
  taxas: Taxas;
  /** O token da negociação dele. */
  token: string;
  baseUrl?: string;
  /**
   * A negociação segue o modelo de 15-11 (d65): o cliente paga-lhe a ele, e o
   * valor não vem «já com a taxa descontada» — fica com ele, e a taxa passa-a
   * à CLYON. Ausente = o texto de sempre (os Trabalhos CLYON do modelo antigo).
   */
  noNovoModelo?: boolean;
}): Promise<boolean> {
  const base = p.baseUrl ?? urlDeAccao();
  const url = comChave(`${base}/profissionais/pedidos/${p.token}`);
  const nome = p.nomeDoProfissional?.trim().split(/\s+/)[0];
  const liquido = quantoOProfissionalRecebe(p.valor, p.taxas);

  return enviar(
    p.para,
    `Contraproposta de ${precoComBase(`${p.valor.toFixed(0)} €`, p.base ?? "total")} — pedido #${p.pedidoId}`,
    moldura(`
      <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
      <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#0B1929;">
        ${nome ? `${e(nome)}, o` : "O"} cliente respondeu
      </h1>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#334155;">
        Está a propor <strong>${precoComBase(euros(p.valor), p.base ?? "total")}</strong> ${
          p.noNovoModelo
            ? `— ${FICA_CONSIGO} <strong>${precoComBase(euros(liquido), p.base ?? "total")}</strong>; ${A_TAXA_E_O_IVA_DELA_PASSAM_A_CLYON}.`
            : `— recebe
        <strong>${precoComBase(euros(liquido), p.base ?? "total")}</strong>, já com a taxa da plataforma descontada.`
        }
      </p>
      ${botao(url, "Responder")}
      <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#94a3b8;">
        A contraproposta fica à sua espera enquanto o pedido estiver aberto. Quanto mais cedo
        responder, menos hipóteses há de o cliente fechar com outro.
      </p>`),
  );
}

/**
 * O QUE O EMAIL DO TRABALHO CONFIRMADO DIZ, conforme o dinheiro — 29-09-2026.
 *
 * Dizia sempre «ficaram disponíveis na sua carteira — pode pedir a
 * transferência quando quiser». Em três casos, só um é esse:
 *
 *   · DISPONÍVEL — pago pela plataforma e confirmado: aí sim, está na
 *     carteira e pode pedir o levantamento;
 *   · POR COBRAR — confirmado, mas o cliente ainda não pagou: prometer-lhe
 *     uma transferência era a CLYON a oferecer dinheiro que não recebeu;
 *   · EM MÃO — pago em dinheiro, no local: não há nada a transferir, e
 *     mandá-lo à carteira era mandá-lo procurar o que já tem no bolso.
 *
 * Quem decide qual dos três é `destinoDoValorConcluido`, em `carteira.ts` —
 * a mesma regra da carteira, para o email nunca dizer outra coisa do que o
 * painel. Função pura, para os três casos se poderem provar sem mandar nada.
 */
export function textoDoTrabalhoConfirmado(p: {
  pedidoId: number;
  /** O que lhe fica deste trabalho — já com as taxas DA negociação. */
  liquido: number;
  destino: DestinoDoValor;
  /**
   * EM DINHEIRO COM IVA INCLUÍDO, O QUE ELE DEVE À CLYON — 01-10-2026, e a
   * referência para o pagar, quando já foi gerada. Ver
   * `cobrar-divida-do-profissional.ts`.
   */
  divida?: DividaNoEmail | null;
}): { assunto: string; corpo: string; botao: string } {
  const valor = `<strong>${euros(p.liquido)}</strong>`;
  /*
   * NO MODELO DE 15-11-2026 (d16): o cliente pagou-lhe diretamente o preço com IVA,
   * e a fatura do trabalho é dele. O que passa à CLYON é só a taxa da plataforma e
   * o IVA dela — o valor em atraso, com 4 dias para o pagar. Não se diz «em dinheiro»
   * (pode ter sido por transferência ou MB WAY) nem «o IVA é da CLYON».
   */
  if (p.destino === "em_mao" && p.divida?.noNovoModelo) {
    const d = p.divida;
    /*
     * d163: NA FATURA ÚNICA (contratado a partir de 16-12-2026) a dívida não tem
     * IVA — passa à CLYON só a taxa, sem IVA, e a CLYON fatura-lha (isenta). A
     * fatura dele ao cliente é pelo total.
     */
    const unica = d.faturaUnica === true;
    /*
     * d42 (02-12-2026): a frase decide-se pelo VALOR do IVA da taxa. A 0 sem ser a
     * fatura única (a CLYON assumiu o IVA da taxa — d188), o parceiro passa só a taxa:
     * nunca «e o IVA dela». A fatura dele ao cliente é a do modelo de sempre.
     */
    const soATaxa = !unica && d.iva === 0;
    /*
     * SEM NÚMEROS DE REFERÊNCIA — d167 (CEO e dono, 30-11-2026). A referência
     * gera-se na hora, na carteira, quando ele carrega em «Pagar» (pelo total,
     * ou só de alguns trabalhos): o email diz quanto deve e manda-o lá.
     */
    const comoPagar = COMO_PAGAR_NA_CARTEIRA;
    return {
      assunto: `Trabalho #${p.pedidoId} confirmado — passe à CLYON a taxa da plataforma`,
      corpo: unica
        ? "O cliente confirmou o trabalho. Emita-lhe uma só fatura, pelo total que ele lhe pagou, e " +
          "junte-a ao pedido. A taxa da plataforma é da CLYON, sem IVA (a CLYON fatura-lha, isenta, art. 53.º do CIVA): " +
          `<strong>${euros(d.total)}</strong>, a passar à CLYON em ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias. ${comoPagar} ` +
          "Só fica em atraso se os dias passarem; aí, a conta fica suspensa até pagar."
        : soATaxa
        ? "O cliente confirmou o trabalho. O que ele lhe pagou é seu: emita-lhe a fatura do trabalho e " +
          "junte-a ao pedido. A taxa da plataforma é da CLYON, sem IVA: " +
          `<strong>${euros(d.total)}</strong>, a passar à CLYON em ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias. ${comoPagar} ` +
          "Só fica em atraso se os dias passarem; aí, a conta fica suspensa até pagar."
        : "O cliente confirmou o trabalho. O que ele lhe pagou é seu: emita-lhe a fatura do trabalho e " +
          "junte-a ao pedido. A taxa da plataforma e o IVA dela são da CLYON: " +
          `<strong>${euros(d.total)}</strong> (${euros(d.comissao)} de taxa e ${euros(d.iva)} de IVA dela), ` +
          `a passar à CLYON em ${DIAS_PARA_PAGAR_O_VALOR_EM_ATRASO} dias. ${comoPagar} ` +
          "Só ficam em atraso se os dias passarem; aí, a conta fica suspensa até pagar.",
      botao: "Abrir a carteira",
    };
  }
  if (p.destino === "em_mao" && p.divida) {
    /*
     * "O cliente paga ao profissional, no local, o preço COM IVA; o
     *  profissional fica a DEVER à CLYON o IVA + a comissão, e paga essa
     *  dívida por referência, gerada quando o trabalho em dinheiro é
     *  confirmado." — decisão do dono, 01-10-2026.
     *
     * O email da confirmação é o momento em que a dívida nasce: diz o que é
     * dele, o que é da CLYON e porquê, e traz a referência quando a há.
     */
    const d = p.divida;
    /*
     * SEM NÚMEROS DE REFERÊNCIA — d167 (CEO e dono, 30-11-2026). A referência
     * gera-se na hora, na carteira, quando ele carrega em «Pagar» (pelo total,
     * ou só de alguns trabalhos): o email diz quanto deve e manda-o lá.
     */
    const comoPagar = COMO_PAGAR_NA_CARTEIRA;
    return {
      assunto: `Trabalho #${p.pedidoId} confirmado — entregue à CLYON o IVA e a taxa da plataforma`,
      corpo:
        `Este trabalho foi pago em dinheiro no local, com IVA incluído: dos ` +
        `${euros(d.recebidoDoCliente)} que recebeu, ${valor} são seus. Os ` +
        `<strong>${euros(d.total)}</strong> restantes — ${euros(d.iva)} de IVA e ` +
        `${euros(d.comissao)} de taxa da plataforma — são da CLYON. ${comoPagar}`,
      botao: "Abrir a carteira",
    };
  }
  if (p.destino === "em_mao") {
    return {
      assunto: `Trabalho #${p.pedidoId} confirmado — pago em dinheiro, no local`,
      corpo:
        `Este trabalho foi pago em dinheiro no local: os ${valor} já estão consigo, ` +
        "e não há nada a transferir.",
      botao: "Abrir o painel",
    };
  }
  if (p.destino === "por_cobrar") {
    return {
      assunto: `Trabalho #${p.pedidoId} confirmado — à espera do pagamento do cliente`,
      corpo:
        `Os ${valor} — o acordado, já com a taxa da plataforma descontada — passam para a sua ` +
        "carteira assim que o pagamento do cliente entrar.",
      botao: "Abrir a carteira",
    };
  }
  return {
    assunto: `Trabalho #${p.pedidoId} confirmado — ${euros(p.liquido)} na sua carteira`,
    corpo:
      `${valor} ficaram disponíveis na sua carteira — o acordado, já com a taxa da plataforma ` +
      "descontada. Pode pedir a transferência na carteira quando quiser.",
    botao: "Abrir a carteira",
  };
}

/**
 * O trabalho foi confirmado — e o que isso quer dizer ao dinheiro dele.
 *
 * É o email mais fácil de justificar do sistema inteiro: é a notícia do fim
 * do trabalho. Sem isto, a confirmação acontecia em silêncio — o painel só
 * actualiza quando ele lá volta, e voltava sem saber o que tinha mudado. Foi
 * exactamente o que aconteceu no primeiro trabalho fechado pela plataforma:
 * confirmado no backoffice, e o profissional sem nenhum sinal.
 *
 * Sem token e sem link mágico: a carteira exige entrar com a palavra-passe,
 * e um email sobre dinheiro não deve carregar credenciais.
 */
/** Como se paga o que se deve à CLYON — d167: na carteira, em «Pagar», sem números de referência no email. */
export const COMO_PAGAR_NA_CARTEIRA =
  "Pague-os na sua carteira, em «Pagar» — a referência Multibanco (ou o MB WAY) gera-se na hora, e pode juntar vários trabalhos num só pagamento.";

/** A dívida do dinheiro com IVA incluído, como o email a diz. */
export type DividaNoEmail = {
  recebidoDoCliente: number;
  iva: number;
  comissao: number;
  total: number;
  referencia?: { entidade: string | null; referencia: string | null; expiraEm: Date | null } | null;
  /** O trabalho segue o modelo de 15-11 (d16): `iva` é o IVA da taxa, e o cliente pagou-lhe a ele. */
  noNovoModelo?: boolean;
  /** d163: contratado a partir de 16-12-2026 — a taxa sem IVA (`iva` = 0), faturada pela CLYON ao parceiro. */
  faturaUnica?: boolean;
};

export async function avisarTrabalhoConfirmado(p: {
  para: string;
  nomeDoProfissional: string;
  pedidoId: number;
  /** O valor ACORDADO — o líquido calcula-se aqui, como nos outros. */
  valorAcordado: number;
  /**
   * As taxas DESTA negociação — obrigatórias pela mesma razão do aviso da
   * contraproposta. Em dinheiro, a comissão dele é zero: sem isto o email
   * dizia-lhe que a carteira tinha 94 % do que ele recebeu em mão.
   */
  taxas: Taxas;
  /**
   * Onde fica o valor — obrigatório de propósito. Ver
   * `textoDoTrabalhoConfirmado`: esquecê-lo era voltar a prometer a todos uma
   * transferência.
   */
  destino: DestinoDoValor;
  /** Em dinheiro com IVA incluído: o que ele deve à CLYON, e a referência. */
  divida?: DividaNoEmail | null;
  baseUrl?: string;
}): Promise<boolean> {
  const base = p.baseUrl ?? urlDeAccao();
  const url = comChave(`${base}/profissionais/painel`);
  const nome = p.nomeDoProfissional?.trim().split(/\s+/)[0];
  const liquido = quantoOProfissionalRecebe(p.valorAcordado, p.taxas);
  const t = textoDoTrabalhoConfirmado({
    pedidoId: p.pedidoId,
    liquido,
    destino: p.destino,
    divida: p.divida ?? null,
  });

  return enviar(
    p.para,
    t.assunto,
    moldura(`
      <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
      <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#0B1929;">
        ${nome ? `${e(nome)}, o` : "O"} trabalho foi confirmado
      </h1>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#334155;">
        ${t.corpo}
      </p>
      ${botao(url, t.botao)}`),
  );
}

// ── Os escolhidos não responderam: avisar o cliente (d6, 11-11-2026) ────────

/**
 * O email do aviso «escolhidos sem resposta». Os textos chegam prontos de
 * `escolhidos-sem-resposta.ts`; cada saída é um botão para o pedido, onde o
 * cliente a confirma. Sem valores: não há número novo a dar. Nunca lança.
 */
export async function avisarClienteDosEscolhidosSemResposta(p: {
  para: string;
  email: {
    assunto: string;
    abertura: string;
    pergunta: string | null;
    blocos: Array<{ titulo: string; texto: string }>;
    nota: string | null;
    fecho: string;
  };
  /** A ligação do pedido: a página com os botões. */
  ligacao: string;
}): Promise<boolean> {
  const paragrafo = (texto: string) =>
    `<p style="margin:0 0 14px;color:#334155;font-size:15px;line-height:1.6;">${e(texto)}</p>`;
  const blocos = p.email.blocos
    .map(
      (b) =>
        `${botao(p.ligacao, e(b.titulo))}
      <p style="margin:8px 0 20px;color:#475569;font-size:14px;line-height:1.6;text-align:center;">${e(b.texto)}</p>`,
    )
    .join("\n");
  return enviar(
    p.para,
    p.email.assunto,
    moldura(`
      ${p.email.abertura.split("\n\n").map(paragrafo).join("\n")}
      ${p.email.nota ? paragrafo(p.email.nota) : ""}
      ${p.email.pergunta ? `<p style="margin:0 0 16px;color:#0f172a;font-size:16px;font-weight:700;">${e(p.email.pergunta)}</p>` : ""}
      ${blocos}
      ${paragrafo(p.email.fecho)}`),
  );
}
