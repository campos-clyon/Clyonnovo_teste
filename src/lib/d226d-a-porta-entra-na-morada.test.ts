import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { comORelogioEm } from "./relogio-dos-testes";
import { lerARespostaAoQueFalta, oNumeroDaPortaNaResposta, respostaAoQueFalta } from "./resposta-ao-que-falta";
import { moradaTemNumeroDaPorta, type DadosDaRecolha } from "./whatsapp-recolha";

/**
 * d226d (CEO e dono, 06-12-2026) — o número da porta que o cliente responde ao
 * «Pedir o que falta» (ou ao lembrete da d226c) entra na morada do pedido: a
 * falta desaparece e a Vitória deixa de dizer «Ainda falta: Número da porta».
 * Moradas de exemplo genéricas.
 */

// relógio: datas explícitas
const AGORA = new Date("2026-12-07T10:00:00Z");
comORelogioEm(AGORA);

const ler = (f: string) => readFileSync(join(__dirname, f), "utf8").replace(/\r\n/g, "\n");

const SEM_NUMERO: DadosDaRecolha = { serviceType: "recolha_moveis", address: "Rua do Exemplo", city: "Lisboa", floor: "2" };
const SO_A_PORTA = { faltas: ["numeroDaPorta"] as const };

describe("d226d — a leitura do número da porta", () => {
  it.each([
    ["n.º 12", "12"],
    ["Nº 12", "12"],
    ["O número é 12A", "12A"],
    ["número da porta 7", "7"],
    ["O número da porta é o 140.", "140"],
    ["porta 3 B", "3B"],
    ["Sem número", "s/n"],
    ["s/n", "s/n"],
    ["Rua do Exemplo, 25", "25"],
    ["Rua do Exemplo 25, 3.º esq.", "25"],
  ])("«%s» → %s", (texto, numero) => {
    expect(oNumeroDaPortaNaResposta(SEM_NUMERO, texto, SO_A_PORTA)?.numero).toBe(numero);
  });

  it("um número sozinho conta só quando é a resposta inteira e nada mais se responde com um número", () => {
    expect(oNumeroDaPortaNaResposta(SEM_NUMERO, "12", SO_A_PORTA)?.numero).toBe("12");
    // O andar também falta: «12» pode ser o andar.
    expect(oNumeroDaPortaNaResposta({ ...SEM_NUMERO, floor: null }, "12", SO_A_PORTA)).toBeNull();
    expect(oNumeroDaPortaNaResposta(SEM_NUMERO, "12", { faltas: ["numeroDaPorta", "andar"] })).toBeNull();
    expect(oNumeroDaPortaNaResposta(SEM_NUMERO, "12", { faltas: ["numeroDaPorta", "volume"] })).toBeNull();
    // Com mais coisas na resposta, um número solto não se sabe de quê.
    expect(oNumeroDaPortaNaResposta(SEM_NUMERO, "Sexta de manhã.\n12", SO_A_PORTA)).toBeNull();
  });

  it("nunca inventa: o andar, as horas, as quantidades e os telefones não são números da porta", () => {
    for (const t of ["3.º andar", "14h", "2 sofás e uma mesa", "o número é 912345678", "12 ou 14", "Pode ser às 10"]) {
      expect(oNumeroDaPortaNaResposta(SEM_NUMERO, t, SO_A_PORTA)).toBeNull();
    }
  });

  it("dois números diferentes na mesma resposta: ambíguo, não grava", () => {
    expect(oNumeroDaPortaNaResposta(SEM_NUMERO, "n.º 12\nporta 14", SO_A_PORTA)).toBeNull();
  });

  it("só quando falta e a morada não tem número — nunca por cima de um que lá está", () => {
    expect(oNumeroDaPortaNaResposta(SEM_NUMERO, "n.º 12", { faltas: ["data"] })).toBeNull();
    expect(oNumeroDaPortaNaResposta({ ...SEM_NUMERO, address: "Rua do Exemplo 8" }, "n.º 12", SO_A_PORTA)).toBeNull();
    expect(oNumeroDaPortaNaResposta({ ...SEM_NUMERO, address: "" }, "n.º 12", SO_A_PORTA)).toBeNull();
  });
});

