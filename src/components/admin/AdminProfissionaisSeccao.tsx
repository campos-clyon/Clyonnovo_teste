"use client";

import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";
import AdminProfissionaisPanel from "@/components/admin/AdminProfissionaisPanel";
import AdminCandidaturasPanel from "@/components/admin/AdminCandidaturasPanel";
import CoberturaPorConcelho from "@/components/admin/CoberturaPorConcelho";

/**
 * A SECÇÃO DOS PROFISSIONAIS DO BACKOFFICE — três separadores.
 *
 * *«Organize essa tela, coloque link em botões, está tudo sem nexo nem
 * organização.»* — 01-10-2026. E a 30-11-2026 (d172, CEO e dono): limpar e
 * optimizar os espaços — de oito separadores para três:
 *
 *  - INSCRITOS: a lista dos parceiros, uma linha fechada cada um (o visto, o
 *    nome, os quatro números, app/site/nenhum, o estado), que abre o perfil
 *    inteiro. Lá dentro ficaram o que eram os separadores «App e site» (o
 *    rótulo de cada linha), «Gmails do teste» (o Gmail no perfil aberto, o
 *    «Copiar os N sem app» no topo) e «Quem conta para os 12» (uma linha no
 *    topo, que abre o quadro);
 *  - CANDIDATURAS: as do site, com o concelho, a viatura nas medidas novas e
 *    se o concelho precisa de mais parceiros (a conta da Cobertura);
 *  - COBERTURA: o quadro por concelho, igual.
 *
 * Saíram desta página: os «Erros da app» (foram para o Suporte), os
 * «Convites» e o botão «Convidar profissional» (as ligações já enviadas
 * continuam a funcionar — a rota e os dados ficam), e o «Aviso a todos os
 * profissionais» (a base e o histórico das campanhas ficam).
 *
 * Os inscritos e as candidaturas ficam montados e só se escondem: o número de
 * cada separador está certo antes de alguém lá carregar. A cobertura monta-se
 * só quando se abre (é a conta mais pesada da secção).
 */
type Aba = "inscritos" | "candidaturas" | "cobertura";

export default function AdminProfissionaisSeccao() {
  const [aba, setAba] = useState<Aba>("inscritos");
  const [inscritos, setInscritos] = useState<number | null>(null);
  const [porTratar, setPorTratar] = useState(0);
  const [link, setLink] = useState("");
  const [copiado, setCopiado] = useState(false);

  /*
   * A LIGAÇÃO DE ENTRADA — por onde um parceiro entra na conta dele. Vinha da
   * rota dos convites; é o endereço do site com /profissionais/login, curto e
   * sem chave, e por isso escreve-se aqui.
   */
  useEffect(() => {
    setLink(`${window.location.origin}/profissionais/login`);
  }, []);

  function copiarLink() {
    if (!link) return;
    void navigator.clipboard?.writeText(link);
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2000);
  }

  /*
   * O número de cada separador diz o que PEDE ACÇÃO, e só aparece quando há:
   * um «0» em cada separador é ruído. Nos inscritos é o total.
   */
  const ABAS: Array<{ id: Aba; rotulo: string; numero: number | null; dica: string; alerta: boolean }> = [
    { id: "inscritos", rotulo: "Inscritos", numero: inscritos, dica: "inscritos", alerta: false },
    {
      id: "candidaturas",
      rotulo: "Candidaturas",
      numero: porTratar > 0 ? porTratar : null,
      dica: "por tratar",
      alerta: porTratar > 0,
    },
    { id: "cobertura", rotulo: "Cobertura", numero: null, dica: "", alerta: false },
  ];

  return (
    <section className="rounded-[28px] border border-slate-700/60 bg-slate-900/80 p-3 shadow-[0_8px_32px_rgba(0,0,0,0.28)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold text-white">Profissionais</h2>
        {link && (
          <button
            type="button"
            onClick={copiarLink}
            title={link}
            className="flex items-center gap-2 rounded-xl border border-slate-600 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            {copiado ? (
              <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <Link2 className="h-4 w-4" aria-hidden="true" />
            )}
            {copiado ? "Ligação copiada" : "Copiar ligação de entrada"}
          </button>
        )}
      </div>

      <div role="tablist" aria-label="Listas de profissionais" className="mt-4 flex gap-1 overflow-x-auto border-b border-slate-700/60">
        {ABAS.map((a) => {
          const activa = aba === a.id;
          return (
            <button
              key={a.id}
              type="button"
              role="tab"
              id={`separador-${a.id}`}
              aria-selected={activa}
              aria-controls={`painel-${a.id}`}
              onClick={() => setAba(a.id)}
              className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                activa
                  ? "border-cyan-400 text-white"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {a.rotulo}
              {a.numero != null && (
                <span
                  title={`${a.numero} ${a.dica}`}
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    a.alerta ? "bg-amber-500/20 text-amber-200" : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {a.numero}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="pt-5">
        <div role="tabpanel" id="painel-inscritos" aria-labelledby="separador-inscritos" hidden={aba !== "inscritos"}>
          <AdminProfissionaisPanel onTotal={setInscritos} />
        </div>
        <div role="tabpanel" id="painel-candidaturas" aria-labelledby="separador-candidaturas" hidden={aba !== "candidaturas"}>
          <AdminCandidaturasPanel onPorTratar={setPorTratar} visivel={aba === "candidaturas"} />
        </div>
        <div role="tabpanel" id="painel-cobertura" aria-labelledby="separador-cobertura" hidden={aba !== "cobertura"}>
          {aba === "cobertura" && <CoberturaPorConcelho />}
        </div>
      </div>
    </section>
  );
}
