import type { Metadata } from "next";
import { PRAZO_DAS_PROPOSTAS } from "@/lib/prazo-das-propostas";
import { jsonLd } from "@/lib/json-ld";
import { DESCRICAO_DO_HUB_DOS_MOVEIS, faixaSemEComIva } from "@/lib/descricoes-seo";
import { TITULO_DO_HUB_DOS_MOVEIS } from "@/lib/titulos-seo";
import GuiasDoServico from "@/components/GuiasDoServico";
import { emTerra } from "@/lib/preposicao-da-terra";
import { og } from "@/lib/open-graph";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  MapPin,
  Phone,
  Recycle,
  Shield,
  ShieldCheck,
  Sofa,
  Truck,
  Users,
  Zap,
} from "lucide-react";

import FurnitureSeoLinks from "@/components/FurnitureSeoLinks";
import VaiMudarDeCasa from "@/components/mudancas/VaiMudarDeCasa";
import {
  BUSINESS_NAME,
  BUSINESS_PHONE,
  CITIES,
  SITE_URL,
  getCityServiceSlug,
  AVALIACOES,
  PRAZO_DE_RESPOSTA,
  NOTA_DE_PRECO,
  NOTAS_EM_LINHA,
} from "@/lib/seo-data";
import { PRECOS, comMaiuscula } from "@/lib/precos-publicos";
import { MOVEIS_POR_PECA } from "@/lib/preco-de-referencia";
import { PRESTADOR, validadeDoPreco } from "@/lib/dados-estruturados";
import {
  DESMONTAGEM_A_PEDIDO,
  NO_MESMO_DIA,
  PROPOSTAS_EM_ATE,
  O_DIA_DO_TRABALHO_NO_INICIO,
} from "@/lib/promessas-publicas";
import { WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { pedirNoSimulador } from "@/lib/servico-na-ligacao";
import TrabalheConnosco from "@/components/TrabalheConnosco";
import { PERFIL_DO_GOOGLE_VERIFICADO } from "@/lib/avaliacoes-publicas";

/*
 * O preço desta página vem de src/lib/precos-publicos.ts.
 *
 * Estava escrito à mão em três sítios — metadados, Open Graph e dados
 * estruturados — e os três diziam coisas diferentes: "desde 40€" no texto e
 * "35" no schema que o Google lê. Agora é uma leitura só.
 */
const PRECO_MOVEIS = PRECOS.recolha_moveis;

// d21 (29-11-2026): o título e a descrição com o preço e o IVA ao lado, das fontes (titulos-seo.ts, descricoes-seo.ts).
const TITULO_DO_HUB = TITULO_DO_HUB_DOS_MOVEIS;
const DESCRICAO_DO_HUB = DESCRICAO_DO_HUB_DOS_MOVEIS;

export const metadata: Metadata = {
  /*
   * SEM «EM LISBOA» — 29-09-2026. O hub é o das três regiões; quem responde
   * a «recolha de móveis em Lisboa» é /recolha-moveis-lisboa, e dois títulos
   * a disputar a mesma pesquisa dividem os sinais entre as duas páginas.
   */
  // 27-10-2026 (d9): «usados» é a palavra das pesquisas, e quem procura a
  // recolha grátis e não a conseguiu é quem mais clica. Sem «em 6h» no título.
  title: TITULO_DO_HUB,
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  description: DESCRICAO_DO_HUB,
  keywords: [
    "recolha de móveis",
    "recolha de móveis Lisboa",
    "recolha de móveis usados",
    "recolha gratuita de móveis usados",
    "recolha de sofá Lisboa",
    "recolha de sofás usados",
    "recolha de camas",
    "recolha de armários",
    "recolha de eletrodomésticos",
    "retirar móveis velhos",
    "recolha de móveis Setúbal",
    "recolha de móveis Almada",
    "remoção de móveis",
    "levar móveis velhos",
  ],
  alternates: {
    canonical: `${SITE_URL}/recolha-de-moveis`,
  },
  openGraph: og({
    title: TITULO_DO_HUB,
    description: DESCRICAO_DO_HUB,
    url: `${SITE_URL}/recolha-de-moveis`,
  }),
};

const keyCities = [
  "lisboa",
  "amadora",
  "sintra",
  "oeiras",
  "cascais",
  "almada",
  "seixal",
  "setubal",
]
  .map((slug) => CITIES.find((city) => city.slug === slug))
  .filter((city): city is (typeof CITIES)[number] => Boolean(city));

const areaServedCities = [
  "Lisboa",
  "Amadora",
  "Sintra",
  "Oeiras",
  "Cascais",
  "Almada",
  "Seixal",
  "Barreiro",
  "Setúbal",
];

const benefits = [
  { icon: Clock3, title: `Propostas ${PROPOSTAS_EM_ATE}`, desc: O_DIA_DO_TRABALHO_NO_INICIO },
  { icon: Users, title: "Desmontagem a pedido", desc: DESMONTAGEM_A_PEDIDO },
  { icon: Truck, title: "Carregamento porta a porta", desc: "Retirada a partir do interior do imóvel" },
  { icon: Recycle, title: "Destino responsável", desc: "Ecocentro ou operador de resíduos licenciado" },
];

const includedItems = [
  "Sofás, chaise longues e cadeirões",
  "Camas, estrados, colchões e mesinhas de cabeceira",
  "Armários, roupeiros, cómodas e aparadores",
  "Mesas, cadeiras, secretárias e móvel de TV",
  "Frigoríficos, máquinas de lavar e pequenos eletrodomésticos",
  "Recheios completos de apartamentos, moradias, escritórios e lojas",
];

const pricingTable = [
  { item: "Sofá (2-3 lugares)", price: "sob avaliação" },
  { item: "Cama de casal com estrado", price: "sob avaliação" },
  { item: "Armário grande", price: "sob avaliação" },
  { item: "Eletrodoméstico (frigorífico, máquina)", price: "sob avaliação" },
  { item: "Recolha de vários móveis", price: "orçamento personalizado" },
];

const faqs = [
  {
    q: "Quanto custa a recolha de móveis?",
    a: `O preço depende do volume, peso, acessos, necessidade de desmontagem e distância. A forma mais rápida de saber o valor é descrever o pedido com fotos e morada: recebe propostas de parceiros da zona ${PROPOSTAS_EM_ATE}.`,
  },
  {
    q: "Recolhem móveis usados no mesmo dia?",
    a: NO_MESMO_DIA,
  },
  {
    q: "Também recolhem eletrodomésticos?",
    a: "Sim. Os parceiros recolhem frigoríficos, máquinas de lavar, fogões, micro-ondas e outros equipamentos volumosos, desde que o pedido seja identificado no orçamento.",
  },
  {
    q: "O que acontece aos móveis recolhidos?",
    // 30-09-2026: prometia «triagem para doação» — não existe na plataforma.
    a: "O parceiro leva-os para destino licenciado — ecocentro ou operador de resíduos. Se ainda estiverem em bom estado e os quiser doar, a página «Doar móveis usados em Lisboa» diz quem os recebe.",
  },
  {
    q: "Fazem desmontagem de armários e camas?",
    a: `Sim, se o pedir: o parceiro desmonta e retira a partir do interior do imóvel. ${DESMONTAGEM_A_PEDIDO}`,
  },
  {
    q: "Qual é a diferença entre a CLYON e a recolha municipal?",
    a: "A recolha municipal funciona bem para alguns pedidos gratuitos e agendados, mas costuma ser mais limitada em horários, volume, desmontagem e apoio dentro do imóvel. Pela CLYON, o parceiro vai buscar os móveis dentro de casa, carrega-os e leva-os, na data que combinar consigo — é um serviço pago.",
  },
];

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: BUSINESS_NAME,
      item: SITE_URL,
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Serviços",
      item: `${SITE_URL}/servicos`,
    },
    {
      "@type": "ListItem",
      position: 3,
      name: "Recolha de Móveis",
      item: `${SITE_URL}/recolha-de-moveis`,
    },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.q,
    acceptedAnswer: {
      "@type": "Answer",
      text: faq.a,
    },
  })),
};

