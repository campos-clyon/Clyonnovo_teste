import type { Metadata } from "next";
import { PRAZO_DAS_PROPOSTAS } from "@/lib/prazo-das-propostas";
import { jsonLd } from "@/lib/json-ld";
import { desdeSemEComIva } from "@/lib/preco-de-referencia";
import GuiasDoServico from "@/components/GuiasDoServico";
import CidadesDoServico from "@/components/CidadesDoServico";
import { og } from "@/lib/open-graph";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Phone,
  Recycle,
  Truck,
} from "lucide-react";

import CTABlock from "@/components/CTABlock";
import FAQSection from "@/components/service/FAQSection";
import VaiMudarDeCasa from "@/components/mudancas/VaiMudarDeCasa";
import {
  BUSINESS_NAME,
  BUSINESS_PHONE,
  CITIES,
  SITE_URL,
  NOTA_DE_PRECO,
} from "@/lib/seo-data";
import { PRECOS } from "@/lib/precos-publicos";
import { PRESTADOR, caminhoDaPagina } from "@/lib/dados-estruturados";
import { NO_MESMO_DIA, O_DIA_DO_TRABALHO, O_DIA_DO_TRABALHO_NO_INICIO, PROPOSTAS_EM_ATE, PROMESSA_DO_PRAZO } from "@/lib/promessas-publicas";
import { pedirNoSimulador } from "@/lib/servico-na-ligacao";
import TestemunhoDeUmaCliente from "@/components/TestemunhoDeUmaCliente";
import TrabalheConnosco from "@/components/TrabalheConnosco";

/*
 * Esta página tinha quatro preços diferentes para o mesmo serviço.
 *
 * "desde 50€" nos metadados, "começa nos 60€" numa FAQ, 60 nos dados
 * estruturados e 60€ no herói — quatro números escritos à mão em quatro
 * sítios, e nenhum deles o que se pratica. Agora há uma leitura só, de
 * src/lib/precos-publicos.ts.
 */
const PRECO_MONOS = PRECOS.recolha_monos;

export const metadata: Metadata = {
  /*
   * SEM «EM LISBOA» — 29-09-2026. Este título era IGUAL ao de
   * /recolha-monos-lisboa, palavra por palavra, e o Google não indexa duas
   * páginas com o mesmo título para a mesma pesquisa: escolhe uma e a outra
   * perde. A de Lisboa é a que responde a «monos em Lisboa»; este hub é o
   * das três regiões, e o título passa a dizê-lo.
   *
   * «EMPRESA DE» — 17-10-2026. A pesquisa de monos é quase toda de quem quer
   * a recolha gratuita: em «recolha de monos lisboa» 6 dos 8 primeiros são
   * juntas e a Câmara. Quem quer pagar escreve «empresa de recolha de monos»
   * — e aí não aparecíamos, com a tsclean.pt e a Junk Service à frente. A
   * Margem Sul é distrito de Setúbal; sai do título para caber nos 60.
   *
   * «PROFISSIONAIS» — 27-10-2026 (d12). «Empresa de recolha» punha a CLYON
   * a fazer o trabalho; quem o faz é o profissional escolhido. O título diz
   * quem vai, e quem paga continua a encontrar a página por «recolha de
   * monos» e pela descrição com o preço.
   */
  title: "Recolha de Monos — Parceiros em Lisboa e Setúbal",
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  description:
    `Recolha de monos em Lisboa, Margem Sul e Setúbal, sem esperar pela câmara: ${desdeSemEComIva(PRECO_MONOS.minimo!)}. Propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
  keywords: [
    "recolha de monos",
    "recolha de monos Lisboa",
    "recolha de volumosos",
    "recolha de objetos volumosos",
    "recolha de monos Amadora",
    "recolha de monos Almada",
    "recolha municipal de monos",
    "recolha de volumosos Lisboa",
    "levar monos",
    "remoção de volumosos",
  ],
  alternates: { canonical: `${SITE_URL}/recolha-de-monos` },
  openGraph: og({
    title: "Recolha de Monos — Parceiros em Lisboa e Setúbal",
    description:
      `Monos e volumes grandes em Lisboa e Setúbal, sem esperar pela recolha municipal: ${desdeSemEComIva(PRECO_MONOS.minimo!)}. Propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
    url: `${SITE_URL}/recolha-de-monos`,
  }),
};

