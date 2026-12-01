import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { temAlgoParaMostrar } from "./perfil-publico-do-profissional";

/**
 * CADA PROFISSIONAL PASSA A TER UMA PÁGINA — e é a única do site que se
 * escreve sozinha.
 *
 * As 160 entradas do nosso sitemap eram todas escritas à mão: serviços,
 * cidades, artigos. A Fixando dá um endereço próprio a cada especialista, e
 * cada um deles apanha pesquisas que a página de serviço nunca apanha. Nós
 * tínhamos zero páginas de pessoas.
 *
 * Serve três coisas ao mesmo tempo: o cliente vê com quem vai lidar, o Google
 * recebe conteúdo que muda sozinho e que ninguém pode copiar, e o profissional
 * ganha o argumento de recrutamento mais barato que existe.
 */

const semComentarios = (f: string) =>
  f.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const lerNu = (p: string) => semComentarios(ler(p));

const PAGINA = ler("src/app/profissionais/[slug]/page.tsx");
const PAGINA_NUA = lerNu("src/app/profissionais/[slug]/page.tsx");
const LIB = lerNu("src/lib/perfil-publico-do-profissional.ts");
const MEIO = lerNu("src/middleware.ts");
const SITEMAP = lerNu("src/app/sitemap.ts");

describe("a página existe e o Google chega lá", () => {
  it("o portão do MVP deixa passar o perfil, e mais nada", () => {
    /*
     * Todo o `/profissionais/*` estava fechado atrás da chave do MVP — uma
     * página que o Google não pode ler não é SEO nenhum. Abriu-se um segmento
     * só, e listou-se o que fica fechado em vez do que abre: ao contrário,
     * uma pasta criada daqui a seis meses nascia aberta.
     */
    expect(MEIO).toContain("ePerfilPublicoDeProfissional");
    expect(MEIO).toContain("SECCOES_PRIVADAS");
    for (const privada of ["painel", "entrar", "inscricao", "definir-senha", "pedidos"]) {
      expect(MEIO, `${privada} tem de continuar fechada`).toContain(`"${privada}"`);
    }
    // Um segmento só: /profissionais/joao-silva abre, /profissionais/painel/x não.
    expect(MEIO).toContain("partes.length !== 2");
  });

  it("entra no sitemap, e cresce sozinha", () => {
    // Desde 14-10-2026 com a data da última mudança de cada um.
    expect(SITEMAP).toContain("profissionaisParaOSitemap");
    expect(SITEMAP).toContain("profissionaisPages");
  });

  it("uma base em baixo não parte o sitemap", () => {
    /*
     * Apanhado por um teste: o `ensureProvidersSchema` estava FORA do try, e o
     * sitemap inteiro rebentava sem DATABASE_URL. Um sitemap com menos páginas
     * é um problema pequeno; um que não responde faz o Google desistir de o
     * pedir.
     *
     * A consulta mudou-se para `profissionaisComPagina` — o sitemap e os
     * blocos de links internos passaram a precisar dos mesmos dados, e duas
     * consultas quase iguais divergem sempre. A promessa é a mesma e passou a
     * ser guardada onde a consulta agora vive.
     */
    const f = LIB.slice(LIB.indexOf("export async function profissionaisComPagina"));
    const corpo = f.slice(0, f.indexOf("\n}"));
    expect(corpo.indexOf("try {")).toBeLessThan(corpo.indexOf("ensureProvidersSchema"));
    expect(corpo).toContain("return [];");
  });

  it("e quem não tem nada para mostrar fica FORA do sitemap", () => {
    /*
     * Dezasseis destas páginas estavam em «Detectada, mas não indexada». Um
     * profissional recém-aprovado tem um nome, uma cidade e mais nada — e uma
     * página assim não é indexada por mais que se peça. Declará-la é gastar
     * crédito nosso para o Google responder que não, e essa recusa paga-se nas
     * outras páginas do domínio.
     *
     * A página continua a responder 200: o cliente que recebeu uma proposta
     * chega lá pelo link. O que ela não faz é pedir lugar no índice antes de
     * ter o que dizer.
     */
    const f = LIB.slice(LIB.indexOf("export async function profissionaisParaOSitemap"));
    expect(f).toContain("filter(temAlgoParaMostrar)");
    expect(temAlgoParaMostrar({ quantasAvaliacoes: 0, trabalhosConcluidos: 0 })).toBe(false);
    expect(temAlgoParaMostrar({ quantasAvaliacoes: 0, trabalhosConcluidos: 1 })).toBe(true);
    expect(temAlgoParaMostrar({ quantasAvaliacoes: 1, trabalhosConcluidos: 0 })).toBe(true);
  });

  it("e a página dele diz o mesmo ao Google, sem ninguém ter de se lembrar", () => {
    // A regra está escrita uma vez e usada nos dois sítios: se divergirem, o
    // sitemap promete uma página que a própria página recusa.
    expect(PAGINA_NUA).toContain("temAlgoParaMostrar(p)");
    expect(PAGINA_NUA).toContain("robots: { index: false, follow: true }");
  });

  it("tem canónico próprio e dados estruturados", () => {
    expect(PAGINA_NUA).toContain("alternates: { canonical:");
    expect(PAGINA_NUA).toContain("application/ld+json");
    expect(PAGINA_NUA).toContain('"@type": "LocalBusiness"');
  });
});

