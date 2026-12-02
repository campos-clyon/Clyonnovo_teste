/**
 * O email que avisa um profissional de que há um pedido para ele.
 *
 * Duas coisas não podem sair daqui, e são as mesmas que não podem sair da API:
 *
 *   · **o valor máximo** que o cliente indicou. Se ele o visse, não proporia
 *     abaixo dele;
 *   · **a morada exacta**. Antes de o trabalho estar fechado o profissional vê
 *     a zona. No sistema antigo encontrámos esta fuga — moradas de casa a
 *     chegarem a quem ainda não tinha aceitado nada.
 *
 * Por isso este ficheiro não recebe o pedido inteiro. Recebe um objeto já
 * reduzido, e o que ele mostra é só o que lá vier. Passar a linha da base
 * diretamente para aqui seria dar-lhe tudo e confiar que ninguém escreveria
 * o campo errado no template.
 */

import { Resend } from "resend";
import { legivelNoResumo } from "./email-legivel-no-resumo";
import { e } from "./escapar-html";
import { urlDeAccao } from "./url-do-site";
import { comChave } from "./acesso-mvp";

import { NOMES_DOS_SERVICOS } from "./service-categories";
import { SE_O_CLIENTE_NAO_RESPONDER } from "./prazo-do-cliente-clyon";
import { eMudancaNoAviso, kmDePercurso, origemEDestinoEmPalavras, origemEDestinoParaOAviso } from "./origem-e-destino-no-aviso";
const ETIQUETAS_DE_SERVICO: Record<string, string> = NOMES_DOS_SERVICOS;

const URGENCIA: Record<string, string> = {
  today: "Hoje",
  tomorrow: "Amanhã",
  this_week: "Esta semana",
  next_week: "Próxima semana",
  flexible: "Sem pressa",
};

/** O que se pode dizer a um profissional sobre um pedido ainda não fechado. */
export type AvisoDePedido = {
  paraEmail: string;
  paraNome: string;
  pedidoId: number;
  /** O link dele para este pedido. Não tem conta — o token é o acesso. */
  token: string;
  serviceType: string | null;
  /** Zona, nunca a morada. */
  zona: string | null;
  /**
   * Numa mudança (d190, 02-12-2026): a LOCALIDADE do destino — nunca a morada
   * nem o código postal — e os km do percurso da origem ao destino.
   */
  localidadeDestino?: string | null;
  percursoKm?: number | null;
  urgencia: string | null;
  descricao: string | null;
  quantidadeDeFotos: number;
  /** O que o cliente quer pagar. O mínimo — o máximo não existe deste lado. */
  valorDesejadoCliente: number | null;
  /** Quanto ele recebe se fechar por esse valor, já líquido. */
  recebeLiquido: number | null;
  distanciaKm: number | null;
  /*
   * SEM `precisaFatura` — 29-09-2026. O email dizia «Precisa de: fatura», e a
   * factura deixou de ser coisa do profissional a 22-09-2026: é a parceira da
   * CLYON que a emite ao cliente. Pôr-lha como requisito era pedir-lhe um
   * documento que ninguém lhe vai pedir.
   */
  precisaGuiaTransporte: boolean;
  /**
   * UM TRABALHO CLYON DE VALOR FIXO — 02-10-2026. É o que ele recebe, e não há
   * propostas: o email deixa de falar de «sugestão» e de «propor o seu valor».
   * Ver `oferta-clyon.ts`.
   */
  valorFixo?: number | null;
  /**
   * Como lhe chegou um Trabalho CLYON (28-10-2026, d12): oferecido a vários
   * («distribuida») leva o prazo do cliente — `SE_O_CLIENTE_NAO_RESPONDER`.
   */
  modoDaOferta?: "distribuida" | "directa" | null;
  /**
   * O VALOR DO TRABALHO, sem IVA — 08-10-2026. Num Trabalho CLYON com taxa,
   * `valorFixo` é o que lhe fica (os ganhos) e isto é o valor do trabalho:
   * «no valor de 350 €, ganhos estimados de 280 €». Nos antigos, igual.
   */
  valorDoTrabalho?: number | null;
  /** O endereço deste deployment, tirado do pedido HTTP. */
  baseUrl?: string;
};

