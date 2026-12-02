import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  NECESSIDADE_POR_COR,
  ROTULOS_DA_NECESSIDADE,
  concelhoDaCandidatura,
  corDaCobertura,
  necessidadeNaCandidatura,
  type LinhaDaCobertura,
} from "./cobertura-por-concelho";
import { viaturaEquivalenteAoTipo } from "./viaturas";
import { TIPOS_DE_VEICULO } from "./convite-profissional";

/*
 * d172 (CEO e dono, 30-11-2026): cada candidatura mostra o concelho e se lá
 * precisamos de mais parceiros — com a MESMA conta do quadro «Cobertura por
 * concelho» — e a viatura nas medidas novas.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

function linha(id: LinhaDaCobertura["id"], nome: string, fortes: number): Pick<LinhaDaCobertura, "id" | "nome" | "cor"> {
  return { id, nome, cor: corDaCobertura(fortes) };
}

const QUADRO = [linha("setubal", "Setúbal", 0), linha("almada", "Almada", 3), linha("seixal", "Seixal", 1)];

describe("precisamos de mais parceiros no concelho da candidatura?", () => {
  it("é a cor da linha do quadro, lida de outra maneira", () => {
    expect(NECESSIDADE_POR_COR).toEqual({ vermelho: "precisa", amarelo: "ha_lugar", verde: "bem_coberto" });
    expect(ROTULOS_DA_NECESSIDADE.precisa).toBe("precisa");
    expect(ROTULOS_DA_NECESSIDADE.bem_coberto).toBe("bem coberto");
  });

  it("Setúbal sem fortes precisa; Almada com três está bem coberta; Seixal com um tem lugar", () => {
    expect(necessidadeNaCandidatura("Setúbal", QUADRO)).toEqual({ concelho: "Setúbal", necessidade: "precisa" });
    expect(necessidadeNaCandidatura("Almada", QUADRO)).toEqual({ concelho: "Almada", necessidade: "bem_coberto" });
    expect(necessidadeNaCandidatura("Amora", QUADRO)).toEqual({ concelho: "Seixal", necessidade: "ha_lugar" });
  });

  it("o concelho sai da cidade escrita, como o de um pedido (terra ou código postal)", () => {
    expect(concelhoDaCandidatura("setubal")).toBe("setubal");
    expect(concelhoDaCandidatura("2800-123 Almada")).toBe("almada");
    expect(concelhoDaCandidatura("Porto")).toBeNull();
    expect(necessidadeNaCandidatura("Porto", QUADRO)).toBeNull();
    expect(necessidadeNaCandidatura(null, QUADRO)).toBeNull();
  });

  it("uma regra só: o painel das candidaturas lê a rota da cobertura e não tem réguas suas", () => {
    const P = ler("src/components/admin/AdminCandidaturasPanel.tsx");
    expect(P).toContain('fetch("/api/admin/profissionais/cobertura"');
    expect(P).toContain("necessidadeNaCandidatura(cidade, cobertura)");
    expect(P).not.toMatch(/fortes\s*>=|KM_DA_BASE_PERTO|TRABALHOS_DE_QUEM_E_FORTE/);
  });
});

describe("a viatura da candidatura, nas medidas novas", () => {
  it("as faixas antigas dão a viatura mais próxima", () => {
    expect(viaturaEquivalenteAoTipo("carrinha_media")?.chave).toBe("carrinha_10m3");
    expect(viaturaEquivalenteAoTipo("carrinha_grande")?.chave).toBe("carrinha_16m3");
    expect(viaturaEquivalenteAoTipo("camiao")?.chave).toBe("camiao_19_22m3");
    expect(viaturaEquivalenteAoTipo("camiao_grua")?.chave).toBe("camiao_19_22m3");
  });

  it("a carrinha pequena (até 3 m³) não tem equivalente — d36: nenhuma das três serve", () => {
    expect(viaturaEquivalenteAoTipo("carrinha_pequena")).toBeNull();
  });

  it("sem viatura própria, com várias, ou sem resposta: nenhuma", () => {
    expect(viaturaEquivalenteAoTipo("sem_veiculo")).toBeNull();
    expect(viaturaEquivalenteAoTipo("varios")).toBeNull();
    expect(viaturaEquivalenteAoTipo(null)).toBeNull();
    expect(viaturaEquivalenteAoTipo("inventado")).toBeNull();
  });

  it("cada tipo que o formulário guarda tem resposta (uma viatura ou, de propósito, nenhuma)", () => {
    const fonte = ler("src/lib/viaturas.ts");
    for (const t of TIPOS_DE_VEICULO) expect(fonte, t.id).toMatch(new RegExp(`\\b${t.id}: `));
  });

  it("o ecrã assinala que é uma equivalência, com o que ele declarou", () => {
    const P = ler("src/components/admin/AdminCandidaturasPanel.tsx");
    expect(P).toContain("viaturaEquivalenteAoTipo(tipoVeiculo)");
    expect(P).toContain("equivalente a «{etiquetaDoVeiculo(tipoVeiculo)}»");
  });
});
