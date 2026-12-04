"use client";

import { useState, type ReactNode } from "react";
import { PASSOS_DA_CONTRAPROPOSTA_DO_CLIENTE } from "@/lib/pedido-completo-para-a-app";
import { Loader2 } from "lucide-react";

/**
 * Escolher um valor para propor — com atalhos, não com um campo vazio.
 *
 * Um campo de texto em branco obriga a pessoa a inventar um número. É o momento
 * em que ela hesita, faz contas de cabeça e muitas vezes desiste da
 * contraproposta e fecha o separador. Dois atalhos calculados a partir do que
 * está em cima da mesa transformam isso num toque.
 *
 * É como a Vinted faz na janela "fazer uma oferta": duas percentagens prontas e
 * um "outro" para quem quer escrever. Os atalhos não são um limite — só um
 * ponto de partida.
 *
 * A direção muda conforme quem propõe: o cliente contrapropõe ABAIXO do que o
 * profissional pediu, o profissional contrapropõe ACIMA do que o cliente quer
 * pagar. Os atalhos seguem esse sentido, senão sugeriam a alguém uma proposta
 * contra o seu próprio interesse.
 */

export type DireccaoDaProposta = "abaixo" | "acima";

/** Quanto os atalhos se afastam da referência, por direção. */
const PASSOS: Record<DireccaoDaProposta, number[]> = {
  // O cliente quer pagar menos.
  abaixo: [...PASSOS_DA_CONTRAPROPOSTA_DO_CLIENTE],
  // O profissional quer receber mais. Passos maiores: um trabalho mal pago
  // recusa-se por 5 %, não se negoceia.
  acima: [0.1, 0.2],
};