describe("só aparece quem a CLYON aprovou", () => {
  it("pendente, suspenso ou inactivo não tem página", () => {
    /*
     * Não é estética. Uma página indexada de alguém que a CLYON ainda não
     * verificou é a plataforma a emprestar-lhe credibilidade que não lhe deu.
     */
    const f = LIB.slice(LIB.indexOf("export async function perfilPublicoPorSlug"));
    expect(f).toContain("estado = 'aprovado'");
    expect(f).toContain("isActive = 1");
    expect(f).toContain("isClyon = 0");
  });

  it("o sitemap segue a mesma regra", () => {
    // A consulta vive em `profissionaisComPagina`, e o sitemap sai dela.
    const f = LIB.slice(LIB.indexOf("export async function profissionaisComPagina"));
    expect(f).toContain("estado = 'aprovado'");
    expect(f).toContain("isActive = 1");
    expect(f).toContain("isClyon = 0");
  });

  it("um slug desconhecido dá 404 e não é indexado", () => {
    expect(PAGINA_NUA).toContain("notFound()");
    expect(PAGINA_NUA).toContain("robots: { index: false }");
  });
});

describe("o que a página NÃO diz", () => {
  it("nenhum contacto do profissional aparece", () => {
    /*
     * Telefone, email, NIF, IBAN, morada. A regra é a mesma do perfil dentro
     * da negociação — o perfil dá confiança, não dá o contacto. Numa página
     * aberta ao mundo deixa de ser regra de produto e passa a ser proteção de
     * dados de quem trabalha connosco.
     */
    for (const campo of ["phone", "email", "nif", "iban", "mbway", "address"]) {
      expect(PAGINA_NUA.toLowerCase(), `${campo} não pode estar na página`).not.toContain(
        `p.${campo}`,
      );
    }
  });

  it("a consulta do perfil nunca traz esses campos", () => {
    const f = LIB.slice(
      LIB.indexOf("SELECT name, slug, city"),
      LIB.indexOf("FROM providers WHERE id"),
    );
    for (const campo of ["phone", "email", "nif", "iban", "mbway"]) {
      expect(f, `${campo} não devia sair da base`).not.toContain(campo);
    }
  });

  it("não inventa uma nota a quem não tem avaliações", () => {
    /*
     * Um `aggregateRating` com zero avaliações é motivo de acção manual do
     * Google, e é justo que seja: são as estrelas que aparecem no resultado da
     * pesquisa. Escrever «0,0 ★» ao lado do nome de um profissional novo
     * também é pior do que não escrever nada — parece nota má, não ausência.
     */
    // d185: a nota grande é só a dos clientes, como o JSON-LD.
    expect(PAGINA_NUA).toContain("p.avaliacoesDosClientes > 0 && p.notaDosClientes != null");
    expect(PAGINA_NUA).toContain("Ainda sem avaliações na CLYON");
  });
});

describe("o sinal de quem está por perto", () => {
  it("a coluna que estava gravada há meses passou a ser mostrada", () => {
    // «Online nas últimas 48h» é das linhas mais rentáveis da app da Fixando:
    // transforma uma lista de nomes numa lista de pessoas disponíveis.
    expect(LIB).toContain("ultimoAcesso");
    expect(LIB).toContain("diasDesdeOUltimoAcesso");
    expect(PAGINA_NUA).toContain("<Presenca dias={p.diasDesdeOUltimoAcesso} />");
  });

  it("vai em dias, e nunca a data exata da última visita", () => {
    // A data exacta em que alguém abriu o painel é informação sobre a vida
    // dele. O que o cliente precisa de saber é só se está por perto.
    expect(LIB).toContain("86_400_000");
    expect(PAGINA_NUA).toContain('"Ativo hoje"');
    expect(PAGINA_NUA).toContain('"Ativo esta semana"');
  });

  it("quem desapareceu há mais de um mês não mostra nada", () => {
    // Melhor silêncio do que «activo há 4 meses», que afasta em vez de atrair.
    expect(PAGINA_NUA).toContain("dias == null || dias > 30");
  });
});

describe("a página leva a algum lado", () => {
  it("o caminho para o contratar é o orçamento, e não o telefone dele", () => {
    // Desde 15-10-2026 abre já no serviço dele (`?servico=`), e sem serviço no simulador simples.
    expect(PAGINA_NUA).toContain('`/simulador?servico=${servicoDoPedido}` : "/simulador"');
    expect(PAGINA_NUA).toContain("Pedir orçamento");
  });

  it("diz de onde vêm as avaliações", () => {
    // Prova social sem proveniência não é prova de nada.
    expect(PAGINA).toContain("confirmaram o trabalho feito");
    expect(PAGINA).toContain("Não há avaliações compradas");
  });
});
