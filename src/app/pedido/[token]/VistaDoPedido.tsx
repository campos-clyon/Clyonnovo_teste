import Link from "next/link";
import { Camera, MapPin, Clock, FileText, Truck } from "lucide-react";
import { lerBase, avisoDaBaseParaOCliente } from "@/lib/base-do-preco";
import { avisoDosItens } from "@/lib/itens-a-mais";
import { diasDeJson, diasPorExtenso } from "@/lib/varios-dias";
import { registoRealDeJson, registoRealEmPalavras } from "@/lib/registo-real";
import { SERVICE_CATEGORIES } from "@/lib/service-categories";
import { negociacoesNoEcraDoPedido } from "@/lib/vista-do-pedido";
import { marcarVistasPeloCliente } from "@/lib/pedidos-do-cliente";
import { QUANDO_EM_PALAVRAS } from "@/lib/negociacao-na-vista";
import Nota from "@/components/Nota";
import { Miniatura } from "@/components/Anexo";
import { contagemDosAnexos } from "@/lib/tipo-ficheiro";
import PropostasRecebidas from "./PropostasRecebidas";
import { valorUnicoDaLinha, valorUnicoParaOCliente } from "@/lib/valor-unico-ao-cliente";
import { QUEM_FACTURA_EM_PALAVRAS, quemFaturaEmPalavras } from "@/lib/identificacao-legal";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import PrecoDaClyon from "@/components/PrecoDaClyon";
import AjudaDoPedido from "@/components/AjudaDoPedido";
import AlterarPedido from "@/components/AlterarPedido";
import JuntarAConta from "@/components/JuntarAConta";
import { alteracoesParaAApp, faseDaAlteracao } from "@/lib/alteracoes-do-cliente";
import { precoClyonParaOCliente } from "@/lib/preco-clyon-para-o-cliente";
import { negociacoesDoPedido } from "@/lib/db";
import { fimDoTrabalhoClyonParaOCliente, type LinhaDoTrabalhoClyon } from "@/lib/fim-do-trabalho-clyon";
import { trabalhoClyonDoNovoModelo } from "@/lib/novo-modelo";
import FimDoTrabalhoClyon from "@/components/FimDoTrabalhoClyon";
import EscolhidosSemResposta from "@/components/EscolhidosSemResposta";
import { escolhidosParaOCliente } from "@/lib/escolhidos-sem-resposta-no-servidor";
// d197-F1: pela fonte única do estado do pedido.
import { FRASE_DO_ESTADO, estadoDoPedidoAoCliente } from "@/lib/estado-do-pedido";

/**
 * O PEDIDO COMO O CLIENTE O VÊ — e num sítio só.
 *
 * Esta vista era o corpo de `page.tsx`, a página que se abre pelo link do
 * email. Saiu de lá por uma razão prática: o backoffice precisava de a mostrar
 * também, e a alternativa era desenhá-la outra vez.
 *
 * "Gostaria que, ao clicar em ver como cliente, abrisse o pedido como ele
 * aparece para o cliente, para eu, admin, poder conferir as infos — mas sem
 * gerar links novos." — 12-09-2026.
 *
 * A parte do "sem gerar links novos" é a que manda em tudo o que está aqui. O
 * link do cliente vive só em HASH: para abrir a página dele era preciso emitir
 * um token novo, e cada token novo MATA o anterior — o que o cliente tem na
 * mão deixava de funcionar por causa de uma espreitadela do backoffice. Por
 * isso quem chama esta vista pelo backoffice não traz token nenhum: traz o
 * pedido, e a prova de que é administrador fica à porta.
 *
 * DUAS ENTRADAS, UMA VISTA. Se fossem duas cópias, a do backoffice ficava
 * desactualizada ao primeiro texto que se mudasse do outro lado — e servia
 * justamente para conferir o que o cliente vê.
 */

/*
 * O `euros` desta vista saiu com o último número que ela escrevia.
 *
 * Formatava dois: a estimativa do motor, que saiu a 18-09-2026, e o valor que
 * o cliente indicou, que saiu no mesmo dia. Esta página deixou de dizer
 * dinheiro — quem o diz é o bloco das propostas, que tem o seu.
 */

