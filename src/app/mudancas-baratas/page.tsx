import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin, Phone } from "lucide-react";

import CTABlock from "@/components/CTABlock";
import TabelaDasMudancas from "@/components/mudancas/TabelaDasMudancas";
import CalculadoraDaMudanca from "@/components/mudancas/CalculadoraDaMudanca";
import { GUIAS_D198 } from "@/lib/blog-mudancas-d198";
import FAQSection from "@/components/service/FAQSection";
import TrabalheConnosco from "@/components/TrabalheConnosco";
import { PRESTADOR } from "@/lib/dados-estruturados";
import { descricaoQueCabe } from "@/lib/descricoes-seo";
import { jsonLd } from "@/lib/json-ld";
import { precoPublicoDasMudancas } from "@/lib/ler-preco-publico-das-mudancas";
import { CIDADES_MUDANCAS } from "@/lib/mudancas-cidades";
import { IMAGEM_DE_PARTILHA, og } from "@/lib/open-graph";
import { emTerra } from "@/lib/preposicao-da-terra";
import {
  exemplosDaListaNumaFrase,
  HORAS_DA_MUDANCA_NUMA_FRASE,
  minimoDaListaEmTexto,
  ofertaDaMudanca,
  precoDaMudancaNaCabeca,
  precoDaMudancaNaDescricao,
  desdeDaListaEmTexto,
  NA_REFERENCIA_DA_MUDANCA,
  type PrecoPublicoDasMudancas,
} from "@/lib/preco-publico-das-mudancas";
import { AO_FIM_DE_SEMANA, PROMESSA_DO_PRAZO } from "@/lib/promessas-publicas";
import { BUSINESS_PHONE, PRAZO_DE_RESPOSTA, SITE_URL } from "@/lib/seo-data";
import { MINIMO_DE_HORAS } from "@/lib/tabela-das-mudancas";
import { PEDIR_MUDANCA, TIPOS_DE_MUDANCA } from "@/lib/tipos-de-mudanca";

/*
 * MUDANÇAS BARATAS — d196 (03-12-2026, «top 10 nas mudanças»).
 *
 * Quem procura «mudanças baratas» quer pagar menos, e encontra anúncios a 10 €/h. Esta página
 * responde à pergunta a sério: onde se poupa numa mudança paga à hora (a equipa, as horas, a
 * data, o que se faz antes), o preço real da lista de parceiros (pelas funções do preço
 * público — nunca um número escrito à mão), e como comparar propostas. Sem «o mais barato do
 * mercado», sem nomear concorrentes. O middleware deixa-a passar por estar em
 * `PAGINAS_DE_TIPO_DE_MUDANCA` (sem isso, /mudancas-baratas ia para /mudancas como uma cidade).
 */

const CAMINHO = "/mudancas-baratas";
// d243 (06-12-2026): a mesma página responde a «quanto custa» — o preço por hora e o mínimo no topo.
const titulo = "Mudanças Baratas em Lisboa: quanto custa";
const H1 = "Mudanças baratas em Lisboa: quanto custa";

const descricaoCom = (preco: PrecoPublicoDasMudancas) =>
  descricaoQueCabe([
    `Quanto custa uma mudança barata: à hora, ${precoDaMudancaNaDescricao(preco, { comparar: false })}. Equipa de 2, menos horas, a data certa.`,
    "Compare parceiros aprovados.",
    "Orçamento grátis.",
  ]);

/** De hora a hora: o preço da hora é o preço público das mudanças (cache de 1 h). */
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const descricao = descricaoCom(await precoPublicoDasMudancas());
  return {
    title: titulo,
    description: descricao,
    alternates: { canonical: `${SITE_URL}${CAMINHO}` },
    openGraph: og({ title: titulo, description: descricao, url: `${SITE_URL}${CAMINHO}` }),
  };
}

/** O mínimo de horas: o dos parceiros da lista de hoje, ou o da tabela (`MINIMO_DE_HORAS`). */
function minimoEmTexto(preco: PrecoPublicoDasMudancas): string {
  return minimoDaListaEmTexto(preco) ?? `${MINIMO_DE_HORAS} horas`;
}

