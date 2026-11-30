"use client";

import { PARTE_DA_CLYON_COM_RESERVA } from "@/lib/reserva";
import { useState } from "react";
import { ArrowRight, Building2, History, Loader2 } from "lucide-react";
import { CabecalhoDeEcra, BotaoRedondo, euros } from "@/components/portal/Portal";
import Nota from "@/components/Nota";
import { MINIMO_PARA_LEVANTAR } from "@/lib/carteira";
import type { DadosDaCarteira, DividaDaCarteira } from "./tipos";
import type { LinhaDaCarteira, ResumoDaCarteira } from "@/lib/trabalhos-da-carteira";
import { PROMESSA, promessaGeral } from "@/lib/pagamento-na-plataforma";
// Os nomes da carteira, os mesmos da app (28-10-2026, d4): nenhum se escreve à mão aqui.
import { ROTULOS_DA_CARTEIRA, rotulosDaCarteira } from "@/lib/rotulos-da-carteira";
import { PAGAR_O_VALOR_EM_ATRASO } from "@/lib/valor-em-atraso";
// As frases da dívida, as mesmas da app (11-11-2026): pela dívida inteira, nunca pelo que falta.
import { aDividaTemIva, faltaDaDivida, fraseDaDividaEmMao, fraseDaDividaNoSaldo, linhasDasPartesDaDivida } from "@/lib/frases-da-divida";

/**
 * A carteira.
 *
 * O número grande é o que ele pode levantar hoje. O que está cativo fica por
 * cima, mais pequeno e com uma explicação a um toque: é dinheiro dele, existe,
 * e ainda não é levantável — mostrar os dois com o mesmo peso fazia parecer que
 * havia mais disponível do que há, e a desilusão vem depois.
 *
 * A ordem não é decorativa. Em espera em cima, disponível ao centro em grande,
 * acções por baixo: é a ordem por que se lê a pergunta "quanto posso tirar
 * agora?".
 */

