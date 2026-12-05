import type { Metadata } from "next";
// Com outro nome: esta página já tem uma constante `jsonLd`, que é o objecto.
import { PRAZO_DAS_PROPOSTAS } from "@/lib/prazo-das-propostas";
import { jsonLd as paraScriptJsonLd } from "@/lib/json-ld";
import { og } from "@/lib/open-graph";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Home,
  MessageCircle,
  Phone,
  Recycle,
  Truck,
  Zap,
} from "lucide-react";

import { NOTA_DE_PRECO } from "@/lib/seo-data";
import { comMaiuscula } from "@/lib/precos-publicos";
import { MOVEIS_POR_PECA_COM_OS_ANDARES, MOVEIS_POR_PECA_CURTO } from "@/lib/preco-de-referencia";
import { PRESTADOR } from "@/lib/dados-estruturados";
import { DESMONTAGEM_A_PEDIDO, NO_MESMO_DIA, PROPOSTAS_EM_ATE, PROMESSA_DO_PRAZO } from "@/lib/promessas-publicas";
import { TELEFONE_DA_CLYON_NACIONAL, TEL_DA_CLYON, WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { pedirNoSimulador } from "@/lib/servico-na-ligacao";

// A faixa publicada para recolha de móveis. A página abria numa faixa de
// trinta e poucos euros — abaixo do piso de 40 € que o resto do site anuncia.
// Por peça desde 03-11-2026 (d6): «por peça: pequena 15 €, média 30 €, grande 50 € + IVA».

export const metadata: Metadata = {
  title: "Empresas que Retiram Móveis Velhos em Lisboa",
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  description:
    // Com a recolha mínima (d7, 04-11-2026) a frase do preço cresceu: «e armários» saiu para caber.
    `Quem retira móveis velhos em Lisboa? Sofás e camas, ${MOVEIS_POR_PECA_CURTO}. Propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
  keywords: [
    "empresas que retiram móveis velhos",
    "empresas que retiram móveis velhos Lisboa",
    "empresa recolha de móveis",
    "empresa que leva móveis velhos",
    "quem retira móveis velhos",
    "retirar móveis velhos",
    "retirar móveis velhos Lisboa",
    "retirar móveis velhos Almada",
    "retirar móveis velhos Setúbal",
    "levar móveis velhos",
    "recolha de móveis velhos",
    "despejo de móveis antigos",
    "retirar móveis usados",
    "quem leva móveis velhos",
  ],
  alternates: {
    canonical: "https://clyon.pt/retirar-moveis-velhos",
  },
  openGraph: og({
    title: "Empresas que Retiram Móveis Velhos em Lisboa",
    description:
      `Parceiros retiram sofás, camas, armários, colchões e eletrodomésticos. ${comMaiuscula(MOVEIS_POR_PECA_CURTO)}.`,
    url: "https://clyon.pt/retirar-moveis-velhos",
  }),
};

const faqs = [
  {
    question: "Que móveis velhos podem retirar?",
    answer:
      "Os parceiros retiram praticamente todo o tipo de móvel velho: sofás, camas, colchões, armários, mesas, cadeiras, estantes, secretárias, eletrodomésticos grandes e pequenos, e outros volumes. Se tiver dúvida sobre um item específico, envie foto.",
  },
  {
    question: "Retiram móveis de dentro de casa?",
    answer:
      `Sim. O parceiro entra no imóvel, carrega e transporta — não precisa de colocar os móveis no exterior. ${DESMONTAGEM_A_PEDIDO}`,
  },
  {
    question: "Quanto custa retirar móveis velhos?",
    answer:
      `O valor depende do volume, tipo de móveis, acessos (escadas, elevador, rua) e necessidade de desmontagem. A recolha de móveis conta-se ${MOVEIS_POR_PECA_COM_OS_ANDARES}: um sofá ou uma cama de casal é uma peça grande. Envie fotos para orçamento exato. ${NOTA_DE_PRECO.curta}`,
  },
  {
    question: "Retiram no mesmo dia?",
    answer:
      NO_MESMO_DIA,
  },
  {
    question: "Qual é o destino dos móveis velhos?",
    answer:
      "O parceiro leva-os para destino licenciado — ecocentro ou operador de resíduos, conforme o material. Se ainda estiverem em bom estado e os quiser doar, a página «Doar móveis usados em Lisboa» diz quem os recebe.",
  },
];

const whenToHire = [
  "Renovação de casa com mobília antiga para retirar",
  "Mudança com móveis que não vão para a nova casa",
  "Herança com recheio para esvaziar",
  "Móveis partidos, danificados ou com pragas",
  "Fim de arrendamento com imóvel para entregar vazio",
  "Compra de móveis novos com antigos para sair",
];

const howItWorks = [
  {
    step: "01",
    title: "Envie o pedido",
    description: "Fotografe os móveis, indique a morada, andar e acessos disponíveis.",
  },
  {
    step: "02",
    title: "Receba propostas",
    description: `Parceiros da zona respondem ${PROPOSTAS_EM_ATE}, com o valor fechado.`,
  },
  {
    step: "03",
    title: "Retirada no local",
    description: "O parceiro escolhido chega, desmonta se o pedir, carrega e transporta.",
  },
];

const furnitureTypes = [
  "Sofás e cadeirões velhos",
  "Camas, estrados e colchões",
  "Armários e roupeiros antigos",
  "Mesas e cadeiras",
  "Estantes e secretárias",
  "Frigoríficos e máquinas",
  "Móveis de escritório",
  "Recheios completos",
];

const internalLinks = [
  { href: "/recolha-de-moveis", label: "Recolha de Móveis", desc: "Página principal" },
  { href: "/recolha-de-sofas", label: "Recolha de Sofás", desc: "Sofás e cadeirões" },
  { href: "/recolha-de-camas", label: "Recolha de Camas", desc: "Camas e colchões" },
  { href: "/recolha-de-armarios", label: "Recolha de Armários", desc: "Armários e roupeiros" },
  { href: "/recolha-de-eletrodomesticos", label: "Eletrodomésticos", desc: "Máquinas e frigoríficos" },
  // Âncora: era «Gratuita vs Privada» (29-09-2026, ver FurnitureSeoLinks).
  { href: "/recolha-gratuita-de-moveis-usados", label: "Doar móveis usados", desc: "Quem recolhe de graça" },
];

export default function RetirarMoveisVelhosPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: "Retirar Móveis Velhos",
        description:
          "Serviço de retirada de móveis velhos em Lisboa, Margem Sul e Setúbal com carregamento e transporte, e desmontagem a pedido.",
        // O prestador é o LocalBusiness do layout, por @id — e não uma cópia
        // sem morada (ou com uma morada inventada) em cada página (29-09-2026).
        provider: PRESTADOR,
        areaServed: ["Lisboa", "Margem Sul", "Setúbal"],
        serviceType: "Retirada de Móveis Velhos",
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: "https://clyon.pt" },
          { "@type": "ListItem", position: 2, name: "Recolha de Móveis", item: "https://clyon.pt/recolha-de-moveis" },
          { "@type": "ListItem", position: 3, name: "Retirar Móveis Velhos", item: "https://clyon.pt/retirar-moveis-velhos" },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: paraScriptJsonLd(jsonLd) }}
      />

      <main className="min-h-screen bg-white">
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-6 py-12 lg:px-8 lg:py-16">
          <div className="flex items-center gap-2 text-sm font-medium text-acao">
            <Recycle className="h-4 w-4" />
            Carregamento porta a porta, desmontagem a pedido
          </div>

          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 md:text-5xl">
            Retirar móveis velhos em Lisboa, Margem Sul e Setúbal
          </h1>

          <p className="mt-6 max-w-3xl text-lg text-slate-600">
            Precisa de retirar móveis velhos? Pela CLYON, um parceiro da sua zona faz a
            retirada completa: entra no imóvel, carrega e transporta para destino licenciado — e desmonta,
            se o pedir. Sem precisar de colocar nada no exterior.
          </p>

          {/* CTAs acima da dobra */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href={pedirNoSimulador("recolha-moveis")}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-acao px-6 text-[0.9375rem] font-semibold text-white transition hover:bg-acao-hover"
            >
              <Zap className="h-4 w-4" />
              Simular Orçamento
            </Link>
            <a
              href={TEL_DA_CLYON}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-6 text-[0.9375rem] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Phone className="h-4 w-4" />
              {TELEFONE_DA_CLYON_NACIONAL}
            </a>
            <a
              href={`${WHATSAPP_DA_CLYON}?text=Ol%C3%A1!%20Preciso%20de%20retirar%20m%C3%B3veis%20velhos.`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-6 text-[0.9375rem] font-semibold text-white transition hover:bg-emerald-600"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          </div>
        </section>

        {/* Quando contratar */}
        <section className="bg-slate-50 py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Quando contratar retirada de móveis velhos
            </h2>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {whenToHire.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-acao" />
                  <span className="text-slate-700">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            Como funciona a retirada de móveis velhos
          </h2>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {howItWorks.map((step) => (
              <div key={step.step} className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-100 text-sm font-bold text-acao">
                  {step.step}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-slate-600">{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* O que retiramos */}
        <section className="bg-slate-50 py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Que móveis velhos se retiram
            </h2>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {furnitureTypes.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3"
                >
                  <Truck className="h-4 w-4 text-acao" />
                  <span className="text-slate-700">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Diferencial */}
        <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            Vantagens da retirada profissional
          </h2>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Home, title: "Retirada de dentro de casa", desc: "Não precisa de colocar nada no exterior" },
              { icon: Truck, title: "Desmontagem a pedido", desc: "Indique-a no pedido para vir incluída na proposta" },
              { icon: Recycle, title: "Destino responsável", desc: "Reaproveitamento ou reciclagem adequada" },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-5">
                <item.icon className="h-6 w-6 text-acao" />
                <h3 className="mt-3 font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="bg-slate-50 py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Dúvidas sobre retirar móveis velhos
            </h2>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {faqs.map((faq) => (
                <div key={faq.question} className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="font-semibold text-slate-900">{faq.question}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Links internos */}
        <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            Outros serviços de recolha
          </h2>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {internalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-cyan-200 hover:shadow-sm"
              >
                <div>
                  <h3 className="font-semibold text-slate-900 group-hover:text-acao-hover">
                    {link.label}
                  </h3>
                  <p className="text-sm text-slate-500">{link.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-tinta-fraca group-hover:text-acao-hover" />
              </Link>
            ))}
          </div>

          <div className="mt-6">
            <Link
              href={pedirNoSimulador("recolha-moveis")}
              className="inline-flex items-center gap-2 text-sm font-medium text-acao hover:text-cyan-800"
            >
              Simular orçamento agora
            </Link>
          </div>
        </section>

        {/* CTA final */}
        <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
          <div className="rounded-2xl bg-acao px-8 py-10 text-center text-white">
            <h2 className="text-2xl font-bold">Precisa de retirar móveis velhos?</h2>
            <p className="mt-2 text-cyan-100">
              Envie fotos e morada, sem compromisso. {PROMESSA_DO_PRAZO}
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <a
                href={TEL_DA_CLYON}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 font-semibold text-acao transition hover:bg-cyan-50"
              >
                <Phone className="h-4 w-4" />
                Ligar Agora
              </a>
              <a
                href={`${WHATSAPP_DA_CLYON}?text=Ol%C3%A1!%20Preciso%20de%20retirar%20m%C3%B3veis%20velhos.`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-6 font-semibold text-white transition hover:bg-emerald-600"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
