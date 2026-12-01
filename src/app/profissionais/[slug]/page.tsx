import type { Metadata } from "next";
import { descricaoQueCabe } from "@/lib/descricoes-seo";
import { comOPrimeiroQueCabe } from "@/lib/titulos-seo";
import { deTerra, emTerra, preposicaoDe } from "@/lib/preposicao-da-terra";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star, MapPin, ShieldCheck, FileText, Truck, CalendarDays, Circle } from "lucide-react";
import {
  perfilPublicoPorSlug,
  temAlgoParaMostrar,
  type PerfilPublico,
} from "@/lib/perfil-publico-do-profissional";
import { tService } from "@/lib/translations";
import { servicosDoPerfil, zonasDoPerfil } from "@/lib/servicos-do-perfil";
import { SITE_URL, BUSINESS_NAME } from "@/lib/seo-data";
import { avaliacoesNaClyon } from "@/lib/avaliacoes-publicas";
import { jsonLd } from "@/lib/json-ld";
import { caminhoDaPagina } from "@/lib/dados-estruturados";
import { og } from "@/lib/open-graph";
import { REGISTADA_PELA_CLYON } from "@/lib/origem-da-avaliacao";
import { FORA_DO_PLANO } from "@/lib/service-categories";

/** d185: os serviços fora do plano (jardinagem e quintais) não aparecem no perfil público. */
const noPlano = (cs: string[]) => cs.filter((c) => !FORA_DO_PLANO.has(c));

/** d185: as registadas pela CLYON a pedido do cliente, à parte das dos clientes (as do JSON-LD). */
const registadasPelaClyon = (n: number) => `${n} ${n === 1 ? "registada" : "registadas"} pela CLYON a pedido do cliente`;

/**
 * A PÁGINA DE UM PROFISSIONAL — a única do site que se escreve sozinha.
 *
 * Nenhum dos concorrentes portugueses tinha isto por acaso: a Fixando dá um
 * endereço próprio a cada especialista, e cada um deles é uma página indexada
 * que apanha pesquisas que a página de serviço nunca apanha. Nós tínhamos 160
 * URLs, todos escritos à mão, e zero páginas de pessoas.
 *
 * TRÊS COISAS AO MESMO TEMPO, e é por isso que compensa:
 *
 *   Para o CLIENTE que recebeu uma proposta — vê com quem vai lidar antes de
 *   deixar entrar dois desconhecidos em casa.
 *   Para o GOOGLE — conteúdo que muda sozinho, com avaliações reais, que
 *   nenhum concorrente pode copiar porque não tem estes trabalhos.
 *   Para o PROFISSIONAL — «tem uma página sua, que aparece no Google» é o
 *   argumento de recrutamento mais barato que existe, e não custa nada.
 *
 * O QUE NUNCA APARECE AQUI
 *
 * Telefone, email, NIF, IBAN, morada. A regra é a mesma do perfil dentro da
 * negociação e vem do `perfil-publico-do-profissional.ts`: o perfil dá
 * confiança, não dá o contacto. Numa página aberta ao mundo isso deixa de ser
 * uma regra de produto e passa a ser proteção de dados de quem trabalha
 * connosco.
 */

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

