import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NO_NOVO_MODELO, NO_NOVO_MODELO_NA_FATURA_UNICA, PROMESSA, promessaDaForma, promessaGeral } from "./pagamento-na-plataforma";
import { faturaUnicaDaNegociacao, faturaUnicaEmVigor } from "./taxas-plataforma";
import { novoModeloEmVigor } from "./novo-modelo";
import { notaDaAtualizacao, notasDaApp } from "./notas-das-apps";
import { promessaDaCarteira } from "../../app-pro/src/lib/novo-modelo";
import { fraseDoTrabalhoClyon, TRABALHO_CLYON_NA_FATURA_UNICA, TRABALHO_CLYON_NO_NOVO_MODELO } from "../../app-pro/src/lib/trabalhos";
import { idsDaAtualizacao } from "../../scripts/ids-da-atualizacao.mjs";

/**
 * d185 (CEO e dono, 01-12-2026) — A PARTE DAS APPS DO PACOTE DE COERÊNCIA.
 * A fatura única passa a valer nos contratados a partir de 16-12-2026 (era
 * 15-12): a app Pro diz o mesmo que o painel na carteira e no Trabalho CLYON,
 * com as frases do site; a nota da app de cliente é a da versão que cada
 * telemóvel tem; e a troca da palavra-passe na app de cliente não faz sair.
 */
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const semNotas = (f: string) =>
  ler(f)
    .replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s+/g, " ");

// relógio: datas explícitas — nenhuma conta usa a hora da máquina.
// Dezembro em Lisboa é UTC+0: estas horas são as de Lisboa.
const DIA_15 = new Date("2026-12-15T12:00:00Z");
const DIA_16 = new Date("2026-12-16T00:30:00Z");

/** O que o servidor manda à app nesse dia: `novoModelo` na carteira e `faturaUnica` no perfil. */
const daApp = (d: Date) => promessaDaCarteira(novoModeloEmVigor(d), faturaUnicaEmVigor(d));

describe("d185 — a carteira da Pro diz o mesmo que o painel, nos dois dias", () => {
  it("a 15/12 ainda não há fatura única; a 16/12 há (a data é a do site)", () => {
    expect(faturaUnicaEmVigor(DIA_15)).toBe(false);
    expect(faturaUnicaEmVigor(DIA_16)).toBe(true);
  });

  for (const [nome, dia] of [
    ["15/12", DIA_15],
    ["16/12", DIA_16],
  ] as const) {
    it(`a ${nome}: a promessa da app é a do painel (promessaGeral)`, () => {
      expect(daApp(dia)).toBe(promessaGeral(dia));
      expect(daApp(dia).proCorpo).toBe(promessaGeral(dia).proCorpo);
    });
  }

  it("a 16/12 diz «sem IVA» e não «e o IVA dela» nos trabalhos novos", () => {
    const p = daApp(DIA_16).proCorpo;
    expect(p).toContain("sem IVA");
    expect(p.split("Nos trabalhos contratados antes")[0]).not.toContain("e o IVA dela");
  });

  it("sem o modelo novo do servidor, a promessa de sempre", () => {
    expect(promessaDaCarteira(false, false)).toBe(PROMESSA);
    expect(promessaDaCarteira(false, true)).toBe(PROMESSA);
  });

  it("o ecrã escolhe pelo servidor (perfil), nunca pelo relógio nem por uma promessa fixa", () => {
    const s = semNotas("app-pro/src/app/(app)/carteira.tsx");
    expect(s).toContain("promessaDaCarteira(noNovoModelo, perfil?.novoModelo?.faturaUnica === true)");
    expect(s).not.toMatch(/PROMESSA_DO_NOVO_MODELO|PROMESSA_DA_FATURA_UNICA|new Date\(\)/);
    const lib = semNotas("app-pro/src/lib/novo-modelo.ts");
    expect(lib).toMatch(/import \{ PROMESSA, PROMESSA_DA_FATURA_UNICA, PROMESSA_DO_NOVO_MODELO, \} from "\.\.\/\.\.\/\.\.\/src\/lib\/pagamento-na-plataforma"/);
  });
});

