"use client";

import { valorUnicoDaLinha, valorUnicoParaOCliente } from "@/lib/valor-unico-ao-cliente";
import { lerBase } from "@/lib/base-do-preco";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, History, MapPin, MessageCircle, Send, Star, Image as ImageIcon, Zap, Building2 } from "lucide-react";
import { Miniatura } from "@/components/Anexo";
import {
  SERVICE_LABELS,
  estadoNaPlataforma,
  type Order,
  type OrderHistoryEntry,
} from "./types";
import PropostasRecebidas from "@/app/pedido/[token]/PropostasRecebidas";
import type { NegociacaoNoEcra } from "@/lib/negociacao-no-ecra";
import { BUSINESS_PHONE } from "@/lib/seo-data";
import { ESTADO_ARQUIVADO, PEDIDO_ARQUIVADO } from "@/lib/promessas-publicas";
import { numeroParaWhatsApp } from "@/lib/link-de-whatsapp";
import { formatarEuros } from "@/lib/formatar-euros";
import { tElevator, tUrgency, tFloor } from "@/lib/translations";
import { entradasParaOCliente, eDaConversaComOCliente, textoParaOCliente } from "@/lib/historico-para-o-cliente";
import PrecoDaClyon from "@/components/PrecoDaClyon";
import FimDoTrabalhoClyon from "@/components/FimDoTrabalhoClyon";
import AjudaDoPedido from "@/components/AjudaDoPedido";
import AlterarPedido from "@/components/AlterarPedido";
import EscolhidosSemResposta from "@/components/EscolhidosSemResposta";

function parseFilesUrls(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((f: any) => (typeof f === "string" ? f : (f?.url ?? "")))
      .filter((u: string) => typeof u === "string" && u.length > 0);
  } catch { return []; }
}


/*
 * Pela regra de todo o site (26-10-2026). Eram só os algarismos: o telemóvel
 * de um profissional, gravado com nove, levava o wa.me a outro país.
 */
function toWhatsAppNumber(phone: string | null | undefined) {
  return numeroParaWhatsApp(phone) ?? "";
}

/**
 * A morada, sem repetir o que já lá está.
 *
 * Juntava-se `address`, `city` e `postalCode` com vírgulas, às cegas. Como a
 * morada escolhida na pesquisa já traz a localidade e o país, saía coisas como
 * "…Marvila, Lisboa, Portugal, Gauchy" — com o `Gauchy` vindo do selector de
 * localização do cabeçalho, que era outro problema, mas mesmo com a cidade
 * certa saía "Lisboa, Portugal, Lisboa".
 */
function moradaCompleta(
  morada: string | null | undefined,
  cidade: string | null | undefined,
  codigoPostal: string | null | undefined,
): string {
  const base = (morada ?? "").trim();
  const partes = [base];

  const jaContem = (valor: string) =>
    base.toLowerCase().includes(valor.trim().toLowerCase());

  if (cidade?.trim() && !jaContem(cidade)) partes.push(cidade.trim());
  if (codigoPostal?.trim() && !jaContem(codigoPostal)) partes.push(codigoPostal.trim());

  return partes.filter(Boolean).join(", ");
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-PT", {
    timeZone: "Europe/Lisbon",
    day: "2-digit", month: "short", year: "numeric",
  });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

/*
 * SÓ A LISTA FECHADA — 26-10-2026 (d33).
 *
 * Mostrava tudo o que não era conversa, e o histórico é o diário da equipa:
 * «Pedido registado no backoffice por… Valor de partida…», o que se pediu ao
 * cliente e por onde, preços e lucros escritos à mão. O servidor já só manda
 * a lista fechada; o ecrã filtra outra vez pela mesma função, para que um
 * histórico que chegue por outro caminho também não mostre o que não deve.
 */
function parseHistory(json: string | null): OrderHistoryEntry[] {
  return entradasParaOCliente(json);
}

interface Props {
  order: Order;
  onClose: () => void;
  onOrderChange?: (updated: Partial<Order>) => void;
  /** Depois de agir numa proposta: volta a ler os pedidos (o servidor diz como ficou). */
  onRecarregar?: () => void;
}