export default function Carteira({
  dados,
  onVoltar,
  onHistorico,
  onIban,
  onRecarregar,
}: {
  dados: DadosDaCarteira;
  onVoltar: () => void;
  onHistorico: () => void;
  onIban: () => void;
  onRecarregar: () => void;
}) {
  const [aTransferir, setATransferir] = useState(false);

  if (aTransferir) {
    return (
      <PedirTransferencia
        dados={dados}
        onVoltar={() => setATransferir(false)}
        onIban={onIban}
        onFeito={() => {
          setATransferir(false);
          onRecarregar();
        }}
      />
    );
  }

  const { carteira } = dados;
  /*
   * AS NOTAS DO MODELO DE 15-11 — d16 (13-11-2026), as mesmas da app Pro: quem
   * diz se vale é o servidor (`dados.novoModelo`), nunca o relógio do browser.
   */
  const R = rotulosDaCarteira(dados.novoModelo != null);
  /*
   * O QUE PODE PEDIR é o disponível menos o que deve à CLYON — «abater no
   * saldo», 01-10-2026. A rota do levantamento recusa o resto; o botão não o
   * pode prometer.
   */
  const levantavel = levantavelDosDados(dados);
  const podeTransferir =
    dados.temIban && !dados.temPedidoPendente && levantavel >= MINIMO_PARA_LEVANTAR;
  const reservado = Math.round((carteira.disponivel - levantavel) * 100) / 100;

  return (
    <>
      <CabecalhoDeEcra titulo="A minha carteira" onVoltar={onVoltar} />

      {/*
        BLOQUEADO NOS TRABALHOS EM DINHEIRO — 01-10-2026. Uma dívida por pagar
        há mais de 7 dias fecha-lhe as propostas em dinheiro; diz-se aqui
        porquê, com o valor e a referência, antes de tudo o resto.
      */}
      {dados.bloqueioEmDinheiro && (
        <p className="mb-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-800">
          {dados.bloqueioEmDinheiro.explicacao}
        </p>
      )}

      {/*
        OS TRÊS BLOCOS — 30-10-2026 (dono): o que falta receber, o que já
        recebeu, e o que está retido com a razão. Os números vêm de
        `contaDaCarteira` (o mesmo que a app e o backoffice).
      */}
      {dados.resumo && <TresBlocos resumo={dados.resumo} novoModelo={dados.novoModelo != null} />}

      <section className="mt-3 overflow-hidden rounded-2xl border border-[#E2EEF3] bg-white shadow-sm">
        {/*
          ⚠️ «POR COBRAR» É UMA LINHA SEPARADA DE «CATIVO», E TEM DE SER — hoje
          vive no terceiro bloco, em linha sua.

          Cativo quer dizer «a CLYON tem o seu dinheiro». Por cobrar quer dizer
          «o cliente ainda não pagou» — não está cá nem lá. Juntá-los numa linha
          só era prometer-lhe uma garantia sobre dinheiro que ninguém entregou,
          que é exactamente o erro que `pagamento-na-plataforma.ts` existe para
          não se repetir.

          Só aparece quando há: enquanto a plataforma não cobrar, é sempre zero.
        */}

        <div className="px-4 py-8 text-center">
          <div className="text-[42px] font-bold leading-none text-[#0B1929]">
            {euros(carteira.disponivel)}
          </div>
          <p className="mt-2 text-sm text-slate-500">{R.disponivel.rotulo}</p>
          {reservado > 0 && (
            <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-amber-800">
              Pode pedir {euros(levantavel)}. Os outros {euros(reservado)} ficam para o que deve à
              CLYON — abatem-se quando a transferência for feita, ou ficam livres se pagar a
              dívida pela referência.
            </p>
          )}

          {carteira.aCaminho > 0 && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              {euros(carteira.aCaminho)} {R.aCaminho.rotulo.toLowerCase()}
            </p>
          )}

          <div className="mt-6 flex items-start justify-center gap-6">
            <BotaoRedondo
              icone={Building2}
              rotulo="Transferir"
              onClick={() => setATransferir(true)}
              desactivado={!podeTransferir}
            />
            <BotaoRedondo icone={History} rotulo="Histórico" onClick={onHistorico} />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
          <div>
            <div className="text-sm font-medium text-slate-700">{R.totalGanho.rotulo}</div>
            <div className="text-xs text-slate-400">{R.totalGanho.nota}</div>
          </div>
          <span className="text-base font-semibold text-slate-700">
            {euros(carteira.totalGanho)}
          </span>
        </div>

        <button
          onClick={onHistorico}
          className="flex min-h-[52px] w-full items-center justify-between border-t border-slate-100 px-4 text-left transition active:bg-slate-50"
        >
          <span className="text-[15px] font-medium text-[#0B1929]">Aceder ao histórico</span>
          <ArrowRight className="h-5 w-5 text-slate-300" aria-hidden="true" />
        </button>
      </section>

      {dados.trabalhos && <ListaDeTrabalhos linhas={dados.trabalhos} />}

      {!dados.temIban && (
        <button
          onClick={onIban}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left"
        >
          <Building2 className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          <span className="flex-1 text-sm text-amber-900">
            <strong>Falta o IBAN.</strong> Sem ele não há para onde transferir o seu saldo.
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
        </button>
      )}

      {dados.temPedidoPendente && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tem uma transferência a ser processada. Assim que sair, pode pedir outra.
        </p>
      )}

      {/*
        PAGAMENTOS EM DINHEIRO — 01-11-2026 (dono): o recebido em mão, o que
        deve à CLYON e as dívidas trabalho a trabalho não são para estar à
        vista. Ficam aqui, fechados por omissão; no topo só «Por receber»,
        «Recebido», «À espera da confirmação» e «Pode pedir já».
      */}
      {((carteira.recebidoEmMao ?? 0) > 0 ||
        (dados.aPagarAClyon ?? 0) > 0 ||
        (carteira.abatidoEmDividas ?? 0) > 0 ||
        (dados.dividas ?? []).length > 0) && (
        <details className="mt-3 overflow-hidden rounded-2xl border border-[#E2EEF3] bg-white shadow-sm">
          <summary className="flex min-h-[48px] cursor-pointer items-center px-4 text-sm font-medium text-slate-600">
            Pagamentos em dinheiro
          </summary>
          <div className="border-t border-slate-100">
            {/*
              RECEBIDO EM MÃO — 21-09-2026. Trabalho pago em dinheiro, no local.
              Conta no total ganho e nunca em «disponível»: nunca passou pela CLYON
              e não há nada para transferir. Só aparece quando há.
            */}
            {(carteira.recebidoEmMao ?? 0) > 0 && (
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                <span className="text-sm text-slate-600">
                  {R.recebidoEmMao.rotulo}
                  <span className="block text-xs text-slate-400">{R.recebidoEmMao.nota}</span>
                </span>
                <span className="text-base font-semibold text-slate-700">
                  {euros(carteira.recebidoEmMao ?? 0)}
                </span>
              </div>
            )}
            {/*
              A PAGAR À CLYON — 01-10-2026. Em dinheiro com IVA incluído o cliente
              pagou-lhe o preço inteiro; o IVA e a comissão são da CLYON e pagam-se
              por referência (a lista está por baixo). Não se soma a nenhum outro
              número: é dinheiro da CLYON que está com ele. Mas fica RESERVADO no
              disponível («abater no saldo», decisão do dono de 01-10-2026): só
              pode transferir o que sobra, e o reservado paga a dívida quando a
              transferência for feita.
            */}
            {(dados.aPagarAClyon ?? 0) > 0 && (
              <div className="flex items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/60 px-4 py-3">
                <span className="text-sm text-amber-900">
                  {R.aPagarAClyon.rotulo}
                  <span className="block text-xs text-amber-700">{R.aPagarAClyon.nota}</span>
                </span>
                <span className="text-base font-semibold text-amber-900">
                  {euros(dados.aPagarAClyon ?? 0)}
                </span>
              </div>
            )}
            {(carteira.abatidoEmDividas ?? 0) > 0 && (
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
                <span className="text-sm text-slate-600">
                  {R.pagoAClyonComOSaldo.rotulo}
                  <span className="block text-xs text-slate-400">{R.pagoAClyonComOSaldo.nota}</span>
                </span>
                <span className="text-base font-semibold text-slate-700">
                  {euros(carteira.abatidoEmDividas ?? 0)}
                </span>
              </div>
            )}
          </div>
          {(dados.dividas ?? []).length > 0 && (
            <section className="space-y-2 p-3">
              {(dados.dividas ?? []).map((d) =>
                d.descontaNoSaldo ? (
                  <DividaNoSaldo key={d.negociacaoId} d={d} />
                ) : (
                  <Divida key={d.negociacaoId}
                    d={d}
                    onMudou={onRecarregar}
                    // d10: no modelo de 15-11 é o valor em atraso desse trabalho (a taxa e o IVA dela).
                    valorEmAtraso={dados.novoModelo?.valores.find((v) => v.negociacaoId === d.negociacaoId) ?? null}
                  />
                ),
              )}
            </section>
          )}
        </details>
      )}

      <Nota titulo={PROMESSA.proTitulo} icone="cadeado" className="mt-3">
        {promessaGeral().proCorpo}
      </Nota>
    </>
  );
}

