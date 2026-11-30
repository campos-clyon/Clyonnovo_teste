import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A SECÇÃO DOS PROFISSIONAIS DO BACKOFFICE, ARRUMADA.
 *
 * *«Organize essa tela, coloque link em botões, está tudo sem nexo nem
 * organização.»* — 01-10-2026. Ficou: as acções em botões, as listas em
 * separadores.
 *
 * E a 30-11-2026 (d172, CEO e dono): de oito separadores para três —
 * Inscritos, Candidaturas, Cobertura. O «App e site», os «Gmails do teste» e o
 * «Quem conta para os 12» foram para dentro dos Inscritos; os «Erros da app»
 * para o Suporte; os «Convites», o «Convidar profissional» e o «Aviso a todos
 * os profissionais» saíram (as rotas e os dados ficam).
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

/** Sem os comentários que começam a linha — os de dentro de strings ficam. */
function semNotas(s: string): string {
  return s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");
}

const SECCAO = semNotas(ler("src/components/admin/AdminProfissionaisSeccao.tsx"));
const PAINEL = semNotas(ler("src/components/admin/AdminProfissionaisPanel.tsx"));
const CASCA = semNotas(ler("src/components/admin/LegacyAdminClient.tsx"));

describe("as acções", () => {
  it("a ligação de entrada copia-se com um botão, e é a página de entrada dos parceiros", () => {
    expect(SECCAO).toContain("Copiar ligação de entrada");
    expect(SECCAO).toContain("navigator.clipboard?.writeText(link)");
    expect(SECCAO).toContain("setLink(`${window.location.origin}/profissionais/login`)");
  });

  it("o «Convidar profissional» saiu — mas a rota dos convites fica (as ligações enviadas continuam a funcionar)", () => {
    expect(SECCAO).not.toContain("Convidar profissional");
    expect(SECCAO).not.toContain("AdminConvitesPanel");
    expect(existsSync(join(process.cwd(), "src/components/admin/AdminConvitesPanel.tsx"))).toBe(false);
    expect(existsSync(join(process.cwd(), "src/app/api/admin/convites/route.ts"))).toBe(true);
  });
});

describe("três separadores", () => {
  it("Inscritos, Candidaturas e Cobertura, com os papéis de separador para quem lê com leitor de ecrã", () => {
    expect(SECCAO).toContain('type Aba = "inscritos" | "candidaturas" | "cobertura";');
    expect(SECCAO).toContain('role="tablist"');
    expect(SECCAO).toContain('role="tab"');
    expect(SECCAO).toContain("aria-selected={activa}");
    expect(SECCAO.match(/role="tabpanel"/g)).toHaveLength(3);
    for (const fora of ["Erros da app", "Convites", "App e site", "Quem conta para os 12", "Aviso a todos", "Gmails do teste"]) {
      expect(SECCAO, fora).not.toContain(`rotulo: "${fora}`);
    }
  });

  it("abre nos inscritos, que é o que se vem cá ver", () => {
    expect(SECCAO).toContain('useState<Aba>("inscritos")');
  });

  it("os inscritos e as candidaturas ficam montados — o número de cada separador está certo antes de se lá ir", () => {
    expect(SECCAO).toContain('hidden={aba !== "inscritos"}');
    expect(SECCAO).toContain('hidden={aba !== "candidaturas"}');
  });

  it("a cobertura (d16) só se monta quando se abre: é a conta mais pesada", () => {
    expect(SECCAO).toContain('hidden={aba !== "cobertura"}');
    expect(SECCAO).toContain('{aba === "cobertura" && <CoberturaPorConcelho />}');
  });

  it("as candidaturas por tratar acendem o separador", () => {
    expect(SECCAO).toContain("alerta: porTratar > 0");
  });

  it("e o backoffice monta a secção, e não a coluna antiga", () => {
    expect(CASCA).toContain('{activeSection === "profissionais" && <AdminProfissionaisSeccao />}');
    expect(CASCA).not.toContain("<AdminConvitesPanel />");
  });
});

describe("os inscritos, numa lista compacta", () => {
  it("uma linha fechada por parceiro, com o visto, que abre o perfil inteiro", () => {
    expect(PAINEL).toContain("const v = vistoDoPerfil(p);");
    expect(PAINEL).toContain("COR_DO_VISTO[v]");
    expect(PAINEL).toContain("aria-expanded={aberta}");
    expect(PAINEL).toMatch(/\{aberta && \([\s\S]{0,120}<Cartao/);
  });

  it("os quatro números e o estado na linha", () => {
    const i = PAINEL.indexOf("const cartao = ");
    const linha = PAINEL.slice(i, PAINEL.indexOf("{aberta && (", i));
    for (const n of ["p.actividade.recebidos", "p.actividade.comProposta", "tempoEmPalavras(p.respondeEm?.minutosAtePropor ?? null)", "p.actividade.fechados", "{p.estado}"]) {
      expect(linha, n).toContain(n);
    }
  });

  it("os filtros: sem «Guia por verificar», e «Por aprovar» pela regra do perfil preenchido", () => {
    expect(PAINEL).not.toContain('nome: "Guia por verificar"');
    expect(PAINEL).toContain('{ id: "por_aprovar", nome: "Por aprovar" }');
    expect(PAINEL).toMatch(/filtro === "por_aprovar"\) \{\s*if \(!estaPorAprovar\(p\)\) return false;/);
    for (const nome of ["Todos", "Aprovados", "Aprovados por verificar", "Dados para receber", "Rejeitados"]) {
      expect(PAINEL, nome).toContain(`nome: "${nome}"`);
    }
  });

  it("o resumo numa linha, sem as notas históricas", () => {
    expect(PAINEL).not.toContain("Categorias em grupos desde 29/10");
    expect(PAINEL).not.toContain("voltaram a «por confirmar»");
  });
});
