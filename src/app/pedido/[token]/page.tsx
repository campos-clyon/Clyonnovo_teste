import type { Metadata } from "next";
import Link from "next/link";
import { Clock, FileText } from "lucide-react";
import { getSimulatorOrderByAcessoTokenHash } from "@/lib/db";
import { hashDeToken } from "@/lib/pedido-acesso";
import { ligacaoDoPedidoValida } from "@/lib/ligacoes-do-pedido";
import { LIGACAO_CORTADA, LIGACAO_JA_NAO_VALIDA, ligacaoCortada, pedidoDeNovaLigacao } from "@/lib/ligacao-ja-nao-valida";
import { BUSINESS_PHONE } from "@/lib/seo-data";
import VistaDoPedido from "./VistaDoPedido";

/**
 * O pedido, aberto pelo link.
 *
 * Sem conta e sem palavra-passe — obrigar alguém a registar-se antes de ver o
 * próprio pedido é onde se perdem clientes. Convida-se a criar conta em todos
 * os ecrãs, nunca se obriga.
 *
 * O que esta página NÃO faz, de propósito:
 *
 *   · não é indexável. Um pedido no Google com morada e telefone dentro seria
 *     uma fuga de dados pessoais feita por nós;
 *   · não explica a plataforma em caixas fixas. As explicações estão em notas
 *     que se abrem — num telemóvel, cada parágrafo permanente empurra os
 *     botões para fora do ecrã.
 */

export const metadata: Metadata = {
  // Sem « — CLYON»: o template do layout já a acrescenta (29-09-2026).
  title: "O seu pedido",
  robots: { index: false, follow: false },
};

// O token muda a cada pedido: nada aqui pode ser gerado à partida nem servido
// de cache partilhada.
export const dynamic = "force-dynamic";


export default async function PaginaDoPedido({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  // «Enviar valores para pagamento» (d19) põe `?pagar=1` no link: o ecrã abre no pagamento (d20).
  const pagar = (await searchParams)?.pagar;
  const focarNoPagamento = (Array.isArray(pagar) ? pagar[0] : pagar) === "1";

  /*
   * d215: UMA LIGAÇÃO CORTADA NÃO É UMA LIGAÇÃO QUE EXPIROU. Um token sem a forma
   * de um token (com «…», caracteres de fora, comprimento errado) diz-se cortado,
   * com o caminho certo — e nem chega à base. Não revela nada: a forma é pública.
   */
  if (ligacaoCortada(token)) {
    return <LigacaoQueJaNaoAbre titulo={LIGACAO_CORTADA} porque="A ligação que abriu está incompleta." />;
  }

  const pedido = await getSimulatorOrderByAcessoTokenHash(hashDeToken(token));
  /*
   * d161 (29-11-2026, o #705): a ligação confere-se pela regra das ligações
   * (`ligacoes-do-pedido.ts`) — a de agora ou uma anterior do mesmo pedido,
   * no prazo dela, com o pedido aberto. Uma proposta nova já não a mata.
   */
  const resultado = ligacaoDoPedidoValida(token, pedido);

  /*
   * A LIGAÇÃO QUE JÁ NÃO ABRE — uma frase só, e o caminho para uma nova.
   *
   * Dava um 404 genérico («A página que procura não existe»), depois um ecrã
   * para o pedido apagado e outro para a ligação expirada, cada um com a sua
   * frase. Desde a d161 o cliente lê sempre o mesmo — «Esta ligação já não
   * está válida — peça uma nova no WhatsApp» — com o botão do WhatsApp da
   * CLYON, e por baixo o porquê, quando se pode dizer.
   *
   * E MOSTRA O MESMO A QUEM ADIVINHA TOKENS. Um pedido apagado e um token
   * inventado dão exactamente este ramo, sem porquê. Só o prazo passado e o
   * pedido fechado dizem a razão — esses já provaram que o token confere.
   */
  if (!pedido || (!resultado.valido && resultado.motivo !== "expirado" && resultado.motivo !== "fechado")) {
    return <LigacaoQueJaNaoAbre porque={null} />;
  }

  if (!resultado.valido) {
    return (
      <LigacaoQueJaNaoAbre
        pedidoId={Number(pedido.id)}
        porque={
          resultado.motivo === "fechado"
            ? "Este pedido já foi fechado ou cancelado."
            : "Esta ligação expirou. As ligações têm prazo, por segurança."
        }
      />
    );
  }
  /*
   * A VISTA VIVE NOUTRO FICHEIRO, e a razão não é arrumação.
   *
   * O backoffice precisa de mostrar exactamente isto — "ver como o cliente" —
   * e não pode emitir um token para o fazer: cada token novo mata o anterior,
   * e o que o cliente tem na mão deixava de abrir por causa de uma
   * espreitadela. Duas cópias da vista divergiam ao primeiro texto mudado, e a
   * cópia do backoffice existe justamente para conferir o que o cliente vê.
   *
   * O que FICA aqui é o que só o link sabe fazer: provar o token, e dizer as
   * coisas certas quando ele já não abre nada.
   */
  return <VistaDoPedido pedido={pedido} token={token} focarNoPagamento={focarNoPagamento} />;
}

/**
 * O ECRÃ DA LIGAÇÃO QUE JÁ NÃO ABRE (d161): a frase da regra, o botão do
 * WhatsApp da CLYON com o pedido já escrito, e o porquê quando se pode dizer.
 */
function LigacaoQueJaNaoAbre({
  porque,
  pedidoId = null,
  titulo = LIGACAO_JA_NAO_VALIDA,
}: {
  porque: string | null;
  pedidoId?: number | null;
  titulo?: string;
}) {
  const numeroWhatsapp = BUSINESS_PHONE.replace(/[^\d]/g, "");
  const Icone = porque ? Clock : FileText;
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md items-center px-4">
      <div className="w-full rounded-2xl border border-[#E2EEF3] bg-white p-6 text-center">
        <Icone className="mx-auto h-8 w-8 text-tinta-fraca" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-bold text-tinta">{titulo}</h1>
        <p className="mt-2 text-sm leading-relaxed text-tinta-fraca">
          {porque ??
            "Pode ter passado o prazo, o pedido pode ter sido fechado, ou a ligação pode ter chegado cortada."}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-tinta-fraca">
          Escreva-nos e mandamos uma ligação nova para o mesmo pedido.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <a
            href={`https://wa.me/${numeroWhatsapp}?text=${encodeURIComponent(pedidoDeNovaLigacao(pedidoId))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-xl bg-[#25D366] px-5 py-3 text-sm font-semibold text-whatsapp-tinta"
          >
            Pedir uma ligação nova no WhatsApp
          </a>
          <Link
            href="/contactos"
            className="inline-flex items-center justify-center rounded-xl border border-[#E2EEF3] px-5 py-3 text-sm font-semibold text-tinta"
          >
            Outras formas de contacto
          </Link>
          <Link
            href="/simulador"
            className="py-2 text-sm text-tinta-fraca underline underline-offset-4 hover:text-acao"
          >
            Fazer um pedido novo
          </Link>
        </div>
      </div>
    </main>
  );
}
