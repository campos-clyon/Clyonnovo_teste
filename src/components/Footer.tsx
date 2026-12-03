"use client";

import Link from "next/link";
import { emTerra } from "@/lib/preposicao-da-terra";
import Image from "next/image";
import { MessageCircle, ArrowRight, Landmark, Smartphone, Banknote, ShieldCheck, Wrench } from "lucide-react";

import { trackWhatsAppClick } from "@/lib/analytics";
import { BUSINESS_PHONE } from "@/lib/seo-data";
import { MUDANCAS_BARATAS, TIPOS_DE_MUDANCA, ZONAS_DAS_MUDANCAS } from "@/lib/tipos-de-mudanca";
import { IDENTIFICACAO } from "@/lib/identificacao-legal";
import { COMO_PAGAR_AO_PARCEIRO, COMO_PAGAR_EM_PALAVRAS, type ComoPagarAoParceiro } from "@/lib/pagar-ao-parceiro";

/**
 * O rodapé.
 *
 * ERAM DOIS RODAPÉS, E JÁ TINHAM DIVERGIDO
 *
 * Havia dois blocos de markup completos escritos à mão em paralelo — um
 * `hidden lg:grid` e um `lg:hidden` — e os dois estavam SEMPRE no DOM. Com o
 * tempo afastaram-se, como acontece sempre a duas cópias da mesma coisa:
 *
 *   · o desktop tinha "Mudanças" nos serviços e o telemóvel não;
 *   · o desktop tinha "Blog" na empresa e o telemóvel tinha "Avaliações";
 *   · o desktop listava 12 cidades e o telemóvel 8 — Barreiro, Loures,
 *     Montijo e Odivelas desapareciam no telemóvel, que é onde está a maior
 *     parte de quem visita este site.
 *
 * O custo não era só o conteúdo errado. Duplicava o peso do HTML em TODAS as
 * páginas, fazia o leitor de ecrã anunciar o rodapé duas vezes, e enviava ao
 * Google dois conjuntos de links internos diferentes para as mesmas páginas de
 * cidade.
 *
 * Agora há um bloco só, com os dados nos arrays acima, e a diferença entre
 * ecrãs resolvida só por CSS. Acrescentar uma cidade passa a ser uma linha —
 * e aparece nos dois sítios por construção, não por disciplina.
 *
 * E SAÍRAM OS ~90 ESTILOS EM LINHA
 *
 * Eram eles que obrigavam às quarenta linhas de `footer a { color: inherit
 * !important }` no globals.css: um estilo em linha ganha a qualquer classe,
 * por isso a única forma de o vencer era `!important`. Com classes normais,
 * nada disso é preciso.
 */

const SERVICOS = [
  { href: "/recolha-de-moveis", texto: "Recolha de Móveis" },
  // Faltava: a página existe, está no sitemap e no menu (09-10-2026).
  { href: "/recolha-de-monos", texto: "Recolha de Monos" },
  { href: "/recolha-de-entulho", texto: "Recolha de Entulho" },
  { href: "/esvaziamento-de-casas", texto: "Esvaziamento de Casas" },
  { href: "/mudancas", texto: "Mudanças" },
  // Voltou a 26-11-2026 (d132), com a tabela por peça.
  { href: "/servicos/montagem-moveis", texto: "Montagem de Móveis" },
  { href: "/precos", texto: "Preços orientativos" },
];

const EMPRESA = [
  { href: "/sobre-nos", texto: "Sobre nós" },
  // Quase sem ligações a chegar (14-10-2026, pente fino): o rodapé está em todas.
  { href: "/como-funciona", texto: "Como funciona" },
  { href: "/regioes", texto: "Regiões" },
  { href: "/empresas", texto: "Para empresas" },
  // A candidatura dos parceiros não tinha ligação no rodapé (31-10-2026, d6 de 28-10).
  // Com «carrinha» no texto desde 18-11-2026 (d8): a palavra de quem procura trabalho.
  { href: "/quero-ser-parceiro", texto: "Trabalhe connosco: tem carrinha?" },
  { href: "/en/junk-removal-lisbon", texto: "In English" },
  { href: "/faq", texto: "FAQ" },
  { href: "/blog", texto: "Blog" },
  { href: "/avaliacoes", texto: "Avaliações" },
  { href: "/contactos", texto: "Contactos" },
];

