"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { trackCTAClick } from "@/lib/analytics";
import {
  ANDARES_SEM_ELEVADOR_NA_CALCULADORA,
  AVISO_DA_CALCULADORA,
  BOTAO_DA_CALCULADORA,
  CASAS_DA_CALCULADORA,
  calcularMudanca,
  desdeEmTexto,
} from "@/lib/calculadora-da-mudanca";
import type { PrecoPublicoDasMudancas } from "@/lib/preco-publico-das-mudancas";
import {
  NOTA_DO_T4_OU_MAIOR,
  SO_COM_TRES_PESSOAS,
  intervaloDeHorasEmTexto,
  soComTresPessoas,
  type Tipologia,
} from "@/lib/tabela-das-mudancas";
import { PEDIR_MUDANCA } from "@/lib/tipos-de-mudanca";

/*
 * A CALCULADORA DA MUDANÇA — d196b (03-12-2026). As contas são de
 * `calcularMudanca` (calculadora-da-mudanca.ts), que só lê a tabela das horas
 * e o preço público que a página já carregou: aqui não há número nenhum.
 * Fica abaixo da dobra, depois da tabela — não entra no LCP.
 */

const ANDARES: Array<{ id: number; nome: string }> = [
  { id: 0, nome: "Rés-do-chão / moradia" },
  { id: 1, nome: "1.º andar" },
  { id: 2, nome: "2.º andar" },
  { id: 3, nome: "3.º andar" },
  { id: 4, nome: "4.º andar" },
  { id: 5, nome: "5.º andar" },
  { id: 6, nome: "6.º andar" },
  { id: 7, nome: "7.º andar" },
  { id: 8, nome: "8.º andar ou acima" },
];

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const CAMPO =
  "h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base text-slate-800 outline-none focus:border-acao";
const ROTULO = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600";

type Ponta = { andar: number; elevador: "yes" | "no" };

function EscolhaDaPonta({ titulo, ponta, mudar }: { titulo: string; ponta: Ponta; mudar: (p: Ponta) => void }) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-2 text-sm font-semibold text-tinta">{titulo}</legend>
      <label className="block">
        <span className={ROTULO}>Andar</span>
        <select value={ponta.andar} onChange={(e) => mudar({ ...ponta, andar: Number(e.target.value) })} className={CAMPO}>
          {ANDARES.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nome}
            </option>
          ))}
        </select>
      </label>
      {ponta.andar > 0 && (
        <label className="block">
          <span className={ROTULO}>Elevador</span>
          <select
            value={ponta.elevador}
            onChange={(e) => mudar({ ...ponta, elevador: e.target.value === "no" ? "no" : "yes" })}
            className={CAMPO}
          >
            <option value="yes">Tem elevador</option>
            <option value="no">Não tem elevador</option>
          </select>
        </label>
      )}
    </fieldset>
  );
}

export default function CalculadoraDaMudanca({ preco }: { preco: PrecoPublicoDasMudancas }) {
  const [tipologia, setTipologia] = useState<Tipologia>("T2");
  const [pessoas, setPessoas] = useState<2 | 3 | null>(null);
  const [origem, setOrigem] = useState<Ponta>({ andar: 0, elevador: "yes" });
  const [destino, setDestino] = useState<Ponta>({ andar: 0, elevador: "yes" });

  const r = calcularMudanca(preco, {
    tipologia,
    pessoas,
    origem: { floor: origem.andar, hasElevator: origem.andar > 0 ? origem.elevador : null },
    destino: { floor: destino.andar, hasElevator: destino.andar > 0 ? destino.elevador : null },
  });
  const so3 = soComTresPessoas(tipologia);

  return (
    <div className="mt-8 rounded-[24px] border border-slate-200 bg-white p-5 sm:p-7" id="calculadora">
      <h3 className="text-lg font-bold text-tinta">Calcule quanto custa a sua mudança</h3>
      <p className="mt-1 text-sm text-slate-600">
        Escolha a casa e os andares. Vê as horas que costuma levar e o preço, desde.
      </p>

      <div className="mt-4 grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={ROTULO}>O que muda</span>
            <select value={tipologia} onChange={(e) => setTipologia(e.target.value as Tipologia)} className={CAMPO}>
              {CASAS_DA_CALCULADORA.map((c) => (
                <option key={c.id} value={c.id}>
                  {maiuscula(c.nome)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={ROTULO}>Equipa (opcional)</span>
            <select
              value={so3 ? "3" : (pessoas ?? "")}
              disabled={so3}
              onChange={(e) => setPessoas(e.target.value === "3" ? 3 : e.target.value === "2" ? 2 : null)}
              className={`${CAMPO} disabled:bg-slate-50 disabled:text-slate-500`}
            >
              <option value="">Tanto faz</option>
              <option value="2">2 pessoas</option>
              <option value="3">3 pessoas</option>
            </select>
          </label>
        </div>
        <EscolhaDaPonta titulo="Na casa de onde sai" ponta={origem} mudar={setOrigem} />
        <EscolhaDaPonta titulo="Na casa para onde vai" ponta={destino} mudar={setDestino} />
      </div>

      <div className="mt-5 flex flex-col gap-4 rounded-[18px] bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div aria-live="polite">
          <p className="text-sm text-slate-600">
            {maiuscula(intervaloDeHorasEmTexto(r.horas))} com {r.pessoas} pessoas
          </p>
          {r.total && r.porHora ? (
            <>
              <p className="mt-1 text-xl font-bold text-tinta">{desdeEmTexto(r.total.minimo, r.total.maximo)}</p>
              <p className="text-sm font-semibold text-slate-700">
                Por hora: {desdeEmTexto(r.porHora)}
                {r.referencia ? " — na referência" : ""}
              </p>
            </>
          ) : (
            <p className="mt-1 text-lg font-bold text-tinta">O preço com {r.pessoas} pessoas vem nas propostas</p>
          )}
          {so3 && <p className="mt-2 text-xs text-slate-700">{SO_COM_TRES_PESSOAS}</p>}
          {tipologia === "T4+" && <p className="mt-1 text-xs text-slate-700">{NOTA_DO_T4_OU_MAIOR}</p>}
          {r.andaresAPe > 0 && <p className="mt-1 text-xs text-slate-700">{ANDARES_SEM_ELEVADOR_NA_CALCULADORA}</p>}
          <p className="mt-2 text-xs text-slate-500">{AVISO_DA_CALCULADORA}</p>
        </div>
        <Link
          href={PEDIR_MUDANCA}
          onClick={() => trackCTAClick(BOTAO_DA_CALCULADORA, `calculadora-mudanca:${tipologia}`)}
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-acao px-5 text-sm font-semibold text-white hover:bg-acao-hover"
        >
          {BOTAO_DA_CALCULADORA}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