/** «Alfragide → Almada» numa mudança com destino; a zona noutro caso (d190). */
function rota(p: AvisoDePedido): string | null {
  return origemEDestinoEmPalavras({ servico: p.serviceType, localidade: p.zona, localidadeDestino: p.localidadeDestino ?? null });
}

/** « em Sintra», ou « · Alfragide → Almada» numa mudança com destino. */
function ondeNaFrase(p: AvisoDePedido): string {
  const r = rota(p);
  if (!r) return "";
  return r.includes("→") ? ` · ${r}` : ` em ${r}`;
}

/** «14 km de percurso», numa mudança que o tem. */
function percurso(p: AvisoDePedido): string | null {
  return eMudancaNoAviso(p.serviceType) ? kmDePercurso(p.percursoKm ?? null) : null;
}

/** O que o trabalho exige de quem o faz — hoje, só a guia de transporte. */
function documentosExigidos(p: AvisoDePedido): string[] {
  return p.precisaGuiaTransporte ? ["guia de transporte"] : [];
}

function euros(valor: number | null): string | null {
  if (valor == null || !Number.isFinite(valor)) return null;
  return valor.toFixed(2).replace(".", ",") + " €";
}

function linha(rotulo: string, valor: string | null): string {
  if (!valor) return "";
  return `<tr>
    <td style="padding:6px 0;font-size:13px;color:#94a3b8;width:130px;">${e(rotulo)}</td>
    <td style="padding:6px 0;font-size:14px;color:#0B1929;font-weight:600;">${e(valor)}</td>
  </tr>`;
}

/**
 * A PRIMEIRA FRASE, A QUE O TELEMÓVEL MOSTRA.
 *
 * O Gmail faz o resumo da notificação a tirar as etiquetas ao HTML e a colar o
 * que sobra — sem espaços entre uma célula e a seguinte. Saía
 * «CLYONValor de partida (conta CLYON) 330,00 € Recebe 310,20 € já inclui a
 * taxa CLYONA morada exacta aparece…». Uma frase escrita para ser lida, posta
 * antes de tudo o resto e invisível no corpo, é o que o resumo apanha.
 */
function primeiraFrase(p: AvisoDePedido): string {
  const servico = ETIQUETAS_DE_SERVICO[p.serviceType ?? ""] ?? p.serviceType ?? "Serviço";
  const fixo = euros(p.valorFixo ?? null);
  if (fixo) {
    return [
      `Trabalho oferecido pela CLYON: ${servico}${ondeNaFrase(p)}, pedido #${p.pedidoId}.`,
      `No valor de ${euros(p.valorDoTrabalho ?? p.valorFixo ?? null)} — ganhos estimados de ${fixo}.`,
      "Abra a ligação para aceitar ou recusar.",
    ].join(" ");
  }
  // d135: a primeira frase é o aviso curto do WhatsApp — o resto do email fica como registo.
  const recebe = euros(p.recebeLiquido);
  // d190: numa mudança, «Alfragide → Almada · 14 km de percurso · a 7 km de si».
  const onde = origemEDestinoParaOAviso({
    servico: p.serviceType,
    localidade: p.zona,
    localidadeDestino: p.localidadeDestino ?? null,
    percursoKm: p.percursoKm ?? null,
    distanciaKm: p.distanciaKm,
  });
  const partes = [
    `Pedido novo #${p.pedidoId} · ${servico}.`,
    onde ? `${onde}.` : null,
    recebe ? `Ganho estimado: ${recebe} (já sem a taxa e sem IVA).` : "Sem valor de partida: a proposta é sua.",
    "Ver e propor na ligação.",
  ].filter(Boolean);
  return partes.join(" ");
}

/**
 * A versão só texto, para quem lê sem HTML — e para o resumo de quem o faz a
 * partir dela. Uma linha por coisa, com espaços onde o HTML tem células.
 */
