import type { Metadata } from "next";
import { ID_DA_ORGANIZACAO, caminhoDaPagina } from "@/lib/dados-estruturados";
import { jsonLd } from "@/lib/json-ld";
import { IMAGEM_DE_PARTILHA, og } from "@/lib/open-graph";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import { notFound } from "next/navigation";

/*
 * Os artigos NO AR, e não todos os de blog-data (29-09-2026): um artigo
 * retirado não se gera, não aparece nos relacionados e, se alguém lá chegar,
 * o next.config já o mandou para a página que o substitui. Ver
 * `artigos-do-blog.ts`.
 */
import { artigoPublicado, artigosPublicados } from "@/lib/artigos-do-blog";
import { precoPublicoDasMudancas } from "@/lib/ler-preco-publico-das-mudancas";
import { partesDoTexto } from "@/lib/blog-data";
import { comAsFaturasDeHojeEmTudo } from "@/lib/faturas-nos-textos";
import { agoraDoModelo } from "@/lib/relogio-do-modelo";
import { PROMESSA_DO_PRAZO } from "@/lib/promessas-publicas";
import { BUSINESS_NAME, CONTACT_PATH, SITE_URL } from "@/lib/seo-data";
import { zonasDoArtigo } from "@/lib/blog-zonas";

type Props = {
  params: Promise<{ slug: string }>;
};

/**
 * Um parágrafo com as ligações internas que traz — `[rótulo](/caminho)`.
 * 30-09-2026: os artigos escreviam os caminhos em texto («veja em
 * /recolha-de-moveis»), sem ligação; e os de doação têm de ligar à página
 * /recolha-gratuita-de-moveis-usados.
 */
function Paragrafo({ texto }: { texto: string }) {
  return (
    <>
      {partesDoTexto(texto).map((parte, i) =>
        "href" in parte ? (
          <Link key={i} href={parte.href} className="font-semibold text-acao underline-offset-2 hover:underline">
            {parte.texto}
          </Link>
        ) : (
          <span key={i}>{parte.texto}</span>
        ),
      )}
    </>
  );
}

export function generateStaticParams() {
  return artigosPublicados().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  // Os artigos de mudanças dizem o que a lista dá (d7, 11-11-2026): o preço público, lido de hora a hora.
  const post = artigoPublicado(slug, await precoPublicoDasMudancas());

  if (!post) {
    // Sem « | CLYON»: é o template do layout que o acrescenta (29-09-2026).
    return { title: "Artigo não encontrado" };
  }

  const canonical = `${SITE_URL}/blog/${post.slug}`;

  return {
    // 30-09-2026: o título do artigo chegava aos 113 caracteres, e o Google
    // corta aos 60 (marca incluída). O `metaTitle` é o que cabe; o `title`
    // inteiro continua no H1 e no Open Graph.
    title: post.metaTitle ?? post.title,
    description: post.description,
    keywords: [...post.keywords, BUSINESS_NAME, "blog recolha", "blog entulho", "blog monos"],
    alternates: { canonical },
    openGraph: og({
      title: post.title,
      description: post.description,
      url: canonical,
      type: "article",
      // As mesmas datas do schema do artigo, para quem o partilha.
      publishedTime: post.publishDate,
      modifiedTime: post.updatedDate ?? post.publishDate,
    }),
  };
}

