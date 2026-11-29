import { negociacoesDoPedido } from "@/lib/db";
import { negociacoesParaOCliente } from "@/lib/negociacoes-para-o-cliente";
import { perfilPublicoDoProfissional, type PerfilPublico } from "@/lib/perfil-publico-do-profissional";
import { lerBase } from "@/lib/base-do-preco";
import { horasPrevistasDaLinha } from "@/lib/horas-do-trabalho";
import { trabalhoExigeGuia } from "@/lib/guia-antes-de-contratar";
import { negociacaoParaOEcra, type NegociacaoNoEcra } from "@/lib/negociacao-no-ecra";
import { chegadaDaProposta, ordenarAsPropostas } from "@/lib/ordem-das-propostas";
import {
  negociacaoParaAVista,
  type NegociacaoDoCliente,
  type PerfilNaVista,
} from "@/lib/negociacao-na-vista";

/**
 * AS NEGOCIAÇÕES DE UM PEDIDO, COMO O CLIENTE AS VÊ — no servidor (d8, R5,
 * 28-10-2026).
 *
 * Era o corpo de `VistaDoPedido.tsx`. Saiu para aqui para a página do link, o
 * backoffice «ver como o cliente» e a app de cliente (`/api/cliente/pedidos/[id]`)
 * lerem o mesmo pedido da mesma maneira: as mesmas negociações, pelos mesmos
 * filtros, com o mesmo perfil de cada profissional.
 */

/** O perfil público em texto, para atravessar do servidor para o ecrã sem surpresas. */
export function perfilNaVista(perfil: PerfilPublico | null | undefined): PerfilNaVista | null {
  if (!perfil) return null;
  return {
    naClyonDesde: perfil.naClyonDesde ? perfil.naClyonDesde.toISOString() : null,
    trabalhosConcluidos: perfil.trabalhosConcluidos,
    notaMedia: perfil.notaMedia,
    quantasAvaliacoes: perfil.quantasAvaliacoes,
    categorias: perfil.categorias,
    raioKm: perfil.raioKm,
    avaliacoes: perfil.avaliacoes.map((a) => ({
      estrelas: a.estrelas,
      comentario: a.comentario,
      avaliadoEm: a.avaliadoEm ? new Date(a.avaliadoEm).toISOString() : null,
      servicoTipo: a.servicoTipo,
      cidade: a.cidade,
      registadaPelaClyon: a.registadaPelaClyon === true,
    })),
  };
}

