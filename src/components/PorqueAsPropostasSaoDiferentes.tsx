import { PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES, fraseSobreAsPropostas } from "@/lib/porque-as-propostas";

/**
 * A linha recolhida por cima da lista de propostas (d223): a pergunta fechada,
 * a resposta ao abrir. Só com 2 ou mais propostas. A frase vem de
 * `porque-as-propostas.ts` — nunca se escreve aqui.
 */
export default function PorqueAsPropostasSaoDiferentes({ quantas }: { quantas: number }) {
  const frase = fraseSobreAsPropostas(quantas);
  if (!frase) return null;
  return (
    <details className="mb-3 rounded-lg border border-[#E2EEF3] bg-white px-3 py-2 text-xs leading-relaxed text-tinta-fraca">
      <summary className="cursor-pointer font-semibold text-tinta">
        {PERGUNTA_PORQUE_AS_PROPOSTAS_SAO_DIFERENTES}
      </summary>
      <p className="mt-2">{frase}</p>
    </details>
  );
}