function estrelasPorExtenso(n: number | null): string {
  return n == null ? "" : n.toFixed(1).replace(".", ",");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await perfilPublicoPorSlug(slug);
  // Sem « | CLYON»: o template do layout já o acrescenta, e escrito aqui
  // saía «… | CLYON | CLYON» no separador e no Google.
  if (!p) return { title: "Parceiro não encontrado", robots: { index: false } };

  const servicos = noPlano(p.categorias).map((c) => tService(c) || c).filter(Boolean);
  /*
   * Só a terra que a CIDADE pública já apurou — que tenta as zonas quando a
   * base não nomeia nenhuma. Ir buscar a primeira zona à mão trazia de volta
   * o que a cidade pública existe para não mostrar: a cidade de base entra
   * sempre nas zonas, e a cidade de base é a morada.
   */
  const onde = p.cidade;

  /*
   * A DESCRIÇÃO É FEITA DO QUE EXISTE, e nunca de um molde com buracos.
   *
   * Um profissional sem avaliações não pode ter uma descrição que diga «0
   * avaliações» — isso é pior do que não ter descrição. Cada pedaço só entra
   * quando há mesmo alguma coisa para dizer.
   */
  const pedacos = [
    servicos.length > 0 ? servicos.slice(0, 3).join(", ") : "Serviços",
    onde ? emTerra(onde) : null,
    // d185: a contagem que se vê é a do JSON-LD — só as dos clientes.
    p.avaliacoesDosClientes > 0 && p.notaDosClientes != null
      ? `${estrelasPorExtenso(p.notaDosClientes)}★ de ${avaliacoesNaClyon(p.avaliacoesDosClientes)}`
      : null,
    p.trabalhosConcluidos > 0
      ? `${p.trabalhosConcluidos} ${p.trabalhosConcluidos === 1 ? "trabalho" : "trabalhos"} na CLYON`
      : null,
  ].filter(Boolean);

  /*
   * UMA PÁGINA SEM NADA PARA MOSTRAR NÃO PEDE PARA SER INDEXADA.
   *
   * Dezasseis destas estavam em «Detectada, mas não indexada» no Search
   * Console. Parte da razão eram páginas órfãs — nenhum link interno lhes
   * apontava, e isso resolve-se com os blocos de `ProfissionaisComPagina`. A
   * outra parte é esta: um profissional recém-aprovado tem um nome, uma
   * cidade e mais nada. Pedir ao Google que indexe isso é gastar crédito
   * nosso para ele responder que não — e essa recusa paga-se nas outras
   * páginas do domínio.
   *
   * A página CONTINUA A RESPONDER 200 e continua a servir para o que foi
   * feita: o cliente que recebeu uma proposta abre o link e vê com quem vai
   * lidar. O que ela não faz é pedir lugar no índice antes de ter o que
   * dizer. Ao primeiro trabalho confirmado, passa a pedir — sozinha, sem
   * ninguém ter de se lembrar.
   *
   * A regra é a mesma do sitemap, e está escrita uma vez só em
   * `temAlgoParaMostrar`.
   */
  const paraOGoogle = temAlgoParaMostrar(p);

  return {
    // O « | CLYON» põe-no o template do layout.
    // Dentro dos 60 caracteres do título e dos 155 da descrição (14-10-2026): o
    // da Manuel Martins tinha 64, e quatro descrições passavam dos 160.
    title: comOPrimeiroQueCabe(
      p.nome,
      `${servicos[0] ?? "Parceiro"}${onde ? ` ${emTerra(onde)}` : ""}`,
      servicos[0] ?? "Parceiro",
    ),
    description: descricaoQueCabe([`${p.nome}: ${pedacos.join(" · ")}.`, "Peça um orçamento sem compromisso."]),
    ...(paraOGoogle ? {} : { robots: { index: false, follow: true } }),
    alternates: { canonical: `${SITE_URL}/profissionais/${slug}` },
    // Pelo og(), que traz a imagem, o nome do site e a língua: o openGraph de
    // uma página substitui o do layout inteiro, e os perfis ficavam sem
    // imagem de partilha (15-10-2026, pente fino).
    openGraph: {
      ...og({
        title: `${p.nome} | CLYON`,
        description: pedacos.join(" · "),
        url: `${SITE_URL}/profissionais/${slug}`,
      }),
      type: "profile",
    },
  };
}

/** As estrelas, desenhadas. Meia estrela não se inventa: arredonda-se. */
function Estrelas({ nota, tamanho = 16 }: { nota: number; tamanho?: number }) {
  const cheias = Math.round(nota);
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          style={{ width: tamanho, height: tamanho }}
          className={i <= cheias ? "fill-amber-400 text-amber-400" : "text-slate-300"}
        />
      ))}
    </span>
  );
}

/**
 * ESTÁ POR PERTO?
 *
 * A linha mais rentável da app da Fixando é «Online nas últimas 48h», e faz
 * uma coisa só: transforma um nome numa pessoa disponível. Não se diz a data
 * exacta — isso é informação sobre a vida dele — diz-se se está por perto.
 */