export async function negociacoesDaVistaDoCliente(
  pedido: {
    id: number;
    valorFixoClyon?: unknown;
    /** O valor único (d39): só a contratada sai para o cliente. */
    valorUnicoCliente?: unknown;
    baseDoPreco?: unknown;
    /** Para saber se o trabalho exige a guia de resíduos (04-11-2026, d10.1). */
    serviceType?: unknown;
    precisaGuiaTransporte?: unknown;
    /** Para o cliente ver «Concluído» num pedido que fechou sozinho (d76, d1 de 22/11). */
    status?: unknown;
  },
  agora: Date = new Date(),
): Promise<NegociacaoDoCliente[]> {
  /*
   * SÓ QUEM FEZ PROPOSTA. E o filtro corre AQUI, no servidor.
   *
   * Um pedido vai a todos os profissionais elegíveis da zona, e cada um abre
   * uma negociação no instante em que o recebe — mesmo que nunca lhe toque.
   * Filtrar no browser tirava-os do ecrã e deixava-os no HTML: os nomes, as
   * notas e os trabalhos de pessoas que o cliente não tem nada que conhecer.
   * Aqui nem saem da base — e poupam-se os perfis que ninguém ia ver.
   *
   * A regra é a mesma da conta, e vive em `negociacoes-para-o-cliente.ts`
   * (d33, 26-10-2026): além de só quem fez proposta, um Trabalho CLYON não
   * mostra negociação nenhuma — o valor dela é o que o profissional recebe —
   * e a taxa do profissional não sai daqui.
   */
  const linhas = negociacoesParaOCliente(
    await negociacoesDoPedido(pedido.id),
    pedido.valorFixoClyon != null,
    pedido.valorUnicoCliente,
  );
  /*
   * O perfil de cada profissional vai JUNTO com a negociação — a homepage
   * promete "vê o nome, a nota e os trabalhos antes de aceitar". São dados
   * REAIS: com zero avaliações o ecrã diz "sem avaliações ainda".
   */
  const perfis = new Map(
    await Promise.all(
      [...new Set(linhas.map((n) => Number(n.providerId)))].map(
        async (id) => [id, await perfilPublicoDoProfissional(id)] as const,
      ),
    ),
  );
  // O que o valor MEDE: o trabalho todo, ou cada carga. Ver `base-do-preco.ts`.
  const porCarga = lerBase(pedido.baseDoPreco) === "carga";
  // Por hora (31-10-2026): as horas previstas do pedido, para a estimativa.
  const porHora = lerBase(pedido.baseDoPreco) === "hora";
  const horasPrevistas = porHora ? horasPrevistasDaLinha(pedido as unknown as Record<string, unknown>) : null;
  /*
   * O MODELO DE 15-11 VISTO PELO SERVIDOR — d17 (13-11-2026): se cada uma segue
   * o modelo novo com os pagamentos lidos (um pagamento à CLYON antes do corte
   * deixa-a no antigo), e o total de cada valor pelas taxas dela — o mesmo
   * número do bloco «Pagar a …». Antes da data, vazio e sem ir à base.
   */
  const { novoModeloParaOCliente } = await import("@/lib/novo-modelo-no-servidor");
  const doServidor = await novoModeloParaOCliente(linhas, agora);
  const vistas = linhas.map((n) =>
    negociacaoParaAVista(n, {
      porCarga,
      porHora,
      horasPrevistas,
      perfil: perfilNaVista(perfis.get(Number(n.providerId))),
      agora,
      // A guia antes de contratar (04-11-2026, d10.1): o cliente vê porquê.
      exigeGuia: trabalhoExigeGuia(pedido),
      pedidoConcluido: pedido.status === "concluido",
      novoModeloDoServidor: doServidor.get(Number(n.id)) ?? null,
    }),
  );
  /*
   * «O TRABALHO JÁ FOI FEITO?» — d15, 13-11-2026. Só nos contratados do modelo
   * novo sem «Está feito» (`novoModelo` já diz que é depois de 15-11 e não é
   * Trabalho CLYON); o resto da regra — 48 h, os pagamentos — confere-se na base.
   */
  const { perguntaDoFechoNaBase } = await import("@/lib/fecho-do-modelo-novo-na-base");
  const prontas = await Promise.all(
    vistas.map(async (v) =>
      v.estado === "acordada" && v.novoModelo != null && !v.execucaoEnviadaEm && !v.confirmadoEm
        ? { ...v, perguntaDoFecho: await perguntaDoFechoNaBase({ negociacaoId: v.id, pedidoId: pedido.id }, agora) }
        : v,
    ),
  );
  const base = lerBase(pedido.baseDoPreco);
  return pelaOrdemUnica(prontas, (n) => negociacaoParaOEcra(n, base, agora).valores?.total ?? null);
}

/**
 * A ORDEM ÚNICA NO ECRÃ DO CLIENTE — d161 (29-11-2026, o #705). A página do
 * pedido mostrava os cartões pela ordem da base (a negociação mexida há menos
 * tempo primeiro): a que acabava de chegar aparecia em 1.º, e o «1» da
 * mensagem do WhatsApp era outra. Agora é a ordem das mensagens
 * (`ordenarAsPropostas`): o total que o cliente paga, do mais barato para o
 * mais caro; no empate, a que chegou primeiro. Sem valor, no fim.
 */
export function pelaOrdemUnica<T extends { propostas?: Parameters<typeof chegadaDaProposta>[0] }>(
  lista: readonly T[],
  totalDe: (n: T) => number | null | undefined,
): T[] {
  const SEM_VALOR = Number.MAX_SAFE_INTEGER / 1000;
  return ordenarAsPropostas(lista, {
    total: (n) => {
      const t = totalDe(n);
      return typeof t === "number" && Number.isFinite(t) ? t : SEM_VALOR;
    },
    chegada: (n) => chegadaDaProposta(n.propostas),
  });
}

/**
 * AS MESMAS NEGOCIAÇÕES, PRONTAS PARA O ECRÃ DO SITE — 28-10-2026 (d10).
 *
 * É isto que a página do link manda ao navegador: os textos e o preço do
 * cliente, nunca o valor do profissional, as propostas em bruto nem a taxa.
 * Ver `negociacao-no-ecra.ts`.
 */
export async function negociacoesNoEcraDoPedido(
  pedido: { id: number; valorFixoClyon?: unknown; baseDoPreco?: unknown },
  agora: Date = new Date(),
): Promise<NegociacaoNoEcra[]> {
  const base = lerBase(pedido.baseDoPreco);
  return (await negociacoesDaVistaDoCliente(pedido, agora)).map((n) =>
    negociacaoParaOEcra(n, base, agora, pedido.id),
  );
}
