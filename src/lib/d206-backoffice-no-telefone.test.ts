import { describe, it, expect } from "vitest";
/* Os nomes e os telefones destes testes são INVENTADOS (regras de sem-telemoveis-de-pessoas e sem-dados-de-clientes-no-codigo). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chaveDoNome, chaveDoTelefone, fraseDoDuplicado, possiveisDuplicados } from "./candidaturas-duplicadas";

/*
 * d206 (03-12-2026) — o backoffice no telefone, e «Excluir» nas candidaturas.
 */
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const CASCA = ler("src/components/admin/LegacyAdminClient.tsx");
const CSS = ler("src/app/globals.css");
const PAINEL = ler("src/components/admin/AdminCandidaturasPanel.tsx");
const ROTA = ler("src/app/api/admin/candidaturas/route.ts");
const LIB = ler("src/lib/candidaturas.ts");
const PAGAMENTOS = ler("src/components/admin/AdminPagamentosPanel.tsx");

describe("d206 — o ecrã branco ao puxar a página", () => {
  it("a casca é relative (prende os absolute, como os sr-only) e tem a altura do ecrã visível", () => {
    expect(CASCA).toMatch(/className="casca-do-backoffice relative flex h-dvh overflow-hidden bg-slate-950/);
  });
  it("o <main> que rola também é relative", () => {
    expect(CASCA).toMatch(/<main className="relative min-w-0 flex-1 [^"]*overflow-y-auto/);
  });
  it("com a casca na página, o <html> e o <body> são escuros e não esticam", () => {
    const i = CSS.indexOf("html:has(.casca-do-backoffice) body");
    expect(i).toBeGreaterThan(-1);
    const regra = CSS.slice(i, CSS.indexOf("}", i));
    expect(regra).toContain("background-color: #020617");
    expect(regra).toContain("overscroll-behavior-y: none");
  });
});

describe("d206 — os números dos Pagamentos não partem", () => {
  it("o registo da secção passa a 2 colunas no telefone, com o primeiro a ocupar a linha", () => {
    expect(PAGAMENTOS).toContain('grid grid-cols-2 gap-2 sm:grid-cols-3');
    expect(PAGAMENTOS).toContain('col-span-2 sm:col-span-1');
  });
  it("o valor do registo fica numa linha", () => {
    expect(PAGAMENTOS).toMatch(/whitespace-nowrap text-sm font-bold tabular-nums text-white">\{valor\}/);
  });
});

describe("d206 — «Excluir» nas candidaturas", () => {
  it("o botão chama-se Excluir, pede confirmação com a frase do dono e já não há «Arrumar»", () => {
    expect(PAINEL).toContain("Excluir a candidatura de ${c.nome}? Não lhe é enviado nada e não se pode desfazer.");
    expect(PAINEL).toMatch(/void agir\(c\.id, "excluir"\)/);
    expect(PAINEL).not.toMatch(/>\s*Arrumar\s*</);
  });
  it("os botões quebram linha dentro do cartão", () => {
    expect(PAINEL).toContain('className="flex max-w-full flex-wrap gap-2"');
    expect(PAINEL).not.toContain('className="flex shrink-0 gap-2"');
  });
  it("a rota recusa quando já há conta com esse email, e apaga as fotografias do Blob", () => {
    const i = ROTA.indexOf('if (accao === "excluir")');
    expect(i).toBeGreaterThan(-1);
    const bloco = ROTA.slice(i, ROTA.indexOf('if (accao === "recusar")', i));
    expect(bloco).toMatch(/profissionalPorEmail\(candidatura\.email\)/);
    expect(bloco).toMatch(/status: 409/);
    expect(bloco).toMatch(/excluirCandidatura\(id, quem\)/);
    expect(bloco).toMatch(/apagarFotosDoBlob\(r\.fotografias\)/);
  });
  it("só se apaga o que nunca foi conta, na mesma transacção do registo, e o registo não leva dados pessoais", () => {
    const i = LIB.indexOf("export async function excluirCandidatura");
    expect(i).toBeGreaterThan(-1);
    const f = LIB.slice(i);
    // Nem se lêem o nome, o email ou o telefone: não há como irem parar ao registo.
    expect(f).toMatch(/SELECT id, estado, providerId, fotografiasDoVeiculoJson FROM candidaturasProfissionais WHERE id = \? FOR UPDATE/);
    expect(f).not.toMatch(/linha\.(nome|email|telefone)/);
    expect(f).toMatch(/linha\.providerId != null \|\| linha\.estado === "aprovada"/);
    expect(f.indexOf("DELETE FROM candidaturasProfissionais")).toBeLessThan(f.indexOf("registarNaTransaccao(conn"));
    expect(f.indexOf("registarNaTransaccao(conn")).toBeLessThan(f.indexOf("conn.commit()"));
    expect(f).toContain('acontecimento: ACONTECIMENTO_DA_EXCLUSAO');
    expect(ler("src/lib/db.ts")).toContain('| "candidatura_excluida"');
  });
});

describe("d206 — possível duplicado", () => {
  const lista = [
    { id: 11, nome: "Modelo Inventado", telefone: "+351 910 000 123" },
    { id: 12, nome: "Teste Modelo", telefone: "910000123" },
    { id: 13, nome: "Transportes Exemplo, Lda.", telefone: null },
    { id: 14, nome: "transportes exemplo", telefone: "911 111 111" },
    { id: 15, nome: "Ana Silva", telefone: "920 000 456" },
  ];
  const m = possiveisDuplicados(lista);
  it("o mesmo telefone, escrito de outra maneira", () => {
    expect(m.get(11)).toEqual([{ id: 12, nome: "Teste Modelo", porque: "telefone" }]);
    expect(m.get(12)?.[0]?.id).toBe(11);
  });
  it("o mesmo nome, sem «Lda», maiúsculas nem pontuação", () => {
    expect(m.get(13)).toEqual([{ id: 14, nome: "transportes exemplo", porque: "nome" }]);
  });
  it("sem par, sem aviso", () => {
    expect(m.has(15)).toBe(false);
  });
  it("telefones curtos e nomes curtos não contam", () => {
    expect(chaveDoTelefone("12345")).toBeNull();
    expect(chaveDoNome("Lda")).toBeNull();
  });
  it("a frase", () => {
    expect(fraseDoDuplicado({ id: 12, nome: "Teste Modelo", porque: "telefone" })).toBe(
      "Possível duplicado de Teste Modelo (n.º 12) — o mesmo telefone",
    );
  });
});
