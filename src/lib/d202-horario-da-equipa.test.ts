import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  ATENDIMENTO_ABRE_AS,
  ATENDIMENTO_CURTO,
  ATENDIMENTO_FECHA_AS,
  ATENDIMENTO_POR_EXTENSO,
  emHorarioDeAtendimento,
  quandoSeResponde,
} from "./horario-de-atendimento";
import { ATENDIMENTO, AO_FIM_DE_SEMANA } from "./promessas-publicas";
import { MENSAGEM_DE_PASSAR_A_UMA_PESSOA } from "./voz-da-vitoria";
import { HORARIO_DE_RESPOSTA } from "./textos-aos-parceiros";
import { JANELA_DAS_MENSAGENS_AUTOMATICAS } from "./janela-das-mensagens-automaticas";

/**
 * d202 (03-12-2026, dono): o horário da equipa que se diz aos clientes é
 * «de segunda a sábado, das 9h às 20h» — igual à janela das mensagens
 * automáticas da d186. Uma fonte só (`horario-de-atendimento.ts`), e nenhum
 * texto o escreve à mão.
 */
describe("d202 — o horário da equipa: segunda a sábado, das 9h às 20h", () => {
  it("a fonte diz 9h–20h, e todos a repetem", () => {
    expect(ATENDIMENTO_ABRE_AS).toBe(9);
    expect(ATENDIMENTO_FECHA_AS).toBe(20);
    expect(ATENDIMENTO_POR_EXTENSO).toBe("de segunda a sábado, das 9h às 20h");
    expect(ATENDIMENTO).toBe(ATENDIMENTO_POR_EXTENSO);
    expect(HORARIO_DE_RESPOSTA).toBe(ATENDIMENTO_POR_EXTENSO);
    expect(ATENDIMENTO_CURTO).toBe("Seg–Sáb 9h–20h");
    expect(MENSAGEM_DE_PASSAR_A_UMA_PESSOA).toContain("(de segunda a sábado, das 9h às 20h)");
    expect(AO_FIM_DE_SEMANA).toContain("das 9h às 20h");
  });

  it("é a mesma janela das mensagens automáticas (d186)", () => {
    expect(JANELA_DAS_MENSAGENS_AUTOMATICAS.das).toBe(ATENDIMENTO_ABRE_AS);
    expect(JANELA_DAS_MENSAGENS_AUTOMATICAS.as).toBe(ATENDIMENTO_FECHA_AS);
  });

  it("às 8h30 de Lisboa (segunda) ainda está fechado; às 9h abre", () => {
    expect(emHorarioDeAtendimento(new Date("2026-12-07T08:30:00Z"))).toBe(false); // inverno: Lisboa = UTC
    expect(emHorarioDeAtendimento(new Date("2026-12-07T09:00:00Z"))).toBe(true);
    expect(quandoSeResponde(new Date("2026-12-07T08:30:00Z"))).toBe("hoje, a partir das 9h");
  });

  it("nenhum ficheiro do site, da Vitória ou da ponte escreve o horário antigo à mão", () => {
    const raiz = process.cwd();
    const fontes = (d: string): string[] =>
      readdirSync(d).flatMap((n) => {
        const p = join(d, n);
        if (n === "node_modules" || n.startsWith(".")) return [];
        if (statSync(p).isDirectory()) return fontes(p);
        return /\.(ts|tsx|json|mjs|js)$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
      });
    /*
     * Não são o horário da equipa ao cliente, e ficam:
     *  - caixa-dos-contactos: o prazo interno das 2 h do backoffice (à espera
     *    de decisão — ver o relatório da d202);
     *  - pedido-da-app-de-cliente: a hora preferida do TRABALHO (do parceiro);
     *  - recolha-gratuita-na-cidade: o horário de um serviço da Câmara;
     *  - telefones-da-camara-de-lisboa: o horário da linha fixa da Câmara (d60), lido por aquele ficheiro.
     */
    const FORA = ["src/lib/caixa-dos-contactos.ts", "src/lib/pedido-da-app-de-cliente.ts", "src/lib/recolha-gratuita-na-cidade.ts", "src/lib/telefones-da-camara-de-lisboa.ts"];
    const antigo = /(das 0?8h às 20h|das 08:00 às 20:00|Seg–Sáb 08:00–20:00|8am to 8pm|de 8h à 20h|de 8:00 a 20:00)/i;
    const achados = [join(raiz, "src"), join(raiz, "ponte-whatsapp")]
      .flatMap((d) => {
        try {
          return fontes(d);
        } catch {
          return [];
        }
      })
      .filter((f) => !FORA.some((x) => f.split("\\").join("/").endsWith(x)))
      .filter((f) => antigo.test(readFileSync(f, "utf8")))
      .map((f) => f.replace(raiz, ""));
    expect(achados).toEqual([]);
  });
});
