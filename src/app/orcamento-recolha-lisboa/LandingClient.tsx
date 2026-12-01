"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Home,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  Package,
  Phone,
  Quote,
  ShieldCheck,
  Sofa,
  Sparkles,
  Star,
  Truck,
  Users,
  XCircle,
} from "lucide-react";
import {
  trackWhatsAppClick, trackPhoneCall, trackEmailClick, trackCTAClick,
} from "@/lib/analytics";
import { NOTAS_EM_LINHA } from "@/lib/seo-data";
import { reviews as AVALIACOES_REAIS } from "@/lib/reviews-data";
import { PECAS_EM_TEXTO, PRECOS, RECOLHA_MINIMA_DOS_MOVEIS } from "@/lib/precos-publicos";
import { PAGA_AO_PARCEIRO_QUE_CONTRATOU } from "@/lib/pagar-ao-parceiro";
import { comIvaEscrito, semIvaEscrito, type Valor } from "@/lib/quanto-custa";
import {
  ACRESCIMO_POR_URGENCIA,
  PRECO_FECHADO,
  precoFechado,
  PROPOSTAS_EM_ATE,
  PROMESSA_DO_PRAZO,
} from "@/lib/promessas-publicas";
import { TELEFONE_DA_CLYON, TELEFONE_DA_CLYON_LEGIVEL, WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { ESVAZIAMENTO_NA_LANDING, ESVAZIAMENTO_NO_CORPO, type VarianteDaLanding } from "@/lib/landing-do-esvaziamento";
import { comAsFaturasDeHojeEmTudo } from "@/lib/faturas-nos-textos";
import { LOCALIDADES_SERVIDAS } from "@/lib/dados-estruturados";

const PHONE_DISPLAY = TELEFONE_DA_CLYON_LEGIVEL;
const PHONE_TEL = TELEFONE_DA_CLYON;
const PHONE_SMS = TELEFONE_DA_CLYON;
const EMAIL = "geral@clyon.pt";
const WHATSAPP_BASE = WHATSAPP_DA_CLYON;
/*
 * A MESMA FRASE DO BOTÃO DE WHATSAPP DO ANÚNCIO — 20-10-2026.
 *
 * Esta página recebe quase só cliques do Google Ads. Com a frase igual à do
 * recurso de mensagem do anúncio, quem escreve «Encontrei-vos no Google» no
 * WhatsApp veio do anúncio — e o dono consegue contá-los, com ou sem cookies.
 */
const MENSAGEM_DO_ANUNCIO = "Olá! Encontrei-vos no Google e quero um orçamento de recolha. Vou enviar fotos.";
// Na versão do esvaziamento (d42, 15-11-2026) a frase diz «esvaziamento»; o começo é o mesmo.
const MensagemDoWhatsApp = createContext(MENSAGEM_DO_ANUNCIO);
// A cópia privada do número saiu. Era `const REVIEWS_COUNT = 163` e era o
// único sítio do site com um número de prova social só seu — enquanto
// existisse, esta landing divergia sozinha do resto, e foi o que aconteceu.
// Desde 14-10-2026 nem o total vai sozinho: diz-se a nota do perfil
// («4,9 no Google» — só o Google desde 28-10-2026), e não «N avaliações 5 estrelas».

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

type DataLayerEvent = Record<string, unknown>;

function pushDataLayer(event: DataLayerEvent) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(event);
}

// Estas quatro funções empurravam o evento só para o dataLayer do Google.
// Nenhum dos nove botões desta landing chegava à nossa base — o painel
// mostrava WhatsApp 0, Ligar 0 e Email 0 com a campanha a correr.
// Agora vão aos dois sítios: o GTM continua a receber, e o backoffice
// também. Os nomes de evento são os que o painel conta.
function trackWhatsApp(location: string) {
  pushDataLayer({ event: "click_whatsapp", location });
  trackWhatsAppClick(`landing_${location}`, "orcamento_recolha_lisboa");
}

function trackCall(location: string) {
  pushDataLayer({ event: "click_call", location });
  trackPhoneCall(`landing_${location}`, PHONE_TEL);
}

function trackSms(location: string) {
  pushDataLayer({ event: "click_sms", location });
  // O SMS não tem cartão próprio no painel; entra como CTA para não se perder
  trackCTAClick("SMS", `landing_${location}`);
}

function trackEmail(location: string) {
  pushDataLayer({ event: "click_email", location });
  trackEmailClick(`landing_${location}`);
}

const EMAIL_SUBJECT = "Pedido de Orçamento - CLYON";

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
] as const;

function captureUtms() {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const stored: Record<string, string> = {};
  let hasNew = false;
  UTM_KEYS.forEach((key) => {
    const value = params.get(key);
    if (value) {
      stored[key] = value;
      hasNew = true;
    }
  });
  if (hasNew) {
    try {
      localStorage.setItem("clyon_utms", JSON.stringify(stored));
    } catch {
      /* ignore */
    }
  }
}

