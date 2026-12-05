import type { Metadata } from "next";
import { PRAZO_DAS_PROPOSTAS } from "@/lib/prazo-das-propostas";
import { jsonLd } from "@/lib/json-ld";
import GuiasDoServico from "@/components/GuiasDoServico";
import CidadesDoServico from "@/components/CidadesDoServico";
import { og } from "@/lib/open-graph";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Home, Package, Phone, Sparkles, Trash2, Truck, Users } from "lucide-react";
import CTABlock from "@/components/CTABlock";
import VaiMudarDeCasa from "@/components/mudancas/VaiMudarDeCasa";
import { NOTA_DE_PRECO } from "@/lib/seo-data";
import {
  ESVAZIAMENTO_POR_ESPACO,
  ESVAZIAMENTO_POR_TIPOLOGIA,
  PRECOS,
  SEM_IVA_NA_FRASE,
  etiquetaDoEsvaziamento,
  comMaiuscula,
} from "@/lib/precos-publicos";
import { desdeSemEComIva, esvaziamentoComOIvaAoLado, faixaSemEComIva, valorSemEComIva } from "@/lib/preco-de-referencia";
import { SERVICE_CATEGORIES } from "@/lib/service-categories";
import { PRESTADOR } from "@/lib/dados-estruturados";
import {
  AO_FIM_DE_SEMANA,
  DESMONTAGEM_A_PEDIDO,
  NO_MESMO_DIA,
  PROPOSTAS_EM_ATE,
  PROMESSA_DO_PRAZO,
} from "@/lib/promessas-publicas";
import { TEL_DA_CLYON, WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { pedirNoSimulador } from "@/lib/servico-na-ligacao";

/*
 * 30-09-2026 — O QUE ESTA PÁGINA DEIXOU DE PROMETER.
 *
 * «Doamos o que estiver em bom estado a instituições parceiras» e «limpeza
 * associada / limpeza pós-obra completa». Não há instituição parceira nem
 * circuito de doação na plataforma, e a limpeza não é uma categoria de
 * serviço (service-categories.ts). Quem quer doar tem a página própria, com
 * as instituições confirmadas nos sites oficiais.
 */

const SITE_URL = "https://clyon.pt";

/*
 * Os dois valores publicados para esvaziamento, e nada fora deles.
 *
 * A grelha desta página abria nos 300 € e ia aos 1500 €; a grelha oficial diz
 * desde 260 € para casa (d63) e 260 – 1 300 € para apartamento (d60). As linhas de
 * apartamento vivem agora dentro dessa faixa e a moradia começa onde ela
 * acaba — nenhum número desta página contradiz o preçário.
 */
/** «desde 260 € + IVA (319,80 € com IVA)» — o «desde» com o IVA ao lado (d63). */
const DESDE_CASA = desdeSemEComIva(PRECOS.esvaziamento_casa.minimo!);
const PRECO_APARTAMENTO = PRECOS.esvaziamento_apartamento.etiqueta; // "260 – 450 €"

export const metadata: Metadata = {
  // «Recheio» no título e no H1 desde 15-11-2026 (d43): é como se pesquisa a casa inteira.
  title: "Esvaziamento de Casas e Recheios — Heranças",
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  description:
    // d63: o «desde» com o IVA ao lado.
    `Esvaziar casa ou apartamento em Lisboa, Margem Sul e Setúbal: parceiros retiram móveis e recheio. ${comMaiuscula(DESDE_CASA)}.`,
  keywords: [
    "esvaziar casas",
    "esvaziar casa",
    "esvaziar casa Lisboa",
    "esvaziar apartamento",
    "esvaziar apartamento Lisboa",
    "esvaziamento de casas",
    "esvaziamento de casa Lisboa",
    "esvaziamento de apartamento",
    "esvaziamento de heranças",
    "esvaziamento de recheio",
    "esvaziamento de imóveis",
    "remoção de recheio",
    "esvaziamento Margem Sul",
    "esvaziamento Setúbal",
    "quem esvazia casas",
  ],
  alternates: { canonical: `${SITE_URL}/esvaziamento-de-casas` },
  openGraph: og({
    // Sem «em Lisboa», como o título: o hub é o das três regiões (29-09-2026).
    title: "Esvaziamento de Casas e Recheios — Heranças",
    description:
      `Esvaziamento de casas, apartamentos e heranças em Lisboa e Setúbal: ${DESDE_CASA}. Propostas em menos de ${PRAZO_DAS_PROPOSTAS.porExtenso}.`,
    url: `${SITE_URL}/esvaziamento-de-casas`,
  }),
};

const faqs = [
  {
    question: "O que está incluído no esvaziamento de casa?",
    answer: "O parceiro retira móveis, eletrodomésticos, monos, objetos volumosos e recheios completos: carrega, transporta e leva para destino licenciado. O que cada proposta inclui vem escrito nela.",
  },
  {
    question: "Quanto custa esvaziar uma casa em Lisboa?",
    answer: `O valor depende do volume, acessos, andar e elevador. Um esvaziamento de casa custa ${DESDE_CASA}. Num apartamento fica em ${PRECO_APARTAMENTO}: T0/T1 em ${etiquetaDoEsvaziamento("T0/T1")}, T2 em ${etiquetaDoEsvaziamento("T2")}, T3 em ${etiquetaDoEsvaziamento("T3")}, T4 ou maior em ${etiquetaDoEsvaziamento("T4")}. Numa moradia completa, ${etiquetaDoEsvaziamento("moradia")}. Descreva o imóvel com fotos e recebe propostas ${PROPOSTAS_EM_ATE}. ${NOTA_DE_PRECO.curta}`,
  },
  {
    question: "Fazem esvaziamento de casas de herança?",
    answer: "Sim, é dos pedidos mais comuns. Se houver objetos a guardar (fotografias, documentos, jóias), separe-os antes ou indique-os no pedido, para o parceiro os deixar de lado. A família não precisa de estar presente, se combinar com o parceiro a entrega das chaves.",
  },
  {
    question: "Retiram os móveis de dentro da casa?",
    answer: `Sim, o parceiro entra no imóvel, carrega tudo e transporta. Não precisa de colocar nada no exterior. ${DESMONTAGEM_A_PEDIDO}`,
  },
  {
    question: "Também fazem limpeza após o esvaziamento?",
    answer: "Sim, se a pedir. Escreva no pedido que quer a limpeza no fim — e a lavagem do pavimento, se for o caso. Fica escrita na proposta, com o preço, e quem a faz é o parceiro escolhido.",
  },
  {
    question: "Quanto tempo demora um esvaziamento?",
    answer: "Depende do volume e dos acessos. Como referência, um T1 costuma ficar vazio em 3 a 5 horas e um T2 em meio dia; T3 e moradias podem precisar de um dia ou dois, e heranças com muito acumulado de mais. Combine a duração com o parceiro antes de aceitar a proposta.",
  },
  {
    question: "Precisam que eu esteja presente durante o esvaziamento?",
    answer: "Não é obrigatório. Basta entregar as chaves no início e recolhê-las no final. Se preferir acompanhar, também é possível. Muitos senhorios e famílias em heranças pedem que o parceiro trate de tudo sem estarem presentes; a entrega das chaves combina-se com ele.",
  },
  {
    question: "Podem separar objetos de valor antes de esvaziar?",
    answer: "Sim. Indique no pedido os documentos, fotografias, objetos de valor sentimental, jóias ou quadros que quer guardar — ou separe-os antes. O parceiro deixa de lado o que indicar.",
  },
  {
    question: "O que acontece aos objetos retirados?",
    answer: "O parceiro leva o que sai para destino licenciado — ecocentro ou operador de resíduos, com os recicláveis separados. Se quiser doar peças em bom estado, faça-o antes do esvaziamento: a página «Doar móveis usados em Lisboa» diz quem as recebe.",
  },
  {
    question: "Fazem esvaziamento de apartamento sem elevador?",
    answer: "Sim. Sem elevador o esforço é maior, e o parceiro conta-o na proposta — indique o andar no pedido.",
  },
  {
    question: "Fazem esvaziamento de garagens, sótãos e caves?",
    // Com preço próprio desde 29-10-2026 (`ESVAZIAMENTO_POR_ESPACO`).
    answer: `Sim, cada um com o seu preço: ${ESVAZIAMENTO_POR_ESPACO.map((e) => `${e.espaco.toLowerCase()} desde ${e.faixas.carrinha.de} €`).join(", ")}, ${SEM_IVA_NA_FRASE}. O valor depende de quanto há para levar e do acesso (escada, alçapão, degraus).`,
  },
  {
    question: "Fazem esvaziamento urgente?",
    answer: `${NO_MESMO_DIA} ${AO_FIM_DE_SEMANA}`,
  },
];

const serviceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Esvaziamento de Casas",
  description: "Serviço de esvaziamento de casas, apartamentos, garagens e arrecadações em Lisboa, Margem Sul e Setúbal.",
  // O prestador é o LocalBusiness do layout, por @id — e não uma cópia
  // sem morada (ou com uma morada inventada) em cada página (29-09-2026).
  provider: PRESTADOR,
  areaServed: {
    "@type": "GeoCircle",
    geoMidpoint: { "@type": "GeoCoordinates", latitude: 38.7223, longitude: -9.1393 },
    geoRadius: "50000",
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

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Esvaziamento de Casas", item: `${SITE_URL}/esvaziamento-de-casas` },
  ],
};

