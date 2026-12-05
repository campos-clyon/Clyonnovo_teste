import { PRAZO_DAS_PROPOSTAS } from "@/lib/prazo-das-propostas";
import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { og } from "@/lib/open-graph";
import Link from "next/link";
import { MapPin, Clock3, Camera, Ruler, DoorOpen, FileText } from "lucide-react";
import ContactosClient from "./ContactosClient";
import { ATENDIMENTO } from "@/lib/promessas-publicas";
import { ATENDIMENTO_ABRE_HHMM, ATENDIMENTO_FECHA_HHMM, DIAS_COM_ATENDIMENTO_NO_SCHEMA } from "@/lib/horario-de-atendimento";
import {
  SITE_URL,
  BUSINESS_NAME,
  BUSINESS_PHONE,
  BUSINESS_EMAIL,
  REGIONS,
  CIDADES_COM_PAGINA,
  AVALIACOES,
  MES_DAS_CONTAGENS,
  FACTURA_EM_PALAVRAS_ANTIGA,
  faturaEmPalavras,
  NA_PROPOSTA_COM_IVA,
  PRAZO_DE_RESPOSTA,
} from "@/lib/seo-data";
import { comIvaDaEtiqueta, etiquetaDoCartao } from "@/lib/preco-de-referencia";
import { precoPublicoDasMudancas } from "@/lib/ler-preco-publico-das-mudancas";
import { PROMESSA, promessaGeral } from "@/lib/pagamento-na-plataforma";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { PERFIL_DO_GOOGLE_VERIFICADO } from "@/lib/avaliacoes-publicas";

/**
 * A página de contactos, refeita para ser encontrada.
 *
 * "A nossa página de contacto é realmente muito fraca — reformule para uma
 * página forte e competitiva no SEO do Google."
 *
 * Tinha razão, e o problema não era o desenho. Eram duzentas palavras, quase
 * todas rótulos de campos: "Nome completo", "Telemóvel", "Enviar pedido". Uma
 * página assim só é encontrada por quem já escreve "clyon" na pesquisa — ou
 * seja, por quem já a ia encontrar de qualquer maneira. Não tinha dados
 * estruturados próprios, não tinha uma única ligação para dentro do site, e
 * não respondia a nenhuma das perguntas que uma pessoa faz antes de ligar.
 *
 * O QUE ESTA PÁGINA PASSA A RESPONDER
 *
 * Quem procura "recolha de móveis Lisboa contacto" ou "empresa de entulho
 * telefone Almada" não quer um formulário: quer saber quanto tempo demora a
 * resposta, se custa alguma coisa perguntar, se vão à zona dele e o que tem
 * de ter à mão. Isso é conteúdo a sério, é único, e é exatamente o que o
 * Google procura numa página de contactos — que é uma página de intenção
 * alta e concorrência baixa, das poucas onde ainda se ganha depressa.
 *
 * AS REGRAS QUE NÃO SE QUEBRAM AQUI
 *
 * Nenhum número é escrito à mão. As avaliações vêm de AVALIACOES, os preços de
 * PRECOS, o prazo de PRAZO_DE_RESPOSTA — as mesmas constantes que o resto do
 * site usa, para nunca haver duas versões da mesma verdade em duas páginas.
 *
 * E a CLYON não diz que faz o trabalho. Quem recolhe, esvazia e muda é o
 * profissional; a CLYON põe os dois em contacto e guarda o dinheiro até estar
 * feito. Uma página de contactos que prometesse "nós vamos lá" estaria a
 * vender uma coisa que a plataforma não é.
 */

export const metadata: Metadata = {
  title: "Contactos — Telefone, WhatsApp e Propostas Grátis",
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  description:
    // Com a manutenção da casa, que voltou a 25-10-2026; o «sem compromisso»
    // saiu para caber, e a página diz o mesmo («não obriga a nada»).
    `Telefone, WhatsApp, email ou formulário: propostas em menos de ${PRAZO_DE_RESPOSTA.porExtenso} para recolhas, esvaziamentos, mudanças e manutenção da casa em Lisboa e Setúbal.`,
  keywords: [
    "contactos CLYON",
    "telefone recolha de móveis Lisboa",
    "orçamento recolha de entulho",
    "empresa recolha de móveis contacto",
    "pedir orçamento esvaziamento de casa",
    "recolha de monos Almada contacto",
  ],
  alternates: { canonical: `${SITE_URL}/contactos` },
  openGraph: og({
    title: `Contactos CLYON — Propostas grátis em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}`,
    description:
      "Telefone, WhatsApp, email ou formulário. Pedir orçamento não custa nada e não obriga a nada.",
    url: `${SITE_URL}/contactos`,
  }),
};

