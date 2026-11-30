import { TESTEMUNHO_DE_UMA_CLIENTE as T } from "@/lib/testemunho-de-uma-cliente";

/** O comentário de uma cliente (d169). Cartão sóbrio, igual ao do parceiro na /quero-ser-parceiro. */
export default function TestemunhoDeUmaCliente({ className = "" }: { className?: string }) {
  return (
    <figure className={`mx-auto max-w-xl rounded-2xl border border-[#E2EEF3] bg-white p-5 ${className}`}>
      <blockquote className="text-sm leading-relaxed text-slate-700">«{T.frase}»</blockquote>
      <figcaption className="mt-2 text-sm text-slate-500">
        {T.nome}, {T.zona} · {T.servico}
      </figcaption>
    </figure>
  );
}