describe("d185 — o Trabalho CLYON na Pro com as frases da d32/d167", () => {
  const PROIBIDAS = /refer[eê]ncia que recebe|recebe a refer[eê]ncia|na confirmação/;

  for (const [nome, contratadaEm, esperada] of [
    ["contratado a 15/12", "2026-12-15T12:00:00Z", TRABALHO_CLYON_NO_NOVO_MODELO],
    ["contratado a 16/12", "2026-12-16T00:30:00Z", TRABALHO_CLYON_NA_FATURA_UNICA],
  ] as const) {
    it(`${nome}: a frase do site para esse trabalho, sem «a referência que recebe»`, () => {
      const unica = faturaUnicaDaNegociacao({ contratadaEm, estado: "acordada" } as never);
      const doSite = promessaDaForma("dinheiro", "iva_incluido", true, unica).emailProAoContratar;
      const f = fraseDoTrabalhoClyon({ noNovoModelo: true, faturaUnica: unica });
      expect(f).toBe(esperada);
      expect(f).toContain(doSite);
      expect(f).toContain("na sua carteira, em «Pagar» (Multibanco ou MB WAY)");
      expect(f).not.toMatch(PROIBIDAS);
    });
  }

  it("as frases vêm do site (NO_NOVO_MODELO*), não copiadas", () => {
    expect(TRABALHO_CLYON_NO_NOVO_MODELO).toContain(NO_NOVO_MODELO.emailProAoContratar);
    expect(TRABALHO_CLYON_NA_FATURA_UNICA).toContain(NO_NOVO_MODELO_NA_FATURA_UNICA.emailProAoContratar);
    const s = semNotas("app-pro/src/lib/trabalhos.ts");
    expect(s).toContain("${NO_NOVO_MODELO.emailProAoContratar}");
    expect(s).toContain("${NO_NOVO_MODELO_NA_FATURA_UNICA.emailProAoContratar}");
    expect(s).not.toMatch(PROIBIDAS);
    expect(s).not.toContain("passa à CLYON a taxa da plataforma e o IVA dela, com");
  });

  it("o valor da rota entra ao lado do que passa à CLYON, nas duas", () => {
    const antes = fraseDoTrabalhoClyon({ noNovoModelo: true, aPassarAClyon: 24.6 });
    expect(antes).toMatch(/passa-os à CLYON \(24,60\s€\) na sua carteira/);
    const depois = fraseDoTrabalhoClyon({ noNovoModelo: true, aPassarAClyon: 10, faturaUnica: true });
    expect(depois).toMatch(/sem IVA, passa-a à CLYON \(10,00\s€\) na sua carteira/);
  });
});