function aosCentimos(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function euros(v: number, sufixo = ""): string {
  return v.toFixed(2).replace(".", ",") + " €" + sufixo;
}

export default function EscolherValor({
  referencia,
  direccao,
  aEnviar,
  rotuloDoBotao = "Propor",
  legendaDoValor,
  onPropor,
  passos,
  escreverPrimeiro = false,
  rotuloDosAtalhos,
  ajustar,
  sufixo = "",
  detalheDoValor,
  atalhosProntos,
  exemplo,
}: {
  /**
   * d217: os atalhos já feitos (rótulo e valor), em vez dos passos sobre a
   * referência — ex. −20 %, −10 %, +10 %, +20 % sobre o valor sugerido do pedido.
   */
  atalhosProntos?: { rotulo: string; valor: number }[];
  /** d217: o número de exemplo no campo vazio (sem percentagem à vista). */
  exemplo?: number | null;
  /** d182: um bloco por baixo do valor escolhido (o valor final do parceiro) — em vez de só uma linha. */
  detalheDoValor?: (valor: number) => ReactNode;
  /** O valor em cima da mesa, sobre o qual os atalhos são calculados. */
  referencia: number | null;
  direccao: DireccaoDaProposta;
  aEnviar: boolean;
  rotuloDoBotao?: string;
  /**
   * Uma linha por baixo do valor escolhido — o líquido, o total, o que fizer
   * sentido. `escrito` é o número tal como a pessoa o pôs, antes de `ajustar`.
   */
  legendaDoValor?: (valor: number, escrito: number | null) => string;
  onPropor: (valor: string) => void;
  /**
   * O VALOR QUE FICA, quando nem todo o cêntimo é possível — 29-09-2026.
   *
   * O cliente escreve o preço dele, já com a taxa, e há preços a que nenhum
   * valor do profissional chega (ver `preco-do-cliente.ts`). O botão tem de
   * dizer o número que vai mesmo para a mesa, e não o que foi escrito: é
   * aplicado aos atalhos e ao campo, antes de se mostrar seja o que for.
   */
  ajustar?: (valor: number) => number | null;
  /** Os atalhos, quando não são os da direcção (ex.: 10, 20 e 40 % sobre a sugestão). */
  passos?: number[];
  /**
   * O CAMPO PRIMEIRO, E SEMPRE À VISTA.
   *
   * "No botão verde vamos colocar o que hoje é «Outro — escrever»; os três
   * botões em baixo: 10 % acima da sugestão CLYON, 20 % e, no lugar de
   * «Outro», 40 %." Com isto ligado não há azulejo «Outro»: o campo está em
   * cima com o botão verde, e os atalhos por baixo escrevem nele.
   */
  escreverPrimeiro?: boolean;
  /** A linha por cima dos atalhos, nesse modo. */
  rotuloDosAtalhos?: string;
  /**
   * A UNIDADE COLADA A CADA VALOR — «/hora» ou «/carga» (31-10-2026). Num
   * pedido por hora os atalhos, o botão e o campo são de UMA hora: sem isto o
   * «Propor 137,07 €» lia-se como o trabalho todo.
   */
  sufixo?: string;
}) {
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const [outro, setOutro] = useState("");
  const [aEscrever, setAEscrever] = useState(false);

  const ajustado = (v: number): number => (ajustar ? (ajustar(v) ?? v) : v);

  const atalhos: { chave: string; valor: number; rotulo: string }[] = atalhosProntos
    ? atalhosProntos.map((a) => ({ chave: a.rotulo, valor: ajustado(a.valor), rotulo: a.rotulo }))
    : referencia != null && referencia > 0
      ? (passos ?? PASSOS[direccao]).map((passo) => ({
          chave: String(passo),
          rotulo: `${direccao === "abaixo" ? "−" : "+"}${Math.round(passo * 100)}%`,
          valor: ajustado(
            aosCentimos(
              direccao === "abaixo" ? referencia * (1 - passo) : referencia * (1 + passo),
            ),
          ),
        }))
      : [];

  const valorEscrito = Number(outro.replace(",", "."));
  const escritoValido =
    (aEscrever || escreverPrimeiro) && Number.isFinite(valorEscrito) && valorEscrito > 0
      ? aosCentimos(valorEscrito)
      : null;
  const valorFinal =
    aEscrever || escreverPrimeiro
      ? escritoValido != null
        ? ajustado(escritoValido)
        : null
      : escolhido;

  if (escreverPrimeiro) {
    return (
      <div>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-tinta-fraca">
            €
          </span>
          <input
            type="text"
            inputMode="decimal"
            value={outro}
            onChange={(e) => setOutro(e.target.value)}
            placeholder={exemplo != null ? String(exemplo).replace(".", ",") : referencia != null ? String(Math.round(referencia)) : "120"}
            aria-label="Valor a propor"
            className="w-full rounded-xl border-2 border-gray-300 bg-white py-3 pl-10 pr-4 text-lg font-semibold text-slate-900 outline-none transition focus:border-emerald-600"
          />
        </div>
        {valorFinal != null && legendaDoValor && (
          <p className="mt-2 text-sm text-slate-600">{legendaDoValor(valorFinal, escritoValido)}</p>
        )}
        {valorFinal != null && detalheDoValor && <div className="mt-2">{detalheDoValor(valorFinal)}</div>}
        <button
          type="button"
          disabled={aEnviar || valorFinal == null}
          onClick={() => valorFinal != null && onPropor(String(valorFinal))}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-base font-bold text-white transition hover:bg-emerald-500 disabled:opacity-40"
        >
          {aEnviar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {valorFinal != null ? `${rotuloDoBotao} ${euros(valorFinal, sufixo)}` : rotuloDoBotao}
        </button>

        {atalhos.length > 0 && (
          <>
            {rotuloDosAtalhos && (
              <p className="mb-2 mt-4 text-sm font-medium text-slate-900">{rotuloDosAtalhos}</p>
            )}
            <div className={`grid ${atalhos.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"} gap-2 ${rotuloDosAtalhos ? "" : "mt-3"}`}>
              {atalhos.map((a) => {
                const activo = valorFinal === a.valor;
                return (
                  <button
                    key={a.chave}
                    type="button"
                    onClick={() => setOutro(String(a.valor).replace(".", ","))}
                    aria-pressed={activo}
                    className={`flex min-h-[72px] flex-col items-start justify-center rounded-xl border-2 px-2.5 py-2 text-left transition sm:px-3 ${
                      activo
                        ? "border-emerald-600 bg-emerald-50"
                        : "border-slate-300 bg-white hover:border-emerald-400"
                    }`}
                  >
                    <span className="text-[15px] font-bold leading-tight text-slate-900 sm:text-base">
                      {euros(a.valor, sufixo)}
                    </span>
                    <span className="text-xs leading-tight text-acao">{a.rotulo}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      {atalhos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {atalhos.map((a) => {
            const activo = !aEscrever && escolhido === a.valor;
            return (
              <button
                key={a.chave}
                type="button"
                onClick={() => {
                  setEscolhido(a.valor);
                  setAEscrever(false);
                }}
                aria-pressed={activo}
                className={`flex min-h-[72px] flex-col items-start justify-center rounded-xl border-2 px-2.5 py-2 text-left transition sm:px-3 ${
                  activo
                    ? "border-cyan-600 bg-cyan-50"
                    : "border-slate-300 bg-white hover:border-cyan-400"
                }`}
              >
                <span className="text-[15px] font-bold leading-tight text-slate-900 sm:text-base">
                  {euros(a.valor, sufixo)}
                </span>
                <span className="text-xs leading-tight text-acao">{a.rotulo}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setAEscrever(true);
              setEscolhido(null);
            }}
            aria-pressed={aEscrever}
            className={`flex min-h-[72px] flex-col items-start justify-center rounded-xl border-2 px-2.5 py-2 text-left transition sm:px-3 ${
              aEscrever
                ? "border-cyan-600 bg-cyan-50"
                : "border-slate-300 bg-white hover:border-cyan-400"
            }`}
          >
            <span className="text-[15px] font-bold leading-tight text-slate-900 sm:text-base">
              Outro
            </span>
            <span className="text-xs leading-tight text-acao">Escrever</span>
          </button>
        </div>
      )}

      {/* O campo aparece quando se escolhe "Outro", ou quando não há referência
          para calcular atalhos — nesse caso é a única forma de propor. */}
      {(aEscrever || atalhos.length === 0) && (
        <div className="relative mt-3">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-tinta-fraca">
            €
          </span>
          <input
            type="text"
            inputMode="decimal"
            autoFocus={aEscrever}
            value={outro}
            onChange={(e) => setOutro(e.target.value)}
            placeholder={exemplo != null ? String(exemplo).replace(".", ",") : referencia != null ? String(Math.round(referencia)) : "120"}
            aria-label="Valor a propor"
            className="w-full rounded-xl border-2 border-gray-300 bg-white py-3 pl-10 pr-4 text-lg font-semibold text-slate-900 outline-none transition focus:border-cyan-600"
          />
        </div>
      )}

      {valorFinal != null && legendaDoValor && (
        <p className="mt-2 text-sm text-slate-600">{legendaDoValor(valorFinal, escritoValido)}</p>
      )}
      {valorFinal != null && detalheDoValor && <div className="mt-2">{detalheDoValor(valorFinal)}</div>}

      <button
        type="button"
        disabled={aEnviar || valorFinal == null}
        onClick={() => valorFinal != null && onPropor(String(valorFinal))}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-acao py-3.5 text-base font-bold text-white transition hover:bg-acao-hover disabled:opacity-40"
      >
        {aEnviar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {valorFinal != null ? `${rotuloDoBotao} ${euros(valorFinal, sufixo)}` : rotuloDoBotao}
      </button>
    </div>
  );
}