/**
 * d243: a resposta curta do topo — o preço por hora e o mínimo, pelas funções do preço público
 * (com parceiros na lista, o «desde» deles; sem eles, a referência da tabela).
 */
function respostaCurta(preco: PrecoPublicoDasMudancas): { hora: string; resto: string } {
  const total = "O total são as horas feitas, mais os km acima dos incluídos e o material, se o pedir.";
  const exemplos = exemplosDaListaNumaFrase(preco);
  if (preco.tipo === "parceiros") {
    return {
      hora: `Uma mudança em Lisboa paga-se à hora, ao preço do parceiro escolhido: ${desdeDaListaEmTexto(preco)}.`,
      resto: `O mínimo é de ${minimoEmTexto(preco)}. ${total}${exemplos ? ` ${exemplos}` : ""}`,
    };
  }
  const naReferencia = NA_REFERENCIA_DA_MUDANCA.charAt(0).toUpperCase() + NA_REFERENCIA_DA_MUDANCA.slice(1);
  return { hora: `Uma mudança em Lisboa paga-se à hora, ao preço do parceiro escolhido. ${naReferencia}.`, resto: total };
}

/** d243: o que faz o total subir ou descer — as mesmas regras da folha do dia. */
const O_QUE_MUDA_O_PRECO: Array<{ titulo: string; texto: string }> = [
  {
    titulo: "As horas",
    texto: `É o que mais pesa: paga-se o tempo da equipa, do início da carga ao fim da descarga. Na tabela de referência, ${HORAS_DA_MUDANCA_NUMA_FRASE}.`,
  },
  {
    titulo: "O tamanho da equipa",
    texto: "Com 2 pessoas a hora é mais barata; com 3, a mudança acaba mais depressa. Cada parceiro diz o preço da hora para a equipa inteira.",
  },
  {
    titulo: "A distância",
    texto: "Cada parceiro inclui uns km no preço; acima disso, conta os km a mais, ida e volta. Uma mudança dentro de Lisboa raramente passa dos incluídos.",
  },
  {
    titulo: "Os acessos",
    texto: "Andares sem elevador, escadas estreitas e a carrinha longe da porta somam tempo — e o tempo é o que se paga.",
  },
  {
    titulo: "O material e a desmontagem",
    texto: "Caixas, plástico e cobertores vão à parte, se o parceiro os levar. Desmontar e montar móveis conta-se peça a peça, na proposta.",
  },
];

/** d243: como funciona com os parceiros, em quatro passos. */
const COMO_FUNCIONA: string[] = [
  "Descreva a mudança no simulador: de onde, para onde, a tipologia e os acessos.",
  "Veja os parceiros disponíveis para esse dia, cada um com a nota de quem já trabalhou com ele, o preço por hora e o mínimo de horas.",
  "Escolha um. O preço da hora fica congelado no pedido.",
  "No dia, o parceiro faz a mudança com a equipa e a viatura dele. O total sai das horas, dos km e do material que confirma na folha do dia.",
];

