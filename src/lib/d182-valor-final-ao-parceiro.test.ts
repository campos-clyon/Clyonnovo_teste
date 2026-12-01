import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  linhaQueFechaAConta,
  textosDoValorFinal,
  valorFinalDoTrabalho,
  valorFinalParaOParceiro,
  type ValorFinalParaOParceiro,
} from "./valor-final-para-o-parceiro";
import { aPassarAClyonDaConta, contaDoNovoModelo, contaDoTrabalhoClyonNoNovoModelo, parceiroRecebeSemIva } from "./conta-do-pagamento";
import { totalAoCliente } from "./total-ao-cliente";
import { quantoOProfissionalRecebe, type Taxas } from "./taxas-plataforma";
import type { RegimeDoProfissional } from "./pagamento-directo";
import {
  estimativaDoValorFinal,
  valorDoCartao,
  valorFinalDe,
  valorFinalDoCartao,
  type Trabalho,
} from "../../app-pro/src/lib/trabalhos";
import { valorFinalDoCartaoDoPainel, valorFinalDoPedido } from "../app/profissionais/painel/valor-final-do-pedido";
import type { Pedido } from "../app/profissionais/painel/tipos";
import { avisoDaContraproposta, avisoDePedidoNovo } from "./textos-dos-avisos-ao-profissional";

/**
 * d182 (CEO e dono, 01-12-2026) — O PARCEIRO VÊ O VALOR FINAL DO TRABALHO.
 *
 * «O cliente paga-lhe X» (o maior), «Fica para si Y» (a verde) e «Passa à
 * CLYON Z», com os MESMOS números na app CLYON Pro, no painel do parceiro e na
 * «Conta do pagamento» do backoffice — e o mesmo total que o cliente vê. Nos
 * trabalhos do modelo antigo (o cliente pagava à CLYON), nada disto aparece.
 */

const raiz = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(raiz, p), "utf8");

type Caso = { nome: string; valor: number; taxas: Taxas; regime: RegimeDoProfissional; reservaCent?: number; esperado: Partial<ValorFinalParaOParceiro> };

const CASOS: Caso[] = [
  {
    nome: "valor fixo com IVA (regime normal, 10 %)",
    valor: 350,
    taxas: { cliente: 0, profissional: 0.1 },
    regime: "normal",
    esperado: { clientePaga: 430.5, clientePagaSemIva: 350, ficaParaSi: 315, ivaDaSuaFatura: 72.45, passaAClyon: 43.05, comIva: true },
  },
  {
    nome: "isento (art. 53.º), duas faturas",
    valor: 350,
    taxas: { cliente: 0, profissional: 0.1 },
    regime: "isento",
    esperado: { clientePaga: 358.05, ficaParaSi: 315, ivaDaSuaFatura: 0, passaAClyon: 43.05 },
  },
  {
    nome: "fatura única, com IVA (d163)",
    valor: 350,
    taxas: { cliente: 0, profissional: 0.1, faturaUnica: true },
    regime: "normal",
    esperado: { clientePaga: 430.5, ficaParaSi: 315, ivaDaSuaFatura: 80.5, passaAClyon: 35, ivaNoQuePassa: 0 },
  },
  {
    nome: "fatura única, isento (art. 53.º)",
    valor: 350,
    taxas: { cliente: 0, profissional: 0.1, faturaUnica: true },
    regime: "isento",
    esperado: { clientePaga: 350, ficaParaSi: 315, passaAClyon: 35, comIva: false },
  },
  {
    nome: "por carga (150 €/carga)",
    valor: 150,
    taxas: { cliente: 0, profissional: 0.1 },
    regime: "normal",
    esperado: { clientePaga: 184.5, ficaParaSi: 135, passaAClyon: 18.45 },
  },
  {
    nome: "por hora (40 €/h, mudança a 10 %)",
    valor: 40,
    taxas: { cliente: 0, profissional: 0.1 },
    regime: "normal",
    esperado: { clientePaga: 49.2, ficaParaSi: 36, passaAClyon: 4.92 },
  },
  {
    nome: "sem fatura a 11 % (o #469: 282 €)",
    valor: 282,
    taxas: { cliente: 0, profissional: 0.11 },
    regime: "normal",
    esperado: { clientePaga: 346.86, ficaParaSi: 250.98 },
  },
  {
    nome: "taxa geral a 10 %, isento",
    valor: 282,
    taxas: { cliente: 0, profissional: 0.1 },
    regime: "isento",
    esperado: { ficaParaSi: 253.8 },
  },
  {
    nome: "valor único com reserva positiva (d39)",
    valor: 300,
    taxas: { cliente: 0, profissional: 0.1 },
    regime: "normal",
    reservaCent: 2000,
    esperado: { ficaParaSi: 270, comReserva: true },
  },
  {
    nome: "valor único abaixo do pedido (crédito na carteira)",
    valor: 300,
    taxas: { cliente: 0, profissional: 0.1 },
    regime: "normal",
    reservaCent: -5000,
    esperado: { passaAClyon: 0, creditoNaCarteira: 20 },
  },
];

