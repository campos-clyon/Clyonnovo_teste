import type { NextConfig } from "next";
import { getAllCidadeSlugs } from "./src/lib/mudancas-cidades";
import {
  TERRAS_JUNTAS_AO_CONCELHO,
  redirectsDasConsolidacoes,
  redirectsDasFormasCompridas,
} from "./src/lib/paginas-consolidadas";

/*
 * As cidades que TEM mesmo pagina de mudancas.
 *
 * Lidas da fonte e nao escritas a mao: sao treze hoje, e no dia em que
 * alguem acrescentar a decima quarta os redirects seguem sozinhos. Uma lista
 * repetida aqui divergia da outra ao segundo mes, e a divergencia
 * manifestava-se como 404 — que e exactamente o que estes redirects vieram
 * apagar.
 */
const CIDADES_COM_PAGINA = getAllCidadeSlugs();

/** Um redirect por cidade que existe. O resto cai no apanha-tudo a seguir. */
const paraAsCidades = (prefixo: string) =>
  CIDADES_COM_PAGINA.map((cidade) => ({
    source: `${prefixo}${cidade}`,
    destination: `/mudancas/${cidade}`,
    permanent: true,
  }));

/*
 * AS TERRAS QUE SE JUNTARAM AO CONCELHO — 28-10-2026 (d13).
 *
 * A Amora e Corroios juntaram-se ao Seixal, e a Costa da Caparica a Almada
 * (`paginas-consolidadas.ts`). Os endereços antigos que levavam à página da
 * terra — /mudancas-amora, /mudanças-amora, /camiao-com-motorista-amora,
 * /limpeza-pos-obra-amora — vão DIRECTOS à do concelho: passar pela da terra
 * seria uma cadeia de dois redirects. Ficam antes dos apanha-tudo de cada
 * família, que de outro modo os mandavam para o balcão geral.
 */
const paraOConcelho = (prefixo: string, destino: (concelho: string) => string) =>
  Object.entries(TERRAS_JUNTAS_AO_CONCELHO).map(([terra, concelho]) => ({
    source: `${prefixo}${terra}`,
    destination: destino(concelho),
    permanent: true,
  }));
const paraAsMudancasDoConcelho = (prefixo: string) =>
  paraOConcelho(prefixo, (concelho) => `/mudancas/${concelho}`);

