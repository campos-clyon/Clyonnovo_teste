import type { Metadata } from "next";
import { jsonLd } from "@/lib/json-ld";
import { og } from "@/lib/open-graph";
import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PRAZO_DE_RESPOSTA, NA_PROPOSTA_COM_IVA, AVALIACOES, MES_DAS_CONTAGENS, CIDADES_COM_PAGINA, NOTAS_EM_LINHA, BUSINESS_PHONE, notaDePrecoCompleta } from "@/lib/seo-data";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { telefoneLegivel } from "@/lib/telefone-legivel";
import { caminhoDoServicoNaCidade } from "@/lib/caminho-da-cidade";
import { emTerra } from "@/lib/preposicao-da-terra";
import { etiquetaDoCartao } from "@/lib/preco-de-referencia";
import { precoPublicoDasMudancas } from "@/lib/ler-preco-publico-das-mudancas";
import { IDENTIFICACAO } from "@/lib/identificacao-legal";
import HeroQuoteForm from "@/components/HeroQuoteForm";
import { desdeDaMudancaEmTexto } from "@/lib/tabela-das-mudancas";
import HeroBackground from "@/components/HeroBackground";
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  ClipboardList,
  Hammer,
  HardHat,
  Home,
  Leaf,
  MessageCircle,
  Package,
  Phone,
  Shield,
  Sofa,
  Star,
  Truck,
  Users,
  Warehouse,
  Wrench,
} from "lucide-react";
import { PROMESSA } from "@/lib/pagamento-na-plataforma";
import { NO_MESMO_DIA, PROMESSA_DO_PRAZO, PROPOSTAS_EM_ATE } from "@/lib/promessas-publicas";

import { SERVICOS_PUBLICOS } from "@/lib/service-categories";
import DesfileDeAvaliacoes from "@/components/DesfileDeAvaliacoes";
import TestemunhoDeUmaCliente from "@/components/TestemunhoDeUmaCliente";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { DIAS_ATE_LIBERTAR_SOZINHO } from "@/lib/trabalho";
import { ONDE_ESTA_A_NOTA, PERFIL_DO_GOOGLE_VERIFICADO } from "@/lib/avaliacoes-publicas";
import { ATE_ONDE_SE_TRABALHA } from "@/lib/fora-da-zona";

export const metadata: Metadata = {
  /*
   * O NOME DA MARCA, QUE ERA A ÚNICA PÁGINA SEM ELE — 16-10-2026.
   *
   * O «%s | CLYON» do layout não chega aqui: no Next.js o modelo só vale para
   * as páginas ABAIXO do layout, e esta está ao mesmo nível. A inicial saía
   * sem «CLYON» no título — e quem pesquisava «clyon» no Google via a Apple
   * Music e o Spotify antes de nós. `absolute` para o nome ir à frente.
   */
  title: { absolute: "CLYON — Recolha de Móveis e Esvaziamento de Casa em Lisboa" },
  // Até 155 caracteres, o essencial primeiro e sem frases cortadas: o
  // Google mostra uns 155 e corta o resto a meio (29-09-2026).
  description:
    // As mudanças entraram a 09-10-2026: eram o único serviço com página que
    // a descrição da página principal não dizia. A manutenção da casa entrou
    // a 25-10-2026, quando voltou à grelha desta página.
    `Recolha de móveis, monos, entulho, esvaziamentos, mudanças e manutenção da casa em Lisboa, Margem Sul e Setúbal: parceiros propõem ${PROPOSTAS_EM_ATE}.`,
  alternates: { canonical: "https://clyon.pt" },
  openGraph: og({
    title: "CLYON — Recolha de Móveis e Esvaziamento de Casa em Lisboa",
    description:
      "Descreva o que tem para levar e receba propostas de parceiros em Lisboa, Margem Sul e Setúbal. Propostas grátis em menos de 6 horas.",
    url: "https://clyon.pt",
  }),
};

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  recolha_moveis: Sofa,
  recolha_monos: Package,
  recolha_entulho: HardHat,
  esvaziamento_casa: Home,
  esvaziamento_apartamento: Building2,
  esvaziamento_garagem: Warehouse,
  esvaziamento_sotao: Home,
  esvaziamento_cave: Building2,
  esvaziamento_empresa: Warehouse,
  mudanca: Truck,
  montagem_moveis: Wrench,
  jardinagem: Leaf,
  manutencao_casa: Hammer,
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  recolha_moveis: { bg: "bg-cyan-50", text: "text-acao" },
  // Os tons -600 davam 3,2 a 4,0:1 no preço em letra pequena, sobre branco
  // (Lighthouse, 28-10-2026); os -700 passam os 4,5:1 com a mesma cor.
  recolha_monos: { bg: "bg-amber-50", text: "text-amber-700" },
  recolha_entulho: { bg: "bg-orange-50", text: "text-orange-700" },
  esvaziamento_casa: { bg: "bg-emerald-50", text: "text-emerald-700" },
  esvaziamento_apartamento: { bg: "bg-blue-50", text: "text-blue-700" },
  esvaziamento_garagem: { bg: "bg-slate-100", text: "text-slate-700" },
  esvaziamento_sotao: { bg: "bg-teal-50", text: "text-teal-700" },
  esvaziamento_cave: { bg: "bg-indigo-50", text: "text-indigo-700" },
  esvaziamento_empresa: { bg: "bg-slate-100", text: "text-slate-700" },
  mudanca: { bg: "bg-violet-50", text: "text-violet-700" },
  montagem_moveis: { bg: "bg-rose-50", text: "text-rose-700" },
  jardinagem: { bg: "bg-lime-50", text: "text-lime-700" },
  manutencao_casa: { bg: "bg-sky-50", text: "text-sky-700" },
};

