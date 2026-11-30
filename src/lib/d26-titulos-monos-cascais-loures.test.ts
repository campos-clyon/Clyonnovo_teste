import { describe, it, expect } from "vitest";
import { TITULO_PROPRIO, cabeNoGoogle, tituloCompleto } from "./titulos-seo";
import { DESCRICAO_PROPRIA, LIMITE_DA_DESCRICAO, tamanho } from "./descricoes-seo";
import { PRECOS } from "./precos-publicos";
import { comIva, euros } from "./quanto-custa";

/*
 * d26 — 30-11-2026 (o CEO e o dono). /recolha-monos-cascais e /recolha-monos-loures:
 * o serviço e o preço sem IVA com o com IVA ao lado, lidos da fonte; a câmara só no corpo.
 */
const minimo = PRECOS.recolha_monos.minimo!;
for (const cidade of ["cascais", "loures"] as const) {
  const chave = `recolha-monos-${cidade}`;
  const titulo = TITULO_PROPRIO[chave];
  const descricao = DESCRICAO_PROPRIA[chave];
  describe(`d26) /${chave}`, () => {
    it("o título cabe nos 60 e traz o sem IVA com o com IVA ao lado", () => {
      expect(cabeNoGoogle(titulo), tituloCompleto(titulo)).toBe(true);
      expect(titulo).toMatch(/^Monos em /);
      expect(titulo).toContain(`${minimo} € + IVA = ${euros(comIva(minimo))}`);
    });
    it("a descrição cabe nos 155 e traz o preço com o IVA ao lado", () => {
      expect(tamanho(descricao), descricao).toBeLessThanOrEqual(LIMITE_DA_DESCRICAO);
      expect(descricao).toContain(`${euros(minimo)} + IVA (${euros(comIva(minimo))} com IVA)`);
      expect(descricao).toMatch(/por um parceiro:/);
    });
    it("a câmara fica no corpo; sem promessas proibidas", () => {
      for (const t of [titulo, descricao]) {
        expect(t).not.toMatch(/câmara|cascais ambiente|simar|grátis a|próprio dia|mesmo dia|hoje|contentor|big ?bag|entulho|levamos|recolhemos/i);
      }
    });
  });
}