const keyCities = ["lisboa", "almada", "seixal", "setubal", "sintra", "cascais", "oeiras", "amadora"]
  .map((slug) => CITIES.find((city) => city.slug === slug))
  .filter((city): city is (typeof CITIES)[number] => Boolean(city));

const faqs = [
  {
    question: "O que são monos?",
    answer: "Monos são objetos volumosos que já não têm utilidade: móveis velhos, colchões usados, eletrodomésticos avariados, bicicletas partidas, estantes, cadeiras e outros volumes grandes que ocupam espaço em casa ou garagem.",
  },
  {
    question: "Quanto custa a recolha de monos?",
    answer: `A recolha de monos custa ${desdeSemEComIva(PRECO_MONOS.minimo!)} — a recolha mínima —, e sobe com a quantidade, o tipo de materiais e o acesso. São valores orientativos: envie fotos para um orçamento preciso e rápido.`,
  },
  {
    question: "Recolhem monos em apartamentos sem elevador?",
    answer: "Sim, o parceiro faz o carregamento mesmo em andares altos ou com acessos difíceis. O transporte está incluído no serviço.",
  },
  {
    question: "Fazem recolha de monos no mesmo dia?",
    answer: NO_MESMO_DIA,
  },
  {
    question: "Que tipo de monos não recolhem?",
    answer: "Materiais perigosos, produtos químicos, amianto, resíduos hospitalares e lixo doméstico comum não entram. Para estes casos, contacte os serviços municipais.",
  },
];

const includedItems = [
  "Móveis velhos e danificados",
  "Colchões e bases de cama",
  "Eletrodomésticos avariados",
  "Estantes, prateleiras e armários",
  "Bicicletas, carrinhos e trotinetes",
  "Objetos de jardim e varandas",
  "Malas, caixas e arcas",
  "Cadeiras, sofás rasgados e puffs",
];

const differentiators = [
  `Propostas ${PROPOSTAS_EM_ATE}; ${O_DIA_DO_TRABALHO}`,
  "Carregamento direto pelo parceiro",
  "Sem necessidade de descer os objetos à rua",
  "Vai para reciclagem sempre que der",
  "Acessos difíceis indicados no pedido entram na proposta",
  "Cobertura em Lisboa, Margem Sul e Setúbal",
];

// O caminho que os outros hubs já tinham (15-10-2026, pente fino).
const breadcrumbSchema = caminhoDaPagina([
  ["Serviços", "/servicos"],
  ["Recolha de Monos", "/recolha-de-monos"],
]);

const serviceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Recolha de Monos",
  description: "Serviço de recolha de monos e volumes grandes em Lisboa, Margem Sul e Setúbal.",
  // O prestador é o LocalBusiness do layout, por @id — e não uma cópia
  // sem morada (ou com uma morada inventada) em cada página (29-09-2026).
  provider: PRESTADOR,
  areaServed: keyCities.map((city) => ({ "@type": "City", name: city.name })),
  /*
   * O que se declara ao Google é o mesmo «desde» que a página mostra (d63: sem tecto).
   *
   * Declarava 60 — um número que não está na tabela nem na página. Um preço
   * declarado que a página não mostra é a divergência que o Google penaliza.
   */
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "EUR",
    lowPrice: PRECO_MONOS.minimo!,
  },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

export const revalidate = 86400;