const nextConfig: NextConfig = {
  compress: true,
  /*
   * A VERSÃO PUBLICADA, DENTRO DO BROWSER — d161 (29-11-2026). O backoffice
   * compara-a com a do servidor (`/api/admin/versao`) e, quando há uma nova,
   * recarrega sozinho ou pede para recarregar (`VersaoNovaDoBackoffice`).
   */
  env: {
    VERSAO_DO_SITE: process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "",
  },
  // d2 (23-11-2026): sem o cabeçalho X-Powered-By — não diz a ninguém que corre Next.js.
  poweredByHeader: false,
  /*
   * O TÍTULO E O CANONICAL SEMPRE NO <head> — 15-10-2026.
   *
   * O Next 15 manda a metadata «em streaming» a quem não está nesta lista:
   * quando o generateMetadata demora (os perfis dos profissionais lêem a
   * base), o <title> e o <link rel="canonical"> saem no corpo, depois do
   * <head>. O Googlebot não está na lista por omissão — o Next conta que ele
   * corre JavaScript —, e num teste com 16 pedidos em paralelo a um perfil, 6
   * levaram o título e o canonical no corpo; o Google ignora um canonical
   * fora do <head>. Com todos os agentes na lista, a metadata espera pela
   * consulta e vai sempre no <head>. Custa uns décimos de segundo a um perfil;
   * as páginas estáticas não mudam.
   */
  htmlLimitedBots: /.*/,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        // Avatar do Google OAuth
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        // Uploads para Vercel Blob
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
      },
    ],
  },
  /*
   * Os dois ficheiros com que o Android e o iPhone confirmam que a app CLYON
   * Pro é deste site (18-10-2026). Saem de rotas, e não de /public, porque as
   * provas vêm de variáveis de ambiente — ver `links-da-app.ts`.
   */
  async rewrites() {
    return {
      /*
       * A PÁGINA DO ANÚNCIO NA VERSÃO DO ESVAZIAMENTO — 15-11-2026 (d42).
       * /orcamento-recolha-lisboa?servico=esvaziamento mostra a página
       * estática /orcamento-recolha-lisboa/esvaziamento, sem mudar o endereço.
       * Antes dos ficheiros (`beforeFiles`), porque a página do anúncio
       * existe e ganharia. O teste `landing-do-esvaziamento.test.ts` guarda
       * que os dois lados dizem o que `landing-do-esvaziamento.ts` diz.
       */
      beforeFiles: [
        {
          source: "/orcamento-recolha-lisboa",
          has: [{ type: "query", key: "servico", value: "esvaziamento" }],
          destination: "/orcamento-recolha-lisboa/esvaziamento",
        },
      ],
      afterFiles: [
        { source: "/.well-known/assetlinks.json", destination: "/api/app/assetlinks" },
        {
          source: "/.well-known/apple-app-site-association",
          destination: "/api/app/apple-app-site-association",
        },
      ],
      fallback: [],
    };
  },
  async redirects() {
    return [
      /*
       * /profissionais JUNTA-SE A /quero-ser-parceiro (d13, 27-11-2026), 308. Os redirects do
       * next.config correm ANTES do middleware: o portão de /profissionais (middleware.ts,
       * `exigeChave`) não chega a ver este pedido. As secções de baixo (/profissionais/entrar,
       * /painel, /<perfil>…) NÃO mudam: só o endereço exacto /profissionais.
       */
      { source: "/profissionais", destination: "/quero-ser-parceiro", permanent: true },
      /*
       * As páginas que se juntaram a outras (29-09-2026): a gerada
       * /esvaziamento-casas-amadora vai para a estática equivalente, o sofá
       * de Lisboa para /recolha-de-sofas, o artigo da limpeza pós-obra para
       * o entulho. A lista, e o porquê de cada uma, vivem em
       * `paginas-consolidadas.ts` — que também as tira do sitemap e do build.
       */
      ...redirectsDasConsolidacoes(),
      /*
       * O anúncio do Google mostra «www.clyon.pt/recolha/lisboa» como
       * endereço — é só texto, o clique vai para /orcamento-recolha-lisboa.
       * Mas quem o escreve à mão caía num 404 (22-10-2026).
       */
      { source: "/recolha/lisboa", destination: "/orcamento-recolha-lisboa", permanent: true },
      // Páginas de orçamento da recolha
      {
        source: "/recolha/orcamento",
        destination: "/orcamento-recolha-lisboa",
        permanent: true,
      },
      /*
       * O «ç» ESCRITO COMO O BROWSER O MANDA — 10-11-2026 (d29). Estavam com
       * a letra («/recolha/orçamento», «/orçamento») e nunca casavam: o pedido
       * chega com %C3%A7, e os dois endereços davam 404. É a mesma escrita de
       * /mudan%C3%A7as, mais abaixo.
       */
      {
        source: "/recolha/or%C3%A7amento",
        destination: "/orcamento-recolha-lisboa",
        permanent: true,
      },
      {
        source: "/recolha",
        destination: "/recolha-de-moveis",
        permanent: true,
      },
      // Redirect orçamento para simulador
      {
        source: "/orcamento",
        destination: "/simulador",
        permanent: true,
      },
      {
        source: "/or%C3%A7amento",
        destination: "/simulador",
        permanent: true,
      },
      /*
       * /credito-fiscal NÃO entra aqui — 26-10-2026. É um 410 (serviço que
       * deixou de existir, sem página equivalente), e o 410 está no
       * middleware. Estes redirects correm ANTES do middleware: com a linha
       * que aqui havia (308 para /servicos) o 410 nunca chegava a acontecer,
       * e o Google recebia um redirect para uma página que não responde a
       * «crédito fiscal». Guardado em `redirects-sem-contradicoes.test.ts`.
       */
      // mudanças com cedilha (ç) → redirect para mudancas sem cedilha
      {
        source: "/mudan%C3%A7as",
        destination: "/mudancas",
        permanent: true,
      },
      /*
       * A CIDADE NAO SE PERDE NO CAMINHO.
       *
       * Isto mandava /mudanças-lisboa para /mudancas — o balcao geral. Quem
       * escreveu ou clicou naquele URL queria Lisboa, e o Google tratava a
       * pagina de destino como uma resposta generica a uma pergunta especifica.
       * O sinal da cidade evaporava-se, e com ele o motivo de o redirect
       * existir.
       *
       * /mudancas/:city existe para as 21 localidades. Onde nao existir, o
       * Next devolve o 404 da propria rota, que e uma resposta honesta — e
       * melhor do que aterrar num sitio que nao responde a pergunta.
       */
      ...paraAsCidades("/mudan%C3%A7as-"),
      ...paraAsMudancasDoConcelho("/mudan%C3%A7as-"),
      {
        // Uma cidade sem pagina propria vai ao balcao geral, e nao a um 404.
        //
        // `:city(.*)` e nao `:city*`: desde o Next 15.5 o path-to-regexp
        // recusa repetir um parametro sem "/" antes («Can not repeat "city"
        // without a prefix and suffix») e o build parava. Casa com o mesmo.
        source: "/mudan%C3%A7as-:city(.*)",
        destination: "/mudancas",
        permanent: true,
      },
      {
        source: "/contato",
        destination: "/contactos",
        permanent: true,
      },
      {
        source: "/avaliacoes-clientes",
        destination: "/avaliacoes",
        permanent: true,
      },
      {
        source: "/central-ajuda",
        destination: "/faq",
        permanent: true,
      },
      {
        source: "/recolha-moveis-parque-das-nacoes",
        destination: "/recolha-moveis-lisboa",
        permanent: true,
      },
      /*
       * Redirects de mudanças-cidade → páginas dedicadas em /mudancas/cidade
       * (antes colapsavam todas em /mudancas — matava o SEO das long-tails).
       *
       * Eram treze linhas escritas à mão, iguais hoje à fonte — e a mesma
       * lista no middleware já tinha divergido para dezanove, com seis
       * cidades a acabar em 404 (29-09-2026). Passam a sair da fonte como as
       * outras famílias. As cidades SEM página não entram aqui: seguem para o
       * middleware, que as manda para o balcão geral /mudancas.
       */
      // d54: /mudancas-em-<cidade> (links antigos, anúncios) vai à página da cidade, e não ao balcão geral.
      ...paraAsCidades("/mudancas-em-"),
      ...paraAsMudancasDoConcelho("/mudancas-em-"),
      ...paraAsCidades("/mudancas-"),
      ...paraAsMudancasDoConcelho("/mudancas-"),
      // URLs 404 identificadas - redirecionar para páginas relevantes
      {
        source: "/recolha-de-moveis-usados",
        destination: "/recolha-de-moveis",
        permanent: true,
      },
      {
        source: "/recolha-moveis",
        destination: "/recolha-de-moveis",
        permanent: true,
      },
      {
        source: "/remocao-de-moveis",
        destination: "/recolha-de-moveis",
        permanent: true,
      },
      {
        source: "/retirada-de-moveis",
        destination: "/retirar-moveis-velhos",
        permanent: true,
      },
      /*
       * /esvaziamento-casas EM 301 — 15-11-2026 (d43). Era um 308 dado pela
       * própria página (permanentRedirect); o Google trata-os igual, mas o
       * Marketing pediu o 301 e assim vive com os outros redirects.
       */
      { source: "/esvaziamento-casas", destination: "/esvaziamento-de-casas", statusCode: 301 },
      {
        source: "/esvaziamento-apartamento",
        destination: "/esvaziamento-de-casas",
        permanent: true,
      },
      {
        source: "/esvaziar-casa",
        destination: "/esvaziamento-de-casas",
        permanent: true,
      },
      {
        source: "/limpeza-de-casa",
        destination: "/esvaziamento-de-casas",
        permanent: true,
      },
      {
        source: "/recolha-entulho",
        destination: "/recolha-de-entulho",
        permanent: true,
      },
      {
        source: "/entulho",
        destination: "/recolha-de-entulho",
        permanent: true,
      },
      /*
       * Os monos vão para os monos — 29-09-2026.
       *
       * Estes dois iam para /recolha-de-moveis, de quando não havia página de
       * monos. Há: /recolha-de-monos existe, está no sitemap e é a que
       * responde a quem escreveu «monos». Mandá-los para os móveis era dar ao
       * Google a página errada como destino definitivo.
       */
      {
        source: "/monos",
        destination: "/recolha-de-monos",
        permanent: true,
      },
      {
        source: "/recolha-monos",
        destination: "/recolha-de-monos",
        permanent: true,
      },
      // /recolha-de-monos tem página própria — não redirecionar
      // Serviço de limpeza pós-obra descontinuado — redirect para /servicos
      {
        source: "/limpeza-obra",
        destination: "/servicos",
        permanent: true,
      },
      {
        source: "/limpeza-pos-obra",
        destination: "/servicos",
        permanent: true,
      },
      /*
       * A limpeza pos-obra e um caso de recolha de entulho, e a pagina de
       * entulho da cidade responde-lhe melhor do que o catalogo de servicos.
       */
      /*
       * SÓ PARA AS TERRAS QUE TÊM PÁGINA — 10-11-2026 (d29). Havia aqui um
       * «/limpeza-pos-obra-:city → /recolha-entulho-:city» para qualquer
       * terra: /limpeza-pos-obra-porto fazia 308 para /recolha-entulho-porto,
       * que não existe — um redirect definitivo para um 404. Agora há um
       * redirect por terra com página (a de uma terra junta vai directa à do
       * concelho) e as outras seguem para a página geral do entulho, no
       * apanha-tudo a seguir.
       *
       * E AS FORMAS COMPRIDAS: /recolha-de-moveis-<terra> e
       * /esvaziamento-de-casas-<terra> davam 404 — as páginas são
       * /recolha-moveis-<terra> e /esvaziamento-casas-<terra>. Só nas terras
       * que existem; a lista e o porquê vivem em `paginas-consolidadas.ts`.
       */
      ...redirectsDasFormasCompridas(),
      {
        source: "/limpeza-pos-obra-:city(.*)",
        destination: "/recolha-de-entulho",
        permanent: true,
      },
      // Serviço "camião com motorista" descontinuado — redirect para /mudancas
      {
        source: "/camiao-com-motorista",
        destination: "/mudancas",
        permanent: true,
      },
      ...paraAsCidades("/camiao-com-motorista-"),
      ...paraAsMudancasDoConcelho("/camiao-com-motorista-"),
      {
        source: "/camiao-com-motorista-:city(.*)",
        destination: "/mudancas",
        permanent: true,
      },
      {
        source: "/mudanca",
        destination: "/mudancas",
        permanent: true,
      },
      {
        source: "/mudancas-residenciais",
        destination: "/mudancas",
        permanent: true,
      },
      {
        source: "/empresa-mudancas",
        destination: "/mudancas",
        permanent: true,
      },
      {
        source: "/sofas",
        destination: "/recolha-de-sofas",
        permanent: true,
      },
      {
        source: "/recolha-sofa",
        destination: "/recolha-de-sofas",
        permanent: true,
      },
      {
        source: "/camas",
        destination: "/recolha-de-camas",
        permanent: true,
      },
      {
        source: "/armarios",
        destination: "/recolha-de-armarios",
        permanent: true,
      },
      {
        source: "/electrodomesticos",
        destination: "/recolha-de-eletrodomesticos",
        permanent: true,
      },
      {
        source: "/eletrodomesticos",
        destination: "/recolha-de-eletrodomesticos",
        permanent: true,
      },
      {
        source: "/sobre",
        destination: "/sobre-nos",
        permanent: true,
      },
      {
        source: "/quem-somos",
        destination: "/sobre-nos",
        permanent: true,
      },
      {
        source: "/contacto",
        destination: "/contactos",
        permanent: true,
      },
      {
        source: "/contact",
        destination: "/contactos",
        permanent: true,
      },
      {
        source: "/contacts",
        destination: "/contactos",
        permanent: true,
      },
      {
        source: "/preco",
        destination: "/precos",
        permanent: true,
      },
      {
        source: "/price",
        destination: "/precos",
        permanent: true,
      },
      {
        source: "/prices",
        destination: "/precos",
        permanent: true,
      },
      {
        source: "/tabela-precos",
        destination: "/precos",
        permanent: true,
      },
      {
        source: "/areas",
        destination: "/regioes",
        permanent: true,
      },
      {
        source: "/zonas",
        destination: "/regioes",
        permanent: true,
      },
      {
        source: "/cobertura",
        destination: "/regioes",
        permanent: true,
      },
      {
        source: "/servico",
        destination: "/servicos",
        permanent: true,
      },
      {
        source: "/services",
        destination: "/servicos",
        permanent: true,
      },
      {
        source: "/reviews",
        destination: "/avaliacoes",
        permanent: true,
      },
      {
        source: "/testimonials",
        destination: "/avaliacoes",
        permanent: true,
      },
      {
        source: "/gallery",
        destination: "/trabalhos",
        permanent: true,
      },
      {
        source: "/galeria",
        destination: "/trabalhos",
        permanent: true,
      },
      {
        source: "/portfolio",
        destination: "/trabalhos",
        permanent: true,
      },
    ];
  },
  async headers() {
    // Cabeçalhos de segurança aplicados a todas as rotas
    const securityHeaders = [
      { key: "X-Content-Type-Options",    value: "nosniff" },
      { key: "X-Frame-Options",           value: "SAMEORIGIN" },
      { key: "X-XSS-Protection",          value: "1; mode=block" },
      { key: "Referrer-Policy",           value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy",        value: "camera=(), microphone=(), geolocation=(self)" },
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
      {
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          /*
            Scripts: self + Next.js inline + Google Analytics/Tag Manager +
            Vercel.

            O `va.vercel-scripts.com` faltava, e o site tem o Vercel Analytics
            e o Speed Insights ligados desde sempre: o browser recusava os
            dois scripts em toda a visita, com o erro só na consola de quem
            abrisse as ferramentas. Medição a contar zero por causa de uma
            linha de política — e o painel do Vercel a parecer um site sem
            visitas. É de onde vêm os scripts; os dados continuam a ir para
            /_vercel, no nosso domínio.

            E o GOOGLE MAPS, pela mesma razão: o `useGooglePlaces` injeta o
            SDK de `maps.googleapis.com` (que depois puxa pedaços de
            `maps.gstatic.com`) e a política recusava-o em cada página com
            morada. Ninguém via, porque o hook cai para o proxy do servidor —
            só a consola ficava vermelha e cada pesquisa pagava o caminho caro.
          */
          /*
            E O GOOGLE ADS (11-11-2026): a lista do Google para a conversão
            (developers.google.com/tag-platform/security/guides/csp, secção
            «Google Ads») pede nos scripts www.googleadservices.com e
            www.google.com — o gtag puxa de lá o script da conversão, e a
            política recusava-o. O googleads.g.doubleclick.net vai junto (é de
            onde vem o do remarketing).
          */
          "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://va.vercel-scripts.com https://maps.googleapis.com https://maps.gstatic.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com",
          // Estilos: self + inline (necessário para Tailwind/shadcn)
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          // Fontes
          "font-src 'self' https://fonts.gstatic.com",
          // Imagens: self + blobs Vercel + Google. O armazenamento da app antiga
          // (as fotos dos pedidos dela) saiu a 18-10-2026, com a secção «App CLYON».
          // O www.google.com e o doubleclick são os pixéis de conversão do
          // Google Ads — ver a nota no connect-src.
          /*
            E O PRÓPRIO GOOGLE TAG, que faltava (26-10-2026). O gtag manda
            pings em forma de imagem para www.googletagmanager.com, e esta
            linha recusava-os — a consola mostrou-o a 25-10. A lista do Google
            para o Google Ads (developers.google.com/tag-platform/security/
            guides/csp) pede no img-src: www.googletagmanager.com,
            www.googleadservices.com, googleads.g.doubleclick.net (coberto pelo
            *.doubleclick.net), pagead2.googlesyndication.com, www.google.com e
            www.google.<país> — para quem visita de Portugal, www.google.pt.
            Cada país escreve-se à mão: a CSP não aceita curinga no fim.
            d30 (30-11-2026): o pixel de remarketing segue o país de quem visita,
            e a diáspora vê o site de França, Espanha, Alemanha, Suíça, Reino Unido
            e Brasil — lista curta e explícita, sem curinga (csp-google-tag.test.ts).
          */
          "img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.public.blob.vercel-storage.com https://www.googletagmanager.com https://www.google.com https://www.google.pt https://www.google.fr https://www.google.es https://www.google.de https://www.google.ch https://www.google.co.uk https://www.google.com.br https://*.doubleclick.net https://www.googleadservices.com https://pagead2.googlesyndication.com https://maps.gstatic.com https://maps.googleapis.com",
          /*
            Ligações de rede: self + APIs externas.

            Os anfitriões do Analytics estavam em `script-src` mas NÃO aqui, e
            o gtag carrega o script de um sítio e ENVIA a medição para outro:
            sem esta linha o GA4 carregava, corria, e cada envio morria na
            política — analítica ligada a mostrar zero, sem nada no ecrã a
            dizer porquê. O `*.google-analytics.com` é dos pontos regionais
            (region1, region2…) que o Google escolhe pela origem da visita.

            O MESMO valia para o GOOGLE ADS, e há mais tempo: o tag está no
            site desde sempre, com uma acção de conversão ligada à página de
            orçamento de Lisboa, e TODOS os envios dele batiam nesta linha —
            `www.google.com/ccm/collect` e `ad.doubleclick.net` recusados,
            visita após visita. Ou seja: as conversões do Ads nunca chegaram
            ao Google, e quem olhasse para a campanha via zero sem perceber
            que a culpa era daqui. Estes anfitriões só entram em jogo com o
            consentimento de "marketing" dado, que é o que o banner promete.
          */
          /*
            E O ARMAZENAMENTO, que faltava e partia o envio de ficheiros
            grandes.

            Acima de 4 MB o ficheiro NAO passa pela nossa funcao — o browser
            carrega-o directamente, com uma autorizacao assinada, porque o
            Vercel recusa qualquer pedido com mais de 4,5 MB de corpo. Esse
            `PUT` vai para `vercel.com/api/blob`, que nao estava aqui: o
            browser bloqueava-o antes de sair e o ecra dizia apenas
            "Failed to fetch".

            Levou a tarde a encontrar porque tudo o resto estava certo — a
            rota assinava, o CORS respondia com `*`, e um `curl` passava. Um
            `curl` nao tem CSP.
          */
          /*
            SÓ O QUE O BROWSER CHAMA — 30-09-2026.

            Estavam aqui o Gemini, a Resend e a Upstash. São chamados pelo
            SERVIDOR (a CSP não se aplica a ele) e nenhum código do browser
            lhes fala — conferido ficheiro a ficheiro. Na lista, só serviam
            para um script injectado na página poder mandar dados para lá.
            O `vercel.com` e o `blob.vercel-storage.com` ficam: são os do envio
            directo de ficheiros, que corre no browser.
          */
          "connect-src 'self' https://vercel.com https://blob.vercel-storage.com https://*.public.blob.vercel-storage.com https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://www.google.com https://*.doubleclick.net https://www.googleadservices.com https://pagead2.googlesyndication.com https://www.google.pt https://maps.googleapis.com",
          /*
            VIDEO E AUDIO — e esta linha nao existia de todo.

            Sem `media-src`, vale o `default-src 'self'`: um `<video>` com a
            fonte no armazenamento era recusado em silencio. As fotografias
            apareciam (o `img-src` ja tinha o anfitriao) e os videos nao, o
            que fazia parecer um problema do ficheiro e nao da politica.
          */
          "media-src 'self' blob: https://*.public.blob.vercel-storage.com",
          // Frames: só o do Google tag — a lista do Google para o Ads pede-o no
          // frame-src (11-11-2026). Nenhum outro embed externo.
          "frame-src https://www.googletagmanager.com",
          // Quem pode pôr ESTE site dentro de uma moldura: só ele próprio. É o
          // X-Frame-Options de cima, dito na língua que os browsers de hoje
          // preferem — contra o clique enganado numa página alheia.
          "frame-ancestors 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join("; "),
      },
    ];

    /*
     * A MEDIDA DO 'unsafe-eval' — d184, 01-12-2026. Antes de o tirar da
     * política que vale, a mesma política SEM ele vai em «Report-Only»: o
     * browser não bloqueia nada, só diz na consola o que partiria (o Maps, o
     * gtag). Visto o site no ar sem avisos, sai da política que vale.
     */
    const politica = securityHeaders.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    if (politica.includes(" 'unsafe-eval'")) {
      securityHeaders.push({
        key: "Content-Security-Policy-Report-Only",
        value: politica.replace(" 'unsafe-eval'", ""),
      });
    }

    return [
      {
        // Aplicar cabeçalhos de segurança a todas as páginas e rotas
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      {
        source: "/_next/static/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      {
        source: "/favicon.ico",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      {
        source: "/site.webmanifest",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
    ];
  },
};

export default nextConfig;