/*
 * Os preços da grelha vivem em src/lib/precos-publicos.ts.
 *
 * Estavam aqui, escritos à mão, e este era o único sítio do site a tê-los —
 * o que fez com que as páginas de serviço, os metadados e os dados
 * estruturados fossem divergindo cada um para seu lado. A recolha de entulho
 * chegou a dizer 80 € no texto, 120 no schema e 90 no motor, na mesma manhã.
 */

const HERO_PILLS = [
  { id: "recolha_moveis", label: "Móveis", href: "/recolha-de-moveis" },
  { id: "recolha_entulho", label: "Entulho", href: "/recolha-de-entulho" },
  { id: "esvaziamento_casa", label: "Esvaziamento", href: "/esvaziamento-de-casas" },
  { id: "recolha_monos", label: "Monos", href: "/recolha-de-monos" },
  { id: "mudanca", label: "Mudança", href: "/mudancas" },
];

const PLATFORM_STATS = [
  {
    value: `${AVALIACOES.notaGoogle} ★`,
    label: "Nota no Google",
    // "Baseado em opiniões reais" não diz nada que se possa abrir e conferir.
    // Dizer ONDE é que elas estão é o que transforma a frase numa prova. Só o
    // Google desde 28-10-2026 (dono): a nota da Fixando saiu de todo o site.
    sub: ONDE_ESTA_A_NOTA,
    // amber-500 dava 2,1:1 sobre branco; o 600 passa os 3:1 de letra grande.
    accent: "text-amber-600",
  },
  // d185: o número de avaliações só volta com o perfil do Google verificado.
  ...(PERFIL_DO_GOOGLE_VERIFICADO ? [{
    // Era `value: "188"`, escrito à mão. Não vinha de constante, não vinha da
    // base, não era contado em lado nenhum — não tinha origem. Um número de
    // prova social que ninguém consegue confirmar é pior do que não ter número.
    // Era o total das duas fontes (165), que nenhum perfil mostra: cada fonte
    // com o seu número, e o mês em que foi contado (d1, 28-10-2026).
    value: String(AVALIACOES.google),
    // "Avaliações verificadas" prometia uma verificação que ninguém faz. O
    // que é verdade, e se confere, é onde elas estão — 30-09-2026.
    label: "Avaliações no Google",
    sub: `Contadas em ${MES_DAS_CONTAGENS}`,
    accent: "text-acao",
  }] : []),
  /*
   * Saiu daqui "9 — Categorias de serviço — Casa, jardim e mais".
   *
   * É catálogo de produto. Ninguém escolhe quem lhe leva o sofá por o site ter
   * nove categorias em vez de sete — é um número sobre a plataforma, não sobre
   * o problema de quem está a ler. No lugar dele entra a pergunta que a pessoa
   * faz mesmo: quanto tempo até ter resposta.
   */
  {
    value: PRAZO_DE_RESPOSTA.curto,
    label: "Para receber propostas",
    // Dizia "Muitos no próprio dia": um número que ninguém mede, e a data do
    // trabalho é combinada com o profissional, não prometida aqui.
    sub: "De parceiros da sua zona",
    accent: "text-emerald-600",
  },
  {
    /*
     * Era "24+", escrito à mão, e a secção "Onde estamos" dizia "mais de 24"
     * com dezasseis nomes ao lado — um deles sem página. Passa a ser a lista
     * das localidades com página própria, contada — 30-09-2026.
     */
    value: String(CIDADES_COM_PAGINA.length),
    label: "Localidades na zona coberta",
    sub: "Lisboa · Margem Sul · Setúbal",
    accent: "text-blue-600",
  },
];

const HOW_IT_WORKS = [
  {
    icon: ClipboardList,
    title: "Descreva o trabalho",
    description:
      // Dizia "Use o simulador em 2 minutos: tipo de serviço, morada, acesso e
    // fotos." — "simulador" é o nome que o produto tem cá dentro, e "tipo de
    // serviço" e "acesso" são rótulos de campos de formulário a viver dentro
    // de uma frase. Ninguém pensa "vou indicar o acesso": pensa "há elevador?".
    "Diga o que tem para levar, onde é e se há elevador. Duas fotos e as propostas ficam mais certas.",
  },
  {
    icon: CheckCircle2,
    title: "Receba propostas e escolha",
    description:
      /*
       * Dizia "Confirmamos preço e data — Ligamos-lhe a confirmar o preço e a
       * combinar o dia". É o modelo de quando a CLYON fazia os trabalhos: um
       * preço dela, dito ao telefone. Hoje o preço é de cada profissional e
       * chega por escrito — 30-09-2026.
       */
      `Parceiros da sua zona respondem com o preço deles, já com a taxa da plataforma, em menos de ${PRAZO_DE_RESPOSTA.porExtenso}. ${NA_PROPOSTA_COM_IVA} Compara e aceita a que quiser — ou nenhuma.`,
  },
  {
    icon: Truck,
    title: "Parceiro na sua porta",
    description:
      // "O espaço fica limpo e pronto a usar" era uma promessa sobre o trabalho
      // de outra pessoa. O que a plataforma garante é o passo seguinte.
      // As fotografias do resultado são opcionais desde 26-10-2026 (d22):
      // sem elas, confirma a CLYON com o cliente (`prazoCorre`, trabalho.ts).
      `O parceiro que escolheu faz o trabalho no dia que combinarem e marca-o como feito. Só confirma quando estiver feito — se não disser nada, fica confirmado ${DIAS_ATE_LIBERTAR_SOZINHO} dias depois.`,
  },
];

