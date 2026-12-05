import type { Metadata } from "next";
import { PRAZO_DAS_PROPOSTAS } from "@/lib/prazo-das-propostas";
import { jsonLd } from "@/lib/json-ld";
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
  Refrigerator,
  Truck,
  Users,
} from "lucide-react";

import FurnitureSeoLinks from "@/components/FurnitureSeoLinks";
import {
  BUSINESS_NAME,
  BUSINESS_PHONE,
  SITE_URL,
  NOTA_DE_PRECO,
  NOTAS_EM_LINHA,
} from "@/lib/seo-data";
import {
  DESMONTAGEM_A_PEDIDO,
  NO_MESMO_DIA,
  PROPOSTAS_EM_ATE,
  PROMESSA_DO_PRAZO,
  O_DIA_DO_TRABALHO_NO_INICIO,
} from "@/lib/promessas-publicas";
import { PRECOS } from "@/lib/precos-publicos";
import { MOVEIS_POR_PECA_COM_OS_ANDARES } from "@/lib/preco-de-referencia";
import { PRESTADOR, validadeDoPreco } from "@/lib/dados-estruturados";
import { WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { pedirNoSimulador } from "@/lib/servico-na-ligacao";
import TrabalheConnosco from "@/components/TrabalheConnosco";

/*
 * A recolha de eletrodomésticos é recolha de móveis: mesma faixa, mesma fonte.
 *
 * Esta página não mostrava preço nenhum e mesmo assim declarava um ao Google
 * (35 €) — um número que não existe na tabela. Agora o preço está visível
 * na página e é o mesmo que o schema declara, lido de
 * src/lib/precos-publicos.ts.
 */
const PRECO_MOVEIS = PRECOS.recolha_moveis;

export const metadata: Metadata = {
  title: "Recolha de Eletrodomésticos em Lisboa e Margem Sul",
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  // 22-10-2026: 657 impressões e CTR 2,1 % em 28 dias, com «gratuita» e
  // «retoma» entre as consultas — a description não tinha preço nem dizia
  // porque pagar. Passa a dizer as duas coisas.
  description:
    `Recolha de frigoríficos, máquinas de lavar e fogões em Lisboa, Margem Sul e Setúbal, sem comprar um novo. Desde ${PRECO_MOVEIS.minimo} € + IVA, propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
  keywords: [
    "recolha de eletrodomésticos usados",
    "recolha de eletrodomésticos",
    "recolha de frigorífico",
    "recolha de máquina de lavar",
    "retirar eletrodoméstico velho",
    "levar frigorífico usado",
    "remoção de eletrodomésticos",
    "recolha de fogão",
  ],
  alternates: {
    canonical: `${SITE_URL}/recolha-de-eletrodomesticos`,
  },
  openGraph: og({
    title: "Recolha de Eletrodomésticos Usados em Lisboa, Margem Sul e Setúbal",
    description:
      "Recolha de eletrodomésticos usados com carregamento porta a porta e destino licenciado.",
    url: `${SITE_URL}/recolha-de-eletrodomesticos`,
  }),
};

const areaServedCities = [
  "Lisboa", "Amadora", "Sintra", "Oeiras", "Cascais", "Almada", "Seixal", "Barreiro", "Setúbal",
];

const benefits = [
  { icon: Clock3, title: `Propostas ${PROPOSTAS_EM_ATE}`, desc: O_DIA_DO_TRABALHO_NO_INICIO },
  { icon: Users, title: "Carregamento completo", desc: "O parceiro retira o eletrodoméstico do interior do imóvel" },
  { icon: Truck, title: "Transporte incluído", desc: "O parceiro leva-o ao destino adequado" },
  { icon: Recycle, title: "Destino responsável", desc: "Vai para reciclagem ou reutilização" },
];

const includedItems = [
  "Frigoríficos e combinados",
  "Máquinas de lavar roupa e loiça",
  "Máquinas de secar",
  "Fogões e placas de cozinha",
  "Fornos e micro-ondas",
  "Ar condicionado e aquecedores",
];

const pricingFactors = [
  "Tipo e tamanho do eletrodoméstico",
  "Peso do equipamento",
  "Tipo de acesso (escadas, elevador)",
  "Andar do imóvel",
  "Número de equipamentos",
  "Distância e localização",
];

const faqs = [
  {
    q: "Quanto custa a recolha de um eletrodoméstico?",
    a: `A recolha conta-se ${MOVEIS_POR_PECA_COM_OS_ANDARES}. O valor certo vem na proposta, consoante o tipo, o peso, os acessos e a localização. A forma mais rápida de o fechar é enviar fotos do equipamento e a morada para receber propostas ${PROPOSTAS_EM_ATE}.`,
  },
  {
    q: "Recolhem frigoríficos e máquinas de lavar?",
    a: "Sim. Os parceiros recolhem frigoríficos, máquinas de lavar roupa, máquinas de lavar loiça, máquinas de secar e qualquer eletrodoméstico de grande porte.",
  },
  {
    q: "Recolhem eletrodomésticos no mesmo dia?",
    a: NO_MESMO_DIA,
  },
  {
    q: "O parceiro retira o eletrodoméstico de dentro de casa?",
    a: "Sim. O parceiro retira o eletrodoméstico do interior do imóvel, incluindo apartamentos sem elevador ou com escadas estreitas. É carregamento porta a porta.",
  },
  {
    q: "Qual o destino dos eletrodomésticos recolhidos?",
    a: "Os eletrodomésticos recolhidos são encaminhados para reciclagem ou reutilização, conforme o estado e tipo de equipamento. Os resíduos elétricos e eletrónicos têm circuitos próprios de tratamento, e é para lá que devem ir.",
  },
  {
    q: "Recolhem pequenos eletrodomésticos também?",
    a: "Os pedidos são sobretudo de grandes eletrodomésticos. Pequenos equipamentos podem ir no mesmo pedido, junto com uma recolha maior de móveis ou eletrodomésticos.",
  },
];

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: BUSINESS_NAME, item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Serviços", item: `${SITE_URL}/servicos` },
    { "@type": "ListItem", position: 3, name: "Recolha de Móveis", item: `${SITE_URL}/recolha-de-moveis` },
    { "@type": "ListItem", position: 4, name: "Recolha de Eletrodomésticos", item: `${SITE_URL}/recolha-de-eletrodomesticos` },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.q,
    acceptedAnswer: { "@type": "Answer", text: faq.a },
  })),
};

const serviceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Recolha de Eletrodomésticos Usados",
  serviceType: "Recolha de eletrodomésticos usados",
  url: `${SITE_URL}/recolha-de-eletrodomesticos`,
  description: "Serviço de recolha de eletrodomésticos usados com carregamento porta a porta e destino licenciado em Lisboa, Margem Sul e Setúbal.",
  // O prestador é o LocalBusiness do layout, por @id — e não uma cópia
  // sem morada (ou com uma morada inventada) em cada página (29-09-2026).
  provider: PRESTADOR,
  areaServed: areaServedCities.map((city) => ({ "@type": "City", name: city })),
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "EUR",
    lowPrice: PRECO_MOVEIS.minimo,
    highPrice: PRECO_MOVEIS.maximo,
    // Calculado: a data escrita à mão caducava a 31-12-2026 (29-09-2026).
    priceValidUntil: validadeDoPreco(),
    availability: "https://schema.org/InStock",
  },
};

export const revalidate = 86400;

export default function RecolhaDeEletrodomesticosPage() {
  return (
    <div className="min-h-screen bg-slate-50">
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

      {/* Hero Section */}
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-6 pb-16 pt-16 lg:px-8 lg:pb-20 lg:pt-20">

          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                Recolha de eletrodomésticos usados em Lisboa, Margem Sul e Setúbal
              </h1>
              <p className="mt-6 text-lg leading-8 text-slate-600">
                Precisa de retirar um frigorífico velho, uma máquina de lavar ou um fogão? Pela CLYON, parceiros da sua zona fazem a <strong>recolha de eletrodomésticos usados</strong> com carregamento do interior do imóvel, transporte e destino licenciado. Pode pedir em <strong>Lisboa, Amadora, Sintra, Oeiras, Cascais, Almada, Seixal, Barreiro e Setúbal</strong>.
              </p>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Eletrodomésticos grandes são pesados e difíceis de transportar. Além disso, exigem destino licenciado por serem resíduos elétricos e eletrónicos. O parceiro escolhido retira-os do imóvel, carrega, transporta e leva-os para esse destino.
              </p>

              {/* CTA Buttons */}
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={pedirNoSimulador("recolha-moveis")}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-acao px-6 text-base font-semibold text-white shadow-sm transition hover:bg-acao-hover"
                >
                  Simular orçamento
                </Link>
                <a
                  href={`tel:${BUSINESS_PHONE}`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Phone className="h-4 w-4" />
                  Ligar agora
                </a>
                <a
                  href={`${WHATSAPP_DA_CLYON}?text=Ol%C3%A1!%20Preciso%20de%20recolha%20de%20eletrodom%C3%A9stico.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 text-base font-semibold text-white transition hover:bg-emerald-600"
                >
                  WhatsApp
                </a>
              </div>

              {/* Trust indicators */}
              <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-acao" />
                  {NOTAS_EM_LINHA}
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-acao" />
                  Lisboa, Margem Sul, Setúbal
                </div>
              </div>
            </div>

            {/* Benefits card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-100">
                  <Refrigerator className="h-6 w-6 text-acao" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Recolha de Eletrodomésticos</p>
                  <p className="text-sm text-slate-500">Carregamento e destino responsável</p>
                </div>
              </div>
              <div className="mt-6 space-y-4">
                {benefits.map((benefit) => (
                  <div key={benefit.title} className="flex gap-3">
                    <benefit.icon className="mt-0.5 h-5 w-5 shrink-0 text-acao" />
                    <div>
                      <p className="font-medium text-slate-900">{benefit.title}</p>
                      <p className="text-sm text-slate-600">{benefit.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-200" />
      </section>

      {/* O que recolhemos */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Que eletrodomésticos se recolhem?
          </h2>
          <p className="mt-4 max-w-3xl text-base text-slate-600">
            Os parceiros recolhem eletrodomésticos de grande porte, incluindo frigoríficos, máquinas de lavar, fogões e outros equipamentos pesados. Se precisa de libertar espaço, o parceiro trata de tudo.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {includedItems.map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-acao" />
                <span className="text-sm font-medium text-slate-700">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section className="bg-slate-50 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Como funciona a recolha de eletrodomésticos
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: "01", title: "Envie fotos ou uma descrição", desc: "Envie fotos do eletrodoméstico, a morada e indique o andar e os acessos." },
              { step: "02", title: "Receba propostas", desc: `Parceiros da zona respondem ${PROPOSTAS_EM_ATE}, cada um com o valor fechado.` },
              { step: "03", title: "Escolha e combine", desc: "Aceite a proposta que preferir e combine o dia e a hora com o parceiro." },
              { step: "04", title: "Recolha no local", desc: "O parceiro entra no imóvel, carrega, transporta e leva para destino licenciado." },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-slate-200 bg-white p-5">
                <span className="text-sm font-bold text-acao">{item.step}</span>
                <h3 className="mt-2 font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quanto custa */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Quanto custa a recolha de eletrodomésticos?
          </h2>
          <p className="mt-4 max-w-3xl text-base text-slate-600">
            A recolha conta-se {MOVEIS_POR_PECA_COM_OS_ANDARES}. O valor depende de vários fatores, e a melhor forma de o saber ao certo é pedir um orçamento com fotos e morada.
          </p>
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-6">
            <p className="font-semibold text-slate-900">Fatores que influenciam o preço:</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {pricingFactors.map((factor) => (
                <li key={factor} className="flex items-center gap-2 text-sm text-slate-700">
                  <CheckCircle2 className="h-4 w-4 text-acao" />
                  {factor}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <Link
                href={pedirNoSimulador("recolha-moveis")}
                className="inline-flex items-center gap-2 text-base font-semibold text-acao hover:text-acao-hover"
              >
                Simular orçamento para recolha de eletrodoméstico
              </Link>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-500">{NOTA_DE_PRECO.curta}</p>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-slate-50 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Perguntas frequentes sobre recolha de eletrodomésticos
          </h2>
          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            {faqs.map((faq) => (
              <div key={faq.q} className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="font-semibold text-slate-900">{faq.q}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Internal Links */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <FurnitureSeoLinks currentPage="/recolha-de-eletrodomesticos" variant="grid" />
        </div>
      </section>

      {/* CTA Final */}
      <section className="bg-acao py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-6 text-center lg:px-8">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Precisa de recolha de eletrodoméstico?
          </h2>
          <p className="mt-4 text-lg text-cyan-100">
            Envie fotos e morada. {PROMESSA_DO_PRAZO}
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={pedirNoSimulador("recolha-moveis")}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-base font-semibold text-acao transition hover:bg-cyan-50"
            >
              Simular orçamento
            </Link>
            <a
              href={`tel:${BUSINESS_PHONE}`}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-base font-semibold transition hover:bg-slate-100"
              style={{ color: '#0f172a' }}
            >
              <Phone className="h-4 w-4" />
              <span>Ligar Agora</span>
            </a>
            <a
              href={`${WHATSAPP_DA_CLYON}?text=Ol%C3%A1!%20Preciso%20de%20recolha%20de%20eletrodom%C3%A9stico.`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 text-base font-semibold text-white transition hover:bg-emerald-600"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </section>
      {/* «Tem carrinha?» — a candidatura dos parceiros, antes do rodapé (18-11-2026, d8). */}
      <TrabalheConnosco tipo="recolha" />
    </div>
  );
}
