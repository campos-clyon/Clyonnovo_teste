import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  comprovativoObrigatorioPara,
  conferirRegistoAMao,
  contarSemComprovativo,
  contarSemComprovativoDoAdministrador,
  notaSemComprovativo,
  origemDoPagamento,
  type RegistoDoDinheiro,
} from "./origem-do-pagamento";
import { provaCompleta, rotuloDoComprovativo } from "@/components/admin/ProvaDoPagamento";

/**
 * d187 (CEO e dono, 01-12-2026) — o comprovativo deixa de ser obrigatório
 * para o administrador ao marcar pagamentos. Sem ficheiro, grava na mesma e o
 * rasto diz «sem comprovativo — registado por X em …». A conta (numa
 * transferência) continua obrigatória. Para qualquer outro papel, como antes.
 * Valores e contas de exemplo, nunca reais (o repositório é público).
 */

const raiz = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(raiz, p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) =>
  s
    .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "")
    .split("\n")
    .filter((l) => !/^\s*\/\//.test(l))
    .join("\n");

const CONTAS = [{ id: "c1", nome: "Conta de exemplo", ultimos4: null }];

describe("quem tem de juntar o ficheiro", () => {
  it("o administrador não; qualquer outro papel (ou nenhum) sim", () => {
    expect(comprovativoObrigatorioPara("admin")).toBe(false);
    expect(comprovativoObrigatorioPara("assistente")).toBe(true);
    expect(comprovativoObrigatorioPara(null)).toBe(true);
    expect(comprovativoObrigatorioPara(undefined)).toBe(true);
  });
});

describe("o servidor confere antes de gravar", () => {
  const metodos = ["transferencia", "numerario", "pro_transferencia", "pro_numerario"];

  it("administrador sem ficheiro: grava", () => {
    for (const metodo of metodos) {
      const r = conferirRegistoAMao({
        metodo,
        contaId: "c1",
        contas: CONTAS,
        temComprovativo: false,
        comprovativoObrigatorio: comprovativoObrigatorioPara("admin"),
      });
      expect(r.ok, metodo).toBe(true);
    }
  });

  it("assistente sem ficheiro: recusa", () => {
    for (const metodo of metodos) {
      const r = conferirRegistoAMao({
        metodo,
        contaId: "c1",
        contas: CONTAS,
        temComprovativo: false,
        comprovativoObrigatorio: comprovativoObrigatorioPara("assistente"),
      });
      expect(r.ok, metodo).toBe(false);
    }
  });

  it("com ficheiro, igual para os dois", () => {
    for (const papel of ["admin", "assistente"]) {
      const r = conferirRegistoAMao({
        metodo: "pro_transferencia",
        contaId: "c1",
        contas: CONTAS,
        temComprovativo: true,
        comprovativoObrigatorio: comprovativoObrigatorioPara(papel),
      });
      expect(r).toEqual({ ok: true, contaDeDestino: "Conta de exemplo" });
    }
  });

  it("a conta da transferência continua obrigatória, também ao administrador", () => {
    const r = conferirRegistoAMao({
      metodo: "pro_transferencia",
      contaId: "",
      contas: CONTAS,
      temComprovativo: false,
      comprovativoObrigatorio: comprovativoObrigatorioPara("admin"),
    });
    expect(r.ok).toBe(false);
  });
});

describe("o ecrã", () => {
  it("«Gravar» acende sem ficheiro ao administrador, não ao assistente; a conta continua a faltar", () => {
    expect(provaCompleta("pro_numerario", "", null, false)).toBe(true);
    expect(provaCompleta("pro_numerario", "", null, true)).toBe(false);
    expect(provaCompleta("pro_transferencia", "", null, false)).toBe(false);
    expect(provaCompleta("pro_transferencia", "c1", null, false)).toBe(true);
  });

  it("o rótulo diz «opcional» ao administrador e «obrigatório» aos outros", () => {
    expect(rotuloDoComprovativo("pro_transferencia", false)).toMatch(/^Comprovativo \(opcional\)/);
    expect(rotuloDoComprovativo("pro_transferencia", true)).toMatch(/^Comprovativo \(obrigatório\)/);
    expect(rotuloDoComprovativo("pro_mbway", true)).toMatch(/^Comprovativo, se houver/);
  });

  it("os dois formulários passam o papel, e não um «true» fixo", () => {
    const receber = ler("src/components/admin/AReceberDosProfissionais.tsx");
    expect(receber).toContain("obrigatorio={!eAdministrador}");
    expect(receber).toContain("provaCompleta(metodo, conta, ficheiro, !eAdministrador)");
    const pagamentos = ler("src/components/admin/AdminPagamentosPanel.tsx");
    expect(pagamentos).toMatch(/<FormularioDaProva[\s\S]{0,400}obrigatorio=\{!mexeNoDinheiro\}/);
  });
});

describe("o rasto diz quem gravou sem ficheiro, e quando (em Lisboa)", () => {
  it("a nota", () => {
    // 1 de Dezembro, 13h05 UTC = 13h05 em Lisboa (Inverno).
    expect(notaSemComprovativo("Administrador", new Date("2026-12-01T13:05:00Z"))).toBe(
      "sem comprovativo — registado por Administrador em 01/12/2026, 13:05",
    );
    // Verão: UTC+1.
    expect(notaSemComprovativo("", new Date("2026-07-01T10:00:00Z"))).toBe(
      "sem comprovativo — registado por o administrador em 01/07/2026, 11:00",
    );
  });

  const registo = (nota: string | null, comFicheiro = false): RegistoDoDinheiro => {
    const origem = origemDoPagamento({ metodo: "pro_numerario" });
    return {
      alvo: "cobranca",
      alvoId: 1,
      oQue: "IVA pago à parte pelo profissional",
      valor: 10,
      em: null,
      origem,
      comprovativos: comFicheiro ? [{ id: 1, nome: "a.pdf", em: null, por: null }] : [],
      semComprovativo: !comFicheiro,
      semComprovativoNota: nota,
    };
  };

  it("os contadores: «só sem comprovativo» conta todos; os do administrador à parte", () => {
    const lista = [registo("sem comprovativo — registado por X em 01/12/2026, 10:00"), registo(null), registo("nota", true)];
    expect(contarSemComprovativo([lista])).toBe(2);
    expect(contarSemComprovativoDoAdministrador([lista])).toBe(1);
  });

  it("as duas rotas anotam a linha quando gravam sem ficheiro", () => {
    for (const p of [
      "src/app/api/admin/pagamentos/recebido/route.ts",
      "src/app/api/admin/pagamentos/a-receber-dos-profissionais/route.ts",
    ]) {
      const rota = semComentarios(ler(p));
      expect(rota, p).toContain("anotarSemComprovativo(");
      expect(rota, p).toContain("notaSemComprovativo(");
      expect(rota, p).toContain("comprovativoObrigatorioPara(colab?.papel)");
    }
  });

  it("a coluna nova só se acrescenta, e lê-se no rasto e nas Finanças", () => {
    const base = ler("src/lib/rasto-do-pagamento-na-base.ts");
    expect(base).toContain("ALTER TABLE pagamentos ADD COLUMN semComprovativoNota VARCHAR(200) NULL DEFAULT NULL");
    expect(base).toContain("ALTER TABLE cobrancasAoProfissional ADD COLUMN semComprovativoNota VARCHAR(200) NULL DEFAULT NULL");
    expect((base.match(/semComprovativoNota FROM cobrancasAoProfissional|semComprovativoNota\n\s+FROM/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });
});