describe("d226d — mudanças: a origem e o destino", () => {
  const MUDANCA: DadosDaRecolha = { serviceType: "mudanca", address: "Rua do Exemplo", floor: "1" };

  it("sem destino, ou com o destino já com número, o número só pode ser da origem", () => {
    expect(oNumeroDaPortaNaResposta(MUDANCA, "n.º 12", SO_A_PORTA)?.numero).toBe("12");
    expect(
      oNumeroDaPortaNaResposta(MUDANCA, "n.º 12", { ...SO_A_PORTA, moradaDestino: "Avenida da Experiência 40, Porto" })?.numero,
    ).toBe("12");
  });

  it("com o destino também sem número, só grava quando a resposta diz que é da origem", () => {
    const p = { ...SO_A_PORTA, moradaDestino: "Avenida da Experiência, Porto" };
    expect(oNumeroDaPortaNaResposta(MUDANCA, "n.º 12", p)).toBeNull();
    expect(oNumeroDaPortaNaResposta(MUDANCA, "Origem: n.º 12", p)?.numero).toBe("12");
    expect(oNumeroDaPortaNaResposta(MUDANCA, "O número da origem é 12", p)?.numero).toBe("12");
  });

  it("uma parte que fala do destino nunca conta para a origem", () => {
    expect(oNumeroDaPortaNaResposta(MUDANCA, "O número do destino é 40", SO_A_PORTA)).toBeNull();
    expect(oNumeroDaPortaNaResposta(MUDANCA, "Na casa nova é o n.º 40", SO_A_PORTA)).toBeNull();
  });
});

describe("d226d — a resposta gravada e a mensagem da Vitória", () => {
  it("o número entra na morada (pelo lerONumeroDaPorta), não vai para as notas, e fica anotado", () => {
    const lido = lerARespostaAoQueFalta(SEM_NUMERO, "Bom dia\nO número é 12", AGORA, { porta: SO_A_PORTA });
    expect(lido.numeroDaPorta).toBe("12");
    expect(lido.dados.address).toBe("Rua do Exemplo n.º 12");
    expect(moradaTemNumeroDaPorta(lido.dados.address ?? "")).toBe(true);
    expect(lido.anotado).toContain("numeroDaPorta");
    expect(lido.anotado).not.toContain("notas");
  });

  it("sem a falta (ou sem a leitura), fica como antes: nada na morada", () => {
    const lido = lerARespostaAoQueFalta(SEM_NUMERO, "O número é 12", AGORA);
    expect(lido.numeroDaPorta).toBeNull();
    expect(lido.dados.address).toBe("Rua do Exemplo");
  });

  it("a Vitória diz que ficou anotado e deixa de dizer que falta", () => {
    const msg = respostaAoQueFalta({
      pedidoId: 101,
      nome: null,
      servico: "recolha_moveis",
      anotado: ["numeroDaPorta"],
      quando: null,
      faltam: [],
      apresentar: false,
      jaSeguiu: true,
    });
    expect(msg).toContain("Ficou anotado no seu pedido #101:\n- Número da porta");
    expect(msg).not.toContain("Ainda falta");
  });

  it("a gravação: guardada contra a morada antiga, com a linha no histórico e o campo próprio do número", () => {
    const g = ler("gravar-a-resposta-ao-que-falta.ts");
    expect(g).toContain('"Número da porta acrescentado à morada pela resposta do cliente."');
    expect(g).toContain("UPDATE simulatorOrders SET address = ?, updatedAt = NOW() WHERE id = ? AND address = ?");
    expect(g).toContain("$.address.streetNumber");
    expect(g).toMatch(/juntarONumeroDaPortaAMorada[\s\S]*oPedidoFicouCompleto/);
    // As coordenadas não se tocam.
    expect(g).not.toMatch(/JSON_SET\([^)]*\$\.address\.(lat|lng)/);
  });
});