function Presenca({ dias }: { dias: number | null }) {
  if (dias == null || dias > 30) return null;
  const activo = dias <= 2;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        activo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
      }`}
    >
      <Circle
        className={`h-2 w-2 ${activo ? "fill-emerald-500 text-emerald-500" : "fill-slate-400 text-slate-400"}`}
        aria-hidden="true"
      />
      {dias === 0
        ? "Ativo hoje"
        : dias <= 2
          ? "Ativo nos últimos dias"
          : dias <= 7
            ? "Ativo esta semana"
            : "Ativo este mês"}
    </span>
  );
}

/** Os dados estruturados. É o que põe as estrelas no resultado do Google. */
function dadosEstruturados(p: PerfilPublico, slug: string) {
  const base: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${SITE_URL}/profissionais/${slug}#profissional`,
    name: p.nome,
    url: `${SITE_URL}/profissionais/${slug}`,
    ...(p.cidade ? { address: { "@type": "PostalAddress", addressLocality: p.cidade, addressCountry: "PT" } } : {}),
    ...(noPlano(p.categorias).length > 0
      ? { knowsAbout: noPlano(p.categorias).map((c) => tService(c) || c).filter(Boolean) }
      : {}),
    // Onde trabalha: a terra da base (as zonas escritas à mão saíram a 29-10-2026).
    ...(p.cidade ? { areaServed: { "@type": "Place", name: p.cidade } } : {}),
    parentOrganization: { "@type": "Organization", name: BUSINESS_NAME, url: SITE_URL },
  };

  /*
   * A NOTA SÓ ENTRA SE FOR VERDADE.
   *
   * Um `aggregateRating` com zero avaliações é motivo de acção manual do
   * Google — e é justo que seja: são as estrelas que aparecem no resultado da
   * pesquisa, e inventá-las é enganar quem clica.
   */
  /*
   * E SÓ AS DOS CLIENTES — d6, 31-10-2026. As registadas pela CLYON a pedido
   * do cliente mostram-se na página, com a etiqueta, mas não entram aqui: as
   * estrelas do Google são só as que os clientes deram.
   */
  if (p.avaliacoesDosClientes > 0 && p.notaDosClientes != null) {
    base.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: p.notaDosClientes,
      reviewCount: p.avaliacoesDosClientes,
      bestRating: 5,
      worstRating: 1,
    };
  }
  return base;
}