function fotosDoPedido(filesJson: unknown): Array<{ url: string; name?: string }> {
  if (typeof filesJson !== "string") return [];
  try {
    const lista = JSON.parse(filesJson);
    if (!Array.isArray(lista)) return [];
    return lista.filter((f) => f && typeof f.url === "string");
  } catch {
    return [];
  }
}

export default async function VistaDoPedido({
  pedido,
  token,
  soParaVer = false,
  focarNoPagamento = false,
}: {
  pedido: Awaited<ReturnType<typeof import("@/lib/db").getSimulatorOrderById>>;
  /** O token do link, quando se chega por ele. O backoffice não traz nenhum. */
  token?: string;
  /**
   * O backoffice está a CONFERIR, não a decidir pelo cliente.
   *
   * Sem isto, quem abrisse para ver tinha à frente os botões de aceitar e de
   * recusar propostas — e um clique distraído fechava um negócio de centenas
   * de euros em nome de outra pessoa. A vista é a mesma; os gestos não.
   */
  soParaVer?: boolean;
  /** O link veio do «Enviar valores para pagamento» (`?pagar=1`, d20). */
  focarNoPagamento?: boolean;
}) {
  if (!pedido) return null;

  const servico =
    SERVICE_CATEGORIES.find((c) => c.id === pedido.serviceType)?.label ??
    pedido.serviceType ??
    "Serviço";

  /*
   * AS NEGOCIAÇÕES, PELA FUNÇÃO DE TODAS AS PORTAS — 28-10-2026 (d8, R5).
   *
   * O filtro (só quem fez proposta, Trabalho CLYON sem nenhuma, sem a taxa do
   * profissional), os perfis e a conversão vivem em `vista-do-pedido.ts`: a
   * app de cliente lê o mesmo pedido pela mesma função, e a conta converte
   * pela mesma `negociacaoParaAVista`.
   *
   * E SAEM PRONTAS PARA O ECRÃ — 28-10-2026 (d10). É isto que vai no HTML da
   * página: os textos e o preço do cliente, nunca o valor do profissional, as
   * propostas em bruto nem a taxa (`negociacao-no-ecra.ts`).
   */
  const negociacoesDoCliente = await negociacoesNoEcraDoPedido(pedido);
  /*
   * O CLIENTE ABRIU O PEDIDO PELO LINK (S11): a primeira leitura das propostas
   * grava-se. O backoffice («ver como o cliente», sem token) não conta.
   */
  if (token && !soParaVer) await marcarVistasPeloCliente(negociacoesDoCliente.map((n) => n.id));
  /*
   * d58: um Trabalho CLYON que o cliente já pagou à CLYON fica no modelo antigo
   * (uma fatura só), seja qual for a data (`trabalhoClyonDoModeloAntigo`).
   */
  const clientePagouAClyonEm =
    pedido.valorFixoClyon != null
      ? ([
          ...(
            await (await import("@/lib/trabalho-clyon-na-base")).trabalhosClyonDasNegociacoes(
              negociacoesDoCliente.map((n) => n.id),
            )
          ).values(),
        ].find((c) => c.clientePagouAClyonEm != null)?.clientePagouAClyonEm ?? null)
      : null;

  /*
   * O FIM DE UM TRABALHO CLYON (d6, 31-10-2026): o dia, o pagamento, «a CLYON
   * confirma» e a avaliação — a mesma lista fechada de campos que a app recebe.
   */
  const linhasDoPedido = pedido.valorFixoClyon != null ? await negociacoesDoPedido(pedido.id) : [];
  const fimClyon =
    pedido.valorFixoClyon != null
      ? await (await import("@/lib/horas-no-servidor")).comAsHorasDoTrabalhoClyon(
          fimDoTrabalhoClyonParaOCliente(
            pedido as unknown as { valorFixoClyon?: unknown; taxaClyon?: unknown },
            linhasDoPedido as unknown as LinhaDoTrabalhoClyon[],
          ),
          linhasDoPedido as unknown as Array<Record<string, unknown>>,
        )
      : null;

  /*
   * OS PARCEIROS QUE ESCOLHEU (d6, 11-11-2026): numa mudança com a lista, a
   * linha do prazo enquanto corre e, se passar sem resposta, o cartão com as
   * três saídas. Null em todos os outros pedidos.
   */
  const escolhidos = pedido.valorFixoClyon == null && pedido.serviceType === "mudanca" ? await escolhidosParaOCliente(pedido) : null;

  /*
   * O ESTADO VERDADEIRO (d53, 16-11-2026): a conferir, enviado, o valor único
   * em preparação ou já aceite — pelas negociações TODAS (o portão da Mesa) e
   * pelo `valorUnicoAceiteEm`, não só pelas que o cliente vê.
   */
  const estado = estadoDoPedidoAoCliente(pedido, await negociacoesDoPedido(pedido.id));

  const fotos = fotosDoPedido(pedido.filesJson);
  // O que o valor MEDE: o trabalho todo, ou cada carga. Ver `base-do-preco.ts`.
  const base = lerBase((pedido as { baseDoPreco?: string | null }).baseDoPreco);

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <header className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-widest text-tinta-fraca">
          Pedido #{pedido.id}
        </span>
        <h1 className="mt-1 text-2xl font-bold text-tinta sm:text-3xl">{servico}</h1>
      </header>

      {/*
        O PREÇO DE UM TRABALHO CLYON, TAMBÉM NO SITE — 29-10-2026 (S20, P8 (a)):
        o mesmo da app, com «Aceito este preço» pela mesma acção.
      */}
      {/*
        COM O PARCEIRO ESCOLHIDO, O PREÇO JÁ FOI ACORDADO — 05-11-2026 (d20 v2):
        sem «Aceito este preço»; o valor e as formas de pagar vêm no fim do
        Trabalho CLYON, logo abaixo. O «Aceito» fica só enquanto não há parceiro.
      */}
      {!fimClyon && (() => {
        const preco = precoClyonParaOCliente(pedido as unknown as Parameters<typeof precoClyonParaOCliente>[0]);
        if (!preco) return null;
        const cancelado = ["cancelado", "rejeitado", "arquivado"].includes(String(pedido.status ?? ""));
        return (
          <PrecoDaClyon
            preco={preco}
            enviarPara={token && !soParaVer ? `/api/negociacao/${token}` : null}
            podeAceitar={!cancelado}
          />
        );
      })()}

      {fimClyon && (
        <FimDoTrabalhoClyon
          fim={fimClyon}
          pedidoId={pedido.id}
          token={token && !soParaVer ? token : undefined}
          precisaFatura={Boolean(pedido.precisaFatura)}
          telefoneDoCliente={pedido.contactPhone ?? null}
          soParaVer={soParaVer}
          preco={precoClyonParaOCliente(pedido as unknown as Parameters<typeof precoClyonParaOCliente>[0])}
          focarNoPagamento={focarNoPagamento}
        />
      )}

      {/*
        AS PROPOSTAS NÃO SÃO DE UM TRABALHO CLYON — 05-11-2026 (d20). Quem fala
        com os parceiros é a CLYON: o bloco dizia «Ainda sem propostas. O pedido
        foi enviado aos parceiros da zona…» com o parceiro já escolhido.
      */}
      {escolhidos && (escolhidos.cartao || escolhidos.prazoTexto) && (
        <EscolhidosSemResposta pedidoId={pedido.id} token={token} inicial={escolhidos} soParaVer={soParaVer || !token} />
      )}

      {/*
        O VALOR ÚNICO — 15-11-2026 (d39). A CLYON enviou-lhe um valor só: até
        escolher o parceiro, ele vê esse valor e não as propostas nem os nomes
        (`negociacoesParaOCliente` só deixa sair a contratada).
      */}
      {(() => {
        const v = valorUnicoDaLinha((pedido as { valorUnicoCliente?: unknown }).valorUnicoCliente);
        if (v == null || pedido.valorFixoClyon != null || negociacoesDoCliente.some((n) => n.estado === "acordada")) return null;
        const t = valorUnicoParaOCliente(v, base);
        return (
          <section className="mb-6 rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-tinta">{t.titulo}</h2>
            <p className="mt-2 text-xl font-bold text-tinta">{t.valor}</p>
            <p className="mt-2 text-sm leading-relaxed text-tinta-fraca">{t.quemFaz}</p>
            {/* Já aceite (d53): diz-se, e não se lhe pede outra vez que aceite. */}
            {estado === "valor_unico_aceite" ? (
              <p className="mt-2 text-sm font-semibold leading-relaxed text-tinta">{FRASE_DO_ESTADO.valor_unico_aceite}</p>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-tinta-fraca">Para aceitar, responda SIM na conversa com a CLYON.</p>
            )}
          </section>
        );
      })()}

      {pedido.valorFixoClyon == null &&
        !(valorUnicoDaLinha((pedido as { valorUnicoCliente?: unknown }).valorUnicoCliente) != null &&
          !negociacoesDoCliente.some((n) => n.estado === "acordada")) && (
      <PropostasRecebidas
        token={token}
        pedidoId={pedido.id}
        negociacoesIniciais={negociacoesDoCliente}
        servico={servico}
        precisaFatura={Boolean(pedido.precisaFatura)}
        telefoneDoCliente={pedido.contactPhone ?? null}
        soParaVer={soParaVer}
        semPropostas={estado ? FRASE_DO_ESTADO[estado] : undefined}
      />
      )}

      {/* «Há um problema» e «Pedir outra vez», como na app (S21, 29-10-2026). */}
      {!soParaVer && <AjudaDoPedido pedidoId={pedido.id} servico={pedido.serviceType ?? null} />}

      {/* «Alterar o pedido» pela mesma rota da app (S17, 29-10-2026). */}
      {token && !soParaVer && (() => {
        const o = pedido as typeof pedido & { canceladoPeloCliente?: unknown; precoAceiteEm?: unknown; alteracaoPendenteEm?: Date | string | null };
        const contratada = negociacoesDoCliente.find((n) => n.estado === "acordada");
        const fase = faseDaAlteracao({
          status: pedido.status,
          canceladoPeloCliente: o.canceladoPeloCliente,
          trabalhoClyon: pedido.valorFixoClyon != null,
          precoAceite: !!o.precoAceiteEm,
          contratado: !!contratada,
          enviado: negociacoesDoCliente.length > 0,
        });
        const a = alteracoesParaAApp({
          fase,
          mudanca: pedido.serviceType === "mudanca",
          pendenteEm: o.alteracaoPendenteEm ?? null,
          contratadoCom: contratada?.profissional.nome ?? null,
        });
        return (
          <AlterarPedido
            pedidoId={pedido.id}
            token={token}
            pode={a.pode}
            textoQuandoNaoPode={a.pendente?.texto ?? (fase === "contratado" ? a.texto : null)}
          />
        );
      })()}

      {/* Juntar à conta um pedido feito sem email — pelo código no WhatsApp ou pela Mesa (S21, R13). */}
      {token && !soParaVer && !(pedido.contactEmail ?? "").trim() && <JuntarAConta token={token} pedidoId={pedido.id} />}

      {/* Criar conta: convida, nunca obriga — e deixa de convidar quando
          fecham a nota. Repetir o convite a cada visita é insistência.

          A quem está a conferir do backoffice isto não diz nada: ele não tem
          link nenhum para guardar, e a nota ocupava o lugar do que ele veio ver. */}
      {!soParaVer && (
      <Nota
        titulo="Guarde esta ligação — é como volta ao pedido"
        icone="ligacao"
        tom="info"
        chave="guardar-link"
        className="mb-6 mt-4"
      >
        Não precisa de conta para voltar aqui: basta este endereço. Se preferir
        ter os pedidos todos no mesmo sítio,{" "}
        <Link href="/entrar" className="font-semibold underline">
          entre com a conta Google
        </Link>{" "}
        — leva um toque e não precisa de palavra-passe.
      </Nota>
      )}

      <section className="rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-tinta-fraca">
          O que pediu
        </h2>

        {pedido.description && (
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {pedido.description}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-sm">
          {pedido.city && (
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-tinta-fraca" aria-hidden="true" />
              <dt className="sr-only">Zona</dt>
              <dd className="text-slate-700">{pedido.city}</dd>
            </div>
          )}
          {pedido.urgency && (
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-tinta-fraca" aria-hidden="true" />
              <dt className="sr-only">Quando</dt>
              <dd className="text-slate-700">{QUANDO_EM_PALAVRAS[pedido.urgency] ?? pedido.urgency}</dd>
            </div>
          )}
          {/* d67: o que aconteceu, quando há registo. */}
          {(() => {
            const real = registoRealDeJson((pedido as { registoRealJson?: string | null }).registoRealJson ?? null);
            if (!real.length) return null;
            const t = registoRealEmPalavras(real);
            return (
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-tinta-fraca" aria-hidden="true" />
                <dt className="sr-only">Trabalho feito</dt>
                <dd className="text-slate-700">{t.charAt(0).toUpperCase() + t.slice(1)}</dd>
              </div>
            );
          })()}
          {/* d64: um trabalho em vários dias — os dias todos, um só pedido e um só pagamento. */}
          {(() => {
            const dias = diasDeJson((pedido as { diasDoTrabalhoJson?: string | null }).diasDoTrabalhoJson ?? null);
            if (dias.length <= 1) return null;
            return (
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-tinta-fraca" aria-hidden="true" />
                <dt className="sr-only">Dias do trabalho</dt>
                <dd className="text-slate-700">Em {dias.length} dias: {diasPorExtenso(dias)}</dd>
              </div>
            );
          })()}
          {Boolean(pedido.precisaFatura) && (
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-tinta-fraca" aria-hidden="true" />
              <dd className="text-slate-700">Quer o NIF na fatura</dd>
            </div>
          )}
          {Boolean(pedido.precisaGuiaTransporte) && (
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-tinta-fraca" aria-hidden="true" />
              <dd className="text-slate-700">Precisa de guia de transporte</dd>
            </div>
          )}
        </dl>

        {fotos.length > 0 && (
          <div className="mt-5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-tinta-fraca">
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              {contagemDosAnexos(fotos)}
            </h3>
            {/*
              Um PDF juntado ao pedido (o #630 tinha um) num `<img>` era um
              quadrado partido. A `Miniatura` decide pela espécie: fotografia
              num `<img>`, vídeo com a capa, PDF num cartão com «Abrir PDF».
            */}
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {fotos.map((f, i) => (
                <Miniatura
                  key={i}
                  url={f.url}
                  nome={f.name || undefined}
                  className="aspect-square w-full ring-1 ring-slate-200"
                  tamanho="(max-width: 640px) 33vw, 160px"
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/*
        O VALOR QUE ELE INDICOU SAIU DAQUI — 18-09-2026.

        "O valor que eu indiquei não deveria estar visível para os clientes,
        apenas para os pros."

        Aquele número é o PONTO DE PARTIDA DOS PROFISSIONAIS: é o que lhes
        chega com o pedido e é a partir dele que fazem propostas. Devolvê-lo ao
        cliente na página dele não lhe dizia nada de novo — foi ele ou nós que
        o escrevemos — e dizia-lhe uma coisa errada: no #298 lia-se «Contratou
        a TRSul, 350,00 €» em cima e «O valor que indicou 340,00 €» em baixo,
        dois números para a mesma pergunta, com dez euros de diferença e nada
        a explicar qual valia.

        O que fica são os DOIS AVISOS, que não são valores: o da carga e o do
        que o orçamento cobre. Continuam a fazer falta, e agora estão sozinhos
        — por isso a secção mudou de nome e só aparece quando há algum.
      */}
      {(avisoDaBaseParaOCliente(base, null, pedido.serviceType ?? null, escolhidos != null) || avisoDosItens(base, "cliente", pedido.serviceType ?? null)) && (
      <section className="mt-4 rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-tinta-fraca">
          Antes de fechar
        </h2>

        <div className="mt-3 space-y-3">
          {/*
            O AVISO DA CARGA, e só quando o preço é por carga.
            Um «150 €» sem unidade tanto é o trabalho inteiro como cada viagem
            ao aterro — e a diferença só aparece no fim, com o trabalho feito.
          */}
          {avisoDaBaseParaOCliente(base, null, pedido.serviceType ?? null, escolhidos != null) && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold leading-relaxed text-amber-900">
              {avisoDaBaseParaOCliente(base, null, pedido.serviceType ?? null, escolhidos != null)}
            </p>
          )}

          {/*
            E O CASO CONTRÁRIO: o que acontece se aparecerem coisas a mais.
            Um orçamento dado sobre fotografias cobre o que está nas
            fotografias. Dizê-lo aqui, antes de ele decidir, é o que impede que
            no dia seja uma surpresa — para ele e para quem vai buscar.
          */}
          {avisoDosItens(base, "cliente", pedido.serviceType ?? null) && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-relaxed text-slate-700">
              {avisoDosItens(base, "cliente", pedido.serviceType ?? null)}
            </p>
          )}

          {/*
            A NOSSA ESTIMATIVA SAIU DAQUI — 18-09-2026.

            "Vamos deixar de apresentar esse valor estimado para o cliente."

            Era um número calculado pelo motor a partir do formulário, antes
            de existir proposta nenhuma e antes sequer de a morada estar
            confirmada. Vinha em corpo grande e na cor de acção, ao lado do
            valor que ELE indicou — dois números com o mesmo peso a responder
            à mesma pergunta, e um deles não era de ninguém.

            O problema não é a estimativa estar errada: é ela ancorar. Quem lê
            127 € antes de as propostas chegarem lê 180 € como um aumento, e
            não como o preço. A CLYON não faz as recolhas e não é ela quem
            decide o preço — dizer um número «nosso» antes de os profissionais
            falarem era entrar numa conversa que não é nossa.
          */}

          {/*
            A NOTA "DE ONDE VÊM ESTES NÚMEROS" SAIU COM OS NÚMEROS.

            Explicava o valor que ele indicou — que já não está aqui — e a
            estimativa do motor, que saiu na véspera. Uma nota a explicar a
            origem de números que a secção não mostra é ruído com ar de
            transparência.

            O que ela dizia de útil continua dito onde importa: quem decide o
            preço são os dois, e isso está no rodapé da página, ao lado de
            «quem executa o trabalho é o profissional que escolher».
          */}
        </div>
      </section>
      )}

      {/*
        QUEM FACTURA É A PARCEIRA — 22-09-2026. Dizia «quem executa o trabalho
        e emite a fatura é o profissional que escolher». A primeira metade
        continua verdade; a segunda deixou de ser.
      */}
      <p className="mt-6 text-center text-xs leading-relaxed text-tinta-fraca">
        A CLYON liga clientes a parceiros independentes. Quem executa o trabalho é o
        parceiro escolhido.{" "}
        {/* d16: num Trabalho CLYON a fatura é uma só, como antes; nos outros, pela data do modelo. */}
        {/* d54: o Trabalho CLYON do modelo de 15-11 tem as duas faturas, como as negociações. */}
        {pedido.valorFixoClyon != null &&
        !trabalhoClyonDoNovoModelo(
          {
            valorFixoClyon: pedido.valorFixoClyon,
            pedidoCriadoEm: (pedido as { createdAt?: Date | string | null }).createdAt ?? null,
            clientePagouAClyonEm,
          },
          agoraDoModelo(),
        )
          ? QUEM_FACTURA_EM_PALAVRAS
          : quemFaturaEmPalavras(agoraDoModelo())}
      </p>
    </main>
  );
}
