import type { Metadata } from "next";
import { Clock, FileText } from "lucide-react";
import { candidatosDaListaDasMudancas } from "@/lib/db";
import { listaPeloToken } from "@/lib/lista-de-parceiros-no-whatsapp-na-base";
import {
  LISTA_JA_NAO_ESTA_VALIDA,
  linhaDosKm,
  listaValida,
  minimoEmTexto,
  type LinhaDaListaDosParceiros,
} from "@/lib/lista-de-parceiros-no-whatsapp";
import { nomeNoCartao, numeroEmTecla } from "@/lib/propostas-em-cartoes";
import { notaDoGoogleNoCartao } from "@/lib/lista-de-parceiros-da-mudanca";
import { SELO_DO_CARTAO } from "@/lib/parceiro-verificado";
import { notasNoGoogle } from "@/lib/ficha-no-google";
import { diaDaSemanaEDia } from "@/lib/validade-do-orcamento";
import { diaEmLisboa } from "@/lib/hora-de-lisboa";
import { BUSINESS_PHONE } from "@/lib/seo-data";
import EscolherEsteParceiro from "./EscolherEsteParceiro";

/**
 * A PÁGINA DA LISTA DE PARCEIROS — d157 (CEO e dono, 29-11-2026).
 *
 * O link que vai no fim da mensagem da lista («📋 Veja tudo e escolha aqui»).
 * Tem um token próprio (o do pedido não se pode reutilizar: na base só fica o
 * hash dele, e gerar outro matava o link que o cliente já tem). Mostra, de cada
 * parceiro, como trabalha: a hora com 2 e com 3 pessoas, o mínimo de horas, os
 * km incluídos (ida e volta) e o preço de cada km a mais, o material por
 * unidade e as notas — tudo com IVA, como na lista que saiu (os valores são os
 * gravados com ela: o que o cliente viu é o que vale). O botão «Escolher este
 * parceiro» faz o mesmo que responder com o número.
 *
 * Vale até ao fim do dia do «⏳ Válido até …». Não é indexável, e não mostra
 * moradas nem contactos.
 */
export const metadata: Metadata = {
  title: "Parceiros para a sua mudança",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const whatsapp = () => `https://wa.me/${BUSINESS_PHONE.replace(/[^\d]/g, "")}`;

function Aviso({ titulo, texto, comWhatsApp }: { titulo: string; texto: string; comWhatsApp?: boolean }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md items-center px-4">
      <div className="w-full rounded-2xl border border-[#E2EEF3] bg-white p-6 text-center">
        <Clock className="mx-auto h-8 w-8 text-tinta-fraca" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-bold text-tinta">{titulo}</h1>
        <p className="mt-2 text-sm leading-relaxed text-tinta-fraca">{texto}</p>
        {comWhatsApp && (
          <a
            href={whatsapp()}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#25D366] px-5 py-3 text-sm font-semibold text-whatsapp-tinta"
          >
            Falar connosco por WhatsApp
          </a>
        )}
      </div>
    </main>
  );
}

const eur = (cent: number) => `${(cent / 100).toFixed(2).replace(".", ",")} €`;