/*
 * AS MUDANÇAS POR CIDADE — 09-10-2026. *«Quero fortalecer a nossa presença nas
 * mudanças tanto quanto nas recolhas.»* A «Cobertura» liga às recolhas; as
 * páginas de mudanças não tinham um único link no rodapé, que está em todas as
 * páginas do site. Escritas à mão porque o rodapé vai para o browser e não pode
 * importar as cidades (seo-tecnico.test.ts); o teste confere que cada uma tem
 * página em /mudancas/<cidade>.
 */
const MUDANCAS = [
  { slug: "lisboa", nome: "Lisboa" },
  { slug: "almada", nome: "Almada" },
  { slug: "seixal", nome: "Seixal" },
  { slug: "setubal", nome: "Setúbal" },
  { slug: "cascais", nome: "Cascais" },
  { slug: "amadora", nome: "Amadora" },
];

/** As doze, e as mesmas em qualquer ecrã. */
const COBERTURA = [
  { slug: "lisboa", nome: "Lisboa" },
  { slug: "almada", nome: "Almada" },
  { slug: "amadora", nome: "Amadora" },
  { slug: "seixal", nome: "Seixal" },
  { slug: "barreiro", nome: "Barreiro" },
  { slug: "oeiras", nome: "Oeiras" },
  { slug: "cascais", nome: "Cascais" },
  { slug: "setubal", nome: "Setúbal" },
  { slug: "loures", nome: "Loures" },
  { slug: "sintra", nome: "Sintra" },
  { slug: "montijo", nome: "Montijo" },
  { slug: "odivelas", nome: "Odivelas" },
];

/*
 * COMO SE PAGA — d185 (CEO e dono, 01-12-2026). Desde 15-11-2026 o cliente
 * paga diretamente ao parceiro que contratou: transferência, MB WAY ou dinheiro
 * no local (`COMO_PAGAR_EM_PALAVRAS`, a mesma lista do pedido). O Multibanco
 * (entidade e referência) é só do parceiro, para passar a taxa à CLYON — não
 * aparece aqui. Antes era «MB WAY · Multibanco: entidade e referência · Dinheiro
 * no local», o modelo de antes de 15-11.
 */
const ICONES_DO_PAGAMENTO: Record<ComoPagarAoParceiro, typeof Smartphone> = {
  transferencia: Landmark,
  mbway: Smartphone,
  dinheiro: Banknote,
};
const PAGAMENTOS = COMO_PAGAR_AO_PARCEIRO.map((c) => ({ icone: ICONES_DO_PAGAMENTO[c], nome: COMO_PAGAR_EM_PALAVRAS[c].curta }));

const tituloCls =
  "mb-4 text-xs font-bold uppercase tracking-[0.1em] text-white/70";
const linkCls =
  "text-sm text-white transition-colors hover:text-marca";

/**
 * `ano` vem do layout, contado no servidor na hora de Lisboa. Calculá-lo aqui
 * (no fuso do navegador e na hora da visita) dava outro número que o do HTML
 * na passagem de ano — o React #418 (26-10-2026).
 */