/** De hora a hora (era ao dia): os artigos de mudanças lêem o preço público das mudanças (d7, 11-11-2026). */
export const revalidate = 3600;
export const dynamicParams = false;

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const preco = await precoPublicoDasMudancas();
  const publicado = artigoPublicado(slug, preco);

  if (!publicado) notFound();
  // d163: a partir de 15-12-2026 a frase das faturas é a da fatura única (uma só, do parceiro, pelo total).
  const post = comAsFaturasDeHojeEmTudo(publicado, agoraDoModelo());

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: post.faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    datePublished: post.publishDate,
    /*
     * A data que o Google mostra no resultado.
     *
     * A Betel aparece em primeiro na «recolha de móveis» com um «10/10/2025»
     * antes do texto; os nossos artigos apareciam sem data nenhuma, e um
     * artigo sem data lê-se como um artigo velho. Sai a do último retoque
     * quando existe — e, quando não existe, a da publicação, que é a
     * verdade: nunca foi tocado desde então. Datar um artigo que não mudou
     * seria mentir ao Google e ao leitor, e o Google verifica.
     */
    dateModified: post.updatedDate ?? post.publishDate,
    // O autor e o editor são a Organization do layout, por @id, com o
    // logótipo; e a imagem é a de partilha — o Article não tinha nenhuma
    // (15-10-2026, pente fino).
    author: {
      "@type": "Organization",
      "@id": ID_DA_ORGANIZACAO,
      name: BUSINESS_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      "@id": ID_DA_ORGANIZACAO,
      name: BUSINESS_NAME,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/logo-clyon-icon.png` },
    },
    image: [`${SITE_URL}${IMAGEM_DE_PARTILHA.url}`],
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
  };

  const breadcrumbSchema = caminhoDaPagina([
    ["Blog", "/blog"],
    [post.title, `/blog/${post.slug}`],
  ]);

  const relatedPosts = artigosPublicados(preco).filter((item) => item.slug !== post.slug).slice(0, 3);
  // Zonas onde este serviço se faz — só para artigos com serviço associado
  const { servico: servicoDasZonas, zonas } = zonasDoArtigo(post.slug);

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />

      <section className="sob-o-menu relative overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.18),transparent_24%),linear-gradient(135deg,#ecfeff_0%,#ffffff_42%,#f8fafc_100%)]">
        <div className="mx-auto max-w-5xl px-4 pb-14 pt-24 sm:px-6 lg:px-8 lg:pb-16">
          {/* Sem o caminho «Início / …» à vista — 18-10-2026, a pedido do dono. Fica no JSON-LD. */}
          <h1 className="mt-5 max-w-4xl text-[2.6rem] font-bold leading-[1.03] tracking-tight text-slate-950 sm:text-[4.2rem]">
            {post.title}
          </h1>
          <div className="mt-5 flex flex-wrap gap-4 text-sm text-slate-500">
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />
              {new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "long", year: "numeric" }).format(
                new Date(post.publishDate),
              )}
            </span>
            <span className="inline-flex items-center gap-2">
              <Clock3 className="h-4 w-4" />
              {post.readingTime}
            </span>
          </div>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-600">
            <Paragrafo texto={post.intro} />
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <article className="space-y-8">
            {post.sections.map((section) => (
              <section
                key={section.title}
                className="rounded-[28px] border border-cyan-100 bg-white p-7 shadow-[0_20px_50px_-38px_rgba(14,116,144,0.16)]"
              >
                <h2 className="text-2xl font-bold text-slate-950">{section.title}</h2>
                <div className="mt-4 space-y-4 text-base leading-8 text-slate-600">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph}>
                      <Paragrafo texto={paragraph} />
                    </p>
                  ))}
                </div>
                {section.bullets?.length ? (
                  <ul className="mt-5 space-y-3 text-base text-slate-700">
                    {section.bullets.map((bullet) => (
                      <li key={bullet} className="rounded-2xl border border-cyan-100 bg-cyan-50/70 px-4 py-3">
                        {/* Com ligações, como os parágrafos (15-10-2026). */}
                        <Paragrafo texto={bullet} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}

            <section className="rounded-[28px] bg-[linear-gradient(135deg,#062737_0%,#083344_100%)] p-7 text-white">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-cyan-200">Próximo passo</p>
              <h2 className="mt-3 text-3xl font-bold leading-tight">Quer resolver este pedido sem perder tempo?</h2>
              <p className="mt-4 text-base leading-8 text-slate-300">
                Descreva o pedido no simulador e receba propostas de parceiros da sua zona, com o preço
                fechado antes de começar. {PROMESSA_DO_PRAZO}
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/simulador"
                className="inline-flex items-center justify-center rounded-2xl bg-acao px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-acao-hover"
                >
                  Abrir simulador
                </Link>
                <Link
                  href={CONTACT_PATH}
                  className="inline-flex items-center justify-center rounded-2xl bg-white px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
                >
                  Falar connosco
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </div>
            </section>
          </article>

          <aside className="space-y-6">
            <div className="rounded-[28px] border border-cyan-100 bg-cyan-50/70 p-6">
              <p className="mt-3 text-2xl font-bold text-slate-950">{post.category}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {post.keywords.map((keyword) => (
                  <span
                    key={keyword}
                    className="rounded-full border border-cyan-200 bg-white px-3 py-1 text-xs text-slate-600"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-[28px] border border-cyan-100 bg-white p-6 shadow-[0_18px_40px_-34px_rgba(14,116,144,0.18)]">
              <div className="mt-5 space-y-4">
                {post.faq.map((item) => (
                  <div key={item.question} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-950">{item.question}</h3>
                    <p className="mt-2 text-sm leading-7 text-slate-600">{item.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Zonas onde fazemos isto.
          Os artigos são as páginas que o Google visita mais; as de cidade são
          as que ele descobriu e decidiu não visitar. Ligar umas às outras
          passa autoridade de quem a tem para quem precisa dela — e dá ao
          leitor o passo seguinte concreto: a página da zona dele. */}
      {zonas.length > 0 && (
        <section className="border-t border-cyan-100 bg-white py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl font-bold text-slate-950">Onde pode pedir este serviço</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
              {/* Numa mudança não há ecocentro nenhum — só a rua (09-10-2026). */}
              {servicoDasZonas === "mudancas"
                ? "Cada zona tem os seus acessos e o seu estacionamento."
                : "Cada zona tem os seus acessos, o seu estacionamento e o seu ecocentro."}{" "}
              Abra a da sua e veja o que muda por ser aí.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {zonas.map((zona) => (
                <Link
                  key={zona.href}
                  href={zona.href}
                  className="rounded-[22px] border border-cyan-100 bg-cyan-50/50 p-4 transition hover:border-cyan-300 hover:bg-cyan-50"
                >
                  <p className="text-sm font-bold text-slate-900">{zona.cidade}</p>
                  <p className="mt-1 text-xs leading-6 text-slate-600">{zona.nota}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="mt-3 text-3xl font-bold text-slate-950">Artigos relacionados</h2>
            </div>
            <Link href="/blog" className="text-sm font-semibold text-acao transition hover:text-acao-hover">
              Ver blog completo
            </Link>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {relatedPosts.map((item) => (
              <article
                key={item.slug}
                className="rounded-[28px] border border-cyan-100 bg-white p-6 shadow-[0_20px_44px_-34px_rgba(14,116,144,0.16)]"
              >
                <h3 className="mt-4 text-2xl font-bold leading-tight text-slate-950">{item.title}</h3>
                <p className="mt-4 text-sm leading-7 text-slate-600">{item.description}</p>
                <Link
                  href={`/blog/${item.slug}`}
                  className="mt-6 inline-flex items-center text-sm font-semibold text-acao transition hover:text-acao-hover"
                >
                  Ler artigo
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