export default function OrderDetailModal({ order, onClose, onOrderChange, onRecarregar }: Props) {
  /*
   * O valor que manda é o acordado, quando existe.
   *
   * O cabeçalho continuava a mostrar a estimativa — 741,99 € — enquanto o
   * bloco do acordo, três centímetros abaixo, dizia "Total a pagar 636,00 €".
   * Dois números no mesmo ecrã para a mesma pergunta, e o mais visível era o
   * que já não valia.
   *
   * ⚠️ A ESTIMATIVA DO MOTOR SAIU DAQUI — 18-09-2026.
   *
   * "Vamos deixar de apresentar esse valor estimado para o cliente."
   *
   * O pedido #342 abria com «127,43 € · sem IVA» em corpo grande, e aquele
   * número não era de ninguém: saía do motor de preços a partir do
   * formulário, antes de existir proposta nenhuma. O próprio histórico do
   * pedido dizia-o — «confirmar a morada antes de fechar o preço» — mas isso
   * lê-se três ecrãs abaixo, e o que fica na cabeça do cliente é o número
   * grande do topo. Quando as propostas chegam a 180 €, quem ancorou nos 127
   * sente-se enganado, e tem razão em sentir-se.
   *
   * O que FICA são números que alguém decidiu: o acordado com o profissional,
   * e o `precoFinal` que a CLYON envia ao aprovar um pedido. O que sai é só o
   * palpite da máquina.
   */
  const naPlataforma = estadoNaPlataforma(order);
  const preco = naPlataforma.valor ?? order.precoFinalIva ?? order.precoFinal;
  const precoEAcordado = naPlataforma.legenda === "acordado";
  // Com IVA incluído nas negociações abertas desde o corte de 01-10-2026.
  const legendaDoAcordado = naPlataforma.ivaIncluido ? "a pagar, IVA incluído" : "a pagar, sem IVA";
  /*
   * O PREÇO QUE A CLYON ENVIOU AO APROVAR — 31-10-2026. Sem negociação, o valor
   * do topo é o `precoFinalIva` (com IVA) quando existe, e dizia «sem IVA» por
   * baixo: um número com IVA com a etiqueta do outro. Passa a dizer «com IVA»,
   * com o sem IVA (`precoFinal`) ao lado. Só sem `precoFinalIva` fica «sem IVA».
   */
  const precoDaClyonComIva = !precoEAcordado && naPlataforma.valor == null && order.precoFinalIva != null;
  const legendaDoPreco = precoEAcordado ? legendaDoAcordado : precoDaClyonComIva ? "com IVA" : "sem IVA";
  const semIvaAoLado = precoEAcordado
    ? naPlataforma.ivaIncluido
      ? naPlataforma.valorSemIva
      : null
    : precoDaClyonComIva
      ? order.precoFinal
      : null;

  // O detalhe já não é uma sobreposição: bloquear o scroll da página aqui
  // deixava-a presa com o conteúdo à vista e sem forma de o rolar.
  //
  // Abrir um pedido leva ao topo. Quem carrega num pedido a meio da lista
  // aterrava a meio do detalhe, sem perceber que a página tinha mudado.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [order.id]);

  const [rating, setRating] = useState<number | null>(order.clientRating);
  const [ratingSaving, setRatingSaving] = useState(false);
  const [ratingError, setRatingError] = useState("");

  const [historyJson, setHistoryJson] = useState<string | null>(order.historyJson);
  const [reply, setReply] = useState("");
  const [replySending, setReplySending] = useState(false);
  const [replyError, setReplyError] = useState("");

  /*
   * AS NEGOCIAÇÕES JÁ VÊM PRONTAS DO SERVIDOR — 28-10-2026 (d10).
   *
   * Convertiam-se aqui, no browser (`negociacaoParaAVista`), a partir da linha
   * da base — com o valor do profissional, as propostas em bruto e a taxa.
   * Agora o servidor filtra (só quem fez proposta, d33), converte e manda o
   * preço do cliente e os textos, os mesmos da página do link e da app. Ver
   * `pedidos-da-conta.ts`.
   */
  const propostas: NegociacaoNoEcra[] = order.negociacoes ?? [];

  /*
   * Tudo o que o cliente pode ver do que aconteceu ao pedido, tirando a
   * conversa — essa tem secção própria em cima e apareceria duas vezes.
   *
   * Do mais antigo para o mais recente: é uma história, e uma história lê-se
   * pelo princípio. As mensagens são o contrário, porque aí o que interessa é
   * a última.
   */
  const historico = useMemo(
    () =>
      parseHistory(historyJson)
        .filter((e) => !eDaConversaComOCliente(e.type))
        .sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        ),
    [historyJson],
  );

  const conversation = useMemo(() =>
    parseHistory(historyJson).filter((e) => eDaConversaComOCliente(e.type)),
    [historyJson]
  );

  const professionalName = order.providerName ?? order.assignedToName;
  const supportWhatsapp = `https://wa.me/${toWhatsAppNumber(BUSINESS_PHONE)}?text=${encodeURIComponent(
    `Olá! Sobre o pedido #${order.id}, gostava de falar com quem está a tratar do meu serviço.`,
  )}`;
  const swapWhatsapp = `https://wa.me/${toWhatsAppNumber(BUSINESS_PHONE)}?text=${encodeURIComponent(
    `Olá! Gostava de pedir a troca do parceiro atribuído ao pedido #${order.id}.`,
  )}`;
  const professionalWhatsapp = toWhatsAppNumber(order.providerPhone)
    ? `https://wa.me/${toWhatsAppNumber(order.providerPhone)}?text=${encodeURIComponent(
        `Olá! Sou cliente CLYON, pedido #${order.id}.`,
      )}`
    : supportWhatsapp;

  async function handleRate(stars: number) {
    setRatingSaving(true);
    setRatingError("");
    try {
      const res = await fetch(`/api/users/me/orders/${order.id}/rate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: stars }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? "Erro ao guardar avaliação");
      setRating(stars);
      onOrderChange?.({ clientRating: stars });
    } catch (err: any) {
      setRatingError(err.message ?? "Erro ao guardar avaliação");
    } finally {
      setRatingSaving(false);
    }
  }

  async function handleSendReply() {
    const msg = reply.trim();
    if (!msg) return;
    setReplySending(true);
    setReplyError("");
    try {
      const res = await fetch(`/api/users/me/orders/${order.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? "Erro ao enviar resposta");
      setHistoryJson(data?.historyJson ?? historyJson);
      onOrderChange?.({ historyJson: data?.historyJson ?? historyJson });
      setReply("");
    } catch (err: any) {
      setReplyError(err.message ?? "Erro ao enviar resposta");
    } finally {
      setReplySending(false);
    }
  }

  /*
   * O detalhe abre NA ÁREA DE CONTEÚDO, e não por cima de tudo.
   *
   * Esteve como caixa ao centro, e depois como painel a cobrir o ecrã inteiro.
   * Nenhum dos dois é o que esta página é: à esquerda fica o menu, à direita
   * abre-se o que se escolheu — o mesmo gesto do backoffice, e o mesmo que o
   * resto da conta já faz. Uma sobreposição tapava o menu e obrigava a fechar
   * para voltar a ver onde se estava.
   *
   * A seta para trás substitui o X: não se está a fechar uma janela, está-se a
   * voltar à lista.
   */
  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Voltar aos pedidos"
              className="-ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  {SERVICE_LABELS[order.serviceType] ?? order.serviceType}
                </h2>
                {/* O estado em palavras, a mesma tabela da app (S9). */}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                  {order.estadoTexto ?? "A ser revisto pela CLYON"}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-500">
                Pedido #{order.id} · Criado a {formatDate(order.createdAt)}
              </p>
              {/* d186b: arquivado, a porta aberta — a mesma frase da app, do aviso e do email. */}
              {order.estadoTexto === ESTADO_ARQUIVADO ? (
                <p className="mt-1 text-sm text-slate-600">{PEDIDO_ARQUIVADO}</p>
              ) : null}
            </div>
          </div>

          {/* O valor no topo, e não numa linha no fim. É a primeira coisa que
              se procura ao abrir um pedido — tê-la a seguir a três ecrãs de
              rolo era escondê-la. */}
          {preco != null ? (
            <div className="text-right">
              <div className="text-xl font-bold leading-none text-slate-900">
                {formatarEuros(preco)}
              </div>
              <div className="mt-1 text-[11px] text-tinta-fraca">{legendaDoPreco}</div>
              {/* E o mesmo valor sem IVA, ao lado — 03-10-2026 (e no preço da CLYON, 31-10-2026). */}
              {semIvaAoLado != null && (
                <div className="text-[11px] tabular-nums text-slate-500">
                  {formatarEuros(semIvaAoLado)} sem IVA
                </div>
              )}
            </div>
          ) : (
            /*
              SEM VALOR AINDA, dito por extenso — e não um espaço em branco.

              O intervalo da estimativa estava aqui, e saiu pela mesma razão
              que o número: é um palpite da máquina a ocupar o lugar mais
              visível do ecrã. Mas deixar o canto vazio fazia parecer que
              faltava carregar alguma coisa. Uma frase curta responde à
              pergunta que ele veio fazer, que é «quanto vai custar»: ainda
              não se sabe, e diz-se quem é que vai dizer.
            */
            <div className="max-w-[9rem] text-right text-[11px] leading-snug text-tinta-fraca">
              O valor vem nas propostas dos parceiros
            </div>
          )}
        </div>
      </div>

      <div className="space-y-5 text-sm">
        {/* ── As propostas ─────────────────────────────────────────────────
            Estavam apenas no link do email. Quem tem conta não devia ter de
            ir procurar uma mensagem antiga para responder a alguém que já lhe
            respondeu — os pedidos estão aqui, e é aqui que a resposta faz
            sentido. É a mesma negociação e o mesmo motor; muda só como se
            prova quem está a falar. */}
        {/* Os parceiros que escolheu numa mudança (d6, 11-11-2026): o prazo e, sem resposta, as três saídas. */}
        {order.serviceType === "mudanca" && (
          <EscolhidosSemResposta key={`escolhidos:${order.id}`} pedidoId={order.id} onMudou={() => onRecarregar?.()} />
        )}

        {/* O valor único (d39, 15-11-2026): até a CLYON escolher, só este valor. */}
        {(() => {
          const v = valorUnicoDaLinha((order as { valorUnicoCliente?: unknown }).valorUnicoCliente);
          if (v == null || propostas.some((n) => n.estado === "acordada")) return null;
          const t = valorUnicoParaOCliente(v, lerBase((order as { baseDoPreco?: string | null }).baseDoPreco));
          return (
            <section className="rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">{t.titulo}</h3>
              <p className="mt-1 text-lg font-bold text-slate-900">{t.valor}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{t.quemFaz}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">Para aceitar, responda SIM na conversa com a CLYON.</p>
            </section>
          );
        })()}

        {propostas.length > 0 && order.validadeDaProposta && (
          <p className="text-sm leading-relaxed text-slate-600">{order.validadeDaProposta}</p>
        )}

        {propostas.length > 0 && (
          <PropostasRecebidas
            pedidoId={order.id}
            negociacoesIniciais={propostas}
            servico={SERVICE_LABELS[order.serviceType] ?? order.serviceType ?? null}
            onMudou={() => (onRecarregar ? onRecarregar() : onOrderChange?.({}))}
            precisaFatura={Boolean(order.precisaFatura)}
            telefoneDoCliente={order.contactPhone ?? null}
          />
        )}

          {/* Grelha de detalhes principais. Em ecrã largo cabem três colunas —
              é para isso que serve o espaço que o painel ganhou. */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {order.address && (
              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <MapPin className="h-3.5 w-3.5" /> Morada
                </div>
                <p className="mt-1 text-sm text-slate-800">
                  {moradaCompleta(order.address, order.city, order.postalCode)}
                </p>
              </div>
            )}
            {order.urgency && (
              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Zap className="h-3.5 w-3.5" /> Urgência
                </div>
                <p className="mt-1 text-sm text-slate-800">
                  {tUrgency(order.urgency)}
                </p>
              </div>
            )}
            {order.floor && (
              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Building2 className="h-3.5 w-3.5" /> Andar
                </div>
                <p className="mt-1 text-sm text-slate-800">
                  {tFloor(order.floor)}
                  {order.hasElevator && (
                    <span className="ml-1.5 text-xs text-slate-500">· {tElevator(order.hasElevator)}</span>
                  )}
                </p>
              </div>
            )}
            {/*
              O ESTACIONAMENTO E A DISTÂNCIA SAÍRAM DAQUI — 16-09-2026.

              "não é a CLYON que faz as recolhas, então deve remover isto; e
              não use mais a base da CLYON como referência para nada — as
              nossas ligações são cliente » profissionais."

              A distância era medida da base da CLYON ao cliente, e a CLYON não
              vai lá: quem vai é o profissional, que parte da base dele. Era um
              número interno a passar por informação, e não dizia nada a quem o
              lia. O estacionamento saiu com ela por decisão do dono: é a
              resposta que o próprio cliente deu, e ele não precisa de a ver de
              volta.

              Continuam ambos onde são precisos — no painel do profissional e
              no backoffice, que é quem trabalha com eles.
            */}
            {order.recurrenceFrequency && (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Recorrência</div>
                <p className="mt-1 text-sm text-emerald-800">
                  {order.recurrenceFrequency === "semanal" ? "Semanal" : "Quinzenal"}
                  {order.recurringDiscountPercent != null && (
                    <span className="ml-1.5 text-xs">· desconto {order.recurringDiscountPercent}%</span>
                  )}
                </p>
              </div>
            )}
          </div>

          {order.description && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Descrição</div>
              <p className="mt-1 text-sm text-slate-800 whitespace-pre-line">{order.description}</p>
            </div>
          )}

          {/* Fotos enviadas */}
          {(() => {
            const urls = parseFilesUrls(order.filesJson);
            if (urls.length === 0) return null;
            return (
              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <ImageIcon className="h-3.5 w-3.5" /> Fotos enviadas ({urls.length})
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {urls.map((u, i) => {
                    const isVid = /\.(mp4|mov|webm|avi)$/i.test(u);
                    return isVid ? (
                      <video key={i} src={u} className="aspect-square w-full rounded-lg object-cover" controls />
                    ) : (
                      <a key={i} href={u} target="_blank" rel="noreferrer" className="group relative block aspect-square overflow-hidden rounded-lg">
                        {/* No tamanho em que se vê, e não o original — ver `fotografia-no-tamanho.ts`. */}
                        <Miniatura
                          url={u}
                          nome={`Foto ${i + 1}`}
                          className="h-full w-full transition group-hover:scale-105"
                          tamanho="(max-width: 640px) 33vw, 160px"
                        />
                      </a>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {order.scheduledDate && (
            <div className="flex items-center gap-1.5 rounded-xl border border-violet-100 bg-violet-50/60 px-3 py-2 text-sm text-violet-800">
              <CalendarDays className="h-4 w-4" />
              Agendado para{" "}
              <span className="font-semibold">
                {new Date(order.scheduledDate).toLocaleDateString("pt-PT", {
                  timeZone: "Europe/Lisbon",
                  weekday: "long", day: "2-digit", month: "long",
                })}
                {order.scheduledStartTime ? ` às ${order.scheduledStartTime}` : ""}
              </span>
            </div>
          )}

          {/*
            Com o parceiro escolhido, o preço já foi acordado (d20 v2, 05-11-2026):
            sem «Aceito», o valor e logo as formas de pagar.
          */}
          {order.fimClyon && (
            <FimDoTrabalhoClyon
              fim={order.fimClyon}
              pedidoId={order.id}
              precisaFatura={Boolean(order.precisaFatura)}
              telefoneDoCliente={order.contactPhone ?? null}
              preco={order.precoClyon ?? null}
            />
          )}

          {/* O preço de um Trabalho CLYON, com «Aceito este preço» (S20, P8 (a), 29-10-2026) — só sem parceiro. */}
          {order.precoClyon && !order.fimClyon && (
            <PrecoDaClyon
              preco={order.precoClyon}
              enviarPara="/api/users/me/negociacao"
              pedidoId={order.id}
              podeAceitar={order.estadoTexto !== "Cancelado" && order.estadoTexto !== "Arquivado"}
            />
          )}

          {/* «Há um problema» e «Pedir outra vez», como na app (S21, 29-10-2026). */}
          <AjudaDoPedido pedidoId={order.id} servico={order.serviceType ?? null} />
          {/* «Alterar o pedido» (S17): a rota decide se se aplica, se vai à CLYON, ou se já não se altera. */}
          <AlterarPedido pedidoId={order.id} pode={order.estadoTexto !== "Concluído" && order.estadoTexto !== "Cancelado" && order.estadoTexto !== "Arquivado"} />

          {/* ── Conversa cliente ↔ assistente ── */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="mb-2 flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-[#0077B6]" />
              <p className="text-xs font-semibold text-slate-700">Mensagens</p>
            </div>
            {conversation.length === 0 && !order.mensagemCliente ? (
              <p className="text-xs text-tinta-fraca">Ainda não há mensagens neste pedido.</p>
            ) : (
              <ul className="space-y-2">
                {order.mensagemCliente && conversation.length === 0 && (
                  <li className="rounded-lg bg-white p-2.5 shadow-sm">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-tinta-fraca">Equipa CLYON</p>
                    <p className="mt-0.5 text-sm text-slate-700 whitespace-pre-line">{order.mensagemCliente}</p>
                  </li>
                )}
                {conversation.map((e, i) => {
                  const isClient = e.type === "client_reply";
                  return (
                    <li
                      key={i}
                      className={`rounded-lg p-2.5 shadow-sm ${isClient ? "ml-6 bg-blue-50" : "mr-6 bg-white"}`}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-tinta-fraca">
                        {/* Nunca o nome de quem escreveu na equipa (S18, 29-10-2026). */}
                        {isClient ? "Eu" : "CLYON"}
                        <span className="ml-1 text-slate-300 normal-case tracking-normal">· {formatDateTime(e.createdAt)}</span>
                      </p>
                      <p className="mt-0.5 text-sm text-slate-700 whitespace-pre-line">{textoParaOCliente(e)}</p>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-3">
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Escreva uma resposta ou pergunta à equipa…"
                rows={2}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-tinta-fraca focus:border-[#0077B6] focus:outline-none focus:ring-2 focus:ring-[#0077B6]/20"
              />
              <div className="mt-1.5 flex items-center justify-between gap-3">
                {replyError ? (
                  <p className="text-xs text-red-500 flex-1 truncate">{replyError}</p>
                ) : <span />}
                <button
                  type="button"
                  disabled={replySending || !reply.trim()}
                  onClick={handleSendReply}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077B6] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#005f96] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  {replySending ? "A enviar..." : "Enviar"}
                </button>
              </div>
            </div>
          </div>

          {professionalName && (
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-500">Parceiro atribuído</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{professionalName}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href={professionalWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-whatsapp-tinta hover:bg-[#1ebe5d]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Contactar
                </a>
                <a
                  href={swapWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Pedir troca
                </a>
              </div>
            </div>
          )}

          {order.status === "concluido" && !order.fimClyon && (
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-500">
                {rating ? "A sua avaliação" : "Como correu o serviço?"}
              </p>
              <div className="mt-1.5 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    disabled={ratingSaving || rating != null}
                    onClick={() => handleRate(star)}
                    aria-label={`Avaliar com ${star} ${star === 1 ? "estrela" : "estrelas"}`}
                    aria-pressed={rating != null ? star <= rating : undefined}
                    className="disabled:cursor-default"
                  >
                    <Star
                      aria-hidden="true"
                      className={`h-5 w-5 ${
                        rating != null && star <= rating
                          ? "fill-[#00B4CC] text-[#00B4CC]"
                          : "text-slate-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
              {ratingError && <p className="mt-1 text-xs text-red-500">{ratingError}</p>}
            </div>
          )}

          {/* ── O que aconteceu ao pedido ──────────────────────────────────
              As mensagens em cima são a conversa; isto é o resto da lista
              fechada (d33) — o que o próprio cliente fez: confirmou, cancelou,
              avaliou. As notas da equipa nunca chegam aqui. */}
          {historico.length > 0 && (
            <div className="rounded-xl border border-slate-100 bg-white p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <History className="h-3.5 w-3.5" /> O que já aconteceu
              </div>
              <ol className="mt-2.5 space-y-2.5">
                {historico.map((h, i) => (
                  <li key={i} className="flex gap-3">
                    <div className="flex flex-col items-center pt-1">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#0077B6]" />
                      {i < historico.length - 1 && (
                        <span className="mt-1 w-px flex-1 bg-slate-200" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pb-1">
                      <p className="text-sm leading-snug text-slate-700">{h.message}</p>
                      <p className="mt-0.5 text-[11px] text-tinta-fraca">
                        {formatDateTime(h.createdAt)}
                        {h.by?.nome ? ` · ${h.by.nome}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-xs text-tinta-fraca">Criado a {formatDate(order.createdAt)}</span>
            {preco != null && (
              <span className="text-base font-bold text-slate-900">
                {formatarEuros(preco)}{" "}
                {precoEAcordado
                  ? naPlataforma.ivaIncluido
                    ? "a pagar, c/IVA"
                    : "a pagar, s/IVA"
                  : precoDaClyonComIva
                    ? "c/IVA"
                    : "s/IVA"}
              </span>
            )}
          </div>
      </div>
    </div>
  );
}
