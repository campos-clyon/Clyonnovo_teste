// relógio: nada aqui lê o dia de hoje — só ficheiros e frases.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ficheiroDoPdf, MAXIMO_DO_PDF_EM_BYTES, NAO_E_PDF, PDF_DEMASIADO_GRANDE } from "../../app-pro/src/lib/fatura-em-pdf";
import { mbwayPendente } from "../../app-pro/src/lib/mbway-pendente";
import { tipoDaFaturaAceite, TAMANHO_MAXIMO_DA_FATURA } from "./faturas-do-trabalho";

/**
 * A BUILD NATIVA DA d43 (CEO e dono, 02-12-2026) — preparada no código, não
 * construída: a fatura do parceiro também em PDF, «Copiar» na referência do
 * «Pagar», o MB WAY pendente na carteira e `allowBackup: false`.
 */
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const euros = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

describe("d43 — a fatura em PDF", () => {
  it("a rota do servidor já aceita PDF, e o limite da app (4 MB) cabe no do servidor", () => {
    expect(tipoDaFaturaAceite("application/pdf")).toBe(true);
    expect(MAXIMO_DO_PDF_EM_BYTES).toBeLessThanOrEqual(TAMANHO_MAXIMO_DA_FATURA);
    expect(MAXIMO_DO_PDF_EM_BYTES).toBeLessThan(4.5 * 1024 * 1024);
  });
  it("só segue um PDF, com nome seguro e o tipo certo", () => {
    expect(ficheiroDoPdf({ uri: "file:///c/f.pdf", name: "Fatura 12.pdf", mimeType: "application/pdf", size: 1000 })).toEqual({
      ficheiro: { uri: "file:///c/f.pdf", nome: "Fatura 12.pdf", tipo: "application/pdf" },
    });
    expect(ficheiroDoPdf({ uri: "u", name: "fatura.PDF", mimeType: null, size: 5 })).toMatchObject({ ficheiro: { tipo: "application/pdf" } });
    expect(ficheiroDoPdf({ uri: "u", name: "foto.jpg", mimeType: "image/jpeg" })).toEqual({ erro: NAO_E_PDF });
    expect(ficheiroDoPdf({ uri: "u", name: "grande.pdf", mimeType: "application/pdf", size: MAXIMO_DO_PDF_EM_BYTES + 1 })).toEqual({ erro: PDF_DEMASIADO_GRANDE });
    const r = ficheiroDoPdf({ uri: "u", name: "a/../b?.pdf", mimeType: "application/pdf" });
    expect("ficheiro" in r && r.ficheiro.nome).not.toMatch(/[/?]/);
  });
  it("o ecrã da fatura tem «Escolher um PDF» e as ajudas dizem-no", () => {
    const f = ler("app-pro/src/componentes/FaturaDoTrabalho.tsx");
    expect(f).toContain('titulo="Escolher um PDF"');
    expect(f).toContain("getDocumentAsync");
    expect(f).toContain("ficheiroDoPdf(");
    const n = ler("app-pro/src/lib/novo-modelo.ts");
    expect(n.match(/ou o PDF \(até 4 MB\)/g)?.length).toBe(2);
  });
});

describe("d43 — «Copiar» a referência", () => {
  it("o botão copia só os algarismos e está nos três sítios da carteira que mostram a referência", () => {
    const c = ler("app-pro/src/componentes/CopiarReferencia.tsx");
    expect(c).toContain("Clipboard.setStringAsync(numero)");
    expect(c).toContain(String.raw`replace(/\s+/g, "")`);
    const k = ler("app-pro/src/app/(app)/carteira.tsx");
    expect(k.match(/<CopiarReferencia referencia=\{ref\.referencia\} \/>/g)?.length).toBe(3);
  });
});

describe("d43 — o MB WAY pendente na carteira", () => {
  it("diz o valor quando o `vivo` é um MB WAY, e nada com Multibanco ou sem `vivo`", () => {
    const vivo = (metodo: "mbway" | "multibanco") => ({ vivo: { id: 1, metodo, entidade: null, referencia: null, valor: 25.8, expiraEm: null, negociacoes: [3] } });
    expect(mbwayPendente(vivo("mbway"), euros)).toContain("25,80 €");
    expect(mbwayPendente(vivo("mbway"), euros)).toContain("MB WAY");
    expect(mbwayPendente(vivo("multibanco"), euros)).toBeNull();
    expect(mbwayPendente({ vivo: null }, euros)).toBeNull();
    expect(mbwayPendente(null, euros)).toBeNull();
  });
  it("a carteira mostra-o", () => {
    expect(ler("app-pro/src/app/(app)/carteira.tsx")).toContain("mbwayPendente(pagar, euros)");
  });
});

describe("d43 — a build nativa", () => {
  it("allowBackup falso, e só dois módulos nativos novos (a clipboard e o selector de documentos)", () => {
    const app = JSON.parse(ler("app-pro/app.json")) as { expo: { android: { allowBackup?: boolean } } };
    expect(app.expo.android.allowBackup).toBe(false);
    const pacote = JSON.parse(ler("app-pro/package.json")) as { dependencies: Record<string, string> };
    expect(Object.keys(pacote.dependencies)).toEqual(expect.arrayContaining(["expo-clipboard", "expo-document-picker"]));
  });
  it("a viatura (d36) não é tocada por esta build", () => {
    expect(ler("app-pro/src/lib/novo-modelo.ts")).not.toMatch(/viatura/i);
    expect(ler("app-pro/src/componentes/CopiarReferencia.tsx")).not.toMatch(/viatura/i);
  });
});
