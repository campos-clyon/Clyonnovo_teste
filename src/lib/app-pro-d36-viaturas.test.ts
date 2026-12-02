import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ERRO_SEM_VIATURA } from "./viaturas";
import { errosDaCandidatura } from "../../app-pro/src/lib/candidatura";

/**
 * d36 (CEO e dono, 02-12-2026) — AS VIATURAS NA APP PRO.
 *
 * O registo da app tinha uma lista de cinco escrita à mão e o perfil as sete
 * faixas antigas. Agora os dois usam a escolha de `viaturas.ts` (as mesmas do
 * site) e gravam `viaturas`; e o trabalho por carga mostra a viatura prometida
 * ao cliente, que vem feita do servidor.
 */

const raiz = process.cwd();
const ler = (p: string) => readFileSync(join(raiz, p), "utf8").replace(/\r\n/g, "\n");
const semNotas = (p: string) =>
  ler(p)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "")
    .replace(/^\s*\/\/.*$/gm, "");

function ficheiros(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(join(raiz, dir))) {
    const rel = `${dir}/${nome}`;
    if (statSync(join(raiz, rel)).isDirectory()) saida.push(...ficheiros(rel));
    else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) saida.push(rel);
  }
  return saida;
}

describe("d36 — a app Pro escolhe as viaturas da lista única", () => {
  it("nenhum ecrã da app escreve uma lista de viaturas sua, nem desenha as faixas antigas", () => {
    const ecras = ficheiros("app-pro/src").filter((f) => f.endsWith(".tsx"));
    expect(ecras.length).toBeGreaterThan(20);
    for (const f of ecras) {
      const s = semNotas(f);
      expect(s, `${f} desenha TIPOS_DE_VEICULO`).not.toContain("TIPOS_DE_VEICULO");
      expect(s, `${f} tem uma lista de viaturas escrita à mão`).not.toMatch(
        /\{\s*(id|chave):\s*"(carrinha_pequena|carrinha_media|carrinha_grande|camiao|sem_veiculo|carrinha_10m3|carrinha_16m3|camiao_19_22m3|sem_viatura)"/,
      );
    }
  });

  it("o registo e o perfil usam o mesmo componente, e ele lê as opções de viaturas.ts", () => {
    for (const f of ["app-pro/src/app/registo.tsx", "app-pro/src/app/conta/perfil.tsx"]) {
      expect(semNotas(f), f).toContain("<EscolhaDasViaturas");
    }
    const C = semNotas("app-pro/src/componentes/EscolhaDasViaturas.tsx");
    expect(C).toContain("OPCOES_DE_VIATURA_DO_PARCEIRO.map");
    expect(C).toContain("alternarViatura(valor, o.chave)");
    expect(C).toContain('from "../../../src/lib/viaturas"');
  });

  it("a candidatura e o perfil gravam `viaturas` (o servidor deriva o tipo antigo)", () => {
    const REGISTO = semNotas("app-pro/src/app/registo.tsx");
    const i = REGISTO.indexOf('pedir("/api/parceiros/candidatura", {');
    const corpo = REGISTO.slice(i, REGISTO.indexOf("semSessao: true", i));
    expect(corpo).toMatch(/\bviaturas,/);
    expect(corpo).not.toContain("tipoVeiculo");
    const PERFIL = semNotas("app-pro/src/app/conta/perfil.tsx");
    expect(PERFIL).toMatch(/corpo: \{[^}]*\bviaturas \}/);
    expect(PERFIL).not.toMatch(/tipoVeiculo: veiculo/);
    expect(PERFIL).toContain("formulario.mostrarErros({ viaturas: ERRO_SEM_VIATURA })");
  });

  it("sem viatura escolhida, a candidatura diz a frase da rota", () => {
    const bem = { nome: "Transportes Lda", email: "a@b.pt", telefone: "912 345 678", cidade: "Seixal", servicos: ["recolhas"], fotografias: ["u"] };
    expect(errosDaCandidatura({ ...bem, viaturas: [] })).toEqual({ viaturas: ERRO_SEM_VIATURA });
    expect(errosDaCandidatura({ ...bem, viaturas: ["sem_viatura"] })).toEqual({});
  });
});

describe("d36 — a viatura prometida ao cliente no trabalho", () => {
  it("o tipo do trabalho tem `viaturaDaCarga` opcional, do tipo do servidor", () => {
    const T = ler("app-pro/src/lib/trabalhos.ts");
    expect(T).toContain("viaturaDaCarga?: ViaturaDaCargaParaOParceiro | null;");
    expect(T).toContain('import type { ViaturaDaCargaParaOParceiro } from "../../../src/lib/viaturas";');
  });

  it("o bloco usa o título e a nota de viaturas.ts e mostra imagem, legenda, peso e frase", () => {
    const V = semNotas("app-pro/src/componentes/ViaturaDaCarga.tsx");
    for (const s of ["tituloDaViaturaDaCarga(v)", "notaDaViaturaDaCarga(v)", "v.imagemUrl", "v.legenda", "v.pesoAte", "v.frase"]) {
      expect(V, s).toContain(s);
    }
    // A imagem é reforço: se falhar, fica o texto.
    expect(V).toContain("onError={() => setSemImagem(true)}");
  });

  it("aparece antes dos avisos do valor (a propor) e com o trabalho aceite ou contratado", () => {
    const A = semNotas("app-pro/src/componentes/AvisosDoValor.tsx");
    expect(A.indexOf("<ViaturaDaCarga")).toBeGreaterThan(-1);
    expect(A.indexOf("<ViaturaDaCarga")).toBeLessThan(A.indexOf("{carga ?"));
    const D = semNotas("app-pro/src/app/trabalho/[id].tsx");
    expect((D.match(/<ViaturaDaCarga v=\{t\.viaturaDaCarga\} \/>/g) ?? []).length).toBe(2);
  });
});
