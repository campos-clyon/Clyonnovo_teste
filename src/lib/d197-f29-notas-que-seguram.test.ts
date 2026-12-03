import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DICA_DA_NOTA_INFORMATIVA, notaQueSegura } from "./nota-que-segura";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("d197-F2.9 — notas que seguram e notas que só informam", () => {
  it("vazia não segura; «Info:» não segura; o resto segura", () => {
    expect(notaQueSegura(null)).toBe(false);
    expect(notaQueSegura("   ")).toBe(false);
    expect(notaQueSegura("Info: prefere manhãs")).toBe(false);
    expect(notaQueSegura("  informativa — tem garagem")).toBe(false);
    expect(notaQueSegura("INFO - portão azul")).toBe(false);
    expect(notaQueSegura("Ligar antes de enviar")).toBe(true);
    expect(notaQueSegura("Informar o cliente do preço")).toBe(true);
    expect(notaQueSegura("2.ª morada de recolha (dita pelo cliente no WhatsApp): x")).toBe(true);
  });

  it("o envio automático aos parceiros usa a regra, e o ecrã do pedido mostra a dica nas duas notas", () => {
    const e = ler("./envio-automatico-aos-parceiros.ts");
    expect(e).toMatch(/if \(notaQueSegura\(c\.notasInternas\)\) return "com_nota";/);
    const d = ler("../app/admin/pedidos/[id]/AdminPedidoDetalheClient.tsx");
    expect(d.split("{DICA_DA_NOTA_INFORMATIVA}").length - 1).toBe(2);
    expect(DICA_DA_NOTA_INFORMATIVA).toContain("Info:");
  });
});