const GUARANTEES = [
  {
    icon: BadgeCheck,
    title: "Sabe quem vai a sua casa",
    // Era `stat: "100%"` com "com historial verificado" ao lado. Cem por
    // cento de quê? É uma política interna escrita como se fosse uma
    // conquista, e não há forma nenhuma de a pessoa a confirmar. A nota e o
    // número de avaliações, esses, abrem-se e contam-se.
    stat: `${AVALIACOES.notaGoogle} ★`,
    statLabel: PERFIL_DO_GOOGLE_VERIFICADO ? `no Google, em ${AVALIACOES.google} avaliações (${MES_DAS_CONTAGENS})` : "de nota no Google, dada pelos clientes",
    description:
      // Dizia "Todos os profissionais passam por verificação de identidade e
      // avaliação de qualidade contínua. Nenhum profissional sem historial
      // entra na plataforma." — política de plataforma, escrita de dentro
      // para dentro. "Operacionais" é palavra que nenhum cliente usa, e a
      // frase falava sobre quem se admite, não sobre o que ele ganha com
      // isso. Passa a dizer o que lhe interessa: quem lhe bate à porta.
      //
      // 30-09-2026: saiu "verificação de identidade" e "quem não tem
      // historial não recebe pedidos". Nenhuma das duas existe no código — a
      // elegibilidade (profissional-elegivel.ts) olha para a aprovação, o
      // raio e as categorias. O que existe é a candidatura lida por uma
      // pessoa antes de haver conta (candidaturas.ts), e o perfil com nota e
      // trabalhos no cartão de cada proposta.
      "Veja o nome, a nota e os trabalhos do parceiro antes de aceitar. Cada candidatura é lida por uma pessoa da CLYON antes de a conta ser aberta.",
    gradient: "from-cyan-400 to-cyan-500",
    glow: "shadow-cyan-500/40",
    iconBg: "bg-gradient-to-br from-cyan-400 to-cyan-600",
  },
  {
    icon: Shield,
    title: "O preço que combina é o que paga",
    // Era `stat: "€0"` em 48 px. Um zero em destaque, ao lado de dois cartões
    // com números que crescem, lê-se como erro de cálculo antes de se ler
    // como garantia — o olho procura a quantidade e encontra nada.
    stat: "Por escrito",
    statLabel: "antes de começar",
    description:
      /*
       * Dizia "Não há adicionais no fim, nem negociação à porta". Metade era
       * falsa: o valor é dado à distância e confirma-se no local
       * (orcamento-a-distancia.ts), e um item a mais tem preço
       * (itens-a-mais.ts). A regra verdadeira é a de agora — o acréscimo
       * combina-se antes de começar, fica registado, e depois de feito não
       * sobe (docs/plano-ajuste-no-local.md) — 30-09-2026.
       */
      "O valor fica combinado por escrito antes de começar. Se no local houver mais do que descreveu, o parceiro diz-lhe o novo valor antes de começar, e só avança se aceitar — a correcção fica registada na plataforma. Depois do trabalho feito, não acresce nada.",
    gradient: "from-emerald-400 to-emerald-500",
    glow: "shadow-emerald-500/40",
    iconBg: "bg-gradient-to-br from-emerald-400 to-emerald-600",
  },
  {
    icon: Clock,
    // Dizia "menos de 48 horas" e "<48h" em letra gigante, dois ecrãs abaixo
    // do hero que promete 24 — e na secção cujo título é "Construída para
    // inspirar confiança". Pior: a descrição por baixo já dizia "no próprio
    // dia", ou seja o cartão contradizia-se a si próprio. Todo o resto do
    // site diz 6 horas; este era o único sítio com outro número.
    // O título era `PRAZO_DE_RESPOSTA.frase` — "Resposta em menos de 24
    // horas" — com "<6h · tempo médio de resposta" em letra gigante mesmo ao
    // lado. O cartão dizia duas vezes a mesma coisa e não dizia o que isso
    // muda para quem lê.
    title: "Não fica à espera de resposta",
    stat: PRAZO_DE_RESPOSTA.curto,
    statLabel: "para receber propostas",
    description:
      // "A maioria recebe confirmação de data no próprio dia" era uma
      // estatística que ninguém tira. A data é do profissional que escolher.
      `Descreva o que tem para levar. ${PROMESSA_DO_PRAZO}`,
    gradient: "from-violet-400 to-violet-500",
    glow: "shadow-violet-500/40",
    iconBg: "bg-gradient-to-br from-violet-400 to-violet-600",
  },
];

/*
 * As respostas foram reescritas a 30-09-2026 na voz da plataforma. Diziam "a
 * equipa desmonta", "trabalhamos com", "o simulador dá um valor exacto em 2
 * minutos" — e a CLYON não desmonta, e o simulador não mostra valor nenhum ao
 * cliente desde 18-09-2026 (sem-estimativa-para-o-cliente.test.ts). O schema
 * lê esta mesma lista, por isso o que o Google vê muda com o que se lê.
 */