function montarTexto(p: AvisoDePedido): string {
  const url = `${p.baseUrl ?? urlDeAccao()}/profissionais/pedidos/${p.token}`;
  const servico = ETIQUETAS_DE_SERVICO[p.serviceType ?? ""] ?? p.serviceType ?? "Serviço";
  const quer = euros(p.valorDesejadoCliente);
  const recebe = euros(p.recebeLiquido);
  const documentos = documentosExigidos(p);

  const fixo = euros(p.valorFixo ?? null);
  const linhas = [
    fixo ? "CLYON — trabalho oferecido pela CLYON" : "CLYON",
    "",
    `${servico} — pedido #${p.pedidoId}${rota(p) ? ` · ${rota(p)}` : ""}`,
    "",
    fixo
      ? `No valor de ${euros(p.valorDoTrabalho ?? p.valorFixo ?? null)} — ganhos estimados de ${fixo}. Só aceitar ou recusar.`
      : null,
    !fixo && quer ? `Sugestão CLYON (conta base): ${quer}` : null,
    !fixo && recebe ? `Receberia: ${recebe} (já sem a taxa da plataforma)` : null,
    p.urgencia ? `Quando: ${URGENCIA[p.urgencia] ?? p.urgencia}` : null,
    percurso(p) ? `Percurso: ${percurso(p)}` : null,
    p.distanciaKm != null ? `Distância: ~${p.distanciaKm} km da sua base` : null,
    `Fotografias: ${p.quantidadeDeFotos > 0 ? p.quantidadeDeFotos : "sem fotografias"}`,
    documentos.length ? `Precisa de: ${documentos.join(" e ")}` : null,
    p.descricao ? "" : null,
    p.descricao ? p.descricao.slice(0, 600) : null,
    "",
    `Ver e responder: ${url}`,
    "",
    ...(fixo
      ? [
          "A morada exata e o contacto aparecem depois de o trabalho ser seu. Não há",
          "propostas: só aceitar ou recusar.",
          ...(p.modoDaOferta === "distribuida" ? [SE_O_CLIENTE_NAO_RESPONDER] : []),
        ]
      : [
          "A morada exata aparece depois de o cliente o contratar. Na ligação vê a conta",
          "feita para si, com os seus quilómetros — custos, preço sugerido e o que lhe",
          "fica — e propõe o seu valor. Só valores, sem mensagens.",
        ]),
  ].filter((l): l is string => l != null);
  return linhas.join("\n");
}

