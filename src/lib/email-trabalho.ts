/**
 * Os emails da fase em que já há dinheiro em jogo.
 *
 * Dois momentos, e nenhum deles pode depender de alguém se lembrar de abrir o
 * site: o profissional saber que foi contratado — com a morada, que só agora
 * pode sair — e o cliente saber que o trabalho está feito e que falta
 * confirmá-lo.
 *
 * O segundo é o que fecha o trabalho. Sem ele, o prazo de sete dias corria
 * sem o cliente saber sequer que estava a correr, e a libertação automática
 * deixava de ser um prazo para passar a ser uma surpresa.
 *
 * Como nos outros emails: o que vem de um formulário é escapado antes de
 * entrar no HTML — ver escapar-html.ts.
 */

import { Resend } from "resend";
import { legivelNoResumo } from "./email-legivel-no-resumo";
import { e } from "./escapar-html";
import { linkDoPedido } from "./pedido-acesso";
import { urlDeAccao } from "./url-do-site";
import { comChave } from "./acesso-mvp";
import { promessaDaForma, prazoDoEmailPorExtenso } from "./pagamento-na-plataforma";
import { quemConfirmaAntesDeMarcar } from "./trabalho";
import { modeloDaNegociacao } from "./iva-incluido";
import { QUEM_FACTURA_EM_PALAVRAS, QUEM_FATURA_NA_FATURA_UNICA, QUEM_FATURA_NO_NOVO_MODELO } from "./identificacao-legal";
import { BUSINESS_EMAIL } from "./seo-data";

import { NOMES_DOS_SERVICOS } from "./service-categories";
import { A_TAXA_E_O_IVA_DELA_PASSAM_A_CLYON, FICA_CONSIGO_E_PASSA_A_CLYON_NO_INICIO } from "./novo-modelo";
import { PRAZO_DEPOIS_DE_CONFIRMAR } from "./como-recebe-no-novo-modelo";

/** d163: a legenda do «Fica consigo» na fatura única (contratado a partir de 15-12-2026). */
const FICA_CONSIGO_NA_FATURA_UNICA = "Fica consigo; passa à CLYON só a taxa da plataforma, sem IVA";
const ETIQUETAS_DE_SERVICO: Record<string, string> = NOMES_DOS_SERVICOS;

function euros(v: number | null): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toFixed(2).replace(".", ",") + " €";
}

/**
 * A FATURA ÚNICA NO RODAPÉ — d163 (contratado a partir de 15-12-2026): uma só
 * fatura ao cliente, a do parceiro, pelo total; a taxa da plataforma é a CLYON
 * que a fatura ao parceiro.
 */
export const RODAPE_DA_FATURA_UNICA = QUEM_FATURA_NA_FATURA_UNICA;