function getStoredUtms(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem("clyon_utms");
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/* d185: a mesma lista do JSON-LD (LOCALIDADES_SERVIDAS), que sai das páginas de cidade. */
const AREAS = LOCALIDADES_SERVIDAS;

const FAQ_ITEMS = [
  {
    q: "Como peço orçamento?",
    a: `É simples: envie fotos do material pelo WhatsApp, indique a morada ou localidade e diga se há escadas, elevador ou acesso difícil. A equipa da CLYON regista o pedido e envia-o a parceiros da sua zona: recebe propostas ${PROPOSTAS_EM_ATE}.`,
  },
  {
    q: "O orçamento é gratuito?",
    a: "Sim. O pedido de orçamento é totalmente gratuito e sem compromisso. Só paga se decidir avançar com o serviço de recolha.",
  },
  {
    q: "O serviço de recolha é pago?",
    a: `Sim. A recolha é um serviço pago. O valor é o da proposta do parceiro escolhido, conforme o volume, o peso, a localização, o acesso e o tipo de material. ${PAGA_AO_PARCEIRO_QUE_CONTRATOU} ${PRECO_FECHADO}`,
  },
  {
    q: "O parceiro carrega os materiais?",
    a: "Sim. Vai uma empresa parceira, com a sua equipa, que trata do carregamento e do transporte. Não precisa de descer nem preparar nada.",
  },
  {
    q: "Posso enviar fotos pelo WhatsApp?",
    a: "Sim, e é a forma mais rápida de receber uma estimativa. As fotos ajudam a avaliar o volume e o acesso, tornando o orçamento mais certo.",
  },
  {
    q: "Fazem recolha urgente?",
    // 30-09-2026: a página de recolha urgente dizia que a urgência «não
    // implica custo adicional» e esta que «pode ter». Quem decide é o
    // profissional, e isso diz-se nas duas da mesma maneira.
    a: `Indique a urgência no pedido. ${PROMESSA_DO_PRAZO} ${ACRESCIMO_POR_URGENCIA}`,
  },
  {
    q: "Que materiais não recolhem?",
    a: "Amianto, químicos, resíduos perigosos ou contaminados e demolição pesada não entram. Em caso de dúvida, envie foto e a equipa da CLYON confirma.",
  },
  {
    q: "Quais zonas atendem?",
    a: "Há parceiros em Lisboa, na Grande Lisboa, na Margem Sul e em Setúbal. Se a sua localidade não constar da lista, envie mensagem e a equipa da CLYON confirma.",
  },
];

/*
 * AS PERGUNTAS NA VERSÃO DO ESVAZIAMENTO — d51, 16-11-2026. As mesmas
 * perguntas, ditas para quem esvazia uma casa, e com quem se paga.
 */
const FAQ_DO_ESVAZIAMENTO = [
  {
    q: "Como peço orçamento?",
    a: `Envie fotos de cada divisão pelo WhatsApp, indique a morada ou localidade e diga o andar e se há elevador. A equipa da CLYON regista o pedido e envia-o a parceiros da sua zona: recebe propostas ${PROPOSTAS_EM_ATE}.`,
  },
  {
    q: "O orçamento é gratuito?",
    a: "Sim. O pedido de orçamento é gratuito e sem compromisso. Só paga se decidir avançar com o esvaziamento.",
  },
  {
    q: "O esvaziamento é pago?",
    a: `Sim. O valor é o da proposta do parceiro escolhido, conforme a tipologia, o recheio, o andar, o acesso e a desmontagem. ${PAGA_AO_PARCEIRO_QUE_CONTRATOU} ${PRECO_FECHADO}`,
  },
  {
    q: "O parceiro desmonta e carrega tudo?",
    a: "Sim. Vai uma empresa parceira, com a sua equipa, que desmonta o que for preciso, carrega e transporta o recheio. Não precisa de descer nem preparar nada.",
  },
  {
    q: "Também fazem a limpeza no fim?",
    a: "Sim, se a pedir: diga-o no pedido, e a limpeza e a lavagem no fim entram na proposta do parceiro.",
  },
  FAQ_ITEMS[4],
  {
    q: "Precisa da casa vazia com urgência?",
    a: `Indique a data no pedido. ${PROMESSA_DO_PRAZO} ${ACRESCIMO_POR_URGENCIA}`,
  },
  {
    q: "O que fica de fora?",
    a: "Amianto, químicos, resíduos perigosos ou contaminados e demolição pesada não entram. Em caso de dúvida, envie foto e a equipa da CLYON confirma.",
  },
  FAQ_ITEMS[7],
];

function WhatsAppIcon({ className }: { className?: string }) {
  return <MessageCircle className={className} aria-hidden="true" />;
}

export default function LandingClient({ variante = "recolha" }: { variante?: VarianteDaLanding }) {
  const [showStickyBar, setShowStickyBar] = useState(false);
  const heroRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    captureUtms();
    pushDataLayer({ event: "page_view_landing" });
  }, []);

  useEffect(() => {
    const node = heroRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <MensagemDoWhatsApp.Provider value={variante === "esvaziamento" ? ESVAZIAMENTO_NA_LANDING.mensagem : MENSAGEM_DO_ANUNCIO}>
    <div className="bg-white text-slate-900" style={{ zoom: 0.89 }}>
      <TopBar variante={variante} />
      <Hero heroRef={heroRef} variante={variante} />
      <TrustBar />
      <HowItWorks variante={variante} />
      <SendForQuote variante={variante} />
      <ServicesSection variante={variante} />
      <PricingGuide variante={variante} />
      <WhyChooseSection />
      <ReviewsSection />
      <AreasSection />
      <FAQSection variante={variante} />
      <FinalCTA variante={variante} />
      <StickyMobileCTA visible={showStickyBar} />
      <FloatingWhatsAppButton />
      <div className="h-20 md:h-0" aria-hidden="true" />
    </div>
    </MensagemDoWhatsApp.Provider>
  );
}