describe("d185 — a nota da app de cliente é a da versão que o telemóvel tem", () => {
  it("a versão de 30/11 (production e preview) lê a nota dela, e não a de Natal", () => {
    for (const id of ["01a22d92-b76a-76dc-9d10-54692d70749a", "01a22d93-18eb-7b71-b75e-5227e7886d3c"]) {
      const r = notaDaAtualizacao("cliente", id);
      expect(r).toMatchObject({ id: "cliente-2026-11-30", exacta: true });
      expect(r?.nota).not.toMatch(/Natal/);
    }
    expect(notasDaApp("cliente").find((n) => n.id === "cliente-2026-11-30")?.updates).toHaveLength(2);
  });

  it("os ids lêem-se da resposta do eas update --json (com linhas antes), e lixo dá lista vazia", () => {
    const saida =
      "aviso qualquer\n" +
      JSON.stringify([
        { id: "01A23333-1111-7222-8333-444455556666", group: "g", platform: "android" },
        { id: "não é um id" },
      ]);
    expect(idsDaAtualizacao(saida)).toEqual(["01a23333-1111-7222-8333-444455556666"]);
    expect(idsDaAtualizacao("")).toEqual([]);
    expect(idsDaAtualizacao("[{")).toEqual([]);
    expect(idsDaAtualizacao('{"id":"01a23333-1111-7222-8333-444455556666"}')).toEqual([]);
  });

  const yml = ler(".github/workflows/atualizar-app-cliente.yml").replace(/^[ \t]*#.*$/gm, "");
  const publicar = yml.slice(yml.indexOf("\n  publicar:"), yml.indexOf("\n  marcar:"));
  const marcar = yml.slice(yml.indexOf("\n  marcar:"));

  it("o «publicar» guarda os ids dos dois canais como saídas do trabalho", () => {
    expect(publicar).toMatch(/outputs:\n\s+ids: \$\{\{ steps\.production\.outputs\.ids \}\}\n\s+idsPreview: \$\{\{ steps\.preview\.outputs\.ids \}\}/);
    expect(publicar.match(/--non-interactive --json --message "\$mensagem"/g)?.length).toBe(2);
    expect(publicar.match(/node \.\.\/scripts\/ids-da-atualizacao\.mjs/g)?.length).toBe(2);
    expect(publicar.match(/echo "ids=\$ids" >> "\$GITHUB_OUTPUT"/g)?.length).toBe(2);
  });

  it("o «marcar» grava-os na nota desta atualização pela API, depois de mover a etiqueta, e só ids válidos", () => {
    expect(marcar.indexOf("- name: Gravar o id da atualização na nota")).toBeGreaterThan(marcar.indexOf("- name: Marcar a publicada"));
    expect(marcar).toContain("NOTA: ${{ needs.mudou.outputs.nota }}");
    expect(marcar).toContain("IDS: ${{ needs.publicar.outputs.ids }} ${{ needs.publicar.outputs.idsPreview }}");
    expect(marcar).toContain("grep -Eq '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'");
    expect(marcar).toContain("grep -Eq '^cliente-[0-9]{4}-[0-9]{2}-[0-9]{2}(-[0-9]{1,2})?$'");
    expect(marcar).toMatch(/gh api "repos\/\$GITHUB_REPOSITORY\/contents\/\$CAMINHO\?ref=main"/);
    expect(marcar).toMatch(/gh api -X PUT "repos\/\$GITHUB_REPOSITORY\/contents\/\$CAMINHO"/);
    expect(marcar).toContain("CAMINHO=src/lib/notas-das-apps.json");
    expect(marcar).toContain('JSON.stringify(j, null, 2) + "\\n"');
    expect(marcar).toMatch(/-f sha="\$sha" -f branch=main/);
  });

  it("o notas-das-apps.json fica no formato que o «marcar» escreve (sem diferenças de forma)", () => {
    const texto = ler("src/lib/notas-das-apps.json");
    expect(JSON.stringify(JSON.parse(texto), null, 2) + "\n").toBe(texto);
  });
});

describe("d185 — trocar a palavra-passe na app de cliente não faz sair", () => {
  it("a rota devolve o token novo à app (d184)", () => {
    const r = semNotas("src/app/api/conta/palavra-passe/route.ts");
    expect(r).toMatch(/if \(sessao\?\.viaApp\) \{ const \{ token, expiraEm \} = await assinarSessaoDoCliente\(email, "palavra-passe"\);/);
    expect(r).toContain("return NextResponse.json({ ok: true, temPalavraPasse: true, token, expiraEm: expiraEm.toISOString() });");
  });

  it("o Perfil grava pela chamada que guarda o token novo", () => {
    const c = semNotas("app-cliente/src/componentes/PalavraPasseDaConta.tsx");
    expect(c).toContain("await gravarPalavraPasse({ pedir: pedirComSessaoNova, nova, actual: tem ? actual : undefined });");
    expect(c).not.toMatch(/gravarPalavraPasse\(\{ pedir, /);
  });

  it("pedirComSessaoNova guarda o token, e enquanto troca um 401 do token antigo não faz sair", () => {
    const a = semNotas("app-cliente/src/lib/api.ts");
    expect(a).toContain('import { guardarToken, lerToken } from "./sessao";');
    expect(a).toContain('if (typeof token === "string" && token) await guardarToken(token);');
    expect(a).toContain("trocasEmCurso += 1;");
    expect(a).toMatch(/finally \{ trocasEmCurso -= 1; \}/);
    expect(a).toContain("if (r.status === 401 && podeFazerSair && token && trocasEmCurso === 0 && token === (await lerToken())) aoPerderASessao?.();");
    // O 401 da própria troca (a sessão já tinha acabado) faz sair.
    expect(a).toContain("if (e instanceof ErroDaApi && e.estado === 401 && !opcoes.semSessao) aoPerderASessao?.();");
  });
});
