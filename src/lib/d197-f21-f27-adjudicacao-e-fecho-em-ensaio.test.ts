import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

describe("d197-F2.1 e F2.7 — a adjudicação e o «já foi feito?» pelo carteiro, só em ensaio", () => {
  const base = semComentarios(ler("./adjudicacao-e-fecho-pelo-carteiro-na-base.ts"));

  it("vão sempre ao carteiro em ensaio — nunca ligado, nunca o envio de sempre", () => {
    expect(base.match(/"ensaio",/g)?.length).toBe(2);
    expect(base).not.toMatch(/"ligado"/);
    expect(base).not.toMatch(/prepararAdjudicacao|enviarAviso|sendPush|enviarEmail|UPDATE |INSERT /);
  });

  it("a adjudicação: acima de 500 € com IVA e os trabalhos CLYON ficam com a equipa; uma chave por negociação", () => {
    expect(base).toMatch(/comIva > TECTO_DO_VALOR_UNICO_SOZINHO_COM_IVA \|\| x\.ofertaClyon != null/);
    expect(base).toMatch(/evento: `adjudicacao_n\$\{Number\(x\.id\)\}`/);
  });

  it("o 48 h: feito pelo parceiro há 48 h ou mais, sem a confirmação do cliente; uma chave por negociação", () => {
    expect(base).toMatch(/n\.execucaoEnviadaEm <= NOW\(\) - INTERVAL 48 HOUR/);
    expect(base).toMatch(/n\.confirmadoEm IS NULL/);
    expect(base).toMatch(/evento: `fecho48_n\$\{Number\(x\.id\)\}`/);
  });

  it("correm nos ensaios do carteiro, e respeitam o «desligado» das Configs", () => {
    const rota = ler("../app/api/cron/ensaios-do-carteiro/route.ts");
    expect(rota).toMatch(/ensaioDaAdjudicacao\(/);
    expect(rota).toMatch(/ensaioDoFecho48h\(/);
    expect(base).toMatch(/modoDaRotina\("adjudicacao"\)\) === "desligado"/);
    expect(base).toMatch(/modoDaRotina\("fecho_48h"\)\) === "desligado"/);
  });
});