function montarHtml(p: AvisoDePedido): string {
  const url = `${p.baseUrl ?? urlDeAccao()}/profissionais/pedidos/${p.token}`;
  const servico = ETIQUETAS_DE_SERVICO[p.serviceType ?? ""] ?? p.serviceType ?? "Serviço";
  const quer = euros(p.valorDesejadoCliente);
  const recebe = euros(p.recebeLiquido);
  const fixo = euros(p.valorFixo ?? null);

  const documentos = documentosExigidos(p);

  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Pedido #${p.pedidoId} dentro do seu raio</title></head>
<body style="margin:0;padding:0;background:#f4f7fa;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#f4f7fa;opacity:0;">${e(primeiraFrase(p))}</div>
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fa;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;max-width:600px;width:100%;">

        <tr><td style="background:#00B4CC;padding:20px 32px;">
          <div style="color:#ffffff;font-size:18px;font-weight:700;">CLYON </div>
        </td></tr>

        <tr><td style="padding:28px 32px;">
          <h1 style="margin:0 0 6px;font-size:20px;color:#0B1929;">${e(servico)}</h1>
          <p style="margin:0 0 20px;font-size:14px;color:#64748b;">
            Pedido #${p.pedidoId}${rota(p) ? ` · ${e(rota(p) ?? "")}` : ""}
          </p>

          ${
            fixo
              ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border:1px solid #e2e8f0;border-radius:10px;">
                   <tr>
                     <td style="padding:14px;text-align:center;">
                       <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;">Oferecido pela CLYON · no valor de ${euros(p.valorDoTrabalho ?? p.valorFixo ?? null)} </div>
                       <div style="margin-top:4px;font-size:24px;font-weight:700;color:#059669;">${fixo} </div>
                       <div style="margin-top:2px;font-size:11px;color:#94a3b8;">ganhos estimados — só aceitar ou recusar </div>
                     </td>
                   </tr>
                 </table>`
              : quer && recebe
              ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border:1px solid #e2e8f0;border-radius:10px;">
                   <tr>
                     <td style="padding:14px;text-align:center;border-right:1px solid #e2e8f0;">
                       <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;">Sugestão CLYON (conta base) </div>
                       <div style="margin-top:4px;font-size:22px;font-weight:700;color:#0B1929;">${quer} </div>
                     </td>
                     <td style="padding:14px;text-align:center;">
                       <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;">Receberia </div>
                       <div style="margin-top:4px;font-size:22px;font-weight:700;color:#059669;">${recebe} </div>
                       <div style="margin-top:2px;font-size:11px;color:#94a3b8;">já sem a taxa da plataforma </div>
                     </td>
                   </tr>
                 </table>`
              : ""
          }

          <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
            ${linha("Quando", p.urgencia ? (URGENCIA[p.urgencia] ?? p.urgencia) : null)}
            ${linha("Percurso", percurso(p))}
            ${linha("Distância", p.distanciaKm != null ? `~${p.distanciaKm} km da sua base` : null)}
            ${linha("Fotografias", p.quantidadeDeFotos > 0 ? String(p.quantidadeDeFotos) : "sem fotografias")}
            ${linha("Precisa de", documentos.length ? documentos.join(" e ") : null)}
          </table>

          ${
            p.descricao
              ? `<div style="background:#f8fafc;border-radius:10px;padding:14px;margin:0 0 20px;">
                   <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;white-space:pre-line;">${e(
                     p.descricao.slice(0, 600),
                   )}</p>
                 </div>`
              : ""
          }

          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td align="center">
              <a href="${url}" style="display:inline-block;background:#00B4CC;color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:10px;font-size:15px;font-weight:600;">
                Ver e responder
              </a>
            </td></tr>
          </table>

          <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#94a3b8;">
            ${
              fixo
                ? "A morada exata e o contacto aparecem depois de o trabalho ser seu. O valor é fixo: não há propostas, só aceitar ou recusar." +
                  (p.modoDaOferta === "distribuida" ? ` ${SE_O_CLIENTE_NAO_RESPONDER}` : "")
                : "A morada exata aparece depois de o cliente o contratar. Na ligação vê a conta feita para si, com os seus quilómetros — custos, preço sugerido e o que lhe fica — e propõe o seu valor. Só valores, sem mensagens."
            }
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Avisa um profissional. Nunca lança — um email que falhe não pode derrubar a
 * criação do pedido nem impedir que os outros sejam avisados.
 */
export async function avisarProfissional(p: AvisoDePedido): Promise<boolean> {
  // Mesmo nome que o resto do projecto usa — ver a nota em email-pedido.ts.
  const chave = process.env.RESEND_API_KEY_clyonsite ?? process.env.RESEND_API_KEY;
  if (!chave) {
    console.warn("[email-profissional] RESEND_API_KEY_clyonsite em falta — aviso não enviado.");
    return false;
  }
  if (!p.paraEmail || !p.paraEmail.includes("@")) return false;

  try {
    const resend = new Resend(chave);
    const { error } = await resend.emails.send({
      from: "CLYON <noreply@clyon.pt>",
      to: p.paraEmail,
      subject:
        p.valorFixo != null
          ? `Trabalho CLYON${ondeNaFrase(p)} — ganhos estimados ${euros(p.valorFixo)}`
          : `Pedido novo #${p.pedidoId} · ${ETIQUETAS_DE_SERVICO[p.serviceType ?? ""] ?? "Serviço"}${
              rota(p) ? ` · ${rota(p)}` : ""
            }`,
      html: legivelNoResumo(montarHtml(p)),
      text: montarTexto(p),
    });
    if (error) {
      console.error("[email-profissional] Resend recusou:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email-profissional] falha ao enviar:", err);
    return false;
  }
}