/* ----------------------------- Top Bar ----------------------------- */
function TopBar({ variante }: { variante: VarianteDaLanding }) {
  const mensagem = useContext(MensagemDoWhatsApp);
  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <Image
            src="/logo-clyon-landing.png"
            alt={variante === "esvaziamento" ? ESVAZIAMENTO_NO_CORPO.logo : "CLYON - Recolha de móveis, monos e esvaziamentos em Lisboa"}
            width={150}
            height={48}
            priority
            className="h-9 w-auto sm:h-10"
          />
          <span className="hidden text-xs font-medium text-slate-500 sm:inline">
            Lisboa • Margem Sul • Setúbal
          </span>
        </div>
        <a
          href={`${WHATSAPP_BASE}?text=${encodeURIComponent(mensagem)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackWhatsApp("top_bar")}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600"
        >
          <WhatsAppIcon className="h-4 w-4" />
          WhatsApp
        </a>
      </div>
    </header>
  );
}

/* ------------------------------ Hero ------------------------------ */
function Hero({ heroRef, variante }: { heroRef: React.RefObject<HTMLDivElement | null>; variante: VarianteDaLanding }) {
  const mensagem = useContext(MensagemDoWhatsApp);
  const doEsvaziamento = variante === "esvaziamento";
  /*
   * O PREÇO NO PRIMEIRO ECRÃ — 21-10-2026 (análise diária do Ads).
   *
   * O título do anúncio mais clicado a seguir aos de serviço é «Móveis desde
   * 60 € + IVA», e no telemóvel o número só aparecia três ecrãs abaixo. Fica
   * aqui, da fonte única, com o IVA ao lado.
   */
  // Por peça desde 03-11-2026 (d6); desde a d7 (04-11-2026) o «desde» é a recolha mínima, 60 € + IVA.
  const desdeMoveis: Valor = { tipo: "desde", de: PRECOS.recolha_moveis.minimo ?? RECOLHA_MINIMA_DOS_MOVEIS };
  /*
   * A VERSÃO DO ESVAZIAMENTO — 15-11-2026 (d42). O que está incluído, do
   * primeiro ao último passo, e o «desde» da casa, da fonte única.
   */
  const desdeEsvaziamento: Valor = { tipo: "desde", de: ESVAZIAMENTO_NA_LANDING.desde };
  const bullets = doEsvaziamento
    ? [
        {
          icon: Home,
          label: `Esvaziamento ${semIvaEscrito(desdeEsvaziamento)} + IVA (${comIvaEscrito(desdeEsvaziamento)} com IVA)`,
        },
        ...ESVAZIAMENTO_NA_LANDING.incluido.map((label) => ({ icon: CheckCircle2, label })),
      ]
    : [
        {
          icon: Sofa,
          label: `Móveis ${semIvaEscrito(desdeMoveis)} + IVA (${comIvaEscrito(desdeMoveis)} com IVA)`,
        },
        { icon: Truck, label: "Carregamento feito pelo parceiro" },
        { icon: MapPin, label: "Lisboa, Margem Sul e Setúbal" },
        { icon: ShieldCheck, label: "Parceiros da sua zona" },
      ];

  return (
    <section
      ref={heroRef}
      className="relative overflow-hidden bg-gradient-to-b from-cyan-50/60 via-white to-white"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-cyan-100/40 to-transparent"
        aria-hidden="true"
      />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-2 lg:items-start lg:py-16">
        <div>
          {/* Pela ordem do que se pesquisa — 20-10-2026: no anúncio, «recolha
              de móveis» e «recolha de monos» trazem quase todos os cliques, o
              entulho vem atrás. Sem a pílula por cima do título (o dono não
              quer «design de IA»). */}
          {/* Sem «Entulho» no título desde 15-11-2026 (d42): a divulgação já
              não fala de entulho (d18), e o site continua a aceitar os pedidos. */}
          <h1 className="text-balance text-3xl font-extrabold leading-[1.1] tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
            {doEsvaziamento ? ESVAZIAMENTO_NA_LANDING.titulo : "Recolha de Móveis, Monos e Esvaziamentos em Lisboa"}
          </h1>
          <p className="mt-4 text-pretty text-base leading-relaxed text-slate-600 sm:text-lg">
            {doEsvaziamento
              ? <>Receba propostas de parceiros da sua zona {PROPOSTAS_EM_ATE}: uma empresa parceira, com a sua equipa, esvazia a casa toda.</>
              : <>Envie fotos, indique a morada e receba propostas de parceiros da sua zona {PROPOSTAS_EM_ATE} — com carregamento e transporte.</>}
          </p>

          <ul className="mt-6 space-y-3">
            {bullets.map((bullet) => (
              <li
                key={bullet.label}
                className="flex items-center gap-3 text-sm font-medium text-slate-700 sm:text-base"
              >
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-cyan-50 text-acao">
                  <bullet.icon className="h-4 w-4" />
                </span>
                {bullet.label}
              </li>
            ))}
          </ul>

          {doEsvaziamento ? <PassosDoEsvaziamento /> : null}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a
              href={`${WHATSAPP_BASE}?text=${encodeURIComponent(mensagem)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsApp("hero")}
              className={
                doEsvaziamento
                  ? "inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-emerald-500 bg-white px-6 py-4 text-base font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50"
                  : "inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-600"
              }
            >
              <WhatsAppIcon className="h-5 w-5" />
              Enviar Fotos no WhatsApp
            </a>
            <a
              href={`tel:${PHONE_TEL}`}
              onClick={() => trackCall("hero")}
              className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-6 py-4 text-base font-semibold text-slate-800 shadow-sm transition hover:border-cyan-300 hover:text-acao-hover"
            >
              <Phone className="h-5 w-5" />
              Ligar Agora
            </a>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            {doEsvaziamento
              ? "Pedido de orçamento gratuito. O esvaziamento é pago pela proposta escolhida."
              : "Pedido de orçamento gratuito. Serviço de recolha pago mediante avaliação."}
          </p>

          <DirectContactStrip />
        </div>

        {/* No telemóvel o esvaziamento já tem os 3 passos e o botão no primeiro ecrã. */}
        <div className={doEsvaziamento ? "hidden lg:block lg:pl-4" : "lg:pl-4"}>
          <LeadForm variante={variante} />
        </div>
      </div>
    </section>
  );
}