export default function Footer({ ano }: { ano: number }) {
  const numeroWhatsapp = BUSINESS_PHONE.replace(/[^\d]/g, "");
  const urlWhatsapp = `https://wa.me/${numeroWhatsapp}?text=${encodeURIComponent("Olá! Gostava de pedir um orçamento à CLYON.")}`;

  const contactoRapido = (
    <div className="flex flex-col gap-2.5">
      <a
        href={urlWhatsapp}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackWhatsAppClick("footer")}
        className="group flex min-h-[44px] items-center gap-3 rounded-lg bg-slate-800 px-3.5 py-3 text-sm text-white transition-colors hover:bg-slate-700"
      >
        <MessageCircle className="h-4 w-4 shrink-0 text-marca" aria-hidden="true" />
        WhatsApp direto
      </a>
      <Link
        href="/simulador"
        className="group flex min-h-[44px] items-center gap-3 rounded-lg bg-slate-800 px-3.5 py-3 text-sm text-white transition-colors hover:bg-slate-700"
      >
        <ArrowRight className="h-4 w-4 shrink-0 text-marca" aria-hidden="true" />
        Pedir orçamento
      </Link>
      {/*
        A porta dos profissionais. É a única linha do site que não fala com o
        cliente — leva quem trabalha connosco direto ao login, sem chave no
        endereço. O resto da plataforma continua fechado ao público.
      */}
      <Link
        href="/profissionais/entrar"
        rel="nofollow"
        className="group flex min-h-[44px] items-center gap-3 rounded-lg bg-slate-800 px-3.5 py-3 text-sm text-white transition-colors hover:bg-slate-700"
      >
        <Wrench className="h-4 w-4 shrink-0 text-marca" aria-hidden="true" />
        Sou parceiro
      </Link>
    </div>
  );

  return (
    <footer className="bg-slate-900 text-white">
      <div className="mx-auto max-w-7xl px-6 py-16">
        {/*
          UM só bloco. A diferença entre ecrãs é só a grelha:
          duas colunas em telemóvel, e a coluna da marca à esquerda a partir
          de lg. Nada de conteúdo duplicado.
        */}
        {/* Cinco colunas a partir do xl; no lg, a do contacto desce para a linha de baixo. */}
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-[280px_repeat(4,1fr)] lg:gap-12 xl:grid-cols-[260px_repeat(5,1fr)] xl:gap-8">
          {/* A marca ocupa a linha inteira em telemóvel. */}
          <div className="col-span-2 rounded-2xl bg-slate-800 p-7 lg:col-span-1">
            <Link href="/" className="inline-block">
              <Image
                src="/logo-clyon.png"
                alt="CLYON"
                width={120}
                height={40}
                className="h-9 w-auto brightness-0 invert"
              />
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-white">
              Ligamos quem precisa de esvaziar, arrumar ou deitar fora a
              parceiros em Lisboa, Margem Sul e Setúbal.
              Orçamento gratuito, preço fechado antes de começar.
            </p>

            <div className="mt-6 border-t border-slate-700 pt-5">
              {/* h3 como os outros títulos do rodapé: um h4 aqui saltava um nível (Lighthouse, 28-10-2026). */}
              <h3 className={tituloCls}>Paga ao parceiro</h3>
              <div className="flex flex-wrap gap-x-5 gap-y-2.5">
                {PAGAMENTOS.map(({ icone: Icone, nome }) => (
                  <span key={nome} className="flex items-center gap-2 text-sm text-white">
                    <Icone className="h-4 w-4 text-marca" aria-hidden="true" />
                    {nome}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <nav aria-label="Serviços">
            <h3 className={tituloCls}>Serviços</h3>
            <ul className="flex list-none flex-col gap-3 p-0">
              {SERVICOS.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className={linkCls}>
                    {s.texto}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Mudanças">
            <h3 className={tituloCls}>Mudanças</h3>
            <ul className="flex list-none flex-col gap-3 p-0">
              {MUDANCAS.map((c) => (
                <li key={c.slug}>
                  <Link href={`/mudancas/${c.slug}`} className={linkCls}>
                    Mudanças {emTerra(c.nome)}
                  </Link>
                </li>
              ))}
              {TIPOS_DE_MUDANCA.map((t) => (
                <li key={t.href}>
                  <Link href={t.href} className={linkCls}>
                    {t.titulo}
                  </Link>
                </li>
              ))}
              {/* d196: como pagar menos numa mudança. */}
              <li>
                <Link href={MUDANCAS_BARATAS.href} className={linkCls}>
                  {MUDANCAS_BARATAS.titulo}
                </Link>
              </li>
              <li>
                <Link href="/mudancas" className={linkCls}>
                  Mudanças em todas as cidades
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Empresa">
            <h3 className={tituloCls}>Empresa</h3>
            <ul className="flex list-none flex-col gap-3 p-0">
              {EMPRESA.map((e) => (
                <li key={e.href}>
                  <Link href={e.href} className={linkCls}>
                    {e.texto}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Cobertura" className="col-span-2 lg:col-span-1">
            <h3 className={tituloCls}>Cobertura</h3>
            {/*
              Em telemóvel são etiquetas, em ecrã grande são duas colunas de
              links. O mesmo conteúdo — as doze cidades — nos dois casos.

              O padding das etiquetas dá 44 px de altura: eram ≈26 px, e a
              esta densidade quem toca em "Seixal" acerta em "Setúbal".
            */}
            <ul className="flex list-none flex-wrap gap-2 p-0 lg:grid lg:grid-cols-2 lg:gap-x-5 lg:gap-y-3">
              {COBERTURA.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/recolha-moveis-${c.slug}`}
                    className="inline-flex min-h-[44px] items-center rounded-md bg-slate-800 px-3.5 text-sm text-white transition-colors hover:text-marca lg:min-h-0 lg:bg-transparent lg:px-0"
                  >
                    {c.nome}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="col-span-2 lg:col-span-1">
            <h3 className={tituloCls}>Contacto rápido</h3>
            {contactoRapido}
          </div>
        </div>
      </div>

      {/* d196 (03-12-2026): as mudanças por zona — todas as cidades com página, numa linha compacta. */}
      <div className="border-t border-slate-800">
        <nav aria-label="Mudanças por zona" className="mx-auto max-w-7xl px-6 py-4 text-[13px] text-white/60">
          <span className="font-semibold text-white/80">Mudanças por zona:</span>
          <ul className="mt-1 flex list-none flex-wrap gap-x-4 p-0">
            {ZONAS_DAS_MUDANCAS.map((z) => (
              <li key={z.slug}>
                <Link href={`/mudancas/${z.slug}`} className="inline-block py-2 text-white/70 transition-colors hover:text-marca">
                  {z.nome}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/*
        Registo de operador de resíduos e identificação fiscal.

        Os dois principais concorrentes destacam o licenciamento ambiental
        deles, e uma auditoria apontou isso como a maior desvantagem
        competitiva da CLYON. O registo cá estava desde sempre — só não
        aparecia em lado nenhum do site. É público, e é feito para ser
        mostrado.
      */}
      <div className="border-t border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-7 gap-y-2.5 px-6 py-4 text-[13px] text-white/55">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck size={15} className="shrink-0 text-marca" aria-hidden="true" />
            Inscrita no SILiAmb (APA) ·{" "}
            <strong className="font-semibold text-white/80">{IDENTIFICACAO.codigoAPA}</strong>
          </span>
          <span>
            {IDENTIFICACAO.nomeLegal} · NIF {IDENTIFICACAO.nif}
          </span>
          <span>{IDENTIFICACAO.morada}</span>
        </div>
      </div>

      <div className="border-t border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-5 sm:flex-row">
          <p className="text-sm text-white/50">
            © CLYON {ano} — Todos os direitos reservados
          </p>
          <div className="flex flex-wrap items-center gap-x-6">
            <Link href="/termos" className="min-h-[44px] py-3 text-sm text-white/50 transition-colors hover:text-white">
              Termos e Condições
            </Link>
            <Link href="/privacidade" className="min-h-[44px] py-3 text-sm text-white/50 transition-colors hover:text-white">
              Política de Privacidade
            </Link>
            <Link href="/cookies" className="min-h-[44px] py-3 text-sm text-white/50 transition-colors hover:text-white">
              Política de Cookies
            </Link>
            {/*
              O LIVRO DE RECLAMAÇÕES, ao lado dos outros documentos — 30-09-2026.

              É obrigatório para quem presta serviços e tem sítio na internet
              (DL 156/2005, art. 5.º-B): a ligação ao Livro de Reclamações
              Electrónico tem de estar visível e destacada. Só estava dentro
              dos Termos. O endereço vem de `IDENTIFICACAO`, o mesmo de lá.
            */}
            <a
              href={IDENTIFICACAO.livroDeReclamacoes}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] py-3 text-sm text-white/50 transition-colors hover:text-white"
            >
              Livro de Reclamações
            </a>
            {/*
              Era um <button> com `padding: 0` — ≈20 px de altura, o alvo de
              toque mais pequeno do site inteiro. E é o controlo que a lei
              obriga a manter acessível.
            */}
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("clyon-open-cookie-preferences"));
              }}
              className="min-h-[44px] cursor-pointer border-none bg-transparent py-3 text-sm text-white/50 transition-colors hover:text-white"
            >
              Gerir cookies
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