const ONDE_SE_POUPA = (preco: PrecoPublicoDasMudancas): Array<{ titulo: string; texto: string; ligacao?: { href: string; texto: string } }> => [
  {
    titulo: "Equipa de 2, quando chega",
    texto:
      "Num estúdio, num T0, num T1 ou num T2 com pouca coisa, duas pessoas fazem o trabalho, e a hora de uma equipa de 2 é mais barata do que a de 3. Num T3 ou maior a mudança faz-se com 3: com menos gente, as horas a mais comem a poupança.",
  },
  {
    titulo: "Menos horas, que é o que se paga",
    texto:
      "Numa mudança à hora, o que encarece são as horas. Caixas fechadas e identificadas, móveis vazios e tudo junto à porta antes de a equipa chegar é tempo que não paga.",
  },
  {
    titulo: "Embalar sozinho",
    texto:
      "Embalar é das tarefas mais demoradas. Se embalar a loiça, a roupa e os livros antes do dia, paga só a carga, o transporte e a descarga. O material de proteção dos móveis — cobertores, plástico — cada parceiro diz se o leva e quanto custa.",
  },
  {
    titulo: "Desmontar antes",
    texto:
      "Camas, estantes e mesas desmontadas antes do dia poupam horas; guarde os parafusos num saco colado à peça. Se pedir a desmontagem e a montagem ao parceiro, contam-se pela tabela da montagem, peça a peça, e vêm na proposta.",
  },
  {
    titulo: "Escolher a data",
    texto:
      "Os fins de semana e os fins de mês são os dias mais procurados. Se puder escolher, um dia de semana costuma dar mais parceiros com disponibilidade, e mais propostas para comparar.",
  },
  {
    titulo: "Acessos tratados antes",
    texto:
      "Elevador reservado, lugar para a carrinha à porta (com a autorização da câmara, se for preciso) e as chaves da casa nova na mão: cada espera da equipa é tempo pago.",
  },
  {
    titulo: "Não levar o que não vai ficar",
    texto:
      "O que não segue para a casa nova não deve ir na carrinha. Venda, doe, peça à câmara a recolha dos monos, ou junte uma recolha de móveis ao pedido — sai antes, e não ocupa horas da mudança.",
    ligacao: { href: "/recolha-de-moveis", texto: "Recolha de móveis" },
  },
  {
    titulo: "Pouca coisa? Pequena mudança",
    texto: `Se são poucos volumes, peça uma pequena mudança ou um transporte de móveis: paga as horas que leva, com o mínimo de cada parceiro (na lista de hoje, ${minimoEmTexto(preco)}), e não um dia inteiro.`,
    ligacao: { href: "/pequenas-mudancas", texto: "Pequenas mudanças" },
  },
];

const faqsCom = (preco: PrecoPublicoDasMudancas): Array<{ question: string; answer: string }> => [
  {
    // Por extenso: é o número de um anúncio, não um preço da CLYON (e um «N €» à letra pede o IVA ao lado).
    question: "Uma mudança a dez euros à hora é fiável?",
    answer:
      "Desconfie e pergunte antes. Uma mudança leva pelo menos duas pessoas e uma carrinha, com combustível, portagens e o seguro da viatura — dificilmente cabem em dez euros por hora. Quase sempre esse número é por pessoa, não inclui a carrinha, os km ou o IVA, ou o total só aparece no fim. Pergunte: é por hora para a equipa toda? Inclui a viatura e os km? O IVA está incluído, e há fatura? Há mínimo de horas? Na CLYON o preço por hora de cada parceiro aparece para a equipa inteira, com o valor com IVA ao lado, antes de escolher.",
  },
  {
    question: "Qual é a forma mais barata de mudar de casa?",
    answer:
      "Pagar menos horas: embalar e desmontar antes, deitar fora o que não vai, ter os acessos tratados, escolher uma equipa de 2 quando a casa o permite e, se puder, um dia de semana. E comparar as propostas pelo total previsto, não só pelo preço da hora.",
  },
  {
    question: "Fica mais barato durante a semana?",
    answer: `O preço da hora é o que cada parceiro tem na lista. O que muda durante a semana é a disponibilidade: costuma haver mais parceiros livres, e por isso mais escolha. ${AO_FIM_DE_SEMANA}`,
  },
  {
    question: "Compensa alugar uma carrinha e fazer a mudança sozinho?",
    answer:
      "Com poucos volumes, sem escadas e com ajuda, pode compensar. Faça a conta inteira: o aluguer, o combustível, as portagens, o seu tempo e o risco de partir alguma coisa pelo caminho. Numa casa inteira, com andares sem elevador, a conta muda muito.",
  },
  {
    question: "Quanto custa uma mudança barata em Lisboa?",
    answer: `${precoDaMudancaNaCabeca(preco)}${exemplosDaListaNumaFrase(preco) ? ` ${exemplosDaListaNumaFrase(preco)}` : ""} O total sai das horas, dos km e do material que confirma na folha do dia.`,
  },
  {
    question: "O que faz subir o preço de uma mudança?",
    answer:
      "As horas a mais: muita coisa por embalar, andares sem elevador, a carrinha longe da porta e esperas. Depois, os km acima dos que o parceiro inclui e o material de proteção, se o pedir.",
  },
  {
    question: "Pedir propostas custa alguma coisa?",
    answer: `Não. Pedir e comparar é grátis, e as propostas chegam em menos de ${PRAZO_DE_RESPOSTA.porExtenso}. Paga ao parceiro escolhido, pelo trabalho feito.`,
  },
];