/*
 * O SEGUNDO LocalBusiness DESTA PÁGINA SAIU — 29-09-2026.
 *
 * Havia aqui um `LocalBusiness` da CLYON inteiro, repetido do layout — que
 * já vai em todas as páginas —, com três diferenças e nenhuma a favor: o
 * horário fechava às 19:00 (o do layout, e o de /contactos, às 20:00), a
 * descrição ainda vendia limpeza pós-obra, e o `@id` era o `#organization`
 * da entidade Organization, o que fundia as duas no mesmo nó. O Google via
 * duas empresas CLYON com horários diferentes no mesmo HTML.
 *
 * Fica o `Service`, abaixo, com o prestador por `@id`.
 */

const serviceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Recolha de Móveis",
  serviceType: "Recolha de móveis usados e eletrodomésticos",
  url: `${SITE_URL}/recolha-de-moveis`,
  description:
    "Serviço de recolha de móveis usados com desmontagem, carregamento porta a porta, transporte  e destino licenciado em Lisboa, Margem Sul e Setúbal.",
  // O prestador é o LocalBusiness do layout, por @id — e não uma cópia
  // sem morada (ou com uma morada inventada) em cada página (29-09-2026).
  provider: PRESTADOR,
  areaServed: areaServedCities.map((city) => ({
    "@type": "City",
    name: city,
  })),
  availableChannel: {
    "@type": "ServiceChannel",
    serviceUrl: `${SITE_URL}/recolha-de-moveis`,
    // Um ContactPoint, como o schema.org pede — era o número em texto (27-10-2026, d9).
    servicePhone: {
      "@type": "ContactPoint",
      telephone: BUSINESS_PHONE,
      contactType: "customer service",
      areaServed: "PT",
      availableLanguage: ["Portuguese", "English"],
    },
  },
  /*
   * O que se declara ao Google é a mesma faixa que a página mostra.
   *
   * Dizia `price: "35"` — um número que não existe em lado nenhum: nem na
   * grelha, nem no motor, nem nesta página. Um preço declarado que a página
   * não mostra é a divergência que o Google penaliza.
   */
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "EUR",
    lowPrice: PRECO_MOVEIS.minimo!,
    highPrice: PRECO_MOVEIS.maximo,
    // Calculado: a data escrita à mão caducava a 31-12-2026 (29-09-2026).
    priceValidUntil: validadeDoPreco(),
    availability: "https://schema.org/InStock",
  },
};