function TresBlocos({ resumo, novoModelo }: { resumo: ResumoDaCarteira; novoModelo: boolean }) {
  const R = rotulosDaCarteira(novoModelo);
  const retido = resumo.aEsperaDaConfirmacao + resumo.clienteAindaNaoPagou + (resumo.porConfirmarOPagamento ?? 0);
  return (
    <section className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <div className="text-sm font-semibold text-emerald-900">{R.porReceber.rotulo}</div>
        <div className="mt-1 text-[28px] font-bold leading-none text-emerald-900">{euros(resumo.porReceber)}</div>
        <p className="mt-2 text-xs text-emerald-800">{R.porReceber.nota}</p>
        {resumo.aCaminho > 0 && (
          <p className="mt-1 text-xs text-emerald-800">
            {euros(resumo.aCaminho)} {R.aCaminho.rotulo.toLowerCase()}
          </p>
        )}
      </div>
      <div className="rounded-2xl border border-[#E2EEF3] bg-white p-4">
        <div className="text-sm font-semibold text-slate-700">{R.pago.rotulo}</div>
        <div className="mt-1 text-[28px] font-bold leading-none text-[#0B1929]">{euros(resumo.recebidoEsteMes)}</div>
        <p className="mt-2 text-xs text-slate-500">este mês</p>
        <p className="mt-1 text-xs text-slate-500">
          {euros(resumo.recebidoUltimos12Meses)} nos últimos 12 meses
        </p>
      </div>
      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
        <div className="text-sm font-semibold text-amber-900">{R.aEsperaDaConfirmacao.rotulo}</div>
        <div className="mt-1 text-[28px] font-bold leading-none text-amber-900">{euros(retido)}</div>
        <p className="mt-2 text-xs text-amber-800">{R.aEsperaDaConfirmacao.nota}</p>
        {resumo.clienteAindaNaoPagou > 0 && (
          <p className="mt-1 text-xs text-amber-800">
            {R.porCobrar.rotulo}: {euros(resumo.clienteAindaNaoPagou)}
          </p>
        )}
        {/* 27-11-2026 (o #558): feito e confirmado, sem registo de a quem o cliente pagou. */}
        {(resumo.porConfirmarOPagamento ?? 0) > 0 && (
          <p className="mt-1 text-xs text-amber-800">
            Por confirmar o pagamento: {euros(resumo.porConfirmarOPagamento ?? 0)}
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * OS TRABALHOS, UM A UM — 30-10-2026. Do n.º maior para o menor; datas em
 * Lisboa. Fica tudo enquanto houver trabalho na base: o dinheiro de um
 * trabalho nunca sai pela purga (ver `retencao.ts`).
 */
function ListaDeTrabalhos({ linhas }: { linhas: LinhaDaCarteira[] }) {
  // Só os nomes (iguais nos dois modelos).
  const R = ROTULOS_DA_CARTEIRA;
  /*
   * «Por confirmar o pagamento» tem o seu separador — 27-11-2026 (o #558): um
   * trabalho confirmado sem registo de a quem o cliente pagou nunca aparece em
   * «Por receber», como se a CLYON lhe devesse. Só aparece quando há algum.
   */
  type Separador = "por_receber" | "por_confirmar" | "recebido";
  const [separador, setSeparador] = useState<Separador>("por_receber");
  const doSeparador = (g: Separador) =>
    linhas.filter((l) =>
      g === "recebido" ? l.grupo === "recebido" : g === "por_confirmar" ? l.grupo === "por_confirmar" : l.grupo === "por_receber" || l.grupo === "retido",
    );
  const mostradas = doSeparador(separador);
  const quantos = (g: Separador) => doSeparador(g).length;
  const separadores: Separador[] = quantos("por_confirmar") > 0 ? ["por_receber", "por_confirmar", "recebido"] : ["por_receber", "recebido"];
  return (
    <section className="mt-3 overflow-hidden rounded-2xl border border-[#E2EEF3] bg-white shadow-sm">
      <div className="flex border-b border-slate-100" role="tablist">
        {separadores.map((g) => (
          <button
            key={g}
            role="tab"
            aria-selected={separador === g}
            onClick={() => setSeparador(g)}
            className={`min-h-[48px] flex-1 text-sm font-semibold ${
              separador === g ? "border-b-2 border-[#0B1929] text-[#0B1929]" : "text-slate-500"
            }`}
          >
            {g === "recebido" ? `${R.pago.rotulo}s` : g === "por_confirmar" ? "Por confirmar" : R.porReceber.rotulo} ({quantos(g)})
          </button>
        ))}
      </div>
      {mostradas.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-slate-500">Sem trabalhos aqui.</p>
      ) : (
        <ul>
          {mostradas.map((l) => (
            <li key={l.negociacaoId} className="border-b border-slate-100 px-4 py-3 last:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0B1929]">
                    #{l.pedidoId ?? l.negociacaoId} · {l.servico ?? "Trabalho"}
                  </div>
                  <div className="text-xs text-slate-500">
                    {[l.diaDoTrabalhoTexto, l.cliente].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-base font-semibold text-[#0B1929]">
                    {euros(l.grupo === "recebido" || l.grupo === "por_confirmar" ? l.recebe : l.falta)}
                  </div>
                </div>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Trabalho {euros(l.valor)} sem IVA · taxa da plataforma {euros(l.taxa)} · recebe{" "}
                {euros(l.recebe)}
              </div>
              <div className={`mt-1 text-xs ${l.grupo === "retido" || l.grupo === "por_confirmar" ? "text-amber-800" : "text-slate-600"}`}>
                {l.grupo === "recebido"
                  ? `Pago a ${l.recebidoEmTexto ?? "—"} · ${l.como ?? ""}`
                  : l.razao}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * O que pode pedir para transferir — o número do servidor (`levantavel`), e o
 * disponível numa resposta antiga que ainda não o traga. 01-10-2026.
 */
function levantavelDosDados(dados: DadosDaCarteira): number {
  const v = dados.levantavel;
  return typeof v === "number" && Number.isFinite(v) ? v : dados.carteira.disponivel;
}

// ── A pagar à CLYON ─────────────────────────────────────────────────────────

/** «02/10/2026», no fuso de Lisboa. */
function diaDe(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: "Europe/Lisbon",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

/**
 * UMA DÍVIDA, COM O QUE É PRECISO PARA A PAGAR — 01-10-2026.
 *
 * "O profissional fica a DEVER à CLYON o IVA + a comissão e paga essa dívida
 *  por referência MB WAY/Multibanco." Diz de onde vem o número (o que o
 * cliente lhe pagou, o IVA, a comissão), mostra a referência quando a há, e
 * deixa pedir outra — Multibanco ou MB WAY — quando não há.
 */
/**
 * UMA DÍVIDA SÓ DO SALDO, SEM REFERÊNCIA — 01-11-2026. Desde 04-11-2026 (d9)
 * a dos pagos em mão também tem referência e usa `Divida`, com os botões;
 * nenhuma nasce hoje com `descontaNoSaldo`. Fica para uma que volte a nascer.
 */
function DividaNoSaldo({ d }: { d: DividaDaCarteira }) {
  return (
    <article className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">
            {d.pedidoId != null ? `#${d.pedidoId} · ` : ""}
            {d.titulo}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{fraseDaDividaNoSaldo(d)}</p>
          <PartesDaDivida d={d} />
        </div>
        <span className="shrink-0 text-base font-bold text-amber-900">{euros(d.total)}</span>
      </div>
    </article>
  );
}

/**
 * AS DUAS PARTES, CADA UMA COM O SEU ESTADO — 11-11-2026. «IVA: … — pago a
 * 05/11» e «Taxa da plataforma: … — por pagar», e o que falta quando uma já
 * está paga. Os textos são de `frases-da-divida.ts` (os mesmos da app).
 */
function PartesDaDivida({ d }: { d: DividaDaCarteira }) {
  const linhas = linhasDasPartesDaDivida(d);
  const falta = faltaDaDivida(d);
  if (linhas.length === 0) return null;
  return (
    <div className="mt-1 text-xs leading-relaxed">
      {linhas.map((l) => (
        <p key={l.parte} className={l.paga ? "text-slate-500" : "font-medium text-amber-800"}>
          {l.texto}
        </p>
      ))}
      {falta && <p className="font-semibold text-amber-800">{falta}</p>}
    </div>
  );
}

function Divida({
  d,
  onMudou,
  valorEmAtraso = null,
}: {
  d: DividaDaCarteira;
  onMudou: () => void;
  valorEmAtraso?: { prazoAte: string | null; estado?: string; linha?: string } | null;
}) {
  const [aPedir, setAPedir] = useState<"multibanco" | "mbway" | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  async function pedir(metodo: "multibanco" | "mbway") {
    setAPedir(metodo);
    setErro("");
    setAviso("");
    try {
      const res = await fetch("/api/profissionais/divida", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ negociacaoId: d.negociacaoId, metodo }),
      });
      const r = await res.json();
      if (!res.ok) {
        setErro(r.error ?? "Não foi possível.");
        return;
      }
      if (metodo === "mbway") {
        setAviso("Enviámos o pedido para o seu MB WAY — abra a aplicação e confirme (tem 5 minutos).");
      }
      onMudou();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAPedir(null);
    }
  }

  const ref = d.referencia?.metodo === "multibanco" ? d.referencia : null;
  return (
    <article className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">
            {d.pedidoId != null ? `#${d.pedidoId} · ` : ""}
            {d.titulo}
          </p>
          {/* Sem fatura não há IVA (um pago em mão, 04-11-2026, d9): só a taxa é da CLYON. */}
          {valorEmAtraso ? (
            <>
              {/* d4: «A passar à CLYON · X € até dd/mm» no prazo; «Em atraso» só depois dele (do servidor). */}
              <p className={`mt-0.5 text-xs font-semibold ${valorEmAtraso.estado === "em_atraso" ? "text-red-700" : "text-amber-900"}`}>
                {valorEmAtraso.linha ?? PAGAR_O_VALOR_EM_ATRASO}
              </p>
              {d.trabalhoClyonEmMao ? (
                <>
                  {/* d89: um Trabalho CLYON que o cliente lhe pagou — a frase e as partes do backoffice (sem fatura, só a taxa). */}
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{fraseDaDividaEmMao(d)}</p>
                  <PartesDaDivida d={d} />
                </>
              ) : (
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                  {/* d163: na fatura única (contratados a partir de 15-12-2026) passa só a taxa, sem IVA. */}
                  {`${d.comReserva ? `A ${PARTE_DA_CLYON_COM_RESERVA}` : "A taxa da plataforma"}${aDividaTemIva(d) ? " e o IVA dela" : ", sem IVA,"} deste trabalho, que o cliente lhe pagou com o preço.`}
                </p>
              )}
              {diaDe(valorEmAtraso.prazoAte) && valorEmAtraso.estado !== "em_atraso" && (
                <p className="mt-1 text-xs font-medium text-amber-800">
                  Pague até {diaDe(valorEmAtraso.prazoAte)}. Depois disso a conta fica suspensa: vê os pedidos, mas não aceita nem envia propostas até pagar.
                </p>
              )}
            </>
          ) : (
            <>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{fraseDaDividaEmMao(d)}</p>
          <PartesDaDivida d={d} />
            </>
          )}
          {/*
            O PRAZO — 01-10-2026. Passados 7 dias deixa de poder propor e
            aceitar trabalhos em dinheiro; dizê-lo antes é o que evita a surpresa.
          */}
          {!valorEmAtraso && diaDe(d.venceEm ?? null) && (
            <p className="mt-1 text-xs font-medium text-amber-800">
              {d.venceEm && new Date(d.venceEm).getTime() < Date.now()
                ? `Passou o prazo (${diaDe(d.venceEm ?? null)}): enquanto não pagar, não pode propor nem aceitar trabalhos em dinheiro.`
                : `Pague até ${diaDe(d.venceEm ?? null)}. Depois disso deixa de poder propor e aceitar trabalhos em dinheiro até estar paga.`}
            </p>
          )}
        </div>
        <span className="shrink-0 text-base font-bold text-amber-900">{euros(d.total)}</span>
      </div>

      {ref ? (
        <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
          <div>
            <dt className="text-[11px] text-slate-500">Entidade</dt>
            <dd className="font-mono text-sm font-semibold text-slate-800">{ref.entidade ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500">Referência</dt>
            <dd className="font-mono text-sm font-semibold text-slate-800">{ref.referencia ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500">Valor</dt>
            <dd className="font-mono text-sm font-semibold text-slate-800">{euros(d.total)}</dd>
          </div>
          {diaDe(ref.expiraEm) && (
            <p className="col-span-3 text-[11px] text-slate-500">
              Válida até {diaDe(ref.expiraEm)}. Pague no homebanking ou numa caixa Multibanco, pelo
              valor exato.
            </p>
          )}
        </dl>
      ) : (
        <p className="mt-3 text-xs text-slate-500">
          {valorEmAtraso ? "Ainda não há uma referência viva para este valor em atraso." : "Ainda não há uma referência viva para esta dívida."}
        </p>
      )}

      {erro && (
        <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {erro}
        </p>
      )}
      {aviso && (
        <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {aviso}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {!ref && (
          <button
            onClick={() => pedir("multibanco")}
            disabled={aPedir != null}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-acao px-4 text-sm font-semibold text-white transition active:bg-acao-hover disabled:opacity-40"
          >
            {aPedir === "multibanco" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Gerar referência Multibanco
          </button>
        )}
        <button
          onClick={() => pedir("mbway")}
          disabled={aPedir != null}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-cyan-600 px-4 text-sm font-semibold text-cyan-700 transition active:bg-cyan-50 disabled:opacity-40"
        >
          {aPedir === "mbway" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Pagar por MB WAY
        </button>
      </div>
    </article>
  );
}

// ── Pedir a transferência ───────────────────────────────────────────────────

function PedirTransferencia({
  dados,
  onVoltar,
  onIban,
  onFeito,
}: {
  dados: DadosDaCarteira;
  onVoltar: () => void;
  onIban: () => void;
  onFeito: () => void;
}) {
  const R = rotulosDaCarteira(dados.novoModelo != null);
  // O que pode pedir — o disponível menos o que deve à CLYON (01-10-2026).
  const maximo = levantavelDosDados(dados);
  const [valor, setValor] = useState(String(maximo).replace(".", ","));
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");

  const numero = Number(valor.replace(",", "."));
  const valido =
    Number.isFinite(numero) &&
    numero >= MINIMO_PARA_LEVANTAR &&
    numero <= maximo;

  async function pedir() {
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetch("/api/profissionais/levantamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ valor: numero }),
      });
      const r = await res.json();
      if (!res.ok) {
        setErro(r.error ?? "Não foi possível.");
        return;
      }
      onFeito();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <>
      <CabecalhoDeEcra titulo="Transferir" onVoltar={onVoltar} />

      <section className="rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm">
        <label htmlFor="valor" className="text-sm font-medium text-slate-700">
          Quanto quer transferir
        </label>
        <div className="relative mt-2">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl text-slate-400">
            €
          </span>
          <input
            id="valor"
            type="text"
            inputMode="decimal"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            className="w-full rounded-xl border-2 border-gray-300 bg-white py-4 pl-11 pr-4 text-2xl font-bold text-slate-900 outline-none transition focus:border-cyan-600"
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            {maximo < dados.carteira.disponivel
              ? `Pode pedir: ${euros(maximo)} (o resto fica para o que deve à CLYON)`
              : `${R.disponivel.rotulo}: ${euros(dados.carteira.disponivel)}`}
          </span>
          <button
            type="button"
            onClick={() => setValor(String(maximo).replace(".", ","))}
            className="font-semibold text-cyan-700 underline"
          >
            Transferir tudo
          </button>
        </div>

        <button
          onClick={onIban}
          className="mt-4 flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left"
        >
          <Building2 className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="flex-1">
            <span className="block text-xs text-slate-500">Para a conta</span>
            <span className="block text-sm font-semibold text-slate-800">
              {dados.iban || "por indicar"}
            </span>
            {dados.titular && (
              <span className="block text-xs text-slate-500">{dados.titular}</span>
            )}
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
        </button>

        {erro && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {erro}
          </p>
        )}

        <button
          onClick={pedir}
          disabled={!valido || aEnviar}
          className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-acao text-base font-bold text-white transition active:bg-acao-hover disabled:opacity-40"
        >
          {aEnviar && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
          Pedir {euros(Number.isFinite(numero) ? numero : 0)}
        </button>

        <p /*
                  `slate-600`, e nao `slate-400`. Esta e a unica frase que
                  explica porque e que o botao acima esta apagado — e estava a
                  2,56:1 de contraste, num telemovel muitas vezes ao sol.
                */
                className="mt-3 text-center text-xs leading-relaxed text-slate-600">
          {/*
            DUAS DURAÇÕES, E SÃO MESMO DUAS — 17-09-2026.

            "Pedidos que podem demorar até 24H" é o tempo que a CLYON leva a
            tratar do pedido, e é uma promessa nossa. O que vem a seguir é o
            banco, e não depende de nós. Juntá-las numa frase só fazia da
            segunda uma promessa que não podemos cumprir.
          */}
          O mínimo por transferência é de {MINIMO_PARA_LEVANTAR} €. Tratamos do pedido em menos de
          24 horas e transferimos para o IBAN indicado; depois disso, o banco costuma demorar
          mais um dia útil.
        </p>
      </section>
    </>
  );
}
