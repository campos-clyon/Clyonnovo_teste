import { PRAZO_DAS_PROPOSTAS } from "@/lib/prazo-das-propostas";
import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import GuiasDoServico from "@/components/GuiasDoServico";
import { emTerra } from "@/lib/preposicao-da-terra";
import { og } from "@/lib/open-graph";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Package,
  Phone,
  Shield,
} from "lucide-react";

import CTABlock from "@/components/CTABlock";
import FAQSection from "@/components/service/FAQSection";
import { getCitiesByRegion } from "@/lib/city-content";
import {
  BUSINESS_NAME,
  BUSINESS_PHONE,
  SITE_URL,
  getCityServiceSlug } from "@/lib/seo-data";
import { CIDADES_MUDANCAS } from "@/lib/mudancas-cidades";
import { caminhoDoServicoNaCidade } from "@/lib/caminho-da-cidade";
import { PEDIR_MUDANCA, TIPOS_DE_MUDANCA } from "@/lib/tipos-de-mudanca";
import { PRESTADOR } from "@/lib/dados-estruturados";
import {
  ACRESCIMO_POR_URGENCIA,
  AO_FIM_DE_SEMANA,
  PROPOSTAS_EM_ATE,
} from "@/lib/promessas-publicas";
import TabelaDasMudancas from "@/components/mudancas/TabelaDasMudancas";
import CalculadoraDaMudanca from "@/components/mudancas/CalculadoraDaMudanca";
import { EXTRAS_DA_MUDANCA, HORAS_COM_TRES_PESSOAS, MINIMO_DE_HORAS, intervaloDeHorasCurto, intervaloDeHorasEmTexto } from "@/lib/tabela-das-mudancas";
import { IMAGEM_DE_PARTILHA } from "@/lib/open-graph";
import {
  ofertaDaMudanca,
  precoDaMudancaNaCabeca,
  precoDaMudancaNaDescricao,
  precoDaMudancaPorExtenso,
  exemploDaLista,
  exemploDaListaEmTexto,
  oQueOExemploLeva,
  HORAS_DA_MUDANCA_NUMA_FRASE,
  type PrecoPublicoDasMudancas,
} from "@/lib/preco-publico-das-mudancas";
import { precoPublicoDasMudancas } from "@/lib/ler-preco-publico-das-mudancas";
import { cabeNoGoogle } from "@/lib/titulos-seo";
import { descricaoQueCabe } from "@/lib/descricoes-seo";
import { O_PRECO_DA_MUDANCA_COMBINA_SE } from "@/lib/modelo-da-mudanca";
import TrabalheConnosco from "@/components/TrabalheConnosco";

/*
 * O PREÇO À HORA NO GOOGLE (14-10-2026). O título dizia «Sem Stress» e a
 * descrição não tinha número: quem procurava «mudanças lisboa preço» não via
 * a tabela que a página publica desde 13-10. O dono manteve-a (o preço por hora
 * vem de `tabela-das-mudancas.ts`), e vai com a equipa ao lado. A descrição
 * fica até 155 caracteres, o essencial primeiro (ver descricoes-seo.ts).
 *
 * AO PREÇO DE CADA PARCEIRO — 11-11-2026: o título e a descrição dizem o
 * preço público (o «desde» dos parceiros da lista, ou a referência), lido de
 * hora a hora (`preco-publico-das-mudancas.ts`).
 */
export const revalidate = 3600;

/*
 * d196 (03-12-2026, «top 10 nas mudanças»): o hub fica com «empresa de mudanças» e a zona toda;
 * «Mudanças em Lisboa» é de /mudancas/lisboa, e «quanto custa» é de /precos/mudancas. Com o
 * par do preço (padrão da d177) não cabe nos 60 — o preço vai na descrição, com o IVA ao lado.
 */
