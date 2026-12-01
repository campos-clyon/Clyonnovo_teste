import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { estadoDoPedidoParaOCliente } from "./pedido-para-a-app";
import { ESTADO_ARQUIVADO, PEDIDO_ARQUIVADO } from "./promessas-publicas";
import * as frases from "./frases-do-pedido";
import { avisoAoCliente } from "./avisos-ao-cliente";
import { STATUS_PUSH } from "./email-status";
import { fraseDoArquivado } from "../../app-cliente/src/lib/pedidos";

/*
 * d186b (01-12-2026, o CEO e o dono): um pedido arquivado diz «Arquivado» —
 * nunca «Cancelado» — na app de cliente e no /conta, também o «rejeitado» (o
 * arquivo da Mesa, `fimDoEstado`), com a porta aberta: «Se ainda precisar,
 * fale connosco e abrimo-lo de novo.» A mesma frase do aviso e do email do
 * arquivo, de uma só fonte (`frases-do-pedido.ts`, que a app importa).
 */

const tirarComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "");
const base = { comPropostas: 0, enviado: true, trabalhoClyon: false, contratado: null };

describe("d186b — o pedido arquivado na app e no /conta", () => {
  it("arquivado e rejeitado dizem «Arquivado»; o cancelado e o cancelado pelo cliente, «Cancelado»", () => {
    expect(estadoDoPedidoParaOCliente({ ...base, status: "arquivado" })).toBe("Arquivado");
    expect(estadoDoPedidoParaOCliente({ ...base, status: "rejeitado" })).toBe("Arquivado");
    expect(estadoDoPedidoParaOCliente({ ...base, status: "cancelado" })).toBe("Cancelado");
    expect(estadoDoPedidoParaOCliente({ ...base, status: "rejeitado", canceladoPeloCliente: 1 })).toBe("Cancelado");
  });

  it("uma só frase: a de frases-do-pedido, re-exportada, e a mesma do aviso e do email do arquivo", () => {
    expect(PEDIDO_ARQUIVADO).toBe("Se ainda precisar, fale connosco e abrimo-lo de novo.");
    expect(frases.PEDIDO_ARQUIVADO).toBe(PEDIDO_ARQUIVADO);
    expect(frases.ESTADO_ARQUIVADO).toBe(ESTADO_ARQUIVADO);
    expect(avisoAoCliente("arquivado", { pedidoId: 612 }).body).toContain(`O pedido #612 foi arquivado. ${PEDIDO_ARQUIVADO}`);
    expect(STATUS_PUSH.rejeitado.body).toContain(`O seu pedido foi arquivado. ${PEDIDO_ARQUIVADO}`);
    expect(PEDIDO_ARQUIVADO).not.toMatch(/cancel/i);
  });

  it("a app: a frase por baixo do «Arquivado» (a da API, ou a mesma da fonte), nada nos outros estados", () => {
    expect(fraseDoArquivado({ estadoTexto: "Arquivado", estadoFrase: PEDIDO_ARQUIVADO })).toBe(PEDIDO_ARQUIVADO);
    // Um site antigo não manda a frase: a app diz a mesma.
    expect(fraseDoArquivado({ estadoTexto: "Arquivado" })).toBe(PEDIDO_ARQUIVADO);
    expect(fraseDoArquivado({ estadoTexto: "Cancelado", estadoFrase: null })).toBeNull();
    expect(fraseDoArquivado({ estadoTexto: "Concluído" })).toBeNull();
    const vista = tirarComentarios(readFileSync("app-cliente/src/componentes/VistaDoPedido.tsx", "utf8"));
    expect(vista).toMatch(/fraseDoArquivado\(p\)/);
  });

  it("o /conta: a mesma frase por baixo do estado, e o «rejeitado» com o rótulo «Arquivado»", () => {
    const modal = tirarComentarios(readFileSync("src/app/conta/components/OrderDetailModal.tsx", "utf8"));
    expect(modal).toMatch(/order\.estadoTexto === ESTADO_ARQUIVADO \?[\s\S]{0,120}\{PEDIDO_ARQUIVADO\}/);
    const tipos = tirarComentarios(readFileSync("src/app/conta/components/types.ts", "utf8"));
    expect(tipos).toMatch(/rejeitado:\s+ARQUIVADO,/);
  });

  it("a frase do arquivo não se escreve à mão noutro sítio (aviso, email, app)", () => {
    for (const f of ["src/lib/avisos-ao-cliente.ts", "src/lib/email-status.ts", "app-cliente/src/lib/pedidos.ts", "app-cliente/src/componentes/VistaDoPedido.tsx", "src/app/conta/components/OrderDetailModal.tsx"]) {
      expect(readFileSync(f, "utf8"), f).not.toContain("fale connosco e abrimo-lo de novo");
    }
  });
});