export default function RecolhaMonosPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="sob-o-menu relative overflow-hidden bg-gradient-to-br from-violet-50 via-violet-50/50 to-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(139,92,246,0.15),_transparent_36%),radial-gradient(circle_at_bottom_right,_rgba(124,58,237,0.10),_transparent_32%)]" />
        <div className="relative mx-auto max-w-7xl px-6 py-16 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[1fr_0.92fr] lg:items-center">
            <div className="max-w-3xl">
              <h1 className="mt-5 max-w-[18ch] text-4xl font-bold tracking-tight text-slate-950 md:text-5xl lg:text-6xl">
                Recolha de Monos em Lisboa e Setúbal
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
                Livre-se de objetos volumosos que já não usa. Os parceiros recolhem móveis velhos, colchões, 
                eletrodomésticos avariados e outros monos com carregamento direto.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={pedirNoSimulador("recolha-monos")}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 text-base font-semibold text-white shadow-lg shadow-violet-600/25 transition-all hover:-translate-y-0.5 hover:bg-violet-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Pedir Orçamento Grátis
                </Link>
                <a
                  href={`tel:${BUSINESS_PHONE}`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-base font-semibold text-slate-900 transition-all hover:bg-slate-50"
                >
                  <Phone className="h-4 w-4" />
                  <span>Ligar Agora</span>
                </a>
              </div>
              <p className="mt-4 text-sm text-slate-500">
                {/* O número com o IVA ao lado (31-10-2026): ia nu, por cima de «Valores orientativos, sem IVA». */}
                Preços{" "}
                <span className="font-semibold text-violet-600">
                  {desdeSemEComIva(PRECO_MONOS.minimo!)}
                </span>{" "}
                conforme a quantidade
              </p>
              <p className="mt-1 text-xs text-slate-400">{NOTA_DE_PRECO.curta}</p>
              {/* A página «quanto custa» (17-10-2026). */}
              <p className="mt-2 text-sm">
                <Link href="/precos/recolha-de-monos-e-moveis" className="font-semibold text-violet-700 hover:underline">
                  Quanto custa recolher monos: a tabela completa, com IVA
                </Link>
              </p>
            </div>

            <div className="overflow-hidden rounded-3xl border border-violet-100 bg-white p-6 shadow-xl">
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-violet-100 bg-violet-50/80 p-4">
                  <p className="text-sm font-semibold text-slate-950">Propostas em menos de</p>
                  <p className="mt-2 text-2xl font-bold text-violet-600">{PRAZO_DAS_PROPOSTAS.porExtenso}</p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white p-4">
                  <p className="text-sm font-semibold text-slate-950">Carregamento</p>
                  <p className="mt-2 text-sm leading-7 text-slate-600">Incluído no serviço</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* O comentário de uma cliente (d169, 30-11-2026), perto do pedido. */}
      <section className="mx-auto max-w-7xl px-6 pt-10 lg:px-8">
        <TestemunhoDeUmaCliente />
      </section>

      {/* Benefícios */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: Clock3, title: `Propostas ${PROPOSTAS_EM_ATE}`, desc: `${O_DIA_DO_TRABALHO_NO_INICIO}.` },
            { icon: Truck, title: "Carregamento incluído", desc: "O parceiro carrega os monos — não precisa de os descer à rua." },
            { icon: Recycle, title: "Destino responsável", desc: "Vai para reciclagem sempre que der." },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-violet-100 bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-xl font-bold text-slate-950">{item.title}</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* O que recolhemos + Diferenciadores */}
      <section className="mx-auto max-w-7xl px-6 pb-16 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-violet-100 bg-white p-7 shadow-sm">
            <h2 className="mt-3 text-2xl font-bold text-slate-950">Tipos de monos</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {includedItems.map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-xl border border-violet-100 bg-violet-50/70 p-4 text-sm text-slate-700">
                  <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-violet-500" />
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-[#F4F8FB] p-7">
            <h2 className="mt-3 text-2xl font-bold text-tinta">Serviço completo de monos</h2>
            <div className="mt-6 space-y-3">
              {differentiators.map((item) => (
                <div key={item} className="rounded-xl border border-[#E2EEF3] bg-white px-4 py-3 text-sm font-medium text-slate-700">
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/*
        Zonas de cobertura — eram os nomes das terras em texto, sem ligação
        nenhuma: o hub de monos não levava a nenhuma das 26 páginas de monos
        (14-10-2026, auditoria de SEO).
      */}
      <div className="bg-slate-50">
        <CidadesDoServico
          servico="recolha-monos"
          nome="Recolha de monos"
          titulo="Recolha de monos por zona"
          descricao="Há parceiros em Lisboa, na Margem Sul e em Setúbal. Escolha a sua terra."
        />
      </div>

      <GuiasDoServico servico="recolha-monos" />

      {/* Quem deita fora ou esvazia muitas vezes está a mudar-se (17-10-2026). */}
      <VaiMudarDeCasa />

      {/* FAQ */}
      <section className="bg-white">
        <FAQSection title="Perguntas sobre Recolha de Monos" faqs={faqs} includeSchema={false} />
      </section>

      {/* CTA Final */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <CTABlock
            variant="centered"
            title="Precisa de recolher monos?"
            primaryHref="/simulador?servico=recolha_monos"
            description={`Envie fotos e morada. ${PROMESSA_DO_PRAZO}`}
            whatsappMessage="Olá! Preciso de recolha de monos. Podem dar-me um orçamento?"
          />
        </div>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(serviceSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      {/* «Tem carrinha?» — a candidatura dos parceiros, antes do rodapé (18-11-2026, d8). */}
      <TrabalheConnosco tipo="recolha" />
    </div>
  );
}