/** `novoModelo`: o trabalho segue o modelo de 15-11 (duas faturas) — d16; `faturaUnica`: a de 15-12 (d163). */
function moldura(titulo: string, corpo: string, novoModelo = false, faturaUnica = false): string {
  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(titulo)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        <tr><td style="background:#0B1929;padding:20px 32px;">
          <span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:0.5px;">CLYON</span>
        </td></tr>
        <tr><td style="padding:28px 32px;">${corpo}</td></tr>
        <tr><td style="background:#f8fafc;padding:18px 32px;border-top:1px solid #e2e8f0;">
          <p style="margin:0;font-size:12px;line-height:1.5;color:#94a3b8;">
            A CLYON liga clientes a parceiros independentes. Quem executa o trabalho
            é o parceiro. ${faturaUnica ? RODAPE_DA_FATURA_UNICA : novoModelo ? QUEM_FATURA_NO_NOVO_MODELO : QUEM_FACTURA_EM_PALAVRAS}
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function chave(): string | null {
  // Mesmo nome que o resto do projecto usa — ver a nota em email-pedido.ts.
  return process.env.RESEND_API_KEY_clyonsite ?? process.env.RESEND_API_KEY ?? null;
}

async function enviar(para: string, assunto: string, html: string, etiqueta: string) {
  const k = chave();
  if (!k) {
    console.warn(`[${etiqueta}] RESEND_API_KEY_clyonsite em falta — email não enviado.`);
    return false;
  }
  if (!para || !para.includes("@")) return false;
  try {
    const resend = new Resend(k);
    const { error } = await resend.emails.send({
      from: "CLYON <noreply@clyon.pt>",
      /*
       * RESPONDER VAI TER A ALGUÉM — 29-09-2026.
       *
       * O email ao cliente diz «responda a este email antes disso — tratamos
       * do assunto», e saía de um `noreply`: a resposta de quem tinha um
       * problema com o trabalho não chegava a ninguém.
       */
      replyTo: BUSINESS_EMAIL,
      to: para,
      subject: assunto,
      html: legivelNoResumo(html),
    });
    if (error) {
      console.error(`[${etiqueta}] Resend recusou:`, error);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[${etiqueta}] falha ao enviar:`, err);
    return false;
  }
}

// ── 1. O profissional foi contratado ────────────────────────────────────────

export type AvisoDeContratacao = {
  paraEmail: string;
  paraNome: string;
  pedidoId: number;
  serviceType: string | null;
  /** Agora pode sair: o trabalho é dele. */
  morada: string | null;
  contactoNome: string | null;
  contactoTelefone: string | null;
  recebeLiquido: number | null;
  /**
   * COMO O CLIENTE PAGA ESTE TRABALHO — obrigatório de propósito (29-09-2026).
   *
   * É o que decide a frase do dinheiro: pela plataforma recebe da CLYON depois
   * da confirmação; em dinheiro recebe do cliente, no local, por inteiro.
   * Opcional, quem se esquecesse de o passar mandava a versão da plataforma a
   * quem vai receber em notas. Nulo = na plataforma.
   */
  formaDePagamento: string | null;
  /**
   * Quando a negociação abriu — obrigatório (01-10-2026). Em dinheiro com IVA
   * incluído a frase do dinheiro é outra: o cliente paga o preço com IVA ao
   * profissional, e ele entrega à CLYON o IVA e a comissão.
   */
  criadaEm: Date | string | null;
  /**
   * EM DINHEIRO COM IVA INCLUÍDO, OS NÚMEROS DA ENTREGA — 01-10-2026. O
   * cliente paga-lhe o preço com IVA, e ele entrega à CLYON o IVA e a
   * comissão. Dito no email de contratação, ele sabe antes de ir quanto vai
   * receber em notas e quanto não é dele. Nulo em tudo o resto.
   */
  dividaEmDinheiro?: { recebidoDoCliente: number; total: number } | null;
  /**
   * Um Trabalho CLYON (oferta de valor fixo): quem confirma é a CLYON, com o
   * cliente — a frase de quem confirma muda, o prazo é o mesmo (10-11-2026, d28).
   */
  ofertaClyon?: boolean;
  /**
   * O MODELO DE 15-11-2026 (d10): o cliente paga-lhe o total com IVA, e ele passa à
   * CLYON a taxa da plataforma e o IVA dela. Nulo fora do modelo novo.
   */
  novoModelo?: {
    recebidoDoCliente: number;
    aPassarAClyon: number;
    /** d4: o regime de IVA do parceiro — «com IVA» só a quem tem regime normal. Sem ele, não se diz. */
    regime?: "normal" | "isento" | null;
    /**
     * d163: contratado a partir de 15-12-2026 — passa ao cliente uma só fatura,
     * pelo total, e à CLYON só a taxa, sem IVA (a CLYON fatura-lha, isenta).
     */
    faturaUnica?: boolean;
  } | null;
  /**
   * O DIA COMBINADO, em palavras — d131 (26-11-2026): o que ele confirmou à
   * Vitória («quarta-feira, 2 de dezembro, de manhã (até às 13h30)»). Nulo
   * quando não há dia combinado.
   */
  quando?: string | null;
  baseUrl?: string;
};

export async function avisarQueFoiContratado(p: AvisoDeContratacao): Promise<boolean> {
  const base = p.baseUrl ?? urlDeAccao();
  const servico = ETIQUETAS_DE_SERVICO[p.serviceType ?? ""] ?? p.serviceType ?? "Serviço";
  const promessa = promessaDaForma(p.formaDePagamento, modeloDaNegociacao(p.criadaEm), p.novoModelo != null, p.novoModelo?.faturaUnica === true);

  const corpo = `
    <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0B1929;">
      O trabalho é seu${p.paraNome ? `, ${e(p.paraNome.split(/\s+/)[0])}` : ""}
    </h1>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">
      O cliente contratou-o para <strong>${e(servico)}</strong>.
      ${promessa.emailProAoContratar}
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;margin-bottom:20px;">
      <tr><td style="padding:16px 18px;">
        <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#047857;">${p.novoModelo ? "Fica consigo" : "Recebe"}</p>
        <p style="margin:0;font-size:28px;font-weight:700;color:#047857;">${euros(p.recebeLiquido)}</p>
        <p style="margin:4px 0 0;font-size:12px;color:#059669;">${
          // d4: no modelo de 15-11 a frase única, e o valor sem IVA ao lado.
          p.novoModelo
            ? `${p.novoModelo.faturaUnica ? FICA_CONSIGO_NA_FATURA_UNICA : FICA_CONSIGO_E_PASSA_A_CLYON_NO_INICIO} · o valor é sem IVA`
            : promessa.proLegendaDoValor
        }</p>
        ${
          p.novoModelo?.faturaUnica
            ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#065f46;">
                 O cliente paga-lhe <strong>${euros(p.novoModelo.recebidoDoCliente)}</strong>${p.novoModelo.regime === "normal" ? ", com IVA" : ""},
                 e passa-lhe uma só fatura, pelo total. Quando o trabalho fechar, passa à CLYON só a taxa da plataforma, sem IVA
                 — <strong>${euros(p.novoModelo.aPassarAClyon)}</strong> — pela referência da sua carteira, ${PRAZO_DEPOIS_DE_CONFIRMAR};
                 a CLYON fatura-lha, isenta (art. 53.º do CIVA).
               </p>`
            : p.novoModelo
            ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#065f46;">
                 O cliente paga-lhe <strong>${euros(p.novoModelo.recebidoDoCliente)}</strong>${p.novoModelo.regime === "normal" ? ", com IVA" : ""}.
                 Quando o trabalho fechar, ${A_TAXA_E_O_IVA_DELA_PASSAM_A_CLYON} — <strong>${euros(p.novoModelo.aPassarAClyon)}</strong> —
                 pela referência da sua carteira, ${PRAZO_DEPOIS_DE_CONFIRMAR}.
               </p>`
            : p.dividaEmDinheiro
            ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#065f46;">
                 O cliente paga-lhe <strong>${euros(p.dividaEmDinheiro.recebidoDoCliente)}</strong> em dinheiro, com IVA.
                 Depois da confirmação, entrega à CLYON <strong>${euros(p.dividaEmDinheiro.total)}</strong>
                 (IVA e taxa da plataforma) por referência MB WAY ou Multibanco.
               </p>`
            : ""
        }
      </td></tr>
    </table>

    ${
      p.quando
        ? `<table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border-radius:12px;margin-bottom:20px;">
             <tr><td style="padding:16px 18px;">
               <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#64748b;">Dia combinado</p>
               <p style="margin:0;font-size:15px;line-height:1.5;color:#0B1929;">${e(p.quando)}</p>
             </td></tr>
           </table>`
        : ""
    }

    ${
      p.morada
        ? `<table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border-radius:12px;margin-bottom:20px;">
             <tr><td style="padding:16px 18px;">
               <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#64748b;">Onde</p>
               <p style="margin:0;font-size:15px;line-height:1.5;color:#0B1929;">${e(p.morada)}</p>
               <p style="margin:10px 0 0;font-size:14px;">
                 <a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.morada)}" style="color:#0077B6;text-decoration:none;font-weight:600;">Abrir no Google Maps</a>
                 <span style="color:#cbd5e1;"> &nbsp;·&nbsp; </span>
                 <a href="https://waze.com/ul?q=${encodeURIComponent(p.morada)}&navigate=yes" style="color:#0077B6;text-decoration:none;font-weight:600;">Abrir no Waze</a>
               </p>
               ${
                 p.contactoNome || p.contactoTelefone
                   ? `<p style="margin:10px 0 0;font-size:15px;color:#0B1929;">
                        ${p.contactoNome ? e(p.contactoNome) : ""}${
                          p.contactoTelefone
                            ? ` · <a href="tel:${e(p.contactoTelefone)}" style="color:#0077B6;">${e(p.contactoTelefone)}</a>`
                            : ""
                        }
                      </p>`
                   : ""
               }
             </td></tr>
           </table>`
        : ""
    }

    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="${comChave(`${base}/profissionais/painel?ecra=trabalhos`)}" style="display:inline-block;background:#00B4CC;color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:10px;font-size:15px;font-weight:600;">
          Ver o trabalho
        </a>
      </td></tr>
    </table>

    <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#94a3b8;">
      Quando estiver feito, carregue em «Está feito» na sua conta — não precisa de fotografias.
      ${quemConfirmaAntesDeMarcar(p.ofertaClyon === true)}
      ${promessa.emailProParaQueServeAProva}
    </p>`;

  return enviar(
    p.paraEmail,
    `Foi contratado — pedido #${p.pedidoId}`,
    moldura("O trabalho é seu", corpo, p.novoModelo != null, p.novoModelo?.faturaUnica === true),
    "email-contratado",
  );
}

// ── 1b. O cliente recusou a proposta (S8, 28-10-2026) ──────────────────────
//
// O mesmo texto do aviso no telemóvel (`avisoSemOTrabalho`, d5), por email:
// quem propôs fica a saber que o cliente não seguiu com a proposta dele.

export async function avisarQueOClienteRecusou(p: {
  paraEmail: string;
  paraNome: string | null;
  pedidoId: number;
  baseUrl?: string;
}): Promise<boolean> {
  const { avisoSemOTrabalho } = await import("./textos-dos-avisos-ao-profissional");
  const aviso = avisoSemOTrabalho({ pedidoId: p.pedidoId, porque: "desistiu" });
  const base = p.baseUrl ?? urlDeAccao();
  const corpo = `
    <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0B1929;">${e(aviso.title)}</h1>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">${e(aviso.body)}</p>
    <table cellpadding="0" cellspacing="0"><tr><td style="border-radius:12px;background:#00B4CC;">
      <a href="${e(comChave(`${base}/profissionais/painel`))}" style="display:inline-block;padding:12px 22px;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;">
        Ver os pedidos novos
      </a>
    </td></tr></table>`;
  return enviar(p.paraEmail, `${aviso.title} — pedido #${p.pedidoId}`, moldura(aviso.title, corpo), "email-recusada");
}

// ── 2. O cliente tem de confirmar ───────────────────────────────────────────

export type PedidoDeConfirmacao = {
  paraEmail: string;
  paraNome: string | null;
  pedidoId: number;
  profissionalNome: string;
  /** Um link novo: o anterior deixa de servir. */
  token: string;
  quantasFotos: number;
  diasParaConfirmar: number;
  /** Como o cliente paga — obrigatório pela mesma razão do aviso de contratação. */
  formaDePagamento: string | null;
  /**
   * Quando a negociação abriu — obrigatório (01-10-2026). Em dinheiro com IVA
   * incluído a frase do dinheiro é outra: o cliente paga o preço com IVA ao
   * profissional, e ele entrega à CLYON o IVA e a comissão.
   */
  criadaEm: Date | string | null;
  /** O modelo de 15-11-2026 (d10): o cliente paga ao parceiro — o servidor decide. */
  novoModelo?: boolean;
  /** d163: contratado a partir de 15-12-2026 — uma só fatura, do parceiro, pelo total. */
  faturaUnica?: boolean;
  baseUrl?: string;
};

export async function pedirConfirmacaoAoCliente(p: PedidoDeConfirmacao): Promise<boolean> {
  const url = linkDoPedido(p.baseUrl ?? urlDeAccao(), p.token);
  const nome = p.paraNome?.trim().split(/\s+/)[0] ?? null;
  const promessa = promessaDaForma(p.formaDePagamento, modeloDaNegociacao(p.criadaEm), p.novoModelo === true, p.novoModelo === true && p.faturaUnica === true);

  const corpo = `
    <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0B1929;">
      ${nome ? `${e(nome)}, o` : "O"} trabalho está feito
    </h1>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">
      <strong>${e(p.profissionalNome)}</strong> marcou o trabalho como feito${
        p.quantasFotos > 0 ? ` e enviou ${p.quantasFotos === 1 ? "uma fotografia" : `${p.quantasFotos} fotografias`}` : ""
      }.
      ${promessa.emailClienteAoPedirConfirmacao}
    </p>

    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="${url}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:10px;font-size:15px;font-weight:600;">
          Ver e confirmar
        </a>
      </td></tr>
    </table>

    <p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#64748b;">
      ${prazoDoEmailPorExtenso(p.diasParaConfirmar)}
    </p>

    <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#94a3b8;">
      Guarde esta ligação: é por aqui que volta ao seu pedido.
    </p>`;

  return enviar(
    p.paraEmail,
    `O trabalho está feito — confirme o pedido #${p.pedidoId}`,
    moldura("Confirme o trabalho", corpo, p.novoModelo === true, p.novoModelo === true && p.faturaUnica === true),
    "email-confirmacao",
  );
}

// ── 3. «O trabalho já foi feito?» — o modelo de 15-11 (d15, 13-11-2026) ──────

/**
 * 48 h depois da data de um trabalho do modelo novo, sem o «Está feito» do
 * parceiro, o cliente recebe UMA pergunta de um toque. O link é só para isto
 * (`/pedido/fecho/<token>`, com validade): não abre o pedido nem faz mais nada.
 * SÓ SAI com o interruptor das Configs ligado — ver `fecho-do-modelo-novo-na-base.ts`.
 */
export async function avisarDaPerguntaDoFecho(p: {
  para: string;
  nomeDoCliente: string | null;
  nomeDoParceiro: string | null;
  pedidoId: number;
  link: string;
}): Promise<boolean> {
  const { ASSUNTO_DO_EMAIL_DO_FECHO, PERGUNTA_DO_FECHO, explicacaoDoFecho } = await import(
    "./fecho-do-modelo-novo"
  );
  const nome = p.nomeDoCliente?.trim().split(/\s+/)[0] ?? null;
  const corpo = `
    <p style="margin:0 0 4px;font-size:13px;color:#64748b;">Pedido #${p.pedidoId}</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0B1929;">
      ${nome ? `${e(nome)}, o` : "O"} trabalho já foi feito?
    </h1>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">
      ${e(explicacaoDoFecho(p.nomeDoParceiro))}
    </p>
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="${e(p.link)}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:10px;font-size:15px;font-weight:600;">
          Responder com um toque
        </a>
      </td></tr>
    </table>
    <p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#64748b;">
      Se ainda não foi feito, abra a ligação e diga-nos — ou responda a este email.
    </p>`;
  return enviar(p.para, `${ASSUNTO_DO_EMAIL_DO_FECHO} — pedido #${p.pedidoId}`, moldura(PERGUNTA_DO_FECHO, corpo, true), "email-fecho");
}