export default function RecolhaDeMoveisPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section - Clean Light Background */}
      <section className="relative min-h-[550px] overflow-hidden bg-gradient-to-b from-slate-50 to-white lg:min-h-[640px]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.08),transparent_50%)]" />
        
        {/* Content */}
        <div className="relative z-10 mx-auto max-w-7xl px-6 pb-14 pt-14 lg:px-8 lg:pb-18 lg:pt-18">
          
          <div className="max-w-2xl">
            {/* Badge */}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {NOTAS_EM_LINHA}
            </div>
            
            {/* Title
                16-10-2026: dizia «Recolha de Móveis, Entulho e Esvaziamento de
                Casas em Lisboa» — três serviços num título, e cada um tem a sua
                página. Para «recolha de moveis» o Google preferia o artigo do
                blog, que fala só disso. */}
            <h1 className="mt-5 text-[1.75rem] font-bold leading-[1.15] tracking-tight text-slate-900 sm:text-[2.2rem] lg:text-[2.5rem]">
              Recolha de Móveis em Lisboa, Margem Sul e Setúbal
            </h1>
            
            {/* Subtitle */}
            <p className="mt-3 text-base font-medium text-acao">
              Sem contentores: o parceiro recolhe diretamente no local.
            </p>
            
            {/* Description */}
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-slate-600">
              {/* 30-09-2026: listava «limpeza pós-obra», que não é um serviço da
                  plataforma (não está em service-categories.ts). */}
              Recolha de móveis usados e velhos — sofás, camas, colchões, armários e eletrodomésticos — ao domicílio, com carregamento e transporte, por parceiros. Propostas grátis {PROPOSTAS_EM_ATE}.
            </p>

            {/* CTAs */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href={pedirNoSimulador("recolha-moveis")}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-acao px-7 text-sm font-semibold text-white shadow-lg shadow-cyan-600/25 transition hover:bg-acao-hover"
              >
                <span className="text-white">Pedir Orçamento Grátis</span>
              </Link>
              <a
                href={`${WHATSAPP_DA_CLYON}?text=Ol%C3%A1!%20Preciso%20de%20recolha%20de%20m%C3%B3veis.`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-7 text-sm font-semibold text-whatsapp-tinta shadow-lg shadow-emerald-500/25 transition hover:bg-[#1ebe5d]"
              >
                <svg className="h-4 w-4 text-whatsapp-tinta" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                <span className="text-whatsapp-tinta">WhatsApp</span>
              </a>
            </div>

            {/* Stats */}
            <div className="mt-8 flex flex-wrap gap-6 border-t border-slate-200 pt-6">
              {PERFIL_DO_GOOGLE_VERIFICADO ? (
                <div>
                  <div className="text-xl font-bold text-slate-900">{AVALIACOES.google}</div>
                  <div className="text-xs text-slate-500">Avaliações no Google</div>
                </div>
              ) : (
                <div>
                  <div className="text-xl font-bold text-slate-900">{AVALIACOES.notaGoogle} ★</div>
                  <div className="text-xs text-slate-500">Nota no Google</div>
                </div>
              )}
              <div>
                <div className="text-xl font-bold text-slate-900">{PRAZO_DAS_PROPOSTAS.curto}</div>
                <div className="text-xs text-slate-500">Resposta</div>
              </div>
              <div>
                <div className="text-xl font-bold text-slate-900">Grátis</div>
                <div className="text-xs text-slate-500">Orçamento</div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Floating badges - desktop only */}
        <div className="absolute bottom-6 right-6 z-10 hidden flex-col gap-2.5 lg:flex">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-md">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-100">
                <ShieldCheck className="h-4 w-4 text-acao" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Parceiros aprovados</p>
                <p className="text-[10px] text-slate-500">Lisboa e Setúbal</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-md">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100">
                <Zap className="h-4 w-4 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Resposta Rápida</p>
                <p className="text-xs text-tinta-fraca">{PRAZO_DE_RESPOSTA.porExtenso}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* O que recolhemos */}
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Móveis usados, recheios e volumes grandes
            </h2>
            <div className="mt-4 space-y-2">
              {includedItems.map((item) => (
                <div key={item} className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-acao" />
                  <span className="text-sm text-slate-700">{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Pricing table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Exemplos de valores para recolha de móveis
            </h2>
            <p className="mt-2 text-xl font-bold text-acao">{comMaiuscula(MOVEIS_POR_PECA)}</p>
            {/* A página «quanto custa» (17-10-2026). */}
            <p className="mt-1 text-sm">
              <Link href="/precos/recolha-de-monos-e-moveis" className="font-semibold text-acao hover:underline">
                A tabela completa, com IVA e peça a peça
              </Link>
            </p>
            <p className="mt-2 text-sm text-slate-600">
              O orçamento final depende de volume, acessos, andares e necessidade de desmontagem.
            </p>
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-slate-900">Item</th>
                    <th className="px-4 py-3 text-right font-semibold text-slate-900">Preço</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pricingTable.map((row) => (
                    <tr key={row.item}>
                      <td className="px-4 py-3 text-slate-700">{row.item}</td>
                      <td className="px-4 py-3 text-right font-semibold text-acao">{row.price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-sm text-slate-500">{NOTA_DE_PRECO.curta}</p>
          </div>
        </div>
      </section>

      {/* SEO Section: Recolha gratuita vs privada */}
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-acao">
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Recolha gratuita, doação ou recolha privada: qual escolher?
              </h2>
              <p className="mt-3 text-base leading-7 text-slate-600">
                Há três caminhos para móveis usados — a recolha de monos da câmara, a doação e a recolha paga — e servem casos diferentes.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-semibold text-slate-900">Recolha municipal / gratuita</h3>
              <p className="mt-2 text-sm text-slate-600">
                Funciona bem para pedidos simples, agendados com antecedência, em que os móveis estão no exterior e não há urgência. Limitações: horários fixos, sem desmontagem, volume limitado, pode demorar semanas.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-semibold text-slate-900">Doação / reaproveitamento</h3>
              <p className="mt-2 text-sm text-slate-600">
                Ideal se os móveis estão em bom estado e há tempo para contactar instituições ou publicar anúncios. Requer que a peça seja funcional e que o interessado vá buscar.
              </p>
              <Link
                href="/recolha-gratuita-de-moveis-usados"
                className="mt-3 inline-flex text-sm font-semibold text-acao hover:underline"
              >
                Doar móveis usados em Lisboa
              </Link>
            </div>
            <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-5">
              <h3 className="font-semibold text-cyan-800">Recolha paga (CLYON)</h3>
              <p className="mt-2 text-sm text-acao">
                Quando precisa de rapidez, desmontagem, carregamento a partir do interior do imóvel e transporte. Descreva o pedido uma vez e receba propostas de parceiros da sua zona.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-[#F4F8FB] p-5">
            <p className="text-sm font-semibold text-tinta">Quando escolher a CLYON:</p>
            <ul className="mt-2 space-y-1 text-sm text-slate-600">
              <li>• Precisa de recolha de móveis usados nos próximos dias</li>
              <li>• Tem armários, camas ou móveis grandes que precisam de desmontagem</li>
              <li>• Os móveis estão em andares altos ou acessos difíceis</li>
              <li>• Quer libertar o espaço sem gerir múltiplos contactos</li>
              <li>• Precisa de retirar móveis velhos de dentro do imóvel</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Páginas por tipo de móvel */}
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
        <h2 className="mt-2 text-2xl font-bold text-slate-900">
          Recolha por tipo de móvel ou equipamento
        </h2>
        <p className="mt-2 max-w-3xl text-base text-slate-600">
          Além da recolha geral de móveis, temos páginas específicas para cada tipo de item. Escolha o que precisa de recolher.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { href: "/recolha-de-sofas", label: "Recolha de Sofás", desc: "Sofás, chaise longues, cadeirões" },
            { href: "/recolha-de-camas", label: "Recolha de Camas", desc: "Camas, estrados, colchões" },
            { href: "/recolha-de-armarios", label: "Recolha de Armários", desc: "Armários, roupeiros, cómodas" },
            { href: "/recolha-de-eletrodomesticos", label: "Eletrodomésticos", desc: "Frigoríficos, máquinas" },
            // Âncora: era «Gratuita vs Privada» (29-09-2026, ver FurnitureSeoLinks).
            { href: "/recolha-gratuita-de-moveis-usados", label: "Doar móveis usados", desc: "Quem recolhe de graça" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-cyan-200 hover:shadow-sm"
            >
              <h3 className="font-semibold text-slate-900 group-hover:text-acao-hover">
                {item.label}
              </h3>
              <p className="mt-1 text-sm text-slate-500">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Cidades */}
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
        <h2 className="mt-2 text-2xl font-bold text-slate-900">
          Recolha de móveis nas principais zonas
        </h2>
        <p className="mt-2 max-w-3xl text-base text-slate-600">
          Há parceiros em Lisboa, na Grande Lisboa, na Margem Sul e em Setúbal. Escolha a sua zona para ver mais detalhes e pedir orçamento.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {keyCities.map((city) => (
            <Link
              key={city.slug}
              href={`/${getCityServiceSlug("recolha-moveis", city.slug)}`}
              className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-cyan-200 hover:shadow-sm"
            >
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-acao">
                <MapPin className="h-3.5 w-3.5" />
                {city.regionLabel}
              </div>
              <h3 className="mt-2 font-semibold text-slate-900 group-hover:text-acao-hover">
                Recolha de móveis {emTerra(city.name)}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Ver preços e pedir orçamento
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Links internos SEO */}
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
        <FurnitureSeoLinks currentPage="/recolha-de-moveis" />
      </section>

      <GuiasDoServico servico="recolha-moveis" />

      {/* Quem deita fora ou esvazia muitas vezes está a mudar-se (17-10-2026). */}
      <VaiMudarDeCasa />

      {/* FAQs */}
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
        <h2 className="mt-2 text-2xl font-bold text-slate-900">
          Dúvidas sobre recolha de móveis usados
        </h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {faqs.map((faq) => (
            <div key={faq.q} className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-semibold text-slate-900">{faq.q}</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Final */}
      <section className="mx-auto max-w-7xl px-6 pb-20 pt-6 lg:px-8">
        <div className="rounded-2xl bg-[#F4F8FB] p-8 text-center lg:p-12">
          <h2 className="text-2xl font-bold text-tinta lg:text-3xl">
            Precisa de retirar móveis?
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">
            Descreva o pedido com fotos e morada e recebe propostas de parceiros da sua zona {PROPOSTAS_EM_ATE}. Quanto mais informação der, mais certas são as propostas.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={pedirNoSimulador("recolha-moveis")}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-acao px-8 font-semibold text-white transition hover:bg-acao-hover"
            >
              Simular Orçamento
            </Link>
            <a
              href={`tel:${BUSINESS_PHONE}`}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-8 font-semibold text-slate-900 transition hover:bg-slate-100"
            >
              <Phone className="h-4 w-4" />
              <span>Ligar Agora</span>
            </a>
          </div>
        </div>
      </section>

      {/* Schema.org Scripts */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(serviceSchema) }}
      />
      {/* «Tem carrinha?» — a candidatura dos parceiros, antes do rodapé (18-11-2026, d8). */}
      <TrabalheConnosco tipo="recolha" />
    </div>
  );
}