// De hora a hora: o pagamento muda a 15-11-2026 (d10).
export const revalidate = 3600;

/**
 * As perguntas que se fazem ANTES de ligar.
 *
 * Não repetem as da /faq de propósito: aquelas são sobre os serviços — quanto
 * custa recolher um sofá, para onde vão os móveis. Estas são sobre o acto de
 * contactar, que é outra intenção e outra pesquisa. Duas páginas com o mesmo
 * FAQPage competem uma com a outra e o Google escolhe uma; com perguntas
 * diferentes, ficam as duas.
 */
const PERGUNTAS = [
  {
    q: "Quanto tempo demora a resposta?",
    /*
     * Separa as duas respostas que se confundiam — 30-09-2026. As propostas
     * são dos profissionais e chegam no prazo de PRAZO_DE_RESPOSTA; quem
     * atende no telefone e no WhatsApp é a equipa da CLYON, no horário dela.
     * Um pedido de domingo só é conferido na segunda (a revisão é humana, ver
     * a rota do simulador), e por isso o domingo continua dito.
     */
    a: `As propostas dos parceiros chegam em menos de ${PRAZO_DE_RESPOSTA.porExtenso}. A equipa da CLYON atende ${ATENDIMENTO} — pelo WhatsApp e por telefone costuma ser mais rápido. Um pedido feito ao domingo segue na segunda de manhã.`,
  },
  {
    q: "Pedir um orçamento custa alguma coisa?",
    a: "Não custa nada e não obriga a nada. Recebe uma ou mais propostas de parceiros da sua zona e decide se aceita alguma. Se não aceitar nenhuma, não paga nada.",
  },
  {
    q: "Preciso de estar em casa para receberem o pedido?",
    a: "Não. A maior parte dos pedidos resolve-se com fotografias e três informações: a morada, o andar e o que é preciso levar. A visita ao local só é necessária quando o volume é difícil de estimar — um esvaziamento completo, por exemplo — e nesse caso é combinada consigo.",
  },
  {
    q: "Trabalham na minha zona?",
    a: `Os parceiros cobrem Lisboa, a Margem Sul e o distrito de Setúbal — ${CIDADES_COM_PAGINA.length} localidades com página própria no site. Se a sua não estiver na lista, pergunte na mesma: cada parceiro define o seu próprio raio, e há quem vá mais longe.`,
  },
  {
    q: "Posso pedir orçamento só com fotografias?",
    a: "Pode, e é a forma mais rápida. Mande as fotografias por WhatsApp com a morada e o andar. Sem imagens, o parceiro propõe às cegas — e um valor proposto às cegas costuma ser mais alto, porque tem de cobrir o pior caso.",
  },
  {
    q: "Qual é o horário de atendimento?",
    a: `${ATENDIMENTO.charAt(0).toUpperCase()}${ATENDIMENTO.slice(1)}. Ao domingo pode deixar mensagem por WhatsApp ou pelo formulário; é respondida na segunda de manhã.`,
  },
  {
    q: "É a CLYON que faz o trabalho?",
    a: PROMESSA.faqQuemFaz,
  },
  {
    q: "Que serviços posso pedir por aqui?",
    // Só os serviços do plano (25-10-2026): saíram a montagem e a jardinagem;
    // a manutenção da casa voltou no mesmo dia, com reparações e remodelações,
    // e a montagem de móveis a 26-11-2026 (d132).
    a: "Recolha de móveis, de monos e de entulho, esvaziamento de casas e apartamentos, mudanças, montagem e desmontagem de móveis e manutenção da casa — reparações e remodelações, da pintura à casa de banho e à cozinha. Se o que precisa não está na lista, descreva-o no formulário — há parceiros para trabalhos fora do catálogo.",
  },
];