export default async function PaginaDoProfissional({ params }: Props) {
  const { slug } = await params;
  const p = await perfilPublicoPorSlug(slug);
  if (!p) notFound();

  const servicos = noPlano(p.categorias).map((c) => tService(c) || c).filter(Boolean);
  /*
   * OS SERVIÇOS E AS ZONAS, LIGADOS — 15-10-2026 («Perfis e simulador»). Cada
   * serviço leva à página dele na terra de onde o profissional parte, cada
   * zona à do serviço principal dele lá, e «Pedir orçamento» abre o simulador
   * já nesse serviço. Ver servicos-do-perfil.ts.
   */
  const servicosLigados = servicosDoPerfil(noPlano(p.categorias), p.cidade);
  /*
   * ONDE TRABALHA — a base e o raio (29-10-2026). Era a lista de zonas que
   * ele escrevia à mão; o envio dos pedidos só olha para a base e o raio, e
   * a página passou a dizer o mesmo. A terra da base leva à página do serviço
   * principal dele lá, como as zonas levavam.
   */
  const terraDaBase = p.cidade ? zonasDoPerfil([p.cidade], noPlano(p.categorias))[0] : null;
  const servicoDoPedido = noPlano(p.categorias).find((c) => c !== "outro") ?? null;
  const desde = p.naClyonDesde
    ? new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", month: "long", year: "numeric" }).format(
        new Date(p.naClyonDesde),
      )
    : null;

  return (
    <>
      {/*
        `jsonLd` e não `JSON.stringify`: o nome e a cidade vêm do que o
        profissional escreve no painel, e um `</script>` dentro deles fechava
        esta etiqueta. Ver json-ld.ts.
      */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(dadosEstruturados(p, slug)) }}
      />
      {/* O caminho «Início › nome», só para o Google (18-10-2026). */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(caminhoDaPagina([[p.nome, `/profissionais/${slug}`]])) }}
      />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        {/* Sem o caminho «Início / …» à vista — 18-10-2026, a pedido do dono. Fica no JSON-LD. */}

        {/* ── Quem é ─────────────────────────────────────────────────────── */}
        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-[Poppins] text-2xl font-bold text-tinta sm:text-3xl">
                {p.nome}
              </h1>
              {servicos.length > 0 && (
                <p className="mt-1 text-sm text-slate-600">{servicos.join(" · ")}</p>
              )}
            </div>
            <Presenca dias={p.diasDesdeOUltimoAcesso} />
          </div>

          {/*
            A NOTA, EM GRANDE — ou a verdade de que ainda não há nenhuma.

            Um profissional novo não tem avaliações, e escrever «0,0 ★» ao lado
            do nome dele é pior do que não escrever nada: parece uma nota má em
            vez de uma ausência. Diz-se que é novo, que é o que é.
          */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            {/* d185: a nota e a contagem grandes são só as dos clientes (as mesmas do JSON-LD);
                as registadas pela CLYON a pedido do cliente contam-se à parte. */}
            {p.avaliacoesDosClientes > 0 && p.notaDosClientes != null ? (
              <span className="flex items-center gap-2">
                <Estrelas nota={p.notaDosClientes} tamanho={18} />
                <span className="text-lg font-bold text-tinta">
                  {estrelasPorExtenso(p.notaDosClientes)}
                </span>
                <span className="text-sm text-slate-500">
                  ({avaliacoesNaClyon(p.avaliacoesDosClientes)})
                </span>
              </span>
            ) : (
              <span className="rounded-full bg-cyan-50 px-3 py-1 text-sm font-medium text-cyan-800">
                {p.quantasAvaliacoes > 0 ? "Ainda sem avaliações dos clientes na CLYON" : "Ainda sem avaliações na CLYON"}
              </span>
            )}
            {p.quantasAvaliacoes - p.avaliacoesDosClientes > 0 && (
              <span className="text-sm text-slate-500">
                {registadasPelaClyon(p.quantasAvaliacoes - p.avaliacoesDosClientes)}
              </span>
            )}

            {p.trabalhosConcluidos > 0 && (
              <span className="text-sm text-slate-600">
                <strong className="text-tinta">{p.trabalhosConcluidos}</strong>{" "}
                {p.trabalhosConcluidos === 1 ? "trabalho concluído" : "trabalhos concluídos"}
              </span>
            )}
          </div>

          {/* ── O que é verdade e se pode provar ─────────────────────────── */}
          <ul className="mt-5 grid gap-2 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
            {p.cidade && (
              <li className="flex items-center gap-2 text-slate-700">
                <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                Parte {deTerra(p.cidade)}
                {p.raioKm ? `, até ${p.raioKm} km` : ""}
              </li>
            )}
            {desde && (
              <li className="flex items-center gap-2 text-slate-700">
                <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                Na CLYON desde {desde}
              </li>
            )}
            {p.emiteFatura && (
              <li className="flex items-center gap-2 text-slate-700">
                <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                Passa fatura
              </li>
            )}
            {/* Só com o NIF, a identidade e o contacto confirmados (01-11-2026). */}
            {p.verificado && (
              <li className="flex items-center gap-2 text-slate-700">
                <ShieldCheck className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                Parceiro verificado pela CLYON: NIF, identidade e contacto confirmados
              </li>
            )}
            {p.guiaVerificada && (
              <li className="flex items-center gap-2 text-slate-700">
                <Truck className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                Guia de transporte verificada pela CLYON
              </li>
            )}
            <li className="flex items-center gap-2 text-slate-700">
              <ShieldCheck className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              Aprovado pela CLYON
            </li>
          </ul>

          {terraDaBase && (
            <p className="mt-4 text-sm text-slate-600">
              <span className="font-semibold text-tinta">Onde trabalha:</span>{" "}
              {/* d177: «do Seixal», «da Amadora» — a preposição da terra, não «de» para todas. */}
              {p.raioKm != null ? `até ${p.raioKm} km ${preposicaoDe(terraDaBase.nome)} ` : `a partir ${preposicaoDe(terraDaBase.nome)} `}
              {terraDaBase.href ? (
                <Link
                  href={terraDaBase.href}
                  title={terraDaBase.titulo ?? undefined}
                  className="text-acao underline-offset-2 hover:underline"
                >
                  {terraDaBase.nome}
                </Link>
              ) : (
                terraDaBase.nome
              )}
            </p>
          )}
        </header>

        {/* ── O que faz, e onde se lê mais ───────────────────────────────── */}
        {servicosLigados.length > 0 && (
          <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-[Poppins] text-xl font-bold text-tinta">
              Os serviços de {p.nome}
            </h2>
            <ul className="mt-4 space-y-4">
              {servicosLigados.map((sv) => (
                <li key={sv.href}>
                  <Link
                    href={sv.href}
                    className="font-semibold text-acao underline-offset-2 hover:underline"
                  >
                    {sv.ligacao}
                  </Link>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{sv.descricao}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/*
          O CAMINHO PARA O CONTRATAR NÃO É O TELEFONE DELE.

          O contacto abre depois de contratar, e não antes — a mesma regra que
          protege a morada do cliente do outro lado. Quem chega aqui pelo Google
          e quer este profissional pede um orçamento; se ele estiver dentro do
          raio, o pedido chega-lhe.
        */}
        <section className="mt-5 rounded-2xl border border-cyan-200 bg-cyan-50/60 p-6 text-center">
          <p className="text-base font-semibold text-tinta">
            Quer {p.nome.split(" ")[0]} a fazer o seu trabalho?
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Descreva o que precisa. O pedido chega aos parceiros da sua zona — e a este,
            se estiver dentro do raio dele. Sem compromisso e sem pagar nada para pedir.
          </p>
          <Link
            href={servicoDoPedido ? `/simulador?servico=${servicoDoPedido}` : "/simulador"}
            className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-acao px-6 text-base font-bold text-white transition hover:bg-acao-hover"
          >
            Pedir orçamento
          </Link>
        </section>

        {/* ── O que dizem dele ────────────────────────────────────────────── */}
        {p.avaliacoes.length > 0 && (
          <section className="mt-8">
            <h2 className="font-[Poppins] text-xl font-bold text-tinta">
              O que dizem os clientes
            </h2>
            <div className="mt-4 space-y-3">
              {p.avaliacoes.map((a, i) => (
                <article
                  key={`${a.avaliadoEm}-${i}`}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Estrelas nota={a.estrelas} />
                    {a.servicoTipo && (
                      <span className="text-sm font-medium text-slate-700">
                        {tService(a.servicoTipo) || a.servicoTipo}
                      </span>
                    )}
                    {a.cidade && <span className="text-sm text-slate-500">· {a.cidade}</span>}
                    {a.avaliadoEm && (
                      <span className="ml-auto text-xs text-slate-400">
                        {new Intl.DateTimeFormat("pt-PT", {
                          timeZone: "Europe/Lisbon",
                          month: "long",
                          year: "numeric",
                        }).format(new Date(a.avaliadoEm))}
                      </span>
                    )}
                  </div>
                  {a.comentario && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {a.comentario}
                    </p>
                  )}
                  {a.registadaPelaClyon && (
                    <p className="mt-2 text-xs text-slate-500">{REGISTADA_PELA_CLYON}</p>
                  )}
                </article>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Todas as avaliações são de clientes que contrataram este parceiro pela
              CLYON e confirmaram o trabalho feito. As que dizem «{REGISTADA_PELA_CLYON.toLowerCase()}»
              foram dadas pelo cliente à CLYON, e ficam fora das estrelas do Google.
              Não há avaliações compradas nem convidadas.
            </p>
          </section>
        )}
      </main>
    </>
  );
}