export default async function MudancasBaratasPage() {
  const preco = await precoPublicoDasMudancas();
  const faqs = faqsCom(preco);
  const url = `${SITE_URL}${CAMINHO}`;
  const oferta = ofertaDaMudanca(preco);
  const resposta = respostaCurta(preco);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${url}#service`,
        serviceType: "Mudanças residenciais",
        name: H1,
        description: "Quanto custa e como pagar menos numa mudança à hora, com propostas de parceiros aprovados em Lisboa, na Margem Sul e em Setúbal.",
        url,
        image: `${SITE_URL}${IMAGEM_DE_PARTILHA.url}`,
        provider: PRESTADOR,
        areaServed: CIDADES_MUDANCAS.map((cidade) => ({ "@type": "City", name: cidade.nome })),
        ...(oferta ? { offers: oferta } : {}),
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Mudanças", item: `${SITE_URL}/mudancas` },
          { "@type": "ListItem", position: 3, name: "Mudanças baratas", item: url },
        ],
      },
    ],
  };

  return (
    <div className="bg-gradient-to-br from-white via-emerald-50/30 to-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />

      {/* ── Topo ── */}
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pb-14 sm:pt-12">
        <h1 className="text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">{H1}</h1>
        {/* d243: a resposta directa, antes de tudo — o preço por hora, o mínimo e de onde sai o total. */}
        <div className="mt-5 max-w-3xl rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <p className="text-base font-semibold leading-relaxed text-slate-900 sm:text-lg">{resposta.hora}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{resposta.resto}</p>
        </div>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Uma mudança barata não é a que anuncia a hora mais baixa: é a que acaba em menos horas, com a equipa certa e sem
          surpresas na conta. Na CLYON a mudança paga-se à hora, ao preço do parceiro escolhido, e vê o preço
          de cada um antes de decidir. {PROMESSA_DO_PRAZO}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href={PEDIR_MUDANCA}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-emerald-600 hover:shadow-lg"
          >
            Ver os preços dos parceiros <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href={`tel:${BUSINESS_PHONE}`}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-emerald-400 hover:text-emerald-700"
          >
            <Phone className="h-4 w-4" aria-hidden="true" /> Ligar {BUSINESS_PHONE}
          </a>
        </div>
      </section>

      {/* ── O que muda o preço (d243) ── */}
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">O que muda o preço de uma mudança</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {O_QUE_MUDA_O_PRECO.map((d) => (
            <div key={d.titulo} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-slate-900">{d.titulo}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{d.texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Onde se poupa ── */}
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Onde se poupa numa mudança</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Numa mudança à hora, poupar é trabalhar menos horas — não escolher quem promete menos.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {ONDE_SE_POUPA(preco).map((d) => (
            <div key={d.titulo} className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
              <h3 className="flex items-start gap-2 text-base font-bold text-slate-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                {d.titulo}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{d.texto}</p>
              {d.ligacao && (
                <Link href={d.ligacao.href} className="mt-2 inline-block text-sm font-semibold text-emerald-700 hover:underline">
                  {d.ligacao.texto} →
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ── O preço a sério ── */}
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-2xl font-bold text-slate-900">O preço à hora, a sério</h2>
          <p className="mt-2 text-sm text-slate-600">
            Os valores são os dos parceiros da lista de hoje, para a equipa inteira, com o IVA ao lado. Cada parceiro tem o
            seu preço e o seu mínimo de horas.
          </p>
          <div className="mt-4">
            <TabelaDasMudancas compacta preco={preco} />
          </div>
          {/* d196b (03-12-2026): a calculadora, abaixo da tabela. */}
          <CalculadoraDaMudanca preco={preco} />
          <p className="mt-4 text-sm">
            <Link href="/precos/mudancas" className="font-semibold text-emerald-700 hover:underline">
              Quanto custa uma mudança, do T0 ao T4, com as contas feitas
            </Link>
          </p>
          {/* d198 (03-12-2026): os guias que explicam as horas, a escada e os km. */}
          <ul className="mt-3 space-y-1 text-sm">
            {[GUIAS_D198.horas, GUIAS_D198.semElevador, GUIAS_D198.km].map((g) => (
              <li key={g.href}>
                <Link href={g.href} className="font-semibold text-emerald-700 hover:underline">
                  {g.titulo}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Como funciona com os parceiros (d243) ── */}
      <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900">Como funciona com os parceiros</h2>
        <ol className="mt-4 space-y-3">
          {COMO_FUNCIONA.map((passo, i) => (
            <li key={passo} className="flex gap-3 text-base leading-relaxed text-slate-700">
              <span className="font-bold text-emerald-700">{i + 1}.</span>
              <span>{passo}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Comparar propostas ── */}
      <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900">Comparar propostas sem cair no barato que sai caro</h2>
        <p className="mt-4 text-base leading-relaxed text-slate-700">
          No simulador vê os parceiros disponíveis para a sua mudança, cada um com a nota de quem já trabalhou com ele, o
          preço por hora com 2 ou com 3 pessoas, o mínimo de horas, os km incluídos e se leva o material de proteção. O
          preço da hora fica congelado no pedido, e o total sai das horas, dos km e do material que confirma na folha do
          dia — não aparece um número novo no fim.
        </p>
        <p className="mt-4 text-base leading-relaxed text-slate-700">
          Compare pelo total previsto e não só pela hora: uma hora mais barata com menos gente pode acabar em mais horas, e
          um parceiro que não leva proteção pode pedir à parte o que outro já inclui. Quem faz a mudança é o parceiro
          escolhido, com a viatura e a equipa dele; a CLYON liga o pedido, guarda a proposta escrita e acompanha o trabalho.
        </p>
      </section>

      {/* ── Perguntas ── */}
      <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <FAQSection title="Perguntas sobre o preço de uma mudança barata" faqs={faqs} includeSchema={false} />
      </section>

      {/* ── Por cidade ── */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h2 className="text-xl font-bold text-slate-900">Mudanças baratas na sua cidade</h2>
        <p className="mt-2 text-sm text-slate-600">
          Os acessos e o estacionamento de cada cidade pesam nas horas — veja o que muda na sua.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {CIDADES_MUDANCAS.map((cidade) => (
            <Link
              key={cidade.slug}
              href={`/mudancas/${cidade.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Mudanças {emTerra(cidade.nome)}
            </Link>
          ))}
        </div>
      </section>

      {/* ── Os tipos de mudança ── */}
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <h2 className="text-xl font-bold text-slate-900">Que tipo de mudança é a sua?</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TIPOS_DE_MUDANCA.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-emerald-400 hover:bg-emerald-50/50"
            >
              <p className="text-sm font-bold text-slate-800">{t.titulo}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{t.resumo}</p>
            </Link>
          ))}
          <Link
            href="/mudancas"
            className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-emerald-400 hover:bg-emerald-50/50"
          >
            <p className="text-sm font-bold text-slate-800">Mudanças de casa</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">Do T0 à moradia, em Lisboa, na Margem Sul e em Setúbal.</p>
          </Link>
        </div>
      </section>

      <section className="bg-slate-50 py-12">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <CTABlock
            variant="centered"
            title="Quer ver quanto custa a sua mudança?"
            description="Descreva a mudança e compare os parceiros aprovados, com a nota e o preço por hora de cada um."
            primaryText="Abrir o simulador"
            primaryHref={PEDIR_MUDANCA}
            showWhatsApp
            showPhone
            whatsappMessage="Olá! Quero fazer uma mudança ao melhor preço. Podem ajudar-me?"
          />
        </div>
      </section>
      <TrabalheConnosco tipo="mudancas" />
    </div>
  );
}
