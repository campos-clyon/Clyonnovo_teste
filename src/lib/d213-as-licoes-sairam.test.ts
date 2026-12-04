import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROTINAS } from "./rotinas";

/**
 * d213 (04-12-2026) — AS LIÇÕES DA VITÓRIA SAÍRAM, por ordem do dono. A
 * Vitória responde pelo agente e pelo que o site diz; a guarda das respostas
 * ficou em frases-que-nao-saem.ts e as passagens das rotinas em
 * passagens-das-rotinas.ts.
 */
const raiz = process.cwd();
const ler = (p: string) => readFileSync(join(raiz, p), "utf8").replace(/\r\n/g, "\n");

describe("d213 — as lições da Vitória saíram", () => {
  it("os ficheiros, a rota, a rotina e o painel já não existem", () => {
    for (const f of [
      "src/lib/licoes-da-vitoria.ts",
      "src/lib/licoes-da-vitoria-na-base.ts",
      "src/lib/licoes-da-vitoria-rotulos.ts",
      "src/lib/propor-licoes.ts",
      "src/app/api/cron/licoes-da-vitoria/route.ts",
      "src/app/api/admin/whatsapp/licoes/route.ts",
      "src/components/admin/AdminLicoesDaVitoriaPanel.tsx",
    ]) {
      expect(existsSync(join(raiz, f)), f).toBe(false);
    }
    expect(ler("vercel.json")).not.toContain("licoes-da-vitoria");
    expect(ROTINAS.map((r) => r.nome)).not.toContain("licoes-da-vitoria");
    expect(ler("src/components/admin/AdminWhatsAppPanel.tsx")).not.toMatch(/Lições da Vitória|AdminLicoesDaVitoriaPanel/);
  });

  it("o ensaio da Vitória agente continua no WhatsApp do backoffice", () => {
    const painel = ler("src/components/admin/AdminWhatsAppPanel.tsx");
    expect(painel).toContain("<EnsaioDaVitoria />");
    expect(painel).toContain('titulo: "Ensaio da Vitória"');
  });

  it("a guarda do agente lê as frases que não saem", () => {
    expect(ler("src/lib/vitoria-agente/guarda.ts")).toContain('import { motivoParaBloquear } from "../frases-que-nao-saem";');
  });

  it("a migração apaga só a tabela das lições", () => {
    const db = ler("src/lib/db.ts");
    expect(db).toContain("`DROP TABLE IF EXISTS licoesDaVitoria`");
    expect(db.match(/DROP TABLE IF EXISTS/g)?.length).toBe(1);
    expect(db).not.toMatch(/FROM licoesDaVitoria/);
  });
});