function trabalhoDaApp(c: Caso, extra: Partial<Trabalho> = {}): Trabalho {
  return {
    negociacaoId: 1,
    pedidoId: 1,
    estado: "acordada",
    fase: "a_executar",
    propostas: null,
    valorAcordado: c.valor,
    querPagar: null,
    recebeSeAceitar: null,
    recebeSeFechado: quantoOProfissionalRecebe(c.valor, c.taxas),
    valorDaClyon: null,
    sugestao: null,
    taxas: c.taxas,
    noNovoModelo: true,
    regimeParaAConta: c.regime,
    reservaCent: c.reservaCent ?? 0,
    baseDoPreco: "total",
    ...extra,
  } as unknown as Trabalho;
}

function pedidoDoPainel(c: Caso, extra: Partial<Pedido> = {}): Pedido {
  return {
    negociacaoId: 1,
    estado: "acordada",
    valorAcordado: c.valor,
    querPagar: null,
    recebeSeAceitar: null,
    recebeSeFechado: quantoOProfissionalRecebe(c.valor, c.taxas),
    taxas: c.taxas,
    noNovoModelo: true,
    regimeParaAConta: c.regime,
    reservaCent: c.reservaCent ?? 0,
    ...extra,
  } as unknown as Pedido;
}

describe("d182 — o valor final do parceiro é o mesmo número em todo o lado", () => {
  for (const c of CASOS) {
    it(`${c.nome}: app = painel = backoffice = cliente, e a conta fecha`, () => {
      const v = valorFinalParaOParceiro(c.valor, c.taxas, c.regime, c.reservaCent ?? 0)!;
      expect(v).not.toBeNull();
      expect(v).toMatchObject(c.esperado);

      // A app CLYON Pro e o painel: a mesma conta, sobre o acordado (com a reserva).
      expect(valorFinalDe(trabalhoDaApp(c), c.valor, true)).toEqual(v);
      expect(valorFinalDoCartao(trabalhoDaApp(c))).toEqual(v);
      expect(valorFinalDoPedido(pedidoDoPainel(c), c.valor, true)).toEqual(v);
      expect(valorFinalDoCartaoDoPainel(pedidoDoPainel(c), "contratados")).toEqual(v);

      // A «Conta do pagamento» do backoffice: o total, o que o parceiro fica (sem IVA) e o que passa à CLYON.
      const conta = contaDoNovoModelo(c.valor, c.taxas, c.regime, false, c.reservaCent ?? 0)!;
      expect(conta.total).toBeCloseTo(v.clientePaga, 2);
      expect(conta.parceiro?.semIva).toBeCloseTo(v.ficaParaSi, 2);
      expect(aPassarAClyonDaConta(conta)).toBeCloseTo(v.passaAClyon, 2);
      if (c.regime === "normal" && (c.reservaCent ?? 0) === 0) {
        expect(parceiroRecebeSemIva(c.valor, c.taxas)).toBeCloseTo(v.ficaParaSi, 2);
      }

      // O que o cliente vê no pedido dele (`totalAoCliente`): o mesmo total.
      expect(totalAoCliente(c.valor, c.taxas, c.regime, c.reservaCent ?? 0)?.total).toBeCloseTo(v.clientePaga, 2);

      // A conta fecha ao cêntimo: X = Y + IVA da fatura dele + Z (o crédito, quando o há, vem à parte, na carteira).
      const soma = Math.round((v.ficaParaSi + v.ivaDaSuaFatura + v.passaAClyon) * 100);
      expect(soma).toBe(Math.round(v.clientePaga * 100));
    });
  }

  it("Trabalho CLYON no modelo de 15-11: o mesmo número que o cartão do backoffice", () => {
    const v = valorFinalParaOParceiro(200, { cliente: 0, profissional: 0.15 }, "normal")!;
    const conta = contaDoTrabalhoClyonNoNovoModelo({ valorFixo: 200, taxa: 0.15 })!;
    expect(conta.total).toBeCloseTo(v.clientePaga, 2);
    expect(conta.parceiro?.semIva).toBeCloseTo(v.ficaParaSi, 2);
    expect(aPassarAClyonDaConta(conta)).toBeCloseTo(v.passaAClyon, 2);
  });

  it("modelo antigo (o cliente pagava à CLYON): nunca «o cliente paga-lhe»", () => {
    const c = CASOS[0];
    const antigoApp = trabalhoDaApp(c, { noNovoModelo: false, regimeParaAConta: null });
    const antigoPainel = pedidoDoPainel(c, { noNovoModelo: false, regimeParaAConta: null });
    expect(valorFinalDe(antigoApp, c.valor, true)).toBeNull();
    expect(valorFinalDoCartao(antigoApp)).toBeNull();
    expect(valorFinalDoPedido(antigoPainel, c.valor, true)).toBeNull();
    expect(valorFinalDoCartaoDoPainel(antigoPainel, "contratados")).toBeNull();
    // O cartão fica como era: o líquido, «recebe, sem IVA».
    expect(valorDoCartao(antigoApp)).toEqual({ valor: 315, legenda: "recebe, sem IVA" });
    expect(valorFinalDoTrabalho({ noNovoModelo: undefined, taxas: c.taxas }, c.valor)).toBeNull();
  });

  it("os textos: o maior com «+ IVA» ao lado, a linha que fecha a conta, e a unidade por carga/hora", () => {
    const v = valorFinalParaOParceiro(350, { cliente: 0, profissional: 0.1 }, "normal")!;
    const t = textosDoValorFinal(v);
    expect(t.clientePaga).toBe("430,50 €");
    expect(t.semIvaAoLado).toBe("(350,00 € + IVA)");
    expect(t.ficaParaSi).toBe("315,00 €");
    expect(t.resumo).toBe("O cliente paga-lhe 430,50 € · fica para si 315,00 €");
    expect(linhaQueFechaAConta(v)).toBe(
      "Passa à CLYON: 43,05 € (taxa da plataforma + IVA) · IVA da sua fatura: 72,45 €, que entrega ao Estado",
    );
    const isento = valorFinalParaOParceiro(350, { cliente: 0, profissional: 0.1, faturaUnica: true }, "isento")!;
    expect(textosDoValorFinal(isento).semIvaAoLado).toBe("(isento de IVA)");
    expect(linhaQueFechaAConta(isento)).toBe("Passa à CLYON: 35,00 € (taxa da plataforma, sem IVA)");
    const carga = valorFinalParaOParceiro(150, { cliente: 0, profissional: 0.1 }, "normal")!;
    expect(textosDoValorFinal(carga, "/carga").clientePaga).toBe("184,50 €/carga");
    expect(textosDoValorFinal(carga, "/carga").ficaParaSi).toBe("135,00 €/carga");
  });

  it("por hora: o total estimado das duas linhas pelas horas previstas", () => {
    const c = CASOS[5];
    const t = trabalhoDaApp(c, { estado: "aberta", baseDoPreco: "hora", horasPrevistas: 3 } as Partial<Trabalho>);
    const v = valorFinalDe(t, 40)!;
    expect(estimativaDoValorFinal(t, v)).toEqual({ clientePaga: "≈ 147,60 € em 3 h", ficaParaSi: "≈ 108,00 € em 3 h" });
  });

  it("os novos: o cartão faz a conta sobre o valor da CLYON antes da taxa (e não sobre o líquido)", () => {
    const taxas = { cliente: 0, profissional: 0.1 };
    const t = {
      ...trabalhoDaApp(CASOS[0]),
      estado: "aberta",
      valorAcordado: null,
      recebeSeFechado: null,
      valorDaClyon: quantoOProfissionalRecebe(200, taxas),
      valorDoTrabalhoDaClyon: 200,
      abertoEm: null,
      arquivadoEm: null,
    } as unknown as Trabalho;
    expect(valorFinalDoCartao(t)).toEqual(valorFinalParaOParceiro(200, taxas, "normal"));
  });

  it("os avisos no telemóvel dizem o valor final quando o servidor o manda", () => {
    expect(avisoDaContraproposta({ pedidoId: 9, valor: 350, recebe: 315, clientePaga: 430.5 }).body).toBe(
      "Propõe 350,00 € sem IVA — o cliente paga-lhe 430,50 €; fica para si 315,00 €. Toque para responder.",
    );
    expect(avisoDePedidoNovo({ pedidoId: 9, servico: "Recolha de móveis", cidade: "Almada", recebe: 315, clientePaga: 430.5 }).body).toBe(
      "Almada. O cliente paga-lhe 430,50 €; fica para si 315,00 €.",
    );
    // Sem ele (modelo antigo), a frase de antes.
    expect(avisoDaContraproposta({ pedidoId: 9, valor: 350, recebe: 315 }).body).toContain("— recebe 315,00 €");
  });

  it("o servidor manda o regime e o valor antes da taxa; a carteira junta o valor final", () => {
    const rota = ler("src/app/api/profissionais/meus-pedidos/route.ts");
    expect(rota).toMatch(/regimeParaAConta:\s*doNovoModelo\.has/);
    expect(rota).toMatch(/valorDoTrabalhoDaClyon:/);
    expect(rota).toMatch(/regimesDasNegociacoes\(\[\.\.\.doNovoModelo\]\)/);
    const carteira = ler("src/app/api/profissionais/carteira/route.ts");
    expect(carteira).toMatch(/valorFinalDoTrabalho\(/);
    expect(carteira).toMatch(/trabalhos:\s*linhasComValorFinal/);
  });

  it("todos os ecrãs do parceiro desenham o valor final (app e painel)", () => {
    const naApp = [
      "app-pro/src/app/(app)/index.tsx",
      "app-pro/src/app/trabalho/[id].tsx",
      "app-pro/src/componentes/TrabalhoContratado.tsx",
      "app-pro/src/app/(app)/carteira.tsx",
      "app-pro/src/app/(app)/agenda.tsx",
      "app-pro/src/componentes/ConfirmarAHora.tsx",
    ];
    for (const f of naApp) expect(ler(f), f).toMatch(/valorFinal(De|DoCartao)?\b|<ValorFinal\b/);
    const noPainel = [
      "src/app/profissionais/painel/Trabalhos.tsx",
      "src/app/profissionais/painel/Carteira.tsx",
      "src/app/profissionais/painel/Agenda.tsx",
      "src/app/profissionais/pedidos/[token]/NegociacaoProfissional.tsx",
    ];
    for (const f of noPainel) expect(ler(f), f).toMatch(/valorFinal/);
    // O ecrã de propor: antes de enviar, o valor final do que escreveu.
    expect(ler("app-pro/src/app/trabalho/[id].tsx")).toMatch(/valorFinalDe\(t, valorProposto\)/);
    expect(ler("src/app/profissionais/pedidos/[token]/NegociacaoProfissional.tsx")).toMatch(/detalheDoValor=\{\(v\) =>/);
  });
});