/** As mudanças na secção «Onde estamos» — as páginas existem em /mudancas/<cidade>. */
const MUDANCAS_NA_PAGINA_INICIAL = [
  { slug: "lisboa", nome: "Lisboa" },
  { slug: "almada", nome: "Almada" },
  { slug: "seixal", nome: "Seixal" },
  { slug: "setubal", nome: "Setúbal" },
  { slug: "cascais", nome: "Cascais" },
  { slug: "amadora", nome: "Amadora" },
];

const homeFaqs = [
  {
    question: "Quanto custa a recolha de monos ou móveis?",
    answer:
      `O valor depende do volume, dos acessos, do tipo de material, da urgência e de ser preciso desmontar. Descreva o pedido com fotografias e recebe em menos de ${PRAZO_DE_RESPOSTA.porExtenso} as propostas dos parceiros da sua zona, cada uma com o preço já com a taxa da plataforma.`,
  },
  {
    question: "Recolhem no mesmo dia?",
    answer:
      NO_MESMO_DIA,
  },
  {
    question: "Retiram sofás, colchões e eletrodomésticos?",
    answer:
      "Sim. Sofás, camas, colchões, armários, eletrodomésticos e outros volumes grandes — desde que os indique no pedido, para a proposta já contar com eles.",
  },
  {
    question: "Fazem desmontagem de móveis?",
    answer:
      "Sim, quando é preciso. Indique-o no pedido: o parceiro desmonta e retira os móveis a partir do interior do imóvel, e a desmontagem entra na proposta.",
  },
  {
    // 09-10-2026: as seis perguntas eram todas de recolhas.
    question: "Também tratam de mudanças?",
    answer:
      `Sim. Mudanças de casa e de escritório, pequenas mudanças e o transporte de um só móvel, com o mesmo pedido: descreva o que vai e as duas moradas, e receba propostas de parceiros da zona em menos de ${PRAZO_DE_RESPOSTA.porExtenso}.`,
  },
  {
    question: "Atendem empresas e condomínios?",
    answer:
      "Sim. A CLYON recebe pedidos de particulares, senhorios, empresas, equipas de obra e condomínios que precisam de recolha ou esvaziamento.",
  },
  {
    question: "O destino dos resíduos é responsável?",
    answer:
      // Quem transporta é o profissional (Termos, §2), e a plataforma
      // obriga-o às autorizações da lei (Termos, §10 e §11). "O resto vai
      // para centros licenciados" era uma garantia da CLYON sobre o camião de
      // outra pessoa; agora diz-se de quem é a obrigação.
      `O que ainda serve pode seguir para reutilização ou doação; o resto tem de ir para um operador licenciado. Quem transporta é o parceiro, e as regras da plataforma obrigam-no a ter as autorizações que a lei exige para transportar resíduos. A CLYON está registada como operador de resíduos na Agência Portuguesa do Ambiente, com o número ${IDENTIFICACAO.codigoAPA}.`,
  },
];

const homeFaqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: homeFaqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

export const revalidate = 3600;