export default async function PaginaDaListaDosParceiros({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const lista = await listaPeloToken(token).catch(() => null);
  if (!lista) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md items-center px-4">
        <div className="w-full rounded-2xl border border-[#E2EEF3] bg-white p-6 text-center">
          <FileText className="mx-auto h-8 w-8 text-tinta-fraca" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-bold text-tinta">Esta ligação já não abre nenhuma lista</h1>
          <p className="mt-2 text-sm leading-relaxed text-tinta-fraca">Pode ter vindo partida na mensagem. Fale connosco e mandamos outra.</p>
          <a
            href={whatsapp()}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#25D366] px-5 py-3 text-sm font-semibold text-whatsapp-tinta"
          >
            Falar connosco por WhatsApp
          </a>
        </div>
      </main>
    );
  }
  const escolhida = lista.escolhidaN != null ? lista.linhas.find((l) => l.n === lista.escolhidaN) ?? null : null;
  if (escolhida) {
    return <Aviso titulo={`Pedido #${lista.pedidoId}`} texto={`Escolheu o parceiro ${nomeNoCartao(escolhida.nome)}. Ele confirma o dia consigo em breve.`} />;
  }
  if (!listaValida(lista.validaAte)) {
    return <Aviso titulo={`Pedido #${lista.pedidoId}`} texto={LISTA_JA_NAO_ESTA_VALIDA} comWhatsApp />;
  }

  // A nota do Google das fichas confirmadas, pedida agora (nunca guardada), com a atribuição.
  const notas = new Map<number, ReturnType<typeof notaDoGoogleNoCartao>>();
  try {
    const candidatos = await candidatosDaListaDasMudancas();
    const fichas = new Map(candidatos.filter((c) => c.googlePlaceId).map((c) => [c.id, c.googlePlaceId as string]));
    const ids = lista.linhas.map((l) => fichas.get(l.providerId)).filter((x): x is string => !!x);
    if (ids.length > 0) {
      const lidas = await notasNoGoogle(ids, { prazoMs: 2500 });
      for (const l of lista.linhas) {
        const p = fichas.get(l.providerId);
        notas.set(l.providerId, p ? notaDoGoogleNoCartao(lidas.get(p)) : null);
      }
    }
  } catch {
    /* sem a nota do Google: o resto mostra-se na mesma */
  }

  const validade = diaDaSemanaEDia(diaEmLisboa(new Date(lista.validaAte)));

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <p className="text-xs font-semibold text-tinta-fraca">Pedido #{lista.pedidoId}</p>
      <h1 className="mt-1 text-xl font-bold text-tinta">Parceiros da sua zona para a mudança</h1>
      <p className="mt-2 text-sm leading-relaxed text-tinta-fraca">
        Preços à hora de cada parceiro, já com o IVA (ou isentos, conforme o regime do parceiro). Paga as horas reais do dia, ao parceiro, no fim.
        Esta lista vale até {validade}.
      </p>
      <ol className="mt-6 space-y-4">
        {lista.linhas.map((l) => (
          <Cartao key={l.n} l={l} soComTres={lista.soComTres} notaGoogle={notas.get(l.providerId) ?? null} token={token} />
        ))}
      </ol>
      <p className="mt-6 text-xs leading-relaxed text-tinta-fraca">
        Ordenados pelo preço da hora {lista.soComTres ? "com 3 pessoas" : "com 2 pessoas"}, do mais baixo para o mais alto. Nenhum parceiro paga para
        aparecer mais acima. O trabalho é feito pelo parceiro escolhido.
      </p>
    </main>
  );
}

function Cartao({
  l,
  soComTres,
  notaGoogle,
  token,
}: {
  l: LinhaDaListaDosParceiros;
  soComTres: boolean;
  notaGoogle: ReturnType<typeof notaDoGoogleNoCartao>;
  token: string;
}) {
  const km = linhaDosKm(l);
  return (
    <li className="rounded-2xl border border-[#E2EEF3] bg-white p-4">
      <p className="text-base font-bold text-tinta">
        <span aria-hidden="true">{numeroEmTecla(l.n)} </span>
        {nomeNoCartao(l.nome)}
      </p>
      <p className="mt-0.5 text-xs text-tinta-fraca">
        {[l.verificado ? SELO_DO_CARTAO : null, l.nota ?? l.novo, notaGoogle ? `${notaGoogle.texto} · ${notaGoogle.atribuicao}` : null].filter(Boolean).join(" · ")}
      </p>
      <dl className="mt-3 space-y-1 text-sm text-tinta">
        {!soComTres && (
          <div className="flex justify-between gap-3">
            <dt>2 pessoas</dt>
            <dd className="text-right font-semibold">{l.hora2Texto}</dd>
          </div>
        )}
        {l.hora3Texto && (
          <div className="flex justify-between gap-3">
            <dt>3 pessoas</dt>
            <dd className="text-right font-semibold">{l.hora3Texto}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt>Mínimo</dt>
          <dd className="text-right">{minimoEmTexto(l.minimoHoras).replace(/^mínimo /, "")}</dd>
        </div>
        {km && (
          <div className="flex justify-between gap-3">
            <dt>Deslocação</dt>
            <dd className="text-right">
              {l.kmIncluidos > 0 ? `${l.kmIncluidos} km incluídos (ida e volta), depois ` : ""}
              {l.kmTexto ?? (l.kmComIvaCent != null ? `${eur(l.kmComIvaCent)}/km com IVA` : "")}
            </dd>
          </div>
        )}
      </dl>
      {l.materiais.length > 0 && (
        <div className="mt-3 border-t border-[#E2EEF3] pt-2">
          <p className="text-xs font-semibold text-tinta-fraca">Material, se precisar</p>
          <ul className="mt-1 space-y-0.5 text-xs text-tinta">
            {l.materiais.map((m) => (
              <li key={m.nome}>
                {m.nome}: {m.texto}
              </li>
            ))}
          </ul>
        </div>
      )}
      <EscolherEsteParceiro token={token} n={l.n} nome={nomeNoCartao(l.nome)} />
    </li>
  );
}