// «Empresa de Mudanças em Lisboa e Setúbal: preço à hora» tem 61 com « | CLYON»: sai o «em», que é
// também como se procura («empresa de mudanças lisboa»).
const TITULO_DO_HUB_DAS_MUDANCAS = "Empresa de Mudanças Lisboa e Setúbal: preço à hora";
const tituloCom = () => (cabeNoGoogle(TITULO_DO_HUB_DAS_MUDANCAS) ? TITULO_DO_HUB_DAS_MUDANCAS : "Empresa de Mudanças em Lisboa e Setúbal");
const descricaoCom = (preco: PrecoPublicoDasMudancas) =>
  descricaoQueCabe([
    `Mudanças em Lisboa, Margem Sul e Setúbal à hora, ${precoDaMudancaNaDescricao(preco, { comparar: false })}.`,
    `Propostas de parceiros aprovados em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
    "Orçamento grátis.",
  ]);

export async function generateMetadata(): Promise<Metadata> {
  const preco = await precoPublicoDasMudancas();
  const TITULO = tituloCom();
  const DESCRICAO = descricaoCom(preco);
  return {
    title: TITULO,
    description: DESCRICAO,
    alternates: { canonical: `${SITE_URL}/mudancas` },
    openGraph: og({ title: TITULO, description: DESCRICAO, url: `${SITE_URL}/mudancas` }),
  };
}

/*
 * A grelha de preços das mudanças foi substituída por esta lista sem números.
 *
 * A tabela abria em "150€ - 280€" para um T0/T1. O motor factura a mudança a
 * partir de 490 € — sete horas a 70 €/h —, ou seja, o valor mais visível da
 * página prometia menos de metade do que a factura ia dizer.
 *
 * Não se troca 150 por 490: a mudança não tem um piso que se possa anunciar
 * honestamente sem conhecer o volume e os acessos. O que fica é a tipologia
 * (que ajuda o cliente a reconhecer-se) e o que faz variar o preço.
 */
const tiposDeMudanca: Array<{ tipo: string; description: string; href?: string }> = [
  // As horas habituais da tabela, em intervalo com 3 pessoas (11-11-2026) — ver `HORAS_COM_TRES_PESSOAS`.
  {
    tipo: "Pequena mudança — quarto, estúdio, T0/T1",
    description: `Poucos móveis e caixas · ${HORAS_COM_TRES_PESSOAS.itens[0]}–${HORAS_COM_TRES_PESSOAS.T1[1]} h com 3 pessoas`,
    href: "/pequenas-mudancas",
  },
  { tipo: "Mudança T2 (até 40m³)", description: `Apartamento familiar médio · ${intervaloDeHorasCurto(HORAS_COM_TRES_PESSOAS.T2)} com 3 pessoas` },
  {
    tipo: "Mudança T3/T4 (até 60m³)",
    description: `Apartamento ou moradia grande · um dia inteiro, ${HORAS_COM_TRES_PESSOAS.T3[0]}–${HORAS_COM_TRES_PESSOAS["T4+"][1]} h com 3 pessoas`,
  },
  // Os tipos com página própria ligam-lhe (09-10-2026, `tipos-de-mudanca.ts`).
  { tipo: "Mudança de escritório", description: "Depende do volume e equipamento", href: "/mudancas-de-escritorio" },
  { tipo: "Transporte de móveis (até 3 peças)", description: "Sofá, cama ou armário isolado", href: "/transporte-de-moveis" },
];

/** O que pesa no orçamento — substitui os números que estavam na grelha. */
// Desde 11-11-2026 sem números: a hora, os km e o material são os da tarifa de cada parceiro.
const fatoresDePreco = [
  "O preço por hora do parceiro escolhido, e se a equipa é de 2 ou de 3",
  "As horas de trabalho — o volume e a tipologia",
  "Andares sem elevador (mais tempo a carregar)",
  "Os km do percurso, pela tarifa do parceiro",
  // d185: a montagem conta-se pela tabela da montagem, peça a peça — não soma horas (d132b).
  "Desmontagem e montagem de móveis (pela tabela da montagem, peça a peça)",
  "Material de embalamento, ao preço do parceiro",
];

const faqsCom = (preco: PrecoPublicoDasMudancas): Array<{ question: string; answer: string }> => [
  {
    question: "Quanto custa uma mudança em Lisboa?",
    // Respondia "entre 150EUR e 280EUR em média" — e esta resposta vai para o
    // FAQPage do JSON-LD, por isso o número aparecia também no Google. O motor
    // factura a partir de 490 €. Fica a explicação do que faz variar o preço.
    // Desde 13-10-2026 há tabela: à hora, a do dono — ver `tabela-das-mudancas.ts`.
    // E desde 11-11-2026, ao preço de cada parceiro (o preço público).
    answer: `${precoDaMudancaPorExtenso(preco)} ${EXTRAS_DA_MUDANCA} Descreva a mudança e o pedido segue para os parceiros que escolher, com resposta ${PROPOSTAS_EM_ATE}.`,
  },
  // d196 (03-12-2026): as perguntas que se fazem antes de pedir e que a página não respondia.
  {
    question: "Quanto custa a mudança de um T2?",
    answer: (() => {
      const t2 = exemploDaLista(preco, "T2");
      return t2
        ? `Pelo parceiro com o preço mais baixo da lista de hoje, ${oQueOExemploLeva(t2)}: ${exemploDaListaEmTexto(t2)}. Sem andares, sem desmontagem e sem distância — o total certo sai das horas, dos km e do material da folha do dia, ao preço do parceiro escolhido.`
        : `Depende das horas: com 3 pessoas, um T2 leva ${intervaloDeHorasEmTexto(HORAS_COM_TRES_PESSOAS.T2)}, e paga-se à hora, ao preço do parceiro escolhido, com um mínimo de ${MINIMO_DE_HORAS} horas. Andares sem elevador, desmontagem e distância somam horas.`;
    })(),
  },
  {
    question: "Quanto tempo demora uma mudança?",
    answer: `Pela tabela das mudanças, ${HORAS_DA_MUDANCA_NUMA_FRASE}. Contam também os andares sem elevador, a desmontagem e a distância entre as duas moradas; cada proposta diz as horas que o parceiro prevê.`,
  },
  {
    question: "A mudança tem seguro?",
    answer:
      "A CLYON não tem seguro próprio para as mudanças. O parceiro que faz o trabalho é o prestador do serviço e responde pela execução e pelos danos, como dizem os Termos e Condições. Se tem peças de valor, pergunte ao parceiro antes de escolher se tem seguro e o que cobre. Se alguma coisa correr mal, fale primeiro com ele; se não chegarem a acordo, escreva-nos — temos o registo do que foi combinado.",
  },
  {
    question: "Posso pedir só o transporte de alguns móveis?",
    answer:
      "Sim. Um sofá, uma cama, um roupeiro ou poucos volumes pedem-se da mesma forma — é um transporte de móveis, pago à hora, com o mínimo de horas de cada parceiro.",
  },
  {
    question: "Fazem desmontagem e montagem de móveis?",
    answer: "Se o pedir, sim: o parceiro desmonta na origem e monta no destino. Indique-o no pedido para vir incluído na proposta.",
  },
  {
    question: "Com quantos dias de antecedência devo marcar?",
    answer: `Convém pedir com 3 a 5 dias de antecedência, sobretudo para fins de semana e fim de mês. Para datas urgentes, indique a data no pedido: as propostas dizem quem a consegue cumprir. ${ACRESCIMO_POR_URGENCIA}`,
  },
  {
    question: "Há material de embalagem?",
    answer: "Depende do parceiro: muitos levam caixas, plástico bolha, fita adesiva e cobertores de proteção. Se precisar, diga-o no pedido — o material vem discriminado na proposta. Também o pode comprar à parte.",
  },
  {
    question: "Fazem mudanças ao fim de semana?",
    // 30-09-2026: prometia «acréscimo de 10-20 %» ao domingo, enquanto as
    // páginas de cidade diziam «domingos não trabalhamos». A regra é uma só.
    answer: AO_FIM_DE_SEMANA,
  },
];

/*
 * 30-09-2026: é o que se PODE pedir numa mudança — cada proposta diz o que
 * inclui. A lista dizia «Equipa de 2 a 4 pessoas» como se fosse da CLYON.
 */
const includedItems = [
  "Carga e descarga de todos os volumes",
  "Transporte em veículo adequado ao volume",
  "Proteção de móveis com cobertores",
  "Desmontagem e montagem, se as pedir",
  "Subida e descida de escadas",
  "Número de pessoas conforme o volume",
];

/*
 * O SEGURO SAIU DAQUI, E A PRIMEIRA PESSOA TAMBÉM.
 *
 * Prometia responsabilidade civil incluída. Não há apólice nenhuma:
 * não se pede seguro ao profissional, não se verifica, não se guarda — não há
 * um único campo de seguro em `providers`. «Não temos nenhum seguro», confirmou
 * o dono a 11-09-2026. Um cliente com um móvel partido ia reclamar uma
 * cobertura que não existe, e tinha por escrito que lha prometemos.
 *
 * E o resto falava como se a CLYON tivesse camiões e equipas. Não tem: quem vai
 * é um profissional independente, com a carrinha dele. A regra está escrita em
 * `service-categories.ts` e é a mesma em todo o site — o que se promete é o que
 * a plataforma faz, não o que o profissional faz por ela.
 */
const differentiators = [
  "Parceiros com equipa e veículo adequados ao volume",
  "Proteção de paredes, elevadores e acessos",
  "O valor fica acordado por escrito antes de sair de casa",
  "Orçamento detalhado sem surpresas",
  "Horário combinado com o parceiro",
];

const serviceSchemaCom = (preco: PrecoPublicoDasMudancas) => ({
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Mudanças em Lisboa, Margem Sul e Setúbal",
  serviceType: "Mudanças residenciais e comerciais",
  description: "Mudanças residenciais e comerciais em Lisboa, Margem Sul e Setúbal com carga, transporte, descarga e montagem, por parceiros aprovados.",
  url: `${SITE_URL}/mudancas`,
  // d196: a imagem da página (a do Open Graph) e o catálogo dos tipos de mudança.
  image: `${SITE_URL}${IMAGEM_DE_PARTILHA.url}`,
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Tipos de mudança",
    itemListElement: [
      { nome: "Pequenas mudanças (estúdio, T0 e T1)", url: "/pequenas-mudancas" },
      { nome: "Mudança de casa (T2, T3 e maiores)", url: "/mudancas" },
      { nome: "Mudanças de escritório", url: "/mudancas-de-escritorio" },
      { nome: "Transporte de móveis", url: "/transporte-de-moveis" },
    ].map((t) => ({ "@type": "Service", name: t.nome, url: `${SITE_URL}${t.url}` })),
  },
  // O prestador é o LocalBusiness do layout, por @id — e não uma cópia
  // sem morada (ou com uma morada inventada) em cada página (29-09-2026).
  provider: PRESTADOR,
  areaServed: CIDADES_MUDANCAS.map((cidade) => ({ "@type": "City", name: cidade.nome })),
  /*
   * Estava aqui um `PriceSpecification` a "150", que o motor não praticava
   * (facturava a partir de 490 €), e saiu. Desde 17-10-2026 declara-se a
   * tabela à hora, a mesma que a secção dos preços mostra (`OFERTA_DA_MUDANCA`).
   * Desde 11-11-2026, o «desde» real dos parceiros, ou nenhum sem parceiros.
   */
  ...(ofertaDaMudanca(preco) ? { offers: ofertaDaMudanca(preco) } : {}),
});

const faqSchemaCom = (faqs: Array<{ question: string; answer: string }>) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
});

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: BUSINESS_NAME, item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Serviços", item: `${SITE_URL}/servicos` },
    { "@type": "ListItem", position: 3, name: "Mudanças", item: `${SITE_URL}/mudancas` },
  ],
};

export default async function MudancasPage() {
  const preco = await precoPublicoDasMudancas();
  const faqs = faqsCom(preco);
  const serviceSchema = serviceSchemaCom(preco);
  const faqSchema = faqSchemaCom(faqs);
  const lisboaCities = getCitiesByRegion("lisboa");
  const margemSulCities = getCitiesByRegion("margem-sul");
  const setubalCities = getCitiesByRegion("setubal");

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="sob-o-menu relative overflow-hidden bg-gradient-to-br from-emerald-50 via-emerald-50/50 to-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.15),_transparent_36%),radial-gradient(circle_at_bottom_right,_rgba(5,150,105,0.10),_transparent_32%)]" />
        <div className="relative mx-auto max-w-7xl px-6 py-14 lg:px-8 lg:py-18">
          <div className="grid gap-10 lg:grid-cols-[1fr_0.92fr] lg:items-center">
            <div className="max-w-3xl">
              <h1 className="mt-5 max-w-[16ch] text-4xl font-bold tracking-tight text-slate-950 md:text-6xl">
                Mudanças em Lisboa, Margem Sul e Setúbal
              </h1>
              {/* «Tratamos da sua mudança» e «equipa profissional, veículos
                  adequados» diziam, no primeiro parágrafo da página, o mesmo que
                  saiu da lista de baixo: que a CLYON faz o trabalho. Quem faz é
                  um profissional independente, com a carrinha dele. */}
              <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
                Mudanças residenciais e comerciais, de casa e de escritório. A CLYON é a
                plataforma que liga a sua mudança a parceiros aprovados da sua zona,
                que tratam dela do início ao fim: embalagem, carga, transporte, descarga
                e montagem de móveis. Vê os parceiros disponíveis, com a nota e o preço
                por hora de cada um, e escolhe.
              </p>
              {/* O preço público (11-11-2026): o «desde» dos parceiros da lista, ou a referência. */}
              <p className="mt-3 text-base font-semibold text-slate-800">{precoDaMudancaNaCabeca(preco)}</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                {/* Ia para /contactos: o pedido faz-se no simulador, já em «Mudança» (09-10-2026). */}
                <Link
                  href={PEDIR_MUDANCA}
                  className="site-btn-primary min-w-[220px] px-6 py-3.5"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Pedir Orçamento Grátis
                </Link>
                <a
                  href={`tel:${BUSINESS_PHONE}`}
                  className="site-btn-secondary min-w-[220px] border-slate-300 text-slate-900 hover:bg-slate-50"
                >
                  <Phone className="mr-2 h-4 w-4" />
                  Ligar {BUSINESS_PHONE}
                </a>
              </div>
              {/*
                Dizia "Preços desde 150EUR para T0/T1" — número que o motor não
                pratica (factura a partir de 490 €) e escrito num formato que
                mais nenhuma página usava. Sai o valor, fica o prazo.
              */}
              <p className="mt-4 text-sm text-slate-500">
                <span className="font-semibold text-emerald-600">Propostas grátis</span> em menos de {PRAZO_DAS_PROPOSTAS.porExtenso}
              </p>
            </div>

            <div className="overflow-hidden rounded-[32px] border border-emerald-100 bg-white p-6 shadow-[0_24px_60px_-34px_rgba(5,150,105,0.14)]">
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-[22px] border border-emerald-100 bg-emerald-50/80 p-4">
                  <p className="text-sm font-semibold text-slate-950">Propostas em menos de</p>
                  <p className="mt-2 text-2xl font-bold text-emerald-600">{PRAZO_DAS_PROPOSTAS.porExtenso}</p>
                </div>
                <div className="rounded-[22px] border border-emerald-100 bg-white p-4">
                  <p className="text-sm font-semibold text-slate-950">Cobertura</p>
                  <p className="mt-2 text-sm leading-7 text-slate-600">Lisboa, Margem Sul, Setúbal</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefícios */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: Clock3, title: "Hora combinada", desc: "O parceiro confirma consigo o dia e a hora, e fica registado na plataforma." },
            // Era "Proteção incluída", a prometer responsabilidade civil. Não há
            // apólice nenhuma. O que existe mesmo — e é verificável — é o valor
            // acordado por escrito antes de ele sair de casa. Ver sem-seguro.test.ts.
            { icon: Shield, title: "Preço por hora combinado", desc: `${O_PRECO_DA_MUDANCA_COMBINA_SE}.` },
            { icon: Package, title: "Serviço completo", desc: "Embalagem, desmontagem, transporte, descarga e montagem no destino." },
          ].map((item) => (
            <div key={item.title} className="rounded-[28px] border border-emerald-100 bg-white p-6 shadow-[0_20px_50px_-34px_rgba(5,150,105,0.12)]">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-xl font-bold text-slate-950">{item.title}</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* O que incluímos + Diferenciadores */}
      <section className="mx-auto max-w-7xl px-6 pb-16 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[30px] border border-emerald-100 bg-white p-7 shadow-[0_24px_60px_-34px_rgba(5,150,105,0.1)]">
            <h2 className="mt-3 text-2xl font-bold text-slate-950">O que pode pedir numa mudança</h2>
            <p className="mt-2 text-sm text-slate-600">Cada proposta diz o que inclui. {O_PRECO_DA_MUDANCA_COMBINA_SE}.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {includedItems.map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-[18px] border border-emerald-100 bg-emerald-50/70 p-4 text-sm text-slate-700">
                  <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[30px] border border-slate-200 bg-[#F4F8FB] p-7">
            <h2 className="mt-3 text-2xl font-bold text-tinta">Mudanças sem stress</h2>
            <div className="mt-6 space-y-3">
              {differentiators.map((item) => (
                <div key={item} className="rounded-[18px] border border-[#E2EEF3] bg-white px-4 py-3 text-sm font-medium text-slate-700">
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Preços — a tabela à hora, desde 13-10-2026 (`tabela-das-mudancas.ts`) */}
      <section id="precos" className="bg-slate-50 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-[0_20px_50px_-20px_rgba(5,150,105,0.12)] sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">Quanto custa uma mudança</h2>
            <p className="mt-2 text-slate-600">
              A mudança paga-se à hora, ao preço do parceiro escolhido. No simulador vê os parceiros
              disponíveis, com a nota, o preço por hora, a equipa de 2 ou 3 e o material, e escolhe; o valor
              final sai das horas, dos km e do material que confirma na folha do dia.
            </p>

            <div className="mt-6">
              <TabelaDasMudancas preco={preco} />
            </div>
            {/* d196b (03-12-2026): a calculadora, abaixo da tabela. */}
            <CalculadoraDaMudanca preco={preco} />
            {/* A página «quanto custa», com os exemplos feitos (17-10-2026). */}
            <p className="mt-4 text-sm">
              <Link href="/precos/mudancas" className="font-semibold text-emerald-700 hover:underline">
                Quanto custa uma mudança: T0 a T4, extras e exemplos com as contas feitas
              </Link>
              {" · "}
              <Link href="/mudancas-baratas" className="font-semibold text-emerald-700 hover:underline">
                Mudanças baratas em Lisboa: quanto custa e como pagar menos
              </Link>
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {tiposDeMudanca.map((item) =>
                item.href ? (
                  <Link
                    key={item.tipo}
                    href={item.href}
                    className="rounded-[18px] border border-emerald-100 bg-emerald-50/70 p-4 transition hover:border-emerald-300"
                  >
                    <p className="font-medium text-emerald-800">{item.tipo} →</p>
                    <p className="mt-1 text-sm text-slate-500">{item.description}</p>
                  </Link>
                ) : (
                  <div
                    key={item.tipo}
                    className="rounded-[18px] border border-emerald-100 bg-emerald-50/70 p-4"
                  >
                    <p className="font-medium text-slate-900">{item.tipo}</p>
                    <p className="mt-1 text-sm text-slate-500">{item.description}</p>
                  </div>
                ),
              )}
            </div>

            <div className="mt-8">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                O que faz variar o preço
              </h3>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {fatoresDePreco.map((fator) => (
                  <li key={fator} className="flex items-start gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
                    {fator}
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={PEDIR_MUDANCA}
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-emerald-600 hover:shadow-lg"
            >
              Pedir orçamento grátis <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Zonas de cobertura */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <h2 className="mb-4 text-center text-2xl font-bold text-slate-900 sm:text-3xl">
            Mudanças por Zona
          </h2>
          <p className="mx-auto mb-10 max-w-2xl text-center text-slate-600">
            Há parceiros para mudanças dentro de Lisboa, entre Lisboa e a Margem Sul, e para Setúbal.
            {/* Dizia "Ver preços de mudanças em Lisboa" — a página de destino
                deixou de mostrar preços, o link deixa de os prometer. */}
            <Link href="/mudancas/lisboa" className="ml-1 font-medium text-emerald-600 hover:underline">
              Ver mudanças em Lisboa
            </Link>
          </p>

          <div className="grid gap-8 md:grid-cols-3">
            {/* Lisboa */}
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-bold text-slate-900">Grande Lisboa</h3>
              <div className="flex flex-wrap gap-2">
                {lisboaCities.slice(0, 8).map((city) => (
                  <Link
                    key={city.slug}
                    href={caminhoDoServicoNaCidade("mudancas", city.slug)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-emerald-400 hover:text-emerald-700"
                  >
                    {city.name}
                  </Link>
                ))}
              </div>
            </div>

            {/* Margem Sul */}
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
                Margem Sul
              </h3>
              <div className="flex flex-wrap gap-2">
                {margemSulCities.map((city) => (
                  <Link
                    key={city.slug}
                    href={caminhoDoServicoNaCidade("mudancas", city.slug)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-emerald-400 hover:text-emerald-700"
                  >
                    {city.name}
                  </Link>
                ))}
              </div>
            </div>

            {/* Setúbal */}
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-lg font-bold text-slate-900">Setúbal</h3>
              <div className="flex flex-wrap gap-2">
                {setubalCities.map((city) => (
                  <Link
                    key={city.slug}
                    href={caminhoDoServicoNaCidade("mudancas", city.slug)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 transition hover:border-emerald-400 hover:text-emerald-700"
                  >
                    {city.name}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 text-center">
            <Link href="/regioes" className="inline-flex items-center gap-2 text-emerald-600 transition-colors hover:text-emerald-700">
              Ver todas as regiões e terras
            </Link>
          </div>
        </div>
      </section>

      {/* Serviços relacionados */}
      <section className="mx-auto max-w-7xl px-6 pb-16 lg:px-8">
        <div className="rounded-[30px] border border-emerald-100 bg-emerald-50/50 p-7">
          <h2 className="text-2xl font-bold text-slate-950">Que tipo de mudança é a sua?</h2>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {TIPOS_DE_MUDANCA.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className="rounded-[20px] border border-emerald-100 bg-white px-5 py-4 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <h3 className="font-bold text-slate-900">{t.titulo}</h3>
                <p className="mt-1 text-sm text-slate-600">{t.resumo}</p>
              </Link>
            ))}
          </div>
          <h2 className="mt-10 text-2xl font-bold text-slate-950">Serviços relacionados</h2>
          <p className="mt-2 text-slate-600">Muitas vezes a mudança vem acompanhada de outros serviços:</p>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {[
              { href: "/recolha-de-moveis", label: "Recolha de Móveis", desc: "Retirar móveis que não vão para a nova casa" },
              // Era /esvaziamento-casas, que faz 308 para cá (29-09-2026).
              { href: "/esvaziamento-de-casas", label: "Esvaziamento de Casas", desc: "Libertar o imóvel completamente" },
              { href: "/recolha-de-entulho", label: "Recolha de Entulho", desc: "Se houver obras na nova casa" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-[20px] border border-emerald-100 bg-white px-5 py-4 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <h3 className="font-bold text-slate-900">{item.label}</h3>
                <p className="mt-1 text-sm text-slate-600">{item.desc}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-emerald-600">
                  Ver serviço <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Hub de cidades — links para páginas dedicadas por cidade */}
      <section className="bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
            Cidades com página dedicada
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-slate-600">
            {/* Prometia "faixa de preço" nos dados locais — as páginas de
                cidade deixaram de a mostrar. */}
            {/* d96 (23-11-2026): o parágrafo e a linha de cada cartão próprios da cidade. */}
            Cada cidade tem a sua página com as rotas mais pedidas, o que pesa no acesso (andares, ruas estreitas, estacionamento) e onde deixar os móveis que não seguem para a casa nova. Escolha a sua e veja os parceiros que trabalham lá, com a nota e o preço por hora de cada um.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CIDADES_MUDANCAS.map((cidade) => (
              <Link
                key={cidade.slug}
                href={`/mudancas/${cidade.slug}`}
                className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-emerald-400 hover:bg-emerald-50/50 hover:shadow-md"
              >
                <div>
                  <p className="text-base font-bold text-slate-800 group-hover:text-emerald-700">
                    Mudanças {emTerra(cidade.nome)}
                  </p>
                  {/*
                    Dizia "Desde {precoMin}€ · {distanceKm}km da base" — treze
                    cartões, treze pisos entre 140 e 220 €, todos abaixo dos
                    490 € a que o motor factura. Fica a distância, que é um
                    facto verificável, e o prazo de resposta.
                  */}
                  {/* 30-09-2026: dizia «X km da base · orçamento em 24 h» — uma
                      distância à CLYON, que não vai a lado nenhum, e um prazo
                      que não é o da plataforma. */}
                  <p className="mt-0.5 text-xs text-slate-500">
                    {cidade.linhaNoHub ?? `Propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}`}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-tinta-fraca group-hover:translate-x-0.5 group-hover:text-emerald-600" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <GuiasDoServico servico="mudancas" titulo="Guias para a mudança" />

      {/* FAQ */}
      <section className="bg-slate-50">
        <FAQSection title="Perguntas sobre Mudanças" faqs={faqs} includeSchema={false} />
      </section>

      {/* CTA Final */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <CTABlock
            variant="centered"
            title="Precisa de fazer uma mudança?"
            primaryHref={PEDIR_MUDANCA}
            description={`Descreva a mudança e recebe propostas de parceiros da sua zona em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}, com o valor detalhado.`}
            whatsappMessage="Olá! Preciso de fazer uma mudança. Podem dar-me um orçamento?"
          />
        </div>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(serviceSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      {/* «Tem carrinha?» — a candidatura dos parceiros, antes do rodapé (18-11-2026, d8). */}
      <TrabalheConnosco tipo="mudancas" />
    </div>
  );
}