export default async function HomePage() {
  // O «desde» das mudanças é o da lista de parceiros, lido da base (d2 de 22/11).
  const pp = await precoPublicoDasMudancas();
  return (
    <div className="min-h-screen bg-white">

      {/* ── HERO ──────────────────────────────────────────────────── */}
      <section className="sob-o-menu relative overflow-hidden">
        <HeroBackground />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:grid lg:min-h-[560px] lg:grid-cols-[1fr_420px] lg:items-center lg:gap-12 lg:px-8 lg:py-0 xl:grid-cols-[1fr_460px]">

          {/* ── Left: copy ───────────────────────────────────────────── */}
          <div className="mb-8 lg:mb-0">

            {/*
              A CLYON NÃO RETIRA NADA — LIGA QUEM RETIRA.

              O subtítulo dizia "Os profissionais retiram sofás, armários, colchões...". É a
              voz de quem executa, e a CLYON deixou de executar: é plataforma.
              Quem vai a casa, desmonta e carrega é o profissional. (A factura,
              quando o cliente a pede, é da parceira — ver
              `ENTIDADE_QUE_FACTURA`; corrigido a 30-09-2026.)

              O problema não é de estilo. Estava escrito na segunda linha mais
              visível do site, e a linha de baixo — nas garantias — já dizia o
              contrário: "profissionais". O site comunicava os dois
              modelos ao mesmo tempo, e o que ganhava a atenção era justamente
              o que está a ser abandonado.

              Regra, daqui para a frente: a CLYON ORGANIZA, CONFIRMA e GARANTE;
              o profissional EXECUTA. Nada de "retiramos", "levamos" ou "a
              equipa atribuída" em página que o cliente veja.
            */}
            {/* H1 */}
            <h1 className="text-[1.75rem] font-bold leading-[1.15] tracking-tight text-tinta sm:text-4xl lg:text-[3.2rem] lg:leading-[1.1]">
              Recolha de móveis{" "}
              <span className="text-acao">e esvaziamento</span>{" "}
              em Lisboa{" "}
              {/* O espaço acima é para o texto: sem ele o Google lia «em
                  Lisboacom profissionais» — o bloco separa no
                  ecrã, não no texto (14-10-2026). */}
              {/*
                "com profissionais" vive DENTRO do h1 e não a
                seguir a ele: é posicionamento, e o posicionamento tem de estar
                no cabeçalho que o Google lê. Mas fica em corpo mais pequeno,
                porque a frase inteira ao tamanho do título dava cinco linhas
                num telemóvel — e empurrava o formulário para fora da dobra,
                que é o único elemento da página que gera receita.
              */}
              <span className="mt-1.5 block text-base font-semibold text-tinta-fraca sm:text-lg">
                com parceiros da sua zona
              </span>
            </h1>

            {/* Subtitle */}
            <p className="mt-4 text-sm leading-relaxed text-slate-500 sm:mt-5 sm:max-w-lg sm:text-base lg:text-lg">
              Descreva o que tem para levar e receba propostas de parceiros. Sofás, armários, colchões, monos e esvaziamentos
              completos, em Lisboa, Margem Sul e Setúbal — com propostas
              grátis em menos de {PRAZO_DE_RESPOSTA.porExtenso}.
            </p>

            {/* Category pills */}
            <div className="mt-5 flex flex-wrap gap-2 sm:mt-7">
              {HERO_PILLS.map((pill) => (
                <Link
                  key={pill.id}
                  href={pill.href}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 bg-white/60 px-4 text-sm font-medium text-slate-700 backdrop-blur-sm transition-all hover:border-cyan-400 hover:bg-cyan-50 hover:text-acao-hover"
                >
                  {pill.label}
                </Link>
              ))}
              <Link
                href="/simulador"
                className="inline-flex min-h-[44px] items-center rounded-full border border-cyan-200 bg-cyan-50 px-4 text-sm font-semibold text-acao backdrop-blur-sm transition-all hover:border-cyan-400 hover:bg-cyan-100"
              >
                Ver todos
              </Link>
            </div>

            {/* Trust signals */}
            <div className="mt-5 flex flex-wrap items-center gap-2 sm:mt-8 sm:gap-4">
              <span className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm">
                <span className="text-amber-500">★★★★★</span>
                <span>{NOTAS_EM_LINHA}</span>
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-slate-500 sm:text-sm">
                Propostas em {PRAZO_DE_RESPOSTA.curto}
              </span>
              <span className="hidden text-slate-300 sm:inline">·</span>
              <a
                href={`${WHATSAPP_DA_CLYON}?text=Ol%C3%A1!%20Gostava%20de%20pedir%20um%20or%C3%A7amento%20%C3%A0%20CLYON.`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 text-sm text-slate-500 transition hover:text-acao-hover sm:flex"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
              {/* O telefone à vista (14-10-2026): no topo só havia WhatsApp e «Entrar»,
                  e quem esvazia a casa de um familiar muitas vezes prefere ligar. No
                  telemóvel o Ligar está na barra de baixo. */}
              <span className="hidden text-slate-300 sm:inline">·</span>
              <a
                href={`tel:${BUSINESS_PHONE}`}
                className="hidden items-center gap-1.5 text-sm text-slate-500 transition hover:text-acao-hover sm:flex"
              >
                <Phone className="h-4 w-4" />
                Ligar {telefoneLegivel(BUSINESS_PHONE)}
              </a>
            </div>

            {/*
              QUEM FAZ O TRABALHO, DITO NO TOPO (14-10-2026). Os Termos falam de
              uma plataforma que liga clientes a profissionais independentes; o
              topo da página não o dizia, e as avaliações falam da «equipa».
            */}
            <p className="mt-3 text-xs leading-relaxed text-slate-500 sm:text-sm">
              Quem faz o trabalho é o parceiro escolhido. A CLYON junta as
              propostas, e o preço fica fechado antes de começar.
            </p>
          </div>

          {/* ── Right: form ──────────────────────────────────────────── */}
          <div className="lg:py-14">
            <HeroQuoteForm desdeDaMudanca={desdeDaMudancaEmTexto(pp)} />
          </div>
        </div>
      </section>

      {/* ── STATS BAR ─────────────────────────────────────────────── */}
      <section className="border-b border-[#E2EEF3] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Invisível, mas existe: sem ele estes números ficavam pendurados
              em cabeçalho nenhum, e quem navega por headings saltava-os. */}
          <h2 className="sr-only">A CLYON em números</h2>
          <div className="grid grid-cols-2 divide-x divide-[#E2EEF3] md:grid-cols-4">
            {PLATFORM_STATS.map((stat) => (
              <div key={stat.label} className="px-4 py-6 text-center sm:px-6 sm:py-8">
                <div className={`text-2xl font-bold sm:text-3xl ${stat.accent}`}>{stat.value}</div>
                <div className="mt-0.5 text-sm font-semibold text-tinta">{stat.label}</div>
                <div className="mt-0.5 text-xs text-tinta-fraca">{stat.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────────── */}
      <section className="secao bg-[#F4F8FB]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center sm:mb-16">
            <h2 className="text-2xl font-bold tracking-tight text-tinta sm:text-4xl lg:text-5xl">
              Simples do início ao fim
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 sm:mt-4 sm:text-base lg:text-lg">
              Do pedido à porta fechada — sem chamadas desnecessárias, sem orçamentos que nunca chegam.
            </p>
          </div>

          <div className="relative grid gap-10 md:grid-cols-3 md:gap-8">
            {/* Dashed animated line — only between steps on desktop */}
            <div
              className="step-line pointer-events-none absolute top-[40px] hidden h-[2px] md:block lg:top-[52px]"
              style={{ left: "18%", right: "18%" }}
              aria-hidden="true"
            />

            {HOW_IT_WORKS.map((step, i) => (
              <div
                key={step.title}
                className="step-enter relative flex flex-col items-center text-center"
                style={{ animationDelay: `${i * 180}ms` }}
              >
                {/* Icon with float animation + pulse ring */}
                <div className="relative">
                  <span
                    className="step-pulse-ring absolute inset-0 rounded-2xl bg-cyan-400 sm:rounded-3xl"
                    style={{ animationDelay: `${i * 400}ms` }}
                    aria-hidden="true"
                  />
                  <div
                    className="step-icon relative z-10 flex h-[80px] w-[80px] items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-cyan-600 shadow-xl shadow-cyan-500/30 transition-transform duration-300 hover:scale-110 hover:rotate-3 sm:h-[104px] sm:w-[104px] sm:rounded-3xl"
                    style={{ animationDelay: `${i * 400}ms` }}
                  >
                    <step.icon className="h-9 w-9 text-white sm:h-12 sm:w-12" strokeWidth={2.2} />
                    <span className="absolute -right-2 -top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-[#0B1929] text-xs font-bold text-white shadow-md ring-4 ring-[#F4F8FB] sm:h-8 sm:w-8 sm:text-sm">
                      {i + 1}
                    </span>
                  </div>
                </div>

                <h3 className="mt-5 text-lg font-bold text-tinta sm:mt-8 sm:text-2xl">{step.title}</h3>
                <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-600 sm:mt-3 sm:text-base">
                  {step.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <Link
              href="/simulador"
              className="inline-flex items-center rounded-xl bg-acao px-7 py-3.5 text-sm font-semibold text-white shadow-md shadow-cyan-500/20 transition-all hover:-translate-y-0.5 hover:bg-acao-hover"
            >
              Iniciar pedido agora
            </Link>
          </div>
        </div>
      </section>

      {/* ── SERVICES ──────────────────────────────────────────────── */}
      <section className="secao bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/*
            A GRELHA DE SERVIÇOS NÃO TINHA TÍTULO.

            Entrava direta nos cartões, e os nomes dos serviços são <h3> sem
            um <h2> antes — salto de nível, que é falha do critério 1.3.1 das
            WCAG. Para quem navega por cabeçalhos, a página tinha um buraco
            entre "Simples do início ao fim" e "Construída para inspirar
            confiança", exatamente onde deviam estar os serviços.

            E porque a secção anterior TAMBÉM está em #F4F8FB, os nove cartões
            de preço liam-se como se fossem um quarto passo do processo. Esta
            secção passa a branco: é a mesma correcção vista de dois lados.

            É também SEO. A lista completa de serviços com preços é o conteúdo
            mais valioso da homepage e não tinha um cabeçalho que o Google
            pudesse associar a uma intenção de pesquisa.
          */}
          <div className="mb-8 text-center sm:mb-12">
            {/* "O que podemos levar" — a CLYON não leva nada; quem pede escolhe
                quem leva (30-09-2026). E os números da grelha são de
                referência: o preço a sério é o da proposta. */}
            <h2 className="text-2xl font-bold text-tinta sm:text-3xl lg:text-4xl">
              O que pode pedir
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-tinta-fraca sm:text-base">
              {/* d185: o número sai da grelha de baixo (dizia «Nove serviços» com 12 cartões). */}
              {SERVICOS_PUBLICOS.filter((c) => c.id !== "outro").length} serviços, com valores de referência à vista. O
              preço a sério é a proposta que recebe.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {SERVICOS_PUBLICOS.filter((c) => c.id !== "outro").map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id] ?? Star;
              const colors = CATEGORY_COLORS[cat.id] ?? { bg: "bg-cyan-50", text: "text-acao" };
              const price = etiquetaDoCartao(cat.id, pp);
              return (
                <Link
                  key={cat.id}
                  href={cat.href}
                  className="group flex flex-col rounded-xl border border-[#E2EEF3] bg-white p-3 shadow-sm transition-all hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md sm:p-3.5"
                >
                  <div className="flex items-start gap-2.5">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${colors.bg}`}>
                      <Icon className={`h-[18px] w-[18px] ${colors.text}`} strokeWidth={2} />
                    </div>
                    <h3 className="text-xs font-bold leading-snug text-tinta sm:text-sm">{cat.label}</h3>
                  </div>
                  <p className="mt-2 flex-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500 sm:text-xs">
                    {cat.description}
                  </p>
                  {price && (
                    <div className={`mt-2.5 text-xs font-bold sm:text-sm ${colors.text}`}>
                      {price}
                    </div>
                  )}
                </Link>
              );
            })}
          </div>

          {/*
            A nota do IVA e da taxa, escrita uma vez em seo-data.ts.

            Dizia aqui que cada profissional facturava no seu regime. Deixou de
            ser assim a 22-09-2026 — a factura é da parceira, sempre a 23 % —,
            e desde 29-09-2026 o preço de cada proposta já traz a taxa da
            plataforma. A nota diz as duas coisas (30-09-2026).
          */}
          <p className="mx-auto mt-6 max-w-2xl text-center text-[13px] leading-relaxed text-tinta-fraca">
            {notaDePrecoCompleta(agoraDoModelo())}
          </p>
        </div>
      </section>

      {/* ── GUARANTEES ────────────────────────────────────────────── */}
      <section className="secao bg-[#F4F8FB]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 text-center sm:mb-14">
            {/*
              ISTO FALAVA DA PLATAFORMA, NÃO DE QUEM ESTÁ A LER.

              Dizia "Construída para inspirar confiança" e "Cada detalhe foi
              pensado para eliminar incerteza". As duas frases são a empresa a
              falar do seu próprio processo: "construída" e "pensado" são
              palavras de quem faz o produto, não de quem precisa de esvaziar
              a casa da mãe.

              A secção passa a responder às três perguntas que as pessoas
              fazem mesmo, por esta ordem: quem me entra em casa, quanto vou
              pagar no fim, e quando é que sei alguma coisa.
            */}
            <h2 className="text-2xl font-bold text-tinta sm:text-4xl lg:text-5xl">
              Antes de deixar entrar alguém em casa
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 sm:text-base lg:text-lg">
              Três perguntas que toda a gente faz. As respostas estão aqui, antes de
              pedir seja o que for.
            </p>
          </div>

          <div className="grid gap-4 sm:gap-6 md:grid-cols-3">
            {GUARANTEES.map((g, i) => (
              <div
                key={g.title}
                className="guarantee-card group relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.07)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_40px_-8px_rgba(0,0,0,0.11)] sm:rounded-3xl sm:p-8"
                style={{ animationDelay: `${i * 0.15}s` }}
              >
                {/* gradient top border */}
                <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${g.gradient}`} />

                {/* icon */}
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${g.iconBg} shadow-lg ${g.glow} transition-transform duration-300 group-hover:scale-110 sm:h-14 sm:w-14 sm:rounded-2xl`}>
                  <g.icon className="h-5 w-5 text-white sm:h-7 sm:w-7" />
                </div>

                {/* stat */}
                <div className="mt-4 sm:mt-6">
                  <span className={`bg-gradient-to-r ${g.gradient} bg-clip-text text-3xl font-black text-transparent sm:text-5xl`}>
                    {g.stat}
                  </span>
                  <span className="ml-2 text-xs font-medium text-tinta-fraca sm:text-sm">{g.statLabel}</span>
                </div>

                <h3 className="mt-2 text-base font-bold text-tinta sm:mt-3 sm:text-xl">{g.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500 sm:mt-3 sm:text-base">{g.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── REVIEWS ───────────────────────────────────────────────── */}
      <section className="secao bg-white">
        <div className="mb-8 text-center px-4 sm:mb-12">
          <h2 className="text-2xl font-bold text-tinta sm:text-3xl lg:text-4xl">
            O que dizem os nossos clientes
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-500 sm:text-base lg:text-lg">
            Histórias reais de quem já usou a CLYON em Lisboa, Margem Sul e Setúbal.
          </p>
        </div>

        <DesfileDeAvaliacoes />

        {/* O comentário de uma cliente (d169, 30-11-2026), sem estrelas desenhadas. */}
        <TestemunhoDeUmaCliente className="mt-8" />

        <div className="mt-10 text-center">
          <Link
            href="/avaliacoes"
            className="inline-flex items-center text-sm font-semibold text-acao hover:text-acao-hover"
          >
            Ver mais testemunhos
          </Link>
        </div>
      </section>

      {/* ── COVERAGE ──────────────────────────────────────────────── */}
      <section className="secao bg-[#F4F8FB]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-16">
            <div>
              <h2 className="text-2xl font-bold text-tinta sm:text-3xl lg:text-4xl">Onde estamos</h2>
              {/*
                "Já cobrimos mais de 24 localidades", com dezasseis nomes
                escritos à mão ao lado — e um deles, Azeitão, sem página. Passa
                a ser a lista das localidades com página, e o número é o
                tamanho dela (30-09-2026). Fora destas zonas não se promete nem
                se recusa: depende de haver profissional.
              */}
              <p className="mt-3 max-w-md text-sm text-slate-600 sm:mt-4 sm:text-base lg:text-lg">
                Lisboa, Margem Sul e Setúbal — {CIDADES_COM_PAGINA.length} localidades com página própria.{" "}
                {ATE_ONDE_SE_TRABALHA}
              </p>
              <div className="mt-8 flex flex-wrap gap-2">
                {/* Ligações, e não etiquetas (14-10-2026, auditoria de SEO): as 26
                    terras eram texto, e a página com mais autoridade do site não
                    passava nada às páginas delas. Vão à recolha de móveis, o
                    serviço com mais procura. */}
                {CIDADES_COM_PAGINA.map((city) => (
                  <Link
                    key={city.slug}
                    href={caminhoDoServicoNaCidade("recolha-moveis", city.slug)}
                    title={`Recolha de móveis ${emTerra(city.name)}`}
                    className="rounded-xl border border-[#E2EEF3] bg-white px-3.5 py-1.5 text-sm font-medium text-tinta shadow-sm transition hover:border-cyan-300 hover:text-acao-hover"
                  >
                    {city.name}
                  </Link>
                ))}
              </div>
              {/* As mudanças, por cidade — 09-10-2026. Cada uma com a sua
                  preposição desde 14-10-2026: «no Seixal», «na Amadora». */}
              <p className="mt-6 text-sm text-slate-600">
                Mudanças{" "}
                {MUDANCAS_NA_PAGINA_INICIAL.map((c, i) => (
                  <span key={c.slug}>
                    {i > 0 && (i === MUDANCAS_NA_PAGINA_INICIAL.length - 1 ? " e " : ", ")}
                    {emTerra(c.nome).slice(0, -c.nome.length)}
                    <Link href={`/mudancas/${c.slug}`} className="font-medium text-acao hover:underline">
                      {c.nome}
                    </Link>
                  </span>
                ))}
                {" — "}
                <Link href="/mudancas" className="font-medium text-acao hover:underline">
                  todas as cidades
                </Link>
                .
              </p>
            </div>

            <div className="relative overflow-hidden rounded-3xl ring-1 ring-[#B8DDEE]">
              <Image
                src="/mapa-cobertura.webp"
                alt="Mapa de cobertura CLYON — Lisboa, Margem Sul e Setúbal"
                width={1123}
                height={644}
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="h-auto w-full"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── FOR PROFESSIONALS ─────────────────────────────────────── */}
      <section className="secao bg-tinta text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between lg:gap-16">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold text-white sm:text-3xl lg:text-4xl">
                Tem uma empresa de remoções ou transportes?
              </h2>
              <p className="mt-3 text-sm text-slate-300 sm:mt-4 sm:text-base lg:text-lg">
                {/* Dizia "pedidos verificados" e "sem leads frios". "Lead" é a
                    palavra de quem compra tráfego — e este bloco fala com um
                    homem que tem uma carrinha, não com um gestor de campanhas. */}
                Receba pedidos de clientes que já disseram o que querem e quando. Sem
                gastar em publicidade e sem ligar a quem não atende.
              </p>
              <div className="mt-7 flex flex-wrap gap-6">
                {/* "Clientes verificados" e "Sem leads falhados" prometiam o que
                    ninguém verifica. O que é verdade: cada pedido é conferido
                    pela CLYON antes de lhe chegar (portao-da-analise.test.ts),
                    e não se paga por contacto — 30-09-2026. */}
                {[
                  { icon: Users, label: "Pedidos revistos pela CLYON" },
                  { icon: Shield, label: "Sem pagar por contactos" },
                  { icon: BadgeCheck, label: PROMESSA.seloDaPaginaInicial },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-2 text-sm font-medium text-slate-200">
                    <item.icon className="h-4 w-4 text-marca" />
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex-shrink-0">
              {/*
                ABRE O FORMULÁRIO, E NÃO O WHATSAPP.

                Mandava para uma conversa por escrever no 931 632 622. Quem
                carregava saía do site e caía numa caixa de mensagens com
                dezenas de outras — sem nome, sem zona, sem os serviços que
                faz, e sem ficar registado em lado nenhum. Quem não escrevesse
                naquela hora, perdia-se; e quem escrevesse ficava à espera de
                alguém que estava a atender clientes.

                Agora preenche seis campos, a candidatura fica na base, e
                aparece no backoffice para aprovação. A porta continua a ser o
                convite — o que muda é que quem bate a ela fica registado.
              */}
              <Link
                href="/quero-ser-parceiro"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-acao px-8 text-base font-semibold text-white shadow-lg shadow-cyan-500/20 transition-all hover:-translate-y-0.5 hover:bg-acao-hover"
              >
                Tornar-me parceiro
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────── */}
      <section className="secao bg-white">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 text-center sm:mb-12">
            <h2 className="text-2xl font-bold text-tinta sm:text-3xl lg:text-4xl">
              Perguntas frequentes
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-500 sm:text-base">
              Respostas às dúvidas mais comuns sobre recolha de móveis, entulho e esvaziamento em Lisboa.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2EEF3] bg-[#F4F8FB] px-4 sm:px-6 lg:px-8">
            <Accordion type="single" collapsible>
              {homeFaqs.map((faq) => (
                <AccordionItem
                  key={faq.question}
                  value={faq.question}
                  className="border-[#E2EEF3]"
                >
                  <AccordionTrigger className="text-left text-sm font-semibold text-tinta hover:no-underline sm:text-base">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-xs leading-relaxed text-slate-500 sm:text-sm">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ─────────────────────────────────────────────── */}
      <section className="secao bg-[#F4F8FB]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-cyan-50 via-white to-blue-50 px-5 py-10 text-center ring-1 ring-[#E2EEF3] sm:rounded-3xl sm:px-12 sm:py-16">
            <h2 className="text-xl font-bold text-tinta sm:text-3xl lg:text-4xl">
              Pronto para libertar espaço?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 sm:mt-4 sm:text-base lg:text-lg">
              {/* "Confirme os detalhes e receba uma resposta clara" pede uma
                  acção e promete um adjectivo. Isto diz o que se recebe — e
                  desde 30-09-2026 diz de quem: "respondemos com um preço" era
                  a CLYON a pôr preço num trabalho que não faz. */}
              Diga o que tem para levar e receba propostas por escrito, não telefonemas.
            </p>
            <div className="mt-6 flex flex-col items-center gap-3 sm:mt-8 sm:flex-row sm:justify-center">
              <Link
                href="/simulador"
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-acao px-6 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 transition-all hover:-translate-y-0.5 hover:bg-acao-hover sm:h-12 sm:w-auto sm:px-8 sm:text-base"
              >
                Pedir Orçamento Grátis
              </Link>
              <a
                href={`${WHATSAPP_DA_CLYON}?text=Ol%C3%A1!%20Gostava%20de%20pedir%20um%20or%C3%A7amento%20%C3%A0%20CLYON.`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 text-sm font-semibold text-whatsapp-tinta transition-all hover:-translate-y-0.5 hover:bg-[#1ebe5d] sm:h-12 sm:w-auto sm:px-8 sm:text-base"
              >
                <MessageCircle className="h-5 w-5" />
                WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(homeFaqSchema) }}
      />
    </div>
  );
}