/** Preços de referência que a página mostra, tirados da fonte única. */
const REFERENCIAS = [
  { rotulo: "Recolha de móveis", chave: "recolha_moveis", href: "/recolha-de-moveis" },
  { rotulo: "Recolha de monos", chave: "recolha_monos", href: "/recolha-de-monos" },
  { rotulo: "Recolha de entulho", chave: "recolha_entulho", href: "/recolha-de-entulho" },
  { rotulo: "Esvaziamento de casa", chave: "esvaziamento_casa", href: "/esvaziamento-de-casas" },
  { rotulo: "Mudanças", chave: "mudanca", href: "/mudancas" },
] as const;

const TER_A_MAO = [
  {
    Icone: MapPin,
    titulo: "A morada e a localidade",
    texto:
      "É a morada que decide que parceiros alcançam o trabalho — cada um define o seu raio a partir da base dele. Sem morada, o pedido não chega a ninguém.",
  },
  {
    Icone: DoorOpen,
    titulo: "O andar, o elevador e o estacionamento",
    texto:
      "Um segundo andar sem elevador não é o mesmo trabalho que um rés-do-chão com garagem — pode ser o dobro do tempo. Dizê-lo à partida evita a proposta ser revista no dia.",
  },
  {
    Icone: Camera,
    titulo: "Fotografias do que é preciso levar",
    texto:
      "São o que mais aproxima o orçamento do preço final. Uma fotografia de cada divisão chega; para entulho, uma do monte e outra do acesso.",
  },
  {
    Icone: Ruler,
    titulo: "A quantidade, mesmo por alto",
    texto:
      "Quantas peças, quantos sacos, quantas divisões. Trinta sacos de entulho são uma manhã; trezentos são um dia inteiro e outro camião.",
  },
  {
    Icone: Clock3,
    titulo: "Quando precisa que seja feito",
    texto:
      "Uma data concreta ajuda mais do que «o mais depressa possível». A urgência entra na conta, e um dia flexível costuma sair mais barato.",
  },
  {
    Icone: FileText,
    titulo: "Se precisa de fatura",
    // Dizia "nem todos os profissionais emitem fatura". Desde 22-09-2026 a
    // factura ao cliente é sempre da parceira, e não depende de quem faz o
    // trabalho — a frase certa vive em seo-data.ts (30-09-2026). «Diga-o no
    // pedido» à cabeça sobrou de quando só havia fatura a quem a pedia; desde
    // 02-10-2026 há em todas as vendas, e o que se diz no pedido é o NIF.
    texto: `${FACTURA_EM_PALAVRAS_ANTIGA} Para o NIF ir na fatura, diga-o no pedido.`,
  },
] as const;

const contactPageSchema = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  "@id": `${SITE_URL}/contactos#contactpage`,
  url: `${SITE_URL}/contactos`,
  name: "Contactos CLYON",
  description:
    "Formas de contactar a CLYON para pedir orçamento gratuito de recolha de móveis, entulho e monos, esvaziamentos, mudanças e manutenção da casa em Lisboa, Margem Sul e Setúbal.",
  inLanguage: "pt-PT",
  isPartOf: { "@id": `${SITE_URL}/#website` },
  about: { "@id": `${SITE_URL}/#localbusiness` },
  /*
   * O ContactPoint vive AQUI e não no schema global.
   *
   * O LocalBusiness do layout já leva o telefone e o email, e vai no <head> de
   * todas as páginas. O que só faz sentido nesta é o ponto de contacto com
   * horário e línguas — é a página onde ele é o assunto, e é onde o Google o
   * espera encontrar.
   */
  mainEntity: {
    "@type": "ContactPoint",
    "@id": `${SITE_URL}/contactos#contactpoint`,
    contactType: "customer service",
    telephone: BUSINESS_PHONE,
    email: BUSINESS_EMAIL,
    areaServed: "PT",
    availableLanguage: ["Portuguese"],
    hoursAvailable: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: DIAS_COM_ATENDIMENTO_NO_SCHEMA,
      opens: ATENDIMENTO_ABRE_HHMM,
      closes: ATENDIMENTO_FECHA_HHMM,
    },
  },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${SITE_URL}/contactos#faq`,
  mainEntity: PERGUNTAS.map((p) => ({
    "@type": "Question",
    name: p.q,
    acceptedAnswer: { "@type": "Answer", text: p.a },
  })),
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Contactos", item: `${SITE_URL}/contactos` },
  ],
};