const whatWeRemove = [
  "Móveis de todos os tipos (sofás, camas, armários, mesas, cadeiras)",
  "Eletrodomésticos (frigoríficos, máquinas de lavar, fogões, micro-ondas)",
  "Monos e objetos volumosos (colchões, carpetes, espelhos, quadros)",
  "Recheios completos de apartamentos e moradias",
  "Objetos de garagem, arrecadação e cave",
  "Restos de mudança e objetos acumulados",
];

const forWhom = [
  // Heranças reforçadas a 15-11-2026 (d43): o que se separa antes, e o recheio todo depois.
  { icon: Home, title: "Heranças", desc: "A casa de um familiar: separa o que fica (documentos, fotografias) e o parceiro leva o recheio todo." },
  { icon: Users, title: "Venda de imóvel", desc: "Preparar casa ou apartamento para venda, visitas ou escritura." },
  { icon: Package, title: "Fim de arrendamento", desc: "Libertar o imóvel para devolução ao senhorio ou nova ocupação." },
  { icon: Sparkles, title: "Remodelação", desc: "Esvaziar divisões ou imóvel completo antes de obras." },
  { icon: Trash2, title: "Casas acumuladas", desc: "Remoção de objetos e móveis em imóveis com excesso de coisas." },
  { icon: Truck, title: "Mudança incompleta", desc: "Retirar o que ficou para trás após uma mudança." },
];


export default function EsvaziamentoDeCasasPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(serviceSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
      />

      <main className="bg-slate-50">
        {/* Hero */}
        <section className="bg-gradient-to-b from-white to-slate-50 pb-12 pt-8">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="mt-8 grid items-start gap-10 lg:grid-cols-2">
              <div>
                {/* 16-10-2026: dizia «Esvaziar casa ou apartamento em Lisboa,
                    Amadora e Setúbal». Quem pesquisa escreve «esvaziamento de
                    casas» — e para essa pesquisa o Google mostrava a página
                    inicial, em 5.º, e não esta. A Amadora saía no lugar da
                    Margem Sul, que é uma das três regiões do hub. */}
                <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 md:text-5xl">
                  Esvaziamento de Casas e Recheios — Heranças e Mudanças em Lisboa, Margem Sul e Setúbal
                </h1>
                <p className="mt-5 text-lg leading-8 text-slate-600">
                  Esvaziamento completo de casas, apartamentos, moradias, garagens e arrecadações, por
                  parceiros da sua zona: retiram móveis, eletrodomésticos, roupa e recheio,
                  carregam, transportam e levam para destino licenciado. Tem peças em bom estado?{" "}
                  <Link href="/recolha-gratuita-de-moveis-usados" className="font-semibold text-acao hover:underline">
                    Veja quem as recebe de graça
                  </Link>{" "}
                  antes de esvaziar.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href={pedirNoSimulador("esvaziamento-casas")}
                    className="inline-flex h-12 items-center gap-2 rounded-lg bg-acao px-6 text-sm font-semibold text-white transition hover:bg-acao-hover"
                  >
                    Simular orçamento
                  </Link>
                  <a
                    href={`${WHATSAPP_DA_CLYON}?text=Olá! Preciso de esvaziamento de casa. Podem dar-me um orçamento?`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#25D366] px-6 text-sm font-semibold text-whatsapp-tinta transition hover:bg-[#20bd5a]"
                  >
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                    WhatsApp
                  </a>
                  <a
                    href={TEL_DA_CLYON}
                    className="inline-flex h-12 items-center gap-2 rounded-lg border border-slate-200 bg-white px-6 text-sm font-semibold transition hover:bg-slate-50"
                    style={{ color: '#334155' }}
                  >
                    <Phone className="h-4 w-4" />
                    Ligar agora
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
                <div className="mt-4 space-y-3">
                  {[
                    // As tipologias também com o IVA ao lado (31-10-2026): iam nuas, ao lado das que já o tinham.
                    ...ESVAZIAMENTO_POR_TIPOLOGIA.map((t) => ({ type: t.tipo, price: esvaziamentoComOIvaAoLado(t.chave) })),
                    // A garagem, o sótão e a cave (29-10-2026), com o IVA ao lado.
                    ...ESVAZIAMENTO_POR_ESPACO.map((e) => ({ type: e.espaco, price: `desde ${valorSemEComIva(e.faixas.carrinha.de)}` })),
                    { type: "Armazém, escritório ou loja", price: "proposta pelo espaço" },
                  ].map((item) => (
                    <div key={item.type} className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
                      <span className="text-sm text-slate-700">{item.type}</span>
                      <span className="font-semibold text-emerald-600">{item.price}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-xs leading-5 text-slate-500">
                  {NOTA_DE_PRECO.curta} Depende do volume, acessos e andar.
                </p>
                {/* A página dos espaços das empresas (d43, 15-11-2026). */}
                <p className="mt-3 text-sm">
                  <Link href="/esvaziamento-de-armazens-e-escritorios" className="font-semibold text-emerald-700 hover:underline">
                    Esvaziamento de armazéns, escritórios e lojas
                  </Link>
                </p>
                {/* A página «quanto custa» (17-10-2026). */}
                <p className="mt-3 text-sm">
                  <Link href="/precos/esvaziamento-de-casas" className="font-semibold text-emerald-700 hover:underline">
                    Quanto custa esvaziar uma casa: a tabela completa, com IVA
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/*
          GARAGEM, SÓTÃO E CAVE — 29-10-2026. Cada um com o seu preço, por
          quanto há para levar (as faixas do simulador), e a ligação ao
          simulador já no serviço. O topo da faixa é para o acesso difícil.
        */}
        <section id="garagem-sotao-cave" className="scroll-mt-24 bg-white py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">Garagem, sótão e cave</h2>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">
              Quando é só um espaço, e não a casa toda. O preço depende de quanto há para levar e do
              acesso; com alçapão, escada estreita ou muitos degraus fica no topo da faixa.
            </p>
            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {ESVAZIAMENTO_POR_ESPACO.map((e) => {
                const cat = SERVICE_CATEGORIES.find((c) => c.id === e.servico);
                return (
                  <div key={e.servico} className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="font-semibold text-slate-900">{cat?.label ?? e.espaco}</h3>
                    <p className="mt-2 text-sm text-slate-600">{cat?.description}</p>
                    <ul className="mt-4 space-y-2 text-sm text-slate-700">
                      <li>Pouca coisa: {faixaSemEComIva(e.faixas.carrinha.de, e.faixas.carrinha.ate)}</li>
                      <li>Volume médio: {faixaSemEComIva(e.faixas.camiao_caixa.de, e.faixas.camiao_caixa.ate)}</li>
                      <li>Cheia: {faixaSemEComIva(e.faixas.camiao_lixo.de, e.faixas.camiao_lixo.ate)}</li>
                    </ul>
                    <Link
                      href={pedirNoSimulador(e.servico)}
                      className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline"
                    >
                      Pedir {cat?.label.toLowerCase() ?? "orçamento"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">{NOTA_DE_PRECO.curta}</p>
          </div>
        </section>

        {/* Para quem */}
        <section className="py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Quando pedir esvaziamento de casa
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {forWhom.map((item) => (
                <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-5">
                  <item.icon className="h-6 w-6 text-emerald-600" />
                  <h3 className="mt-3 font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* O que retiramos */}
        <section className="bg-white py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              O que o parceiro retira no esvaziamento
            </h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {whatWeRemove.map((item) => (
                <div key={item} className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <span className="text-sm text-slate-700">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section className="py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Como funciona o esvaziamento
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-4">
              {[
                { step: "01", title: "Envie o pedido", desc: "Fotos do imóvel, localização e acesso. WhatsApp ou formulário." },
                { step: "02", title: "Receba propostas", desc: `Parceiros da zona respondem ${PROPOSTAS_EM_ATE}, com o valor e a data que propõem.` },
                { step: "03", title: "Execução no local", desc: "O parceiro escolhido chega, carrega tudo e leva para destino licenciado." },
                { step: "04", title: "Confirme e avalie", desc: "Com o imóvel vazio, confirme o trabalho feito e deixe a sua avaliação." },
              ].map((item) => (
                <div key={item.step} className="rounded-xl border border-slate-200 bg-white p-5">
                  <span className="text-2xl font-bold text-emerald-600">{item.step}</span>
                  <h3 className="mt-3 font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Diferença entre recolha e esvaziamento */}
        <section className="bg-white py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Recolha de móveis vs esvaziamento completo
            </h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-cyan-100 bg-cyan-50/50 p-6">
                <h3 className="font-semibold text-slate-900">Recolha de móveis</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Ideal quando precisa de retirar alguns móveis específicos: um sofá, uma cama, um armário. 
                  O parceiro retira os itens indicados, carrega e transporta.
                </p>
                <Link href="/recolha-de-moveis" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-acao hover:underline">
                  Ver serviço de recolha de móveis
                </Link>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-6">
                <h3 className="font-semibold text-slate-900">Esvaziamento completo</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Indicado quando precisa de libertar o imóvel por completo: todos os móveis, eletrodomésticos, 
                  monos e objetos. Inclui a remoção de tudo o que indicar.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
                  Está nesta página
                </span>
              </div>
            </div>
          </div>
        </section>

        {/*
          Zonas atendidas — eram as terras em texto, por região, e o hub só
          ligava à página da Amadora (14-10-2026, auditoria de SEO).
        */}
        <CidadesDoServico
          servico="esvaziamento-casas"
          nome="Esvaziamento de casas"
          titulo="Zonas com parceiros de esvaziamento"
        />

        {/* Links internos */}
        <section className="bg-slate-50/50 py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Outros serviços da CLYON
            </h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { href: "/esvaziamento-de-casas-amadora", label: "Esvaziamento na Amadora", desc: "Serviço local" },
                { href: "/recolha-de-moveis", label: "Recolha de móveis", desc: "Sofás, camas, armários" },
                { href: "/recolha-de-monos-amadora", label: "Recolha de monos", desc: "Volumosos e sucata" },
                { href: "/retirar-moveis-velhos", label: "Retirar móveis velhos", desc: "Desmontagem a pedido" },
                { href: "/recolha-moveis-lisboa", label: "Móveis em Lisboa", desc: "Lisboa e bairros" },
                { href: "/recolha-moveis-almada", label: "Móveis em Almada", desc: "Margem Sul" },
                { href: "/simulador", label: "Simular orçamento", desc: "Cálculo online" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-cyan-200 hover:shadow-md"
                >
                  <div>
                    <span className="font-semibold text-slate-900 group-hover:text-acao-hover">{link.label}</span>
                    <p className="mt-0.5 text-sm text-slate-500">{link.desc}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-acao-hover" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        <GuiasDoServico servico="esvaziamento-casas" />

        {/* Quem deita fora ou esvazia muitas vezes está a mudar-se (17-10-2026). */}
        <VaiMudarDeCasa />

        {/* FAQ */}
        <section className="py-14">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Perguntas sobre esvaziamento de casas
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

        {/* CTA */}
        <section className="pb-16 pt-8">
          <div className="mx-auto max-w-4xl px-6 lg:px-8">
            <CTABlock
              variant="centered"
              title="Precisa de esvaziar uma casa ou apartamento?"
              primaryHref="/simulador?servico=esvaziamento_casa"
              description={`Descreva o imóvel e peça orçamento grátis. ${PROMESSA_DO_PRAZO}`}
              whatsappMessage="Olá! Preciso de esvaziamento de casa. Podem dar-me um orçamento?"
            />
          </div>
        </section>
      </main>
    </>
  );
}
