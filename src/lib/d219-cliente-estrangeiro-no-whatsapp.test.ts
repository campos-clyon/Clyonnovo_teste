import { describe, expect, it } from "vitest";
import { canalDoLembrete, porqueFicaDeFora, telemovelDoCliente, type CandidatoAoLembrete } from "./lembrete-do-que-falta";

/**
 * d219 (CEO e dono, 05-12-2026) — o #738 e o #699: clientes com número
 * estrangeiro (+44, +41) que pediram pelo WhatsApp, com a morada sem número da
 * porta. O envio aos parceiros não segue um pedido incompleto, e o «Pedir o que
 * falta» só conhecia telemóveis portugueses: sem email, ficavam «sem contacto»
 * e o pedido parado até alguém reparar. Agora o número da conversa conta.
 */

const AGORA = new Date("2026-12-04T20:00:00Z");

function candidato(extra: Partial<CandidatoAoLembrete> = {}): CandidatoAoLembrete {
  return {
    id: 738,
    status: "sem_assistente",
    jaFoiEnviado: false,
    criadoEm: new Date("2026-12-04T19:28:00Z"),
    contactName: "Cliente",
    contactEmail: null,
    contactPhone: "+44 7700 900123",
    faltas: ["numeroDaPorta"],
    equipaPediuEm: null,
    clienteEscreveuEm: new Date("2026-12-04T19:29:00Z"),
    comUmaPessoa: false,
    jaTeveCiclo: false,
    ...extra,
  };
}

describe("d219 — o número estrangeiro da conversa do WhatsApp", () => {
  it("o português continua como era", () => {
    expect(telemovelDoCliente("912345678")).toBe("351912345678");
    expect(telemovelDoCliente("+351 912 345 678", true)).toBe("351912345678");
    expect(telemovelDoCliente("211234567", true)).toBeNull();
    expect(telemovelDoCliente("351211234567", true)).toBeNull();
  });

  it("o estrangeiro só conta quando é o da conversa", () => {
    expect(telemovelDoCliente("+44 7700 900123")).toBeNull();
    expect(telemovelDoCliente("+44 7700 900123", true)).toBe("447700900123");
    expect(telemovelDoCliente("0041 79 123 45 67", true)).toBe("41791234567");
    expect(telemovelDoCliente("12345", true)).toBeNull();
    expect(telemovelDoCliente(null, true)).toBeNull();
  });

  it("o canal: WhatsApp para o da conversa, email ou nada para o de formulário", () => {
    expect(canalDoLembrete({ contactPhone: "+447700900123", contactEmail: null, daConversa: true })).toBe("whatsapp");
    expect(canalDoLembrete({ contactPhone: "+447700900123", contactEmail: null })).toBeNull();
    expect(canalDoLembrete({ contactPhone: "+447700900123", contactEmail: "a@exemplo.pt" })).toBe("email");
  });

  it("o #738: já não fica «sem contacto» — o «Pedir o que falta» pede-lhe o número da porta", () => {
    expect(porqueFicaDeFora(candidato(), AGORA)).toBe("sem_contacto");
    expect(porqueFicaDeFora(candidato({ daConversa: true }), AGORA)).toBeNull();
    // As outras guardas continuam: outra língua sem tradução passa à equipa.
    expect(porqueFicaDeFora(candidato({ daConversa: true, linguaSemTraducao: "en" }), AGORA)).toBe("noutra_lingua");
  });
});