export default async function ContactosPage() {
  // O «desde» das mudanças é o da lista de parceiros, lido da base (d2 de 22/11).
  const pp = await precoPublicoDasMudancas();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(contactPageSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
      />

      <div className="sob-o-menu min-h-screen bg-[#F4F8FB]">
        <div className="mx-auto max-w-5xl px-4 pb-20 pt-24 sm:px-6 lg:px-8">
          {/* Sem o caminho «Início / …» à vista — 18-10-2026, a pedido do dono. Fica no JSON-LD. */}

          <header className="mb-10 max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight text-tinta sm:text-4xl">
              Falar com a {BUSINESS_NAME}
            </h1>
            <p className="mt-4 text-base leading-8 text-slate-600">
              Telefone, WhatsApp, email ou formulário — escolha o que lhe der jeito.{" "}
              <strong className="font-semibold text-tinta">
                {PRAZO_DE_RESPOSTA.frase}
              </strong>
              , e pedir orçamento não custa nada nem obriga a nada. O seu pedido chega a
              parceiros que trabalham na sua zona; recebe as propostas
              deles e escolhe, se alguma lhe servir.
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-500">
              {PERFIL_DO_GOOGLE_VERIFICADO ? (
                <>
                  {AVALIACOES.notaGoogle} em {AVALIACOES.google} avaliações no{" "}
                  <a
                    href={AVALIACOES.googleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-slate-300 underline-offset-2 hover:text-acao"
                  >
                    Google
                  </a>{" "}
                  ({MES_DAS_CONTAGENS}). Pode abrir o perfil e confirmar.
                </>
              ) : (
                <>{AVALIACOES.notaGoogle} de nota no Google, dada pelos clientes.</>
              )}
            </p>
          </header>

          {/* Os canais e o formulário — a parte que age. */}
          <ContactosClient />

          {/* ── O que acontece a seguir ───────────────────────────────────── */}
          <section className="mt-14">
            <h2 className="text-xl font-bold text-tinta">
              O que acontece depois de nos contactar
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">
              É a pergunta que ninguém faz em voz alta e toda a gente tem. São quatro
              passos e nenhum deles o compromete.
            </p>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2">
              {/*
                O primeiro passo é VERDADE e fica — conferido a 30-09-2026: a
                rota do simulador não distribui; o pedido espera no «portão da
                análise» até alguém da CLYON carregar em «Enviar aos
                profissionais» (portao-da-analise.test.ts). O terceiro deixou
                de prometer "normalmente mais do que uma": é o que ninguém
                conta, e o prazo é "em menos de".
              */}
              {[
                [
                  "O pedido é lido por uma pessoa",
                  "Ninguém responde a um formulário com um formulário. Se faltar alguma coisa para os parceiros darem um valor a sério — o andar, uma fotografia, o número de sacos — perguntamos antes de o enviar seja a quem for.",
                ],
                [
                  "Chega aos parceiros da sua zona",
                  "Só aos que fazem esse serviço e cujo raio alcança a sua morada. A sua morada exata e o seu telefone não são visíveis para eles nesta fase — só a localidade.",
                ],
                [
                  "Receba propostas com valores",
                  `Em menos de ${PRAZO_DE_RESPOSTA.porExtenso}, cada uma com o preço já com a taxa da plataforma. ${NA_PROPOSTA_COM_IVA} Pode aceitar, pode contrapropor, e pode não fazer nada — as propostas ficam de pé até lhes responder, sem prazo a correr.`,
                ],
                [
                  "Escolha, e só depois se paga",
                  promessaGeral(agoraDoModelo()).faqComoSePaga,
                ],
              ].map(([titulo, texto], i) => (
                <li
                  key={titulo}
                  className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-cyan-50 text-sm font-bold text-acao">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-tinta">{titulo}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-slate-600">{texto}</p>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-slate-500">
              Em detalhe na página{" "}
              <Link href="/como-funciona" className="font-semibold text-acao hover:underline">
                como funciona
              </Link>
              .
            </p>
          </section>

          {/* ── O que ter à mão ───────────────────────────────────────────── */}
          <section className="mt-14">
            <h2 className="text-xl font-bold text-tinta">
              O que ter à mão para receber um preço certo
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">
              Nada disto é obrigatório para pedir. Mas cada um destes pontos aproxima a
              proposta do valor final — e um parceiro que propõe às cegas tem de
              cobrir o pior caso, o que costuma sair mais caro para si.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* d16: desde 15-11 a fatura diz as duas (faturaEmPalavras, pela data). */}
              {TER_A_MAO.map(({ Icone, titulo, texto: t }) => ({ Icone, titulo, texto: t.replace(FACTURA_EM_PALAVRAS_ANTIGA, faturaEmPalavras(agoraDoModelo())) })).map(({ Icone, titulo, texto }) => (
                <div
                  key={titulo}
                  className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-50 text-acao">
                    <Icone className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-tinta">{titulo}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-slate-600">{texto}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ── Preços de referência ──────────────────────────────────────── */}
          <section className="mt-14">
            <h2 className="text-xl font-bold text-tinta">
              Antes de contactar: os preços de referência
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">
              Valores de partida, sem IVA e com IVA, para saber se vale a pena a conversa. O
              preço a sério é a proposta que o parceiro faz depois de ver o seu caso — e já
              inclui a taxa da plataforma. {NA_PROPOSTA_COM_IVA}
            </p>
            {/* O número com o IVA ao lado (31-10-2026): ia nu, por baixo de «sem IVA». */}
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {REFERENCIAS.map(({ rotulo, chave, href }) => (
                <li key={chave}>
                  <Link
                    href={href}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3 shadow-sm transition hover:border-cyan-200 hover:shadow"
                  >
                    <span className="text-sm font-semibold text-tinta">{rotulo}</span>
                    <span className="flex flex-col items-end text-right">
                      <span className="whitespace-nowrap text-sm font-bold text-acao">
                        {etiquetaDoCartao(chave, pp) ?? ""}
                      </span>
                      <span className="whitespace-nowrap text-xs text-slate-500">{comIvaDaEtiqueta(chave, pp)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-slate-500">
              A tabela completa está em{" "}
              <Link href="/precos" className="font-semibold text-acao hover:underline">
                preços
              </Link>
              ; no{" "}
              {/* Dizia "há uma estimativa imediata no simulador" — o cliente
                  não vê estimativa nenhuma desde 18-09-2026 (30-09-2026). */}
              <Link href="/simulador" className="font-semibold text-acao hover:underline">
                simulador
              </Link>{" "}
              pede propostas para o seu caso, e chegam em menos de {PRAZO_DE_RESPOSTA.porExtenso}.
            </p>
          </section>

          {/* ── Onde chegamos ─────────────────────────────────────────────── */}
          <section className="mt-14">
            <h2 className="text-xl font-bold text-tinta">Onde é que os parceiros vão</h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">
              Lisboa, Margem Sul e distrito de Setúbal. Cada parceiro define o seu raio
              a partir da base dele, por isso a lista não é uma fronteira — se a sua
              localidade não estiver aqui, pergunte na mesma.
            </p>
            <div className="mt-6 space-y-5">
              {REGIONS.map((regiao) => {
                const cidades = CIDADES_COM_PAGINA.filter((c) => c.region === regiao.slug);
                if (cidades.length === 0) return null;
                return (
                  <div key={regiao.slug}>
                    <h3 className="text-[11px] font-bold uppercase tracking-widest text-acao">
                      <Link href={`/regioes/${regiao.slug}`} className="hover:underline">
                        {regiao.name}
                      </Link>
                    </h3>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {cidades.map((cidade) => (
                        <li key={cidade.slug}>
                          <Link
                            href={`/recolha-moveis-${cidade.slug}`}
                            className="inline-block rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-300 hover:text-acao"
                          >
                            {cidade.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ── Perguntas frequentes ──────────────────────────────────────── */}
          <section className="mt-14">
            <h2 className="text-xl font-bold text-tinta">
              Perguntas frequentes sobre contactar a {BUSINESS_NAME}
            </h2>
            <div className="mt-6 space-y-3">
              {PERGUNTAS.map((p) => (
                <details
                  key={p.q}
                  className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
                >
                  <summary className="cursor-pointer list-none text-sm font-bold text-tinta marker:hidden">
                    <span className="flex items-start justify-between gap-4">
                      {p.q}
                      <span
                        aria-hidden="true"
                        className="mt-0.5 shrink-0 text-acao transition group-open:rotate-45"
                      >
                        +
                      </span>
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{p.a}</p>
                </details>
              ))}
            </div>
            <p className="mt-4 text-sm text-slate-500">
              Mais perguntas sobre os serviços em si na{" "}
              <Link href="/faq" className="font-semibold text-acao hover:underline">
                página de perguntas frequentes
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