/* --------------------- Direct Contact Strip --------------------- */
function DirectContactStrip() {
  const quickMsg = encodeURIComponent(
    useContext(MensagemDoWhatsApp),
  );
  const buttons = [
    {
      label: "WhatsApp",
      icon: MessageCircle,
      href: `${WHATSAPP_BASE}?text=${quickMsg}`,
      external: true,
      onClick: () => trackWhatsApp("hero_direct"),
    },
    {
      label: "Ligar",
      icon: Phone,
      href: `tel:${PHONE_TEL}`,
      external: false,
      onClick: () => trackCall("hero_direct"),
    },
    {
      label: "SMS",
      icon: MessageSquare,
      href: `sms:${PHONE_SMS}`,
      external: false,
      onClick: () => trackSms("hero_direct"),
    },
    {
      label: "Email",
      icon: Mail,
      href: `mailto:${EMAIL}?subject=${encodeURIComponent(EMAIL_SUBJECT)}`,
      external: false,
      onClick: () => trackEmail("hero_direct"),
    },
  ];

  return (
    <div className="mt-7 rounded-2xl border border-slate-200 bg-white/70 p-4">
      <p className="text-sm font-semibold text-slate-700">
        Prefere falar diretamente?
      </p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {buttons.map((btn) => (
          <a
            key={btn.label}
            href={btn.href}
            onClick={btn.onClick}
            {...(btn.external
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
            className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-cyan-300 hover:text-acao-hover"
          >
            <btn.icon className="h-5 w-5 text-acao" />
            {btn.label}
          </a>
        ))}
      </div>
    </div>
  );
}

/* ------------------------- Simulator CTA Card ------------------------- */
function abrirOSimulador() {
  const utms = getStoredUtms();
  pushDataLayer({
    event: "lead_form_submit",
    form_name: "orcamento_recolha",
    cta: "abrir_simulador",
    ...utms,
  });
  // A conversão do Google Ads já não é este clique: conta-se quando o
  // pedido fica registado (ver conversao-do-anuncio.ts).
}

const PASSOS_DA_RECOLHA = ["Escolha o serviço", "Indique a morada e o acesso", "Deixe o seu contacto e envie"];

function ListaDosPassos({ passos }: { passos: readonly string[] }) {
  return (
    <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
      {passos.map((passo, i) => (
        <li key={passo} className="flex items-center gap-3">
          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-cyan-50 text-xs font-bold text-acao">{i + 1}</span>
          {passo}
        </li>
      ))}
    </ul>
  );
}

/** Os 3 passos e «Pedir propostas» no primeiro ecrã do telemóvel (d42). */
function PassosDoEsvaziamento() {
  return (
    <div className="mt-6 lg:hidden">
      <ListaDosPassos passos={ESVAZIAMENTO_NA_LANDING.passos} />
      <a
        href={ESVAZIAMENTO_NA_LANDING.simulador}
        onClick={abrirOSimulador}
        className="mt-5 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-600"
      >
        {ESVAZIAMENTO_NA_LANDING.botao}
        <ArrowRight className="h-5 w-5" />
      </a>
    </div>
  );
}

function LeadForm({ variante }: { variante: VarianteDaLanding }) {
  const doEsvaziamento = variante === "esvaziamento";
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl shadow-slate-300/40 sm:p-7">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Peça o seu orçamento
          </h2>
          <p className="text-xs text-slate-500">
            Calcule o preço em 3 passos, sem compromisso.
          </p>
        </div>
      </div>

      <ListaDosPassos passos={doEsvaziamento ? ESVAZIAMENTO_NA_LANDING.passos : PASSOS_DA_RECOLHA} />

      <a
        href={doEsvaziamento ? ESVAZIAMENTO_NA_LANDING.simulador : "/simulador"}
        onClick={abrirOSimulador}
        className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-600"
      >
        <Sparkles className="h-5 w-5" />
        {doEsvaziamento ? ESVAZIAMENTO_NA_LANDING.botao : "Abrir Simulador de Orçamento"}
      </a>
      <p className="mt-3 text-center text-xs text-slate-500">
        Prefere enviar fotos diretamente? Use o WhatsApp abaixo.
      </p>
      <p className="text-center text-xs text-tinta-fraca">
        {doEsvaziamento
          ? "O pedido de orçamento é gratuito. O esvaziamento é pago pela proposta escolhida."
          : "O pedido de orçamento é gratuito. O serviço de recolha é pago mediante avaliação."}
      </p>
    </div>
  );
}

/* --------------------------- Trust Bar --------------------------- */
function TrustBar() {
  const items = [
    {
      icon: Star,
      title: NOTAS_EM_LINHA,
      highlight: true,
    },
    { icon: BadgeCheck, title: "Orçamento gratuito" },
    { icon: Clock, title: `Propostas ${PROPOSTAS_EM_ATE}` },
    { icon: Truck, title: "Carregamento incluído" },
    { icon: MapPin, title: "Lisboa, Margem Sul e Setúbal" },
  ];

  return (
    <section className="border-y border-slate-100 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((item) => (
            <div
              key={item.title}
              className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm"
            >
              <span
                className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${
                  item.highlight
                    ? "bg-amber-50 text-amber-500"
                    : "bg-cyan-50 text-acao"
                }`}
              >
                <item.icon
                  className="h-5 w-5"
                  fill={item.highlight ? "currentColor" : "none"}
                />
              </span>
              <span className="text-xs font-semibold leading-tight text-slate-700">
                {item.title}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------- Section Title --------------------------- */
function SectionTitle({
  eyebrow,
  title,
  subtitle,
  dark = false,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  dark?: boolean;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow ? (
        <span
          className={`text-xs font-bold uppercase tracking-[0.18em] ${dark ? "text-cyan-400" : "text-acao"}`}
        >
          {eyebrow}
        </span>
      ) : null}
      <h2
        className={`mt-2 text-balance text-2xl font-extrabold tracking-tight sm:text-3xl ${dark ? "text-white" : "text-slate-900"}`}
      >
        {title}
      </h2>
      {subtitle ? (
        <p
          className={`mt-3 text-pretty text-base leading-relaxed ${dark ? "text-slate-300" : "text-slate-600"}`}
        >
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

/* --------------------------- How It Works --------------------------- */
function HowItWorks({ variante }: { variante: VarianteDaLanding }) {
  const doEsvaziamento = variante === "esvaziamento";
  const steps = [
    {
      icon: Camera,
      title: "Envie fotos",
      text: doEsvaziamento ? ESVAZIAMENTO_NO_CORPO.comoFunciona.fotos : "Mostre o volume e o tipo de material pelo WhatsApp.",
    },
    {
      icon: MapPin,
      title: "Indique a morada",
      text: doEsvaziamento ? ESVAZIAMENTO_NO_CORPO.comoFunciona.morada : "Diga a localidade e o tipo de acesso ao local.",
    },
    {
      icon: BadgeCheck,
      title: "Receba o orçamento",
      text: `Parceiros da zona respondem ${PROPOSTAS_EM_ATE}, com o preço fechado.`,
    },
    {
      icon: Truck,
      title: "Escolha e combine",
      text: doEsvaziamento ? ESVAZIAMENTO_NO_CORPO.comoFunciona.escolha : "O parceiro escolhido vai ao local, carrega e transporta tudo.",
    },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
      <SectionTitle title="Como funciona" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => (
          <div
            key={step.title}
            className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
          >
            <span className="absolute right-5 top-4 text-4xl font-extrabold text-slate-100">
              {index + 1}
            </span>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-50 text-acao">
              <step.icon className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              {step.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {step.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* --------------------------- Send For Quote --------------------------- */
function SendForQuote({ variante }: { variante: VarianteDaLanding }) {
  const mensagem = useContext(MensagemDoWhatsApp);
  const icones = [Camera, MapPin, Building2, Clock];
  const daRecolha = [
    {
      icon: Camera,
      title: "Fotos do material",
      text: "Imagens claras do que precisa recolher.",
    },
    {
      icon: MapPin,
      title: "Morada ou localidade",
      text: "Onde está o material a recolher.",
    },
    {
      icon: Building2,
      title: "Escadas ou elevador",
      text: "Informação sobre o acesso ao local.",
    },
    {
      icon: Clock,
      title: "Urgência do serviço",
      text: "Quando precisa que a recolha aconteça.",
    },
  ];
  const cards =
    variante === "esvaziamento"
      ? ESVAZIAMENTO_NO_CORPO.envie.map((c, i) => ({ icon: icones[i], title: c.titulo, text: c.texto }))
      : daRecolha;

  return (
    <section className="bg-slate-50 py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle
          title="Para receber um orçamento mais certo, envie:"
          subtitle="Com estas informações, os parceiros conseguem propor um valor mais certo."
        />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => (
            <div
              key={card.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm"
            >
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <card.icon className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                {card.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {card.text}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex justify-center">
          <a
            href={`${WHATSAPP_BASE}?text=${encodeURIComponent(mensagem)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsApp("send_for_quote")}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:bg-emerald-600"
          >
            <WhatsAppIcon className="h-5 w-5" />
            Enviar Fotos Agora
          </a>
        </div>
      </div>
    </section>
  );
}

/* --------------------------- Services --------------------------- */
function ServicesSection({ variante }: { variante: VarianteDaLanding }) {
  const doEsvaziamento = variante === "esvaziamento";
  const icones = [Home, Package, Building2];
  const daRecolha = [
    {
      icon: Sofa,
      title: "Recolha de Móveis",
      text: "Retirada de mobiliário usado de qualquer divisão.",
      examples: ["Sofás e camas", "Armários e mesas", "Colchões e cadeiras"],
    },
    {
      icon: Package,
      title: "Recolha de Monos",
      text: "Remoção de objetos volumosos e tralha acumulada.",
      examples: [
        "Eletrodomésticos",
        "Materiais de garagem",
        "Arrecadações cheias",
      ],
    },
    {
      icon: Home,
      title: "Esvaziamento de Casas",
      text: "Retirada de todo o recheio de imóveis e espaços.",
      examples: ["Heranças", "Mudanças", "Imóveis para venda"],
    },
    // 30-09-2026: saiu o cartão «Limpeza Pós-Obra» — não é um serviço da
    // plataforma (não está em service-categories.ts).
  ];
  const services: Array<{ icon: typeof Sofa; title: string; text: string; examples: readonly string[] }> = doEsvaziamento
    ? ESVAZIAMENTO_NO_CORPO.servicos.cartoes.map((c, i) => ({ icon: icones[i], title: c.titulo, text: c.texto, examples: c.exemplos }))
    : daRecolha;

  function handleCardCta(service: string) {
    pushDataLayer({ event: "service_card_click", service_name: service });
    trackWhatsApp("service_card");
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
      <SectionTitle
        title={doEsvaziamento ? ESVAZIAMENTO_NO_CORPO.servicos.titulo : "Serviços de recolha e esvaziamento"}
        subtitle="Soluções para particulares e empresas em toda a região de Lisboa, Margem Sul e Setúbal."
      />
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {services.map((service) => (
          <div
            key={service.title}
            className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-lg"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-50 text-acao transition group-hover:bg-cyan-100">
              <service.icon className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              {service.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {service.text}
            </p>
            <ul className="mt-4 space-y-2">
              {service.examples.map((ex) => (
                <li
                  key={ex}
                  className="flex items-center gap-2 text-sm text-slate-600"
                >
                  <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
                  {ex}
                </li>
              ))}
            </ul>
            <a
              href={`${WHATSAPP_BASE}?text=${encodeURIComponent(`Olá! Encontrei-vos no Google e quero um orçamento de ${service.title.toLowerCase()}.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleCardCta(service.title)}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-acao transition group-hover:gap-2.5"
            >
              {/* Abre o WhatsApp, e diz-o (d1, 28-10-2026). O destino não muda:
                  é a conversão que a campanha conta até 2/11. */}
              Pedir orçamento no WhatsApp
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}

/* --------------------------- Pricing Guide --------------------------- */
function PricingGuide({ variante }: { variante: VarianteDaLanding }) {
  const mensagem = useContext(MensagemDoWhatsApp);
  const doEsvaziamento = variante === "esvaziamento";
  /*
   * COM OS PREÇOS DE REFERÊNCIA — 20-10-2026.
   *
   * O anúncio diz «Móveis desde 60 € + IVA» e esta página, a que recebe quase
   * todos os cliques dele, não mostrava número nenhum. Quem clica por causa de
   * um preço e não o encontra volta para trás. Os valores vêm da fonte única
   * (`precos-publicos.ts`), sem IVA e com o IVA ao lado — nunca sozinhos.
   */
  const daRecolha: { title: string; text: string; icon: typeof Sofa; preco: Valor; unidade?: string }[] = [
    {
      // A recolha mínima e as peças (d7, 04-11-2026): era «15 – 50 € / peça».
      title: "Móveis",
      text: `Sofás, camas, armários e colchões, de qualquer divisão. Por peça: ${PECAS_EM_TEXTO} + IVA.`,
      icon: Sofa,
      preco: { tipo: "desde", de: PRECOS.recolha_moveis.minimo ?? RECOLHA_MINIMA_DOS_MOVEIS },
    },
    {
      title: "Monos",
      text: "Tralha, garagens e arrecadações.",
      icon: Package,
      // O «desde» da recolha mínima (d63): era a faixa 30 – 100 €.
      preco: { tipo: "desde", de: PRECOS.recolha_monos.minimo ?? RECOLHA_MINIMA_DOS_MOVEIS },
    },
    // O cartão do entulho saiu a 15-11-2026 (d30/d12): o entulho está fora da divulgação.
    {
      title: "Esvaziamento",
      text: "Conforme o número de divisões e o volume.",
      icon: Home,
      preco: { tipo: "desde", de: PRECOS.esvaziamento_casa.minimo! },
    },
  ];
  // d51: na versão do esvaziamento, os três esvaziamentos da fonte única (o «desde», ou a faixa quando a há).
  const icones = [Home, Building2, Package];
  const cards = doEsvaziamento
    ? ESVAZIAMENTO_NO_CORPO.precos.cartoes.map((c, i) => {
        const p = PRECOS[c.servico];
        const preco: Valor =
          c.servico === "esvaziamento_apartamento" && p.maximo != null
            ? { tipo: "faixa", de: p.minimo ?? 0, ate: p.maximo }
            : { tipo: "desde", de: p.minimo ?? 0 };
        return { title: c.titulo, text: c.texto, icon: icones[i], preco, unidade: undefined as string | undefined };
      })
    : daRecolha;

  return (
    <section className="bg-slate-50 py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle
          title={doEsvaziamento ? ESVAZIAMENTO_NO_CORPO.precos.titulo : "Quanto custa a recolha?"}
          subtitle={
            doEsvaziamento
              ? ESVAZIAMENTO_NO_CORPO.precos.subtitulo
              : "O valor depende do volume, peso, localização, acesso, distância até à carrinha, necessidade de desmontagem e urgência."
          }
        />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {cards.map((card) => (
            <div
              key={card.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-50 text-acao">
                <card.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                {card.title}
              </h3>
              <p className="mt-2 text-xl font-extrabold tabular-nums text-slate-900">
                {semIvaEscrito(card.preco, card.unidade)} + IVA
              </p>
              <p className="text-xs font-medium tabular-nums text-slate-500">
                {comIvaEscrito(card.preco, card.unidade)} com IVA
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {card.text}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex justify-center">
          <a
            href={`${WHATSAPP_BASE}?text=${encodeURIComponent(mensagem)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsApp("pricing")}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:bg-emerald-600"
          >
            <WhatsAppIcon className="h-5 w-5" />
            Enviar fotos para estimativa
          </a>
        </div>
        <p className="mx-auto mt-5 max-w-2xl text-center text-xs text-slate-500">
          {doEsvaziamento ? ESVAZIAMENTO_NO_CORPO.precos.nota : "O pedido de orçamento é gratuito; o serviço de recolha é pago."}{" "}
          {PAGA_AO_PARCEIRO_QUE_CONTRATOU} {precoFechado(new Date())}
        </p>
      </div>
    </section>
  );
}

/* --------------------------- Why Choose --------------------------- */
function WhyChooseSection() {
  const items = [
    { icon: MapPin, label: "Parceiros da sua zona" },
    { icon: Users, label: "Parceiros que carregam por si" },
    { icon: MessageCircle, label: "Atendimento por WhatsApp" },
    { icon: Building2, label: "Serviço para particulares e empresas" },
    { icon: ShieldCheck, label: "Cobertura em Lisboa, Margem Sul e Setúbal" },
    { icon: Camera, label: "Orçamento simples mediante fotos" },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
      <SectionTitle
        title="Porque escolher a CLYON?"
        subtitle="Ligamos particulares e empresas a parceiros que libertam o espaço — com propostas claras e o preço fechado antes de começar."
      />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-acao">
              <item.icon className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-slate-800">
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* --------------------------- Reviews --------------------------- */
/*
 * AS TRÊS CITAÇÕES SÃO REAIS, E VÊM DE ONDE ESTÃO AS OUTRAS — 30-09-2026.
 *
 * Estavam aqui três frases assinadas «Cliente CLYON», duas delas com a
 * etiqueta «Avaliação real do Google», e nenhuma existe em reviews-data.ts
 * (a fonte única das avaliações). Uma prometia ainda «resposta no próprio
 * dia». Passam a ser citações palavra por palavra de lá, com o nome e a data
 * que lá estão — sem dizer a plataforma, que reviews-data não regista.
 */
// d185: sai a do «José P.» («os dois funcionários que enviaram» põe a CLYON a mandar pessoas).
const CITADAS = ["Ricardo C.", "Paula", "Ana A."];

function ReviewsSection() {
  const reviews = CITADAS.map((nome) => AVALIACOES_REAIS.find((r) => r.name === nome))
    .filter((r): r is (typeof AVALIACOES_REAIS)[number] => Boolean(r))
    .map((r) => ({ text: r.text, name: r.name, detail: r.date }));

  return (
    <section className="bg-slate-50 py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle
          title="O que dizem os clientes"
        />
        <div className="mt-5 flex items-center justify-center gap-2">
          <div className="flex">
            {[...Array(5)].map((_, i) => (
              <Star
                key={i}
                className="h-5 w-5 text-amber-400"
                fill="currentColor"
              />
            ))}
          </div>
          <span className="text-sm font-semibold text-slate-700">
            {NOTAS_EM_LINHA}
          </span>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {reviews.map((review, index) => (
            <div
              key={index}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <Quote className="h-7 w-7 text-cyan-200" />
              <div className="mt-3 flex">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className="h-4 w-4 text-amber-400"
                    fill="currentColor"
                  />
                ))}
              </div>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-700">
                {review.text}
              </p>
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-sm font-bold text-slate-900">
                  {review.name}
                </p>
                <p className="text-xs text-slate-500">{review.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------- Areas --------------------------- */
function AreasSection() {
  return (
    <section className="bg-[#F4F8FB] py-14 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 text-center">
        <h2 className="mt-2 text-balance text-2xl font-extrabold text-tinta sm:text-3xl">
          Atendimento em Lisboa, Margem Sul e Setúbal
        </h2>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          {AREAS.map((area) => (
            <span
              key={area}
              className="rounded-full border border-[#E2EEF3] bg-white px-4 py-2 text-sm font-medium text-slate-700"
            >
              {area}
            </span>
          ))}
        </div>
        <p className="mx-auto mt-6 max-w-xl text-sm text-slate-600">
          Se a sua localidade não estiver na lista, envie mensagem para
          confirmar disponibilidade.
        </p>
      </div>
    </section>
  );
}

/* --------------------------- FAQ --------------------------- */
function FAQSection({ variante }: { variante: VarianteDaLanding }) {
  const [open, setOpen] = useState<number | null>(0);
  // d163: a partir de 15-12-2026 a frase das faturas é a da fatura única (pela data do browser).
  const perguntas = comAsFaturasDeHojeEmTudo(variante === "esvaziamento" ? FAQ_DO_ESVAZIAMENTO : FAQ_ITEMS, new Date());

  function toggle(index: number) {
    const next = open === index ? null : index;
    setOpen(next);
    if (next !== null) {
      pushDataLayer({
        event: "faq_open",
        question: perguntas[index].q,
      });
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-14 sm:py-16">
      <SectionTitle title="Perguntas e respostas" />
      <div className="mt-8 space-y-3">
        {perguntas.map((item, index) => {
          const isOpen = open === index;
          return (
            <div
              key={item.q}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <button
                type="button"
                onClick={() => toggle(index)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="text-sm font-semibold text-slate-900 sm:text-base">
                  {item.q}
                </span>
                <ChevronDown
                  className={`h-5 w-5 flex-shrink-0 text-acao transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
              <div
                className={`grid transition-all duration-200 ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
              >
                <div className="overflow-hidden">
                  <p className="px-5 pb-4 text-sm leading-relaxed text-slate-600">
                    {item.a}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* --------------------------- Final CTA --------------------------- */
function FinalCTA({ variante }: { variante: VarianteDaLanding }) {
  const mensagem = useContext(MensagemDoWhatsApp);
  const doEsvaziamento = variante === "esvaziamento";
  return (
    <section className="bg-slate-900 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 text-center">
        <h2 className="text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          {doEsvaziamento ? ESVAZIAMENTO_NO_CORPO.fim.titulo : "Precisa de libertar espaço?"}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-base leading-relaxed text-slate-300">
          {doEsvaziamento
            ? ESVAZIAMENTO_NO_CORPO.fim.texto
            : "Envie fotos agora e receba propostas para recolha de móveis, monos ou esvaziamento de casas."}{" "}
          {PROMESSA_DO_PRAZO}
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <a
            href={`${WHATSAPP_BASE}?text=${encodeURIComponent(mensagem)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsApp("final_cta")}
            className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-600"
          >
            <WhatsAppIcon className="h-5 w-5" />
            Enviar Fotos no WhatsApp
          </a>
          <a
            href={`tel:${PHONE_TEL}`}
            onClick={() => trackCall("final_cta")}
            className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-4 text-base font-semibold text-white transition hover:bg-white/10"
          >
            <Phone className="h-5 w-5" />
            Ligar para a CLYON
          </a>
        </div>
        <p className="mt-4 text-xs text-tinta-fraca">{PHONE_DISPLAY}</p>
      </div>
    </section>
  );
}

/* --------------------------- Sticky Mobile CTA --------------------------- */
function StickyMobileCTA({ visible }: { visible: boolean }) {
  const [showMore, setShowMore] = useState(false);
  const quickMsg = encodeURIComponent(
    useContext(MensagemDoWhatsApp),
  );

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-50 lg:hidden ${
        visible ? "translate-y-0" : "translate-y-full"
      } transition-transform duration-300`}
    >
      {showMore ? (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setShowMore(false)}
          className="fixed inset-0 z-0 bg-slate-900/20"
        />
      ) : null}

      {showMore ? (
        <div className="relative z-10 mx-3 mb-2 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
          <a
            href={`sms:${PHONE_SMS}?body=${quickMsg}`}
            onClick={() => {
              trackSms("sticky_mobile");
              setShowMore(false);
            }}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700"
          >
            <MessageSquare className="h-5 w-5" />
            SMS
          </a>
          <a
            href={`mailto:${EMAIL}?subject=${encodeURIComponent(EMAIL_SUBJECT)}`}
            onClick={() => {
              trackEmail("sticky_mobile");
              setShowMore(false);
            }}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700"
          >
            <Mail className="h-5 w-5" />
            Email
          </a>
        </div>
      ) : null}

      <div className="relative z-10 flex gap-2 border-t border-slate-200 bg-white p-3 shadow-[0_-4px_20px_-8px_rgba(0,0,0,0.2)]">
        <a
          href={`${WHATSAPP_BASE}?text=${quickMsg}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackWhatsApp("sticky_mobile")}
          className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 py-3 text-sm font-semibold text-white"
        >
          <WhatsAppIcon className="h-5 w-5" />
          WhatsApp
        </a>
        <a
          href={`tel:${PHONE_TEL}`}
          onClick={() => trackCall("sticky_mobile")}
          className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-acao px-3 py-3 text-sm font-semibold text-white"
        >
          <Phone className="h-5 w-5" />
          Ligar
        </a>
        <button
          type="button"
          onClick={() => setShowMore((prev) => !prev)}
          aria-label="Mais opções de contacto"
          aria-expanded={showMore}
          className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700"
        >
          <MoreHorizontal className="h-5 w-5" />
          Mais
        </button>
      </div>
    </div>
  );
}

/* --------------------------- Floating WhatsApp --------------------------- */
function FloatingWhatsAppButton() {
  const mensagem = useContext(MensagemDoWhatsApp);
  return (
    <a
      href={`${WHATSAPP_BASE}?text=${encodeURIComponent(mensagem)}`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackWhatsApp("floating_button")}
      aria-label="Contactar via WhatsApp"
      className="fixed bottom-6 right-6 z-40 hidden h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg transition hover:bg-emerald-600 md:flex"
    >
      <WhatsAppIcon className="h-7 w-7" />
    </a>
  );
}
